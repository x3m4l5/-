/**
 * MySQL 连接池配置
 * 使用 mysql2 驱动连接云托管 MySQL
 */

import * as mysql from 'mysql2/promise';

let pool: mysql.Pool | null = null;

export function getPool(): mysql.Pool {
  if (!pool) {
    const host = process.env.MYSQL_ADDRESS?.split(':')[0] || 'localhost';
    const port = parseInt(process.env.MYSQL_ADDRESS?.split(':')[1] || '3306', 10);
    
    pool = mysql.createPool({
      host,
      port,
      user: process.env.MYSQL_USERNAME || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'payment_db',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
