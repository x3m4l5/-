-- 付费知识库集成 · 后端持久化建表脚本（云托管 MySQL）
-- 在云托管 MySQL 执行；连接由 db/mysql.ts 读取以下环境变量（名称兼容两种写法）：
--   MYSQL_ADDRESS（可填 "host" 或 "host:port"）
--   MYSQL_USERNAME 或 MYSQL_USER（二选一即可）
--   MYSQL_PORT（仅当 MYSQL_ADDRESS 不含端口时需要）
--   MYSQL_PASSWORD / MYSQL_DATABASE
-- 注意：项目已装 pg（PostgreSQL 驱动）与云托管 MySQL 不匹配，需 npm i mysql2 后使用本脚本

-- 用户权益表
CREATE TABLE IF NOT EXISTS user_benefits (
  id                      BIGINT PRIMARY KEY AUTO_INCREMENT,
  openid                  VARCHAR(64)  NOT NULL,
  single_count            INT          NOT NULL DEFAULT 0,  -- 单码解读次数
  membership_type         VARCHAR(16)  DEFAULT NULL,        -- monthly/yearly
  membership_expire_at    DATETIME     DEFAULT NULL,        -- 会员到期时间
  is_refunded             TINYINT(1)   NOT NULL DEFAULT 0,  -- 是否已退款
  updated_at              DATETIME     NOT NULL,
  UNIQUE KEY uk_openid (openid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 订单表
CREATE TABLE IF NOT EXISTS orders (
  id              BIGINT PRIMARY KEY AUTO_INCREMENT,
  out_trade_no    VARCHAR(64)  NOT NULL,
  openid          VARCHAR(64)  NOT NULL,
  product_type    VARCHAR(16)  NOT NULL,       -- single/monthly/yearly
  amount          INT          NOT NULL,       -- 金额（分）
  status          VARCHAR(16)  NOT NULL DEFAULT 'pending',  -- pending/paid/refunded
  content_ref     VARCHAR(16)  DEFAULT NULL,   -- 联合码（单码订单）
  paid_at         DATETIME     DEFAULT NULL,
  transaction_id  VARCHAR(64)  DEFAULT NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_out_trade_no (out_trade_no),
  KEY idx_openid (openid),
  KEY idx_content_ref (openid, content_ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
