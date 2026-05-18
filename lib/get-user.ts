import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken } from '@/lib/jwt';

export async function getUserId(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get('access_token')?.value;
  if (!token) return null;
  return verifyAccessToken(token);
}

export function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}
