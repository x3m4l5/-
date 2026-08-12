/**
 * JWT 工具：基于 Node 内置 crypto HMAC-SHA256 实现，不引入第三方依赖。
 * 仅用于 H5 外部站的身份令牌签发/校验（小程序端仍走 X-WX-OPENID）。
 */
import * as crypto from 'crypto';

const ALG = 'sha256';

function getSecret(): string {
  return process.env.JWT_SECRET || 'dev-only-insecure-change-me';
}

export interface JwtPayload {
  sub: string; // 用户标识（H5 为 deviceId）
  typ?: string; // 'h5'
  iat?: number;
  exp?: number;
}

function b64url(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

/** 签发 JWT，expiresInSec 秒后过期 */
export function signJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>, expiresInSec: number): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body: JwtPayload = { ...payload, iat: now, exp: now + expiresInSec };
  const data = `${b64url(header)}.${b64url(body)}`;
  const sig = crypto.createHmac(ALG, getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

/** 校验 JWT，失败抛错；成功返回 payload */
export function verifyJwt(token: string): JwtPayload {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed token');
  const [h, b, sig] = parts;
  const expected = crypto.createHmac(ALG, getSecret()).update(`${h}.${b}`).digest('base64url');
  const a = Buffer.from(sig);
  const c = Buffer.from(expected);
  if (a.length !== c.length || !crypto.timingSafeEqual(a, c)) {
    throw new Error('bad signature');
  }
  const payload = JSON.parse(Buffer.from(b, 'base64url').toString('utf8')) as JwtPayload;
  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('token expired');
  }
  return payload;
}
