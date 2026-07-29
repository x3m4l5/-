-- 付费知识库集成 · 后端持久化建表脚本（云托管 MySQL）
-- 在云托管 MySQL 执行；连接由 db/mysql.ts 读取以下环境变量（名称兼容两种写法）：
--   MYSQL_ADDRESS（可填 "host" 或 "host:port"）
--   MYSQL_USERNAME 或 MYSQL_USER（二选一即可）
--   MYSQL_PORT（仅当 MYSQL_ADDRESS 不含端口时需要）
--   MYSQL_PASSWORD / MYSQL_DATABASE
-- 注意：项目已装 pg（PostgreSQL 驱动）与云托管 MySQL 不匹配，需 npm i mysql2 后使用本脚本
CREATE TABLE IF NOT EXISTS user_benefits (
  id                   BIGINT PRIMARY KEY AUTO_INCREMENT,
  openid               VARCHAR(64)  NOT NULL,
  membership_type      VARCHAR(16)  DEFAULT NULL,
  membership_expire_at DATETIME     DEFAULT NULL,
  interpretation_count INT          NOT NULL DEFAULT 0,
  updated_at           DATETIME     NOT NULL,
  UNIQUE KEY uk_openid (openid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS orders (
  id             BIGINT PRIMARY KEY AUTO_INCREMENT,
  out_trade_no   VARCHAR(64)  NOT NULL,
  openid         VARCHAR(64)  NOT NULL,
  product_type   VARCHAR(16)  NOT NULL,
  status         VARCHAR(16)  NOT NULL DEFAULT 'pending',
  paid_at        DATETIME     DEFAULT NULL,
  transaction_id VARCHAR(64)  DEFAULT NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_out_trade_no (out_trade_no),
  KEY idx_openid (openid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
