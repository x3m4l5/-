-- 付费知识库集成 · 后端持久化建表脚本（云托管 MySQL）
-- 在云托管 MySQL 执行；连接由 db/mysql.ts 读取以下环境变量（名称兼容两种写法）：
--   MYSQL_ADDRESS（可填 "host" 或 "host:port"）
--   MYSQL_USERNAME 或 MYSQL_USER（二选一即可）
--   MYSQL_PORT（仅当 MYSQL_ADDRESS 不含端口时需要）
--   MYSQL_PASSWORD / MYSQL_DATABASE
-- 注意：项目已装 pg（PostgreSQL 驱动）与云托管 MySQL 不匹配，需 npm i mysql2 后使用本脚本

-- ============ 账号表（专属ID 登录体系）============
CREATE TABLE IF NOT EXISTS users (
  id            BIGINT PRIMARY KEY AUTO_INCREMENT,
  login_id      VARCHAR(32)  NOT NULL,        -- 专属ID，如 WY7K2M9Q4
  password_hash VARCHAR(255) NOT NULL,        -- scrypt$<salt>:<hash>
  display_name  VARCHAR(64)  DEFAULT NULL,
  created_at    BIGINT       NOT NULL,
  UNIQUE KEY uk_login_id (login_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============ 用户权益表（身份列 openid -> user_id）============
CREATE TABLE IF NOT EXISTS user_benefits (
  id                      BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id                 VARCHAR(64)  NOT NULL,
  single_count            INT          NOT NULL DEFAULT 0,  -- 单码解读次数
  monthly_expire_at       BIGINT       NOT NULL DEFAULT 0,  -- 包月会员到期时间戳
  yearly_expire_at        BIGINT       NOT NULL DEFAULT 0,  -- 包年会员到期时间戳
  is_refunded             TINYINT(1)   NOT NULL DEFAULT 0,  -- 是否已退款（审计用）
  updated_at              BIGINT       NOT NULL,
  UNIQUE KEY uk_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============ 配置表（内部密码等）============
CREATE TABLE IF NOT EXISTS config (
  k VARCHAR(64) PRIMARY KEY,
  v TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 初始化内部密码（首次执行时写入）
INSERT INTO config (k, v) VALUES ('internal_pwd', 'wenying2026')
ON DUPLICATE KEY UPDATE v = v;

-- ============ 订单表（身份列 openid -> user_id）============
CREATE TABLE IF NOT EXISTS orders (
  id              BIGINT PRIMARY KEY AUTO_INCREMENT,
  order_id        VARCHAR(64)  NOT NULL,        -- 商户订单号
  user_id         VARCHAR(64)  NOT NULL,
  product_type    VARCHAR(16)  NOT NULL,       -- single/monthly/yearly
  amount          INT          NOT NULL,       -- 金额（分）
  status          VARCHAR(16)  NOT NULL DEFAULT 'pending',  -- pending/paid/refunded
  content_ref     VARCHAR(16)  DEFAULT NULL,   -- 联合码（单码订单）
  paid_at         BIGINT       DEFAULT NULL,   -- 支付时间戳
  wx_transaction_id VARCHAR(64) DEFAULT NULL,  -- 微信支付交易号
  refund_reason   VARCHAR(255) DEFAULT NULL,   -- 退款原因
  refunded_at     BIGINT       DEFAULT NULL,   -- 退款时间戳
  created_at      BIGINT       NOT NULL,
  UNIQUE KEY uk_order_id (order_id),
  KEY idx_user_id (user_id),
  KEY idx_content_ref (user_id, content_ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============ 已有库迁移（openid -> user_id）============
-- 若 user_benefits / orders 已存在且列为 openid，执行以下 ALTER（新库可忽略）：
-- ALTER TABLE user_benefits CHANGE openid user_id VARCHAR(64) NOT NULL;
-- ALTER TABLE orders CHANGE openid user_id VARCHAR(64) NOT NULL;
-- （旧 openid 值可直接作为 user_id 沿用，无需改业务数据）
