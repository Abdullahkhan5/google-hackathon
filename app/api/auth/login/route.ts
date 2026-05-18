import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyPassword, signAccessToken, signRefreshToken, REFRESH_TOKEN_TTL_DAYS } from '@/lib/auth';
import { createHash } from 'crypto';

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();

  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
  }

  const { rows } = await pool.query(
    'SELECT id, email, password_hash FROM users WHERE email = $1',
    [email.toLowerCase()],
  );

  const user = rows[0] as { id: string; email: string; password_hash: string } | undefined;

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(user.id),
    signRefreshToken(user.id),
  ]);

  const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  await pool.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [user.id, tokenHash, expiresAt],
  );

  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  setTokenCookies(res, accessToken, refreshToken, expiresAt);
  return res;
}

function setTokenCookies(res: NextResponse, accessToken: string, refreshToken: string, refreshExpires: Date) {
  const secure = process.env.NODE_ENV === 'production';
  res.cookies.set('access_token', accessToken, {
    httpOnly: true, secure, sameSite: 'lax', maxAge: 60 * 15, path: '/',
  });
  res.cookies.set('refresh_token', refreshToken, {
    httpOnly: true, secure, sameSite: 'lax', expires: refreshExpires, path: '/api/auth/refresh',
  });
}
