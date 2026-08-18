import * as crypto from 'crypto';

/**
 * 极简 JWT（HS256），使用 Node 内置 crypto，零第三方依赖。
 * 密钥取自环境变量 JWT_SECRET（云托管已配置）。
 */

const SECRET = process.env.JWT_SECRET;

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function b64urlDecode(input: string): Buffer {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

export interface JwtPayload {
  sub: string; // 用户内部 id
  loginId: string; // 专属ID
  isAdmin?: boolean;
  iat?: number;
  exp?: number;
}

export function signJwt(payload: JwtPayload, expiresInSeconds = 60 * 60 * 24 * 30): string {
  if (!SECRET) throw new Error('JWT_SECRET not configured');
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSeconds };
  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(body))}`;
  const sig = crypto
    .createHmac('sha256', SECRET)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${data}.${sig}`;
}

export function verifyJwt(token: string): JwtPayload | null {
  if (!SECRET) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  const expected = crypto
    .createHmac('sha256', SECRET)
    .update(`${h}.${p}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  if (expected !== s) return null;
  try {
    const body = JSON.parse(b64urlDecode(p).toString('utf-8'));
    if (body.exp && body.exp < Math.floor(Date.now() / 1000)) return null;
    return body as JwtPayload;
  } catch {
    return null;
  }
}
