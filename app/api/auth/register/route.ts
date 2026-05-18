import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { hashPassword, signAccessToken, signRefreshToken, REFRESH_TOKEN_TTL_DAYS } from '@/lib/auth';
import { createHash } from 'crypto';

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();

  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
  }

  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
  }

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
  if (existing.rows.length > 0) {
    return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const { rows } = await pool.query(
    'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email',
    [email.toLowerCase(), passwordHash],
  );
  const user = rows[0] as { id: string; email: string };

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

  const res = NextResponse.json({ user: { id: user.id, email: user.email } }, { status: 201 });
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
