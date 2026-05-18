import { NextRequest, NextResponse } from 'next/server';
import { processMessage } from '@/lib/agent-pipeline';
import { getUserId, unauthorized } from '@/lib/get-user';

export async function POST(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) return unauthorized();

  const { message } = await req.json();
  const reply = await processMessage(userId, message as string);
  return NextResponse.json({ reply });
}
