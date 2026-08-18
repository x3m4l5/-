/**
 * 订单持久化存储
 * 替代内存 Map，使用 MySQL 存储
 * 身份列统一为 user_id（专属ID 登录体系）
 */

import { getPool } from './mysql';

export interface Order {
  orderId: string;
  userId: string;
  productType: string;
  amount: number;
  status: string;
  createdAt: number;
  paidAt?: number;
  wxTransactionId?: string;
  contentRef?: string; // 单码订单的联合码
}

/**
 * 查询订单
 */
export async function getOrder(orderId: string): Promise<Order | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM orders WHERE order_id = ?',
    [orderId]
  );
  
  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0] as any;
    return {
      orderId: row.order_id,
      userId: row.user_id,
      productType: row.product_type,
      amount: row.amount,
      status: row.status,
      createdAt: row.created_at,
      paidAt: row.paid_at || undefined,
      wxTransactionId: row.wx_transaction_id || undefined,
      contentRef: row.content_ref || undefined,
    };
  }
  return null;
}

/**
 * 保存订单
 */
export async function saveOrder(order: Order): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO orders (order_id, user_id, product_type, amount, status, created_at, paid_at, wx_transaction_id, content_ref)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       status = VALUES(status),
       paid_at = VALUES(paid_at),
       wx_transaction_id = VALUES(wx_transaction_id)`,
    [
      order.orderId,
      order.userId,
      order.productType,
      order.amount,
      order.status,
      order.createdAt,
      order.paidAt || null,
      order.wxTransactionId || null,
      order.contentRef || null,
    ]
  );
}

/**
 * 幂等标记已支付
 * 使用事务 + SELECT FOR UPDATE 保证并发安全
 * 返回 true 表示首次标记成功，false 表示已处理过
 */
export async function markPaid(
  orderId: string,
  wxTransactionId: string
): Promise<boolean> {
  const pool = getPool();
  const conn = await pool.getConnection();
  
  try {
    await conn.beginTransaction();
    
    // 锁定行
    const [rows] = await conn.execute(
      'SELECT * FROM orders WHERE order_id = ? FOR UPDATE',
      [orderId]
    );
    
    if (!Array.isArray(rows) || rows.length === 0) {
      await conn.rollback();
      return false;
    }
    
    const row = rows[0] as any;
    if (row.status === 'paid') {
      await conn.rollback();
      return false; // 已处理过
    }
    
    // 标记已支付
    await conn.execute(
      `UPDATE orders SET status = 'paid', paid_at = ?, wx_transaction_id = ? WHERE order_id = ?`,
      [Date.now(), wxTransactionId, orderId]
    );
    
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 查询用户的所有订单
 */
export async function getOrdersByUserId(userId: string): Promise<Order[]> {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
    [userId]
  );
  
  return (rows as any[]).map(row => ({
    orderId: row.order_id,
    userId: row.user_id,
    productType: row.product_type,
    amount: row.amount,
    status: row.status,
    createdAt: row.created_at,
    paidAt: row.paid_at || undefined,
    wxTransactionId: row.wx_transaction_id || undefined,
    contentRef: row.content_ref || undefined,
  }));
}

/**
 * 标记订单为已退款
 */
export async function markRefunded(userId: string, orderId: string, reason: string): Promise<boolean> {
  const pool = getPool();
  const [result] = await pool.execute(
    `UPDATE orders SET status = 'refunded', refund_reason = ?, refunded_at = ? 
     WHERE user_id = ? AND order_id = ? AND status = 'paid'`,
    [reason, Date.now(), userId, orderId]
  );
  return (result as any).affectedRows > 0;
}

/**
 * 检查指定 user_id + contentRef 的订单是否已退款
 */
export async function isContentRefRefunded(userId: string, contentRef: string): Promise<boolean> {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT status FROM orders WHERE user_id = ? AND content_ref = ? AND status = 'refunded' LIMIT 1`,
    [userId, contentRef]
  );
  
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * 检查指定 user_id + contentRef 是否已购买（单码订单且已支付）
 * 用于 H5 外部站付费内容解锁判定（替代小程序云开发 history_records）
 */
export async function hasPurchased(userId: string, contentRef: string): Promise<boolean> {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT status FROM orders WHERE user_id = ? AND content_ref = ? AND status = 'paid' LIMIT 1`,
    [userId, contentRef]
  );
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * 按 order_id 查询订单（退款专用，防越权查他人订单）
 * 管理后台退款只传 orderId，由后端解析出 user_id
 */
export async function getOrderByOrderId(orderId: string): Promise<Order | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM orders WHERE order_id = ?',
    [orderId]
  );

  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0] as any;
    return {
      orderId: row.order_id,
      userId: row.user_id,
      productType: row.product_type,
      amount: row.amount,
      status: row.status,
      createdAt: row.created_at,
      paidAt: row.paid_at || undefined,
      wxTransactionId: row.wx_transaction_id || undefined,
      contentRef: row.content_ref || undefined,
    };
  }
  return null;
}
