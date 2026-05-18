import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { createHash } from 'crypto';

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get('refresh_token')?.value;

  if (refreshToken) {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await pool.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set('access_token',  '', { maxAge: 0, path: '/' });
  res.cookies.set('refresh_token', '', { maxAge: 0, path: '/api/auth/refresh' });
  return res;
}
