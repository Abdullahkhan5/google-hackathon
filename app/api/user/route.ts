import { NextRequest, NextResponse } from 'next/server';
import { getUserId, unauthorized } from '@/lib/get-user';
import pool from '@/lib/db';

// GET /api/user/me
export async function GET(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) return unauthorized();

  const result = await pool.query(
    'SELECT id, email, phone_number, phone_verified FROM users WHERE id = $1',
    [userId]
  );

  if (result.rows.length === 0) return unauthorized();

  return NextResponse.json(result.rows[0]);
}

// POST /api/user/phone
export async function POST(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) return unauthorized();

  const { phone_number } = await req.json() as { phone_number?: string };

  if (!phone_number || !/^\+\d{7,15}$/.test(phone_number)) {
    return NextResponse.json(
      { error: 'phone_number must be in E.164 format (e.g. +923329860704)' },
      { status: 400 }
    );
  }

  await pool.query(
    'UPDATE users SET phone_number = $1 WHERE id = $2',
    [phone_number, userId]
  );

  return NextResponse.json({ success: true });
}
