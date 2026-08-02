// 使用 require 避免 ES module 导入问题
// eslint-disable-next-line @typescript-eslint/no-var-requires
const mysql = require('mysql2/promise');
let pool: any = null;

export function getPool(): any {
  if (!pool) {
    // 用户名：兼容 MYSQL_USERNAME（项目AI实际读取）与 MYSQL_USER（早期brief稿）两种命名
    const user = process.env.MYSQL_USERNAME || process.env.MYSQL_USER || 'root'
    // 地址：兼容 MYSQL_ADDRESS 为 "host" 或 "host:port"；单独 MYSQL_PORT 仍可覆盖
    const address = process.env.MYSQL_ADDRESS || 'localhost'
    let host = address
    let port = Number(process.env.MYSQL_PORT) || 3306
    if (address.includes(':')) {
      const [h, p] = address.split(':')
      host = h
      if (p) port = Number(p) || port
    }
    pool = mysql.createPool({
      host,
      port,
      user,
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'wenying',
      waitForConnections: true,
      connectionLimit: 10,
    })
  }
  return pool
}

// 关闭连接池
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end()
    pool = null
  }
}
