/**
 * 用户权益持久化存储
 * 替代内存 Map，使用 MySQL 存储
 */

import { getPool } from './mysql';

export interface UserBenefits {
  openid: string;
  singleCount: number;      // 单次解读剩余次数
  monthlyExpireAt: number;  // 包月会员到期时间戳（毫秒）
  yearlyExpireAt: number;   // 包年会员到期时间戳（毫秒）
  updatedAt: number;        // 最后更新时间戳
}

/**
 * 查询用户权益
 */
export async function getUserBenefits(openid: string): Promise<UserBenefits | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM user_benefits WHERE openid = ?',
    [openid]
  );
  
  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0] as any;
    return {
      openid: row.openid,
      singleCount: row.single_count,
      monthlyExpireAt: row.monthly_expire_at,
      yearlyExpireAt: row.yearly_expire_at,
      updatedAt: row.updated_at,
    };
  }
  return null;
}

/**
 * 保存/更新用户权益
 */
export async function saveUserBenefits(benefits: UserBenefits): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO user_benefits (openid, single_count, monthly_expire_at, yearly_expire_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       single_count = VALUES(single_count),
       monthly_expire_at = VALUES(monthly_expire_at),
       yearly_expire_at = VALUES(yearly_expire_at),
       updated_at = VALUES(updated_at)`,
    [
      benefits.openid,
      benefits.singleCount,
      benefits.monthlyExpireAt,
      benefits.yearlyExpireAt,
      benefits.updatedAt,
    ]
  );
}

/**
 * 查询用户会员状态（用于回看判定）
 * 返回 membershipType + expireAt + isActive
 */
export async function getMembershipStatus(openid: string): Promise<{
  membershipType: string | null;
  expireAt: number | null;
  isActive: boolean;
}> {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT membership_type, membership_expire_at 
     FROM user_benefits 
     WHERE openid = ? AND membership_type IN ('monthly', 'yearly') AND membership_expire_at > NOW()`,
    [openid]
  );
  
  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0] as any;
    const expireAt = new Date(row.membership_expire_at).getTime();
    return {
      membershipType: row.membership_type,
      expireAt,
      isActive: expireAt > Date.now(),
    };
  }
  
  return {
    membershipType: null,
    expireAt: null,
    isActive: false,
  };
}

/**
 * 撤销会员权益（包月/包年退款）
 * 只清会员字段，不动 single_count
 */
export async function revokeMembership(openid: string, reason: string): Promise<boolean> {
  const pool = getPool();
  
  const [result] = await pool.execute(
    `UPDATE user_benefits 
     SET membership_type = NULL, 
         membership_expire_at = NULL,
         updated_at = NOW()
     WHERE openid = ? AND membership_type IS NOT NULL`,
    [openid]
  );
  
  const affectedRows = (result as any).affectedRows;
  
  if (affectedRows > 0) {
    console.log(`[AUDIT] revokeMembership: openid=${openid}, reason=${reason}, time=${new Date().toISOString()}`);
    return true;
  }
  return false;
}

/**
 * 撤销单码权益（单码退款）
 * 只减 single_count，不动会员字段
 * 同时标记 history_records 中对应记录为已退款
 */
export async function revokeSingleCount(openid: string, contentRef: string, reason: string): Promise<boolean> {
  const pool = getPool();
  
  // 1. 扣减 single_count（最小为0）
  const [countResult] = await pool.execute(
    `UPDATE user_benefits 
     SET single_count = GREATEST(single_count - 1, 0),
         updated_at = NOW()
     WHERE openid = ? AND single_count > 0`,
    [openid]
  );
  
  // 2. 标记 history_records 中对应记录为已退款
  await pool.execute(
    `UPDATE history_records 
     SET is_paid = 0, is_refunded = 1, updated_at = NOW()
     WHERE _openid = ? AND content_ref = ? AND paid_tier = 'single'`,
    [openid, contentRef]
  );
  
  const affectedRows = (countResult as any).affectedRows;
  
  if (affectedRows > 0) {
    console.log(`[AUDIT] revokeSingleCount: openid=${openid}, contentRef=${contentRef}, reason=${reason}, time=${new Date().toISOString()}`);
    return true;
  }
  return false;
}

/**
 * 原子扣减单次解读次数
 * 使用事务 + SELECT FOR UPDATE 保证并发安全
 */
export async function consumeSingle(openid: string): Promise<boolean> {
  const pool = getPool();
  const conn = await pool.getConnection();
  
  try {
    await conn.beginTransaction();
    
    // 锁定行
    const [rows] = await conn.execute(
      'SELECT * FROM user_benefits WHERE openid = ? FOR UPDATE',
      [openid]
    );
    
    if (!Array.isArray(rows) || rows.length === 0) {
      await conn.rollback();
      return false;
    }
    
    const row = rows[0] as any;
    if (row.single_count <= 0) {
      await conn.rollback();
      return false;
    }
    
    // 扣减
    await conn.execute(
      'UPDATE user_benefits SET single_count = single_count - 1, updated_at = ? WHERE openid = ?',
      [Date.now(), openid]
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
