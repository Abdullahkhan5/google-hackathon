import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyRefreshToken, signAccessToken, signRefreshToken, REFRESH_TOKEN_TTL_DAYS } from '@/lib/auth';
import { createHash } from 'crypto';

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get('refresh_token')?.value;
  if (!refreshToken) {
    return NextResponse.json({ error: 'No refresh token.' }, { status: 401 });
  }

  const userId = await verifyRefreshToken(refreshToken);
  if (!userId) {
    return NextResponse.json({ error: 'Invalid or expired refresh token.' }, { status: 401 });
  }

  const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
  const { rows } = await pool.query(
    'SELECT id FROM refresh_tokens WHERE user_id = $1 AND token_hash = $2 AND expires_at > NOW()',
    [userId, tokenHash],
  );

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Refresh token revoked or expired.' }, { status: 401 });
  }

  // Rotate: delete old token, issue new pair
  await pool.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);

  const [newAccessToken, newRefreshToken] = await Promise.all([
    signAccessToken(userId),
    signRefreshToken(userId),
  ]);

  const newHash = createHash('sha256').update(newRefreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  await pool.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [userId, newHash, expiresAt],
  );

  const res = NextResponse.json({ ok: true });
  const secure = process.env.NODE_ENV === 'production';
  res.cookies.set('access_token', newAccessToken, {
    httpOnly: true, secure, sameSite: 'lax', maxAge: 60 * 15, path: '/',
  });
  res.cookies.set('refresh_token', newRefreshToken, {
    httpOnly: true, secure, sameSite: 'lax', expires: expiresAt, path: '/api/auth/refresh',
  });
  return res;
}
