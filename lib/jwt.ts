import { SignJWT, jwtVerify } from 'jose';

const accessSecret  = () => new TextEncoder().encode(process.env.JWT_SECRET!);
const refreshSecret = () => new TextEncoder().encode(process.env.REFRESH_SECRET!);

export const REFRESH_TOKEN_TTL_DAYS = 7;

export async function signAccessToken(userId: string) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('15m')
    .setIssuedAt()
    .sign(accessSecret());
}

export async function signRefreshToken(userId: string) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(`${REFRESH_TOKEN_TTL_DAYS}d`)
    .setIssuedAt()
    .sign(refreshSecret());
}

export async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, accessSecret());
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, refreshSecret());
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
