/**
 * 用户权益持久化存储
 * 替代内存 Map，使用 MySQL 存储
 * 身份列统一为 user_id（专属ID 登录体系）
 */

import { getPool } from './mysql';

export interface UserBenefits {
  userId: string;
  singleCount: number;      // 单次解读剩余次数
  monthlyExpireAt: number;  // 包月会员到期时间戳（毫秒）
  yearlyExpireAt: number;   // 包年会员到期时间戳（毫秒）
  updatedAt: number;        // 最后更新时间戳
}

/**
 * 查询用户权益
 */
export async function getUserBenefits(userId: string): Promise<UserBenefits | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT * FROM user_benefits WHERE user_id = ?',
    [userId]
  );
  
  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0] as any;
    return {
      userId: row.user_id,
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
    `INSERT INTO user_benefits (user_id, single_count, monthly_expire_at, yearly_expire_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       single_count = VALUES(single_count),
       monthly_expire_at = VALUES(monthly_expire_at),
       yearly_expire_at = VALUES(yearly_expire_at),
       updated_at = VALUES(updated_at)`,
    [
      benefits.userId,
      benefits.singleCount,
      benefits.monthlyExpireAt,
      benefits.yearlyExpireAt,
      benefits.updatedAt,
    ]
  );
}

/**
 * 查询用户会员状态（用于回看判定）
 * 返回 membershipType + expireAt + isActive + singleQuota（额度钱包模式）
 */
export async function getMembershipStatus(userId: string): Promise<{
  membershipType: string | null;
  expireAt: number | null;
  isActive: boolean;
  singleQuota: number;
  singleRemain: number; // 兼容旧字段名
}> {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT monthly_expire_at, yearly_expire_at, single_count 
     FROM user_benefits 
     WHERE user_id = ?`,
    [userId]
  );
  
  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0] as any;
    const now = Date.now();
    // 优先判包年，再判包月（与 grantUserBenefits 的写入逻辑一致）
    if (row.yearly_expire_at > now) {
      return { membershipType: 'yearly', expireAt: row.yearly_expire_at, isActive: true, singleQuota: row.single_count || 0, singleRemain: row.single_count || 0 };
    }
    if (row.monthly_expire_at > now) {
      return { membershipType: 'monthly', expireAt: row.monthly_expire_at, isActive: true, singleQuota: row.single_count || 0, singleRemain: row.single_count || 0 };
    }
    return { membershipType: null, expireAt: null, isActive: false, singleQuota: row.single_count || 0, singleRemain: row.single_count || 0 };
  }
  
  return {
    membershipType: null,
    expireAt: null,
    isActive: false,
    singleQuota: 0,
    singleRemain: 0,
  };
}

/**
 * 撤销会员权益（包月/包年退款）
 * 只清会员字段，不动 single_count
 */
export async function revokeMembership(userId: string, reason: string): Promise<boolean> {
  const pool = getPool();
  
  // 会员退款：清 monthly/yearly 到期时间（与 schema 列对齐；不再用已删除的 membership_type 列）
  const [result] = await pool.execute(
    `UPDATE user_benefits 
     SET monthly_expire_at = 0, 
         yearly_expire_at = 0,
         updated_at = ?
     WHERE user_id = ? AND (monthly_expire_at > 0 OR yearly_expire_at > 0)`,
    [Date.now(), userId]
  );
  
  const affectedRows = (result as any).affectedRows;
  
  if (affectedRows > 0) {
    console.log(`[AUDIT] revokeMembership: user_id=${userId}, reason=${reason}, time=${new Date().toISOString()}`);
    return true;
  }
  return false;
}

/**
 * 撤销单码权益（单码退款）
 * 只减 single_count，不动会员字段
 * 注意：history_records 在云开发文档库，前端直连，后端无法直接 UPDATE
 * 退款状态以后端 orders 表 status='refunded' 为准
 */
export async function revokeSingleCount(userId: string, contentRef: string, reason: string): Promise<boolean> {
  const pool = getPool();
  
  // 扣减 single_count（最小为0）
  const [countResult] = await pool.execute(
    `UPDATE user_benefits 
     SET single_count = GREATEST(single_count - 1, 0),
         updated_at = ?
     WHERE user_id = ? AND single_count > 0`,
    [Date.now(), userId]
  );
  
  const affectedRows = (countResult as any).affectedRows;
  
  if (affectedRows > 0) {
    console.log(`[AUDIT] revokeSingleCount: user_id=${userId}, contentRef=${contentRef}, reason=${reason}, time=${new Date().toISOString()}`);
    return true;
  }
  return false;
}

/**
 * 原子扣减单次解读次数
 * 使用事务 + SELECT FOR UPDATE 保证并发安全
 */
export async function consumeSingle(userId: string): Promise<boolean> {
  const pool = getPool();
  const conn = await pool.getConnection();
  
  try {
    await conn.beginTransaction();
    
    // 锁定行
    const [rows] = await conn.execute(
      'SELECT * FROM user_benefits WHERE user_id = ? FOR UPDATE',
      [userId]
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
      'UPDATE user_benefits SET single_count = single_count - 1, updated_at = ? WHERE user_id = ?',
      [Date.now(), userId]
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
