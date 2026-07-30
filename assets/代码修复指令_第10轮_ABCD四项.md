# 代码修复指令（第10轮 · 一手源码复核结论）

> 由 WorkBuddy 直接读取你导出的真实源码（非中转片段）得出。此前基于中转片段的"PASS"结论已作废。请逐条修改，改完把要点回传 WorkBuddy 做第10轮复核。

## 背景
此前 9 轮审核基于【小码】转【项目AI】贴回的中转片段，结论为"退款锁主线 + 优化项 O1/O2/O3 + 会员 MySQL 化 全 PASS"。本次直接读扣子导出包一手源码，推翻了部分结论。以下为真实必改项。

---

## 【严重·部署即崩 A】user_benefits 字段模型自相矛盾

- **事实**：`schema.sql` 建的列是 `membership_type` + `membership_expire_at`；但 `saveUserBenefits` / `getUserBenefits` / `grantUserBenefits` / `hasActiveMembership`（payment.service.ts）写和读的全是 `monthly_expire_at` + `yearly_expire_at`。两套列互不共存。
- **后果**：① 发权益时 INSERT 报 `Unknown column 'monthly_expire_at'` 直接失败；② 即使改通，`getMembershipStatus`（读 membership_*）永远查不到 grant 写入的会员 → 会员功能整体失效。
- **修复（采用 monthly/yearly 模型，改动最小）**：
  1. `schema.sql` 把 `membership_type VARCHAR(16)` 和 `membership_expire_at DATETIME` 两行，替换为 `monthly_expire_at BIGINT NOT NULL DEFAULT 0`（存毫秒时间戳）和 `yearly_expire_at BIGINT NOT NULL DEFAULT 0`；`is_refunded` 列可保留作死列或删，不影响。
  2. `getMembershipStatus` 改写为：`WHERE openid=? AND (monthly_expire_at > ? OR yearly_expire_at > ?)`，传入 `Date.now()`；返回 `isActive` 与 `expireAt`（取两者中较大且 > now 者）；`membershipType` 按哪个未过期返回 `'monthly'`/`'yearly'`。
  3. `revokeMembership` 改写为：`SET monthly_expire_at=0, yearly_expire_at=0, updated_at=NOW() WHERE openid=? AND (monthly_expire_at>0 OR yearly_expire_at>0)`。
- **目标**：grant 写、status 读、revoke 清，三者必须用同一套列（monthly/yearly）。

---

## 【严重·部署即崩 B】退款流程坏掉，方案B退款锁是死代码

- **事实1**：`refundOrder`（payment.service.ts:264）调用 `ordersRepo.getOrderByOrderId(openid, orderId)`，但 `orders.repository.ts` 根本没有这个函数（只有 `getOrder(orderId)`）→ 运行时直接抛 `getOrderByOrderId is not a function`，退款接口必崩。
- **事实2**：`refundOrder` 全程没有把 `orders.status` 置为 `'refunded'`；`isContentRefRefunded` 查的正是 `status='refunded'`。所以前端回看锁永远返回"未退款" → 方案B退款锁名存实亡。
- **修复**：
  1. `orders.repository.ts` 新增 `getOrderByOrderId(openid, orderId)`：`SELECT * FROM orders WHERE openid=? AND order_id=?`。
  2. `orders.repository.ts` 新增 `markRefunded(orderId)`：`UPDATE orders SET status='refunded' WHERE order_id=? AND status='paid'`（返回是否成功）。
  3. `refundOrder`（service）在撤销权益之后，无论 revoked 与否，都调用 `await ordersRepo.markRefunded(orderId)`（退款单必须标记，锁才生效）；同时保留 `getOrderByOrderId` 调用（参数已匹配）。
  4. 顺带：`OrderStatus` 枚举补一个 `REFUNDED = 'refunded'` 便于语义（可选）。

---

## 【高危·安全 C】微信支付回调未验签

- **事实**：`verifyNotifySign`（payment.service.ts:467）直接 `return true`（有 TODO 注释），即支付成功回调不验签。任何人能伪造通知 → 免费开通会员/权益。
- **修复**：上线前必须实现真实验签——用微信平台证书公钥验 `wechatpay-signature`（SHA256-RSA），并按官方流程拉取/缓存平台证书（`/v3/certificates`）。开发期可暂用 `X-WX-OPENID` 网关来源做弱信任，但正式上线前必须真验签，否则是资金/权益漏洞。**请明确回传：是先实现真验签，还是先仅依赖网关。**

---

## 【高危·安全 D】源码硬编码真实凭证

- **事实**：`WECHAT_PAY_CONFIG`（payment.service.ts:11-15）把商户号、APPID、证书序列号、APIv3密钥、回调URL 都写了真实兜底值（含 APIv3 密钥 `dongguan9325729wenyinggongzuoshi`）。导出包已含这些值，一旦泄露 = 商户密钥泄露。
- **修复**：① 移除所有硬编码兜底值，只保留 `process.env.*` 读取（缺则启动报错，倒逼正确配置）；② 建议去微信支付后台轮换 APIv3 密钥（因为旧密钥已出现在导出包里）。

---

## 【已确认 PASS、无需改（一手源码复核）】

- **monthlyPlan**：直接读 `src/utils/paid-knowledge.json`（真实81组文件），9组月度计划与源数据逐字一致 → 内容质量整改真正落地（之前第9轮中转核的结论被原件再次印证）。
- **O2**（create-order 用 `@Headers('x-wx-openid')` 取身份，服务端可信）→ 确认。
- **O3**（getMembershipStatus 不读 is_refunded）→ 确认（但 is_refunded 现因 A 项模型调整已无影响）。
- **5 个微信支付环境变量真实命名**：`WECHAT_MCHID` / `WECHAT_APPID` / `WECHAT_SERIAL_NO` / `WECHAT_API_V3_KEY` / `WECHAT_NOTIFY_URL`（部署控制台配这 5 个；注意源码有兜底值，见 D 项）。
- **部署依赖**：mysql2 已装、`certs/apiclient_key.pem` 私钥在包内 → 部署依赖 OK。

---

## 回传要求

改完 A、B、C、D 四项后，把：① 改动摘要 ② 是否实现真验签 ③ 是否建议轮换密钥，回传 WorkBuddy。WorkBuddy 会做第10轮复核。
