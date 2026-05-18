import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import { processMessage } from '@/lib/agent-pipeline';

// Meta calls GET to verify the webhook endpoint during setup
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('hub.mode');
  const token = req.nextUrl.searchParams.get('hub.verify_token');
  const challenge = req.nextUrl.searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse('Forbidden', { status: 403 });
}

interface MetaMessage {
  from: string;
  text?: { body: string };
  type: string;
}

interface MetaWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: MetaMessage[];
      };
    }>;
  }>;
}

export async function POST(req: NextRequest) {
  // Always return 200 — Meta retries on non-200
  try {
    const body = await req.json() as MetaWebhookPayload;

    const message = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message || message.type !== 'text' || !message.text?.body) {
      return NextResponse.json({ ok: true });
    }

    const senderPhone = message.from; // e.g. "923329860704"
    const text = message.text.body.trim();
    console.log(`[Webhook] Message from ${senderPhone}: "${text}"`);

    // Look up registered user by phone number (strip leading + if stored without it)
    const result = await pool.query(
      "SELECT id FROM users WHERE phone_number IN ($1, $2)",
      [`+${senderPhone}`, senderPhone]
    );
    console.log(`[Webhook] DB lookup for ${senderPhone}: ${result.rows.length} row(s) found`);

    if (result.rows.length === 0) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://your-app.com';
      await sendWhatsAppMessage(
        senderPhone,
        `You're not registered yet. Sign up at ${appUrl}/register to use BudgetZen.`
      );
      return NextResponse.json({ ok: true });
    }

    const userId: string = result.rows[0].id;

    // /my-agent prefix → query mode; anything else → log mode
    const isQuery = /^\/my-agent\s+/i.test(text);
    const input = isQuery ? text.replace(/^\/my-agent\s+/i, '').trim() : text;

    const reply = await processMessage(userId, input);
    await sendWhatsAppMessage(senderPhone, isQuery ? `🤖 ${reply}` : reply);
  } catch (err) {
    console.error('Webhook error:', err);
  }

  return NextResponse.json({ ok: true });
}
