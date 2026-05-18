import bcrypt from 'bcryptjs';

export { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken, REFRESH_TOKEN_TTL_DAYS } from './jwt';

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}
