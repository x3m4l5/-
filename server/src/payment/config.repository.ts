/**
 * 配置表持久化存储
 * 用于存储内部密码等配置项
 */

import { getPool } from './mysql';

/**
 * 查询配置值
 */
export async function getConfig(key: string): Promise<string | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT v FROM config WHERE k = ?',
    [key]
  );
  
  if (Array.isArray(rows) && rows.length > 0) {
    return (rows[0] as any).v;
  }
  return null;
}

/**
 * 设置配置值（用于初始化）
 */
export async function setConfig(key: string, value: string): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO config (k, v) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE v = VALUES(v)`,
    [key, value]
  );
}
