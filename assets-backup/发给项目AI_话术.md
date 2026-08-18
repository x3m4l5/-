# 发给项目AI · H5 安全改造覆盖包（话术）

> 本包由 WorkBuddy 本地写好代码，你（扣子项目AI）**只负责按原路径覆盖**，严禁自行写代码、重构、增删其他文件。
> 本文件内的「WorkBuddy 指令」段请原样转发给项目AI；备注段是 WB 内部说明，勿转发冒充。

---

## ⚠️ 第一步：可行性闸门（必须先在对话里回这四项，WB 签字才动手）

覆盖动作也走闸门，请逐项回复：

1. **可行性**：能否把这 11 个文件按清单原路径原样覆盖到扣子项目 `projects/` 下？有无文件名/目录冲突？
2. **隐患**：原样覆盖会不会影响 `projects/` 下其他未改动文件或编译？特别是 `main.ts`/`app.module.ts`/`network.ts`/`app.tsx` 这些被改写文件，是否与你仓库当前版本存在冲突（如别人已改过）？
3. **做法**：逐文件覆盖（不要合并、不要"智能改写"），覆盖后跑 `pnpm build:server` 与 `pnpm build:h5`（或你们对应构建命令）确认编译通过。
4. **改动量**：纯覆盖，代码改动量 = 0（WB 已写好）；若发现必须改其他文件才能编译，先停，报 WB 审批，严禁自作主张。

**红线（违反即叫停）**：
- 只覆盖下面清单列出的 11 个文件，**严禁改 / 建其他任何文件**。
- 严禁把完整 `paid-knowledge.json`（含 fullText）引入 H5 公开构建——safe 桥（`paid-knowledge-data.ts` + `paid-knowledge.safe.json`）已在你仓库，守住即可。
- 严禁改动 `pages/` 任何文案（UI 已合规中性化，WB 已核查）。
- 超出清单范围一律先报批，WB 签字才动。

---

## WorkBuddy 指令（转发段 · 项目AI 执行）

### 一、覆盖清单（哪个文件覆盖到哪里）
你仓库根目录下有 `projects/`。把下面「本包文件」覆盖到「覆盖到（你仓库内相对路径）」：

后端（覆盖到 `projects/server/src/`）：
1. `auth/jwt.util.ts` ← 本包 `projects/server/src/auth/jwt.util.ts`（新增）
2. `auth/identity.decorator.ts` ← 本包同名（新增，含 resolveUserKey 辅助）
3. `auth/auth.controller.ts` ← 本包同名（新增）
4. `auth/auth.module.ts` ← 本包同名（新增）
5. `main.ts` ← 本包 `projects/server/src/main.ts`（改写：CORS 白名单 + 安全响应头）
6. `app.module.ts` ← 本包 `projects/server/src/app.module.ts`（改写：注册 AuthModule）
7. `payment/payment.controller.ts` ← 本包同名（改写：全部身份改 @Identity()，refund 加 x-admin-token RBAC）
8. `payment/interpretation.controller.ts` ← 本包同名（改写：consume 身份改 @Identity()）

前端（覆盖到 `projects/src/`）：
9. `utils/h5-auth.ts` ← 本包 `projects/src/utils/h5-auth.ts`（新增）
10. `network.ts` ← 本包 `projects/src/network.ts`（改写：WEB 环境自动注入 Authorization: Bearer）
11. `app.tsx` ← 本包 `projects/src/app.tsx`（改写：H5 启动即 ensureJwt()）

### 二、覆盖后验证（编译必须通过）
- 后端：`pnpm build:server`（或你们对应命令），确认无 TS 编译错误。
- 前端：`pnpm build:h5`，确认 safe 构建产物 `dist-h5` 生成且体积合理（不应包含完整 fullText）。
- 不部署、不删任何文件、不提交 git（除非 WB 另外指示）。

### 三、部署前置（提醒用户，非你操作）
后端重新部署时，云托管控制台需填 3 个环境变量：
- `JWT_SECRET`：JWT 签发密钥，随机长串。
- `ADMIN_API_TOKENS`：退款接口令牌，随机长串，**逗号分隔可配多个**。
- `CORS_ALLOWED_ORIGINS`：H5 域名白名单，逗号分隔。

### 四、守住不动
- safe 零知识桥：`paid-knowledge-data.ts` + `paid-knowledge.safe.json`（已在你仓库，勿动）。
- `pages/` 文案（已中性化合规，勿动）。

### 五、验收点（覆盖+构建通过后反馈）
- H5 页面网络请求带 `Authorization: Bearer <JWT>` 头。
- `/api/auth/h5-login` 用 deviceId 能换到 token。
- 有会员/额度时 `/api/interpretation/consume` 返回 200 + fullText；未登录（无 token）返回 401（不再泄露）。
- `/api/payment/refund` 不带正确 `x-admin-token` 返回 403。

回完第一步四项 + 跑完构建，把结果报 WB。
