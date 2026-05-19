export interface WhatsAppMedia {
  base64: string;
  mimeType: string;
}

export async function fetchWhatsAppMedia(mediaId: string): Promise<WhatsAppMedia> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!accessToken) throw new Error('WHATSAPP_ACCESS_TOKEN must be set');

  // Step 1: resolve media ID → download URL
  const metaRes = await fetch(`https://graph.facebook.com/v19.0/${mediaId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!metaRes.ok) {
    const err = await metaRes.text();
    throw new Error(`Meta media lookup failed ${metaRes.status}: ${err}`);
  }
  const { url, mime_type } = await metaRes.json() as { url: string; mime_type: string };

  // Step 2: download the actual bytes
  const mediaRes = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!mediaRes.ok) {
    const err = await mediaRes.text();
    throw new Error(`Media download failed ${mediaRes.status}: ${err}`);
  }
  const buffer = await mediaRes.arrayBuffer();
  const base64 = Buffer.from(buffer).toString('base64');

  return { base64, mimeType: mime_type };
}
