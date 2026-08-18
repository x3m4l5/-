import { getPool } from '../payment/mysql';
import * as crypto from 'crypto';

/**
 * 账号表持久化（专属ID 登录体系）
 * 密码使用 scrypt 加盐哈希，绝不明文存储。
 */

export interface UserRow {
  id: number;
  login_id: string; // 专属ID，如 WY7K2M9Q4
  password_hash: string; // scrypt$<salt>:<hash>
  display_name: string | null;
  created_at: number;
}

// 去除易混淆字符（0/O/1/I/L）的字母数字表
const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function genLoginId(): string {
  let s = 'WY';
  for (let i = 0; i < 8; i++) {
    s += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)];
  }
  return s;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, rest] = stored.split('$');
  if (scheme !== 'scrypt') return false;
  const [salt, hash] = rest.split(':');
  if (!salt || !hash) return false;
  const calc = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(calc, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createUser(
  password: string,
  displayName: string | null
): Promise<{ id: number; loginId: string }> {
  const pool = getPool();
  const hash = hashPassword(password);
  // 专属ID 撞库重试
  for (let attempt = 0; attempt < 6; attempt++) {
    const loginId = genLoginId();
    try {
      const [result] = await pool.execute(
        'INSERT INTO users (login_id, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)',
        [loginId, hash, displayName, Date.now()]
      );
      return { id: (result as any).insertId, loginId };
    } catch (e: any) {
      if (e && e.code === 'ER_DUP_ENTRY') continue;
      throw e;
    }
  }
  throw new Error('生成专属ID失败，请重试');
}

export async function findByLoginId(loginId: string): Promise<UserRow | null> {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT * FROM users WHERE login_id = ?', [loginId]);
  if (Array.isArray(rows) && rows.length > 0) return rows[0] as UserRow;
  return null;
}

export async function findById(id: number): Promise<UserRow | null> {
  const pool = getPool();
  const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
  if (Array.isArray(rows) && rows.length > 0) return rows[0] as UserRow;
  return null;
}
