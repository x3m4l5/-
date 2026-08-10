# 稿Y · H5 外站改造指令（路B 已定 · 正式稿）

> 发送给：扣子（项目 AI）
> 日期：2026-08-10
> 背景：微信小程序被驳回（原因1：虚拟商品未走「小程序虚拟支付」；原因2：内容被判算命/算运势/付费取名）。
> 决策：路B 已定——**小程序保留已上线免费 v1 绝不重提审**；付费深度解读（81 组联合码）挪到**自有网站/H5** 收款。本稿即 H5 外站的生产改造指令。

---

## ⚠️ 分工铁律（务必先读，再动手）

- **你（扣子 / 项目 AI）只动【前端 H5】**：即 `projects/dist/` 的源码（Taro H5 构建）。支付模块重构、密码双轨、知识库前端侧——全是**你要改的代码**。
- **【后端】全部由用户自己实现，你碰不到也别碰**：`express-0t0n` 容器里的 NestJS 代码（下单接口、回调验签、`paid-knowledge` 接口、订单/用户/额度表等）**用户自己写、自己部署**。你**不要新增/修改任何后端文件**。
- 第 3 节不是"让你实现后端"，而是"告诉你后端会提供哪些接口、请求/响应长什么样"——你**只按契约在前端用 `fetch`/`axios` 调用**即可。联调时若字段名有出入，以用户给出的后端实际返回为准。

---

## 0.5 用户侧已完成的客观事实（项目 AI 须知，勿当空白项目从头问）

以下均为用户已确认/已做的客观状态，请据此开工：

1. **账号归属已确认**：小程序 AppID `wx59ff44101d3bfb0e`，主体「东莞市东城文影文化创意工作室（个体工商户）」，已微信认证、已备案。线上在跑的是**免费 v1**（含生日/手机号/姓名三功能 + 81 组联合码内容），**该 v1 绝不再重提审**。
2. **被驳回的是付费升级版**（原因1：虚拟商品未走小程序虚拟支付；原因2：内容被判算命/算运势/付费取名）。**路B 已定**：付费深度解读挪外站，小程序 v1 维持免费引流。
3. **公众号「文影文化创意」已确认为订阅号**（用户截图"今天还有 1 次通知次数"）。→ 本稿 **Phase 1 只做 Native + H5 两路**（订阅号即可收款），JSAPI 推到 Phase 2（需另注册认证服务号）。
4. **最新代码包**：`D:\project_20260809_204149.tar.gz`，内含 `projects/dist/`（H5 构建源）与 `projects/dist-weapp/`（小程序），二者是**不同构建产物**，勿混。
5. **后端已在跑**：微信云托管容器 `express-0t0n`（环境 `prod-d7gbzeqxm077320af`），公网域名 `*.sh.run.tcloudbase.com`，MySQL 存订单/用户/额度，已有 `/api/payment/create-order` 等接口可复用；内部密码 `wenying2026` 已走后端 MySQL `config.internal_pwd` + `/api/internal/verify` 校验。
6. **解压铁律**：该 tar 含 `dist/` 与 `dist-weapp/` 同名 `app-origin.wxss`，**必须用 7-Zip 或 Python `tarfile` 解压**，勿用 Windows 资源管理器右键（会写串 → UI 崩）。
7. **密码双轨（重要）**：Coze 当前预览的 H5 是**开发构建（dev）**，含 `273456`（测试会员）+ `wenying2026`（内部）两密码，专供你在 Coze 预览里当"真机测试"用（输入即解锁会员/内部视图）；**上传生产（prod）的包必须去密码**，密码改由后端校验（见 2.1）。

---

## 0. 支付方案（务必理解再动手）

外站收款走**普通微信支付**（商户号 1748196955，普通商户，三形态均支持），**不用**「小程序虚拟支付」：

| 入口 | 支付方式 | 需服务号 | 需 openid |
|---|---|---|---|
| 电脑（PC）浏览器 | **Native 扫码**（页面出二维码，微信扫） | ❌ | ❌ |
| 手机**外部**浏览器 | **H5 支付**（跳转拉起微信） | ❌ | ❌ |
| 微信**内**浏览器 | **JSAPI**（网页内调起） | ✅ 已认证服务号 | ✅ 网页授权拿 |

→ 公众号若为**订阅号**，JSAPI 不可用，但 **Native + H5 两路照样能收款**（引导"用浏览器打开/电脑访问"即可）。前端按 UA 探测自动选路。

---

## 1. 目标

1. 产出**生产版 H5**（`projects/dist/`）：支付从 `Taro.requestPayment`（小程序专属）改为上述三形态。
2. 付费 81 组 fullText **移出前端**，改调后端接口（openid + 已支付校验）。
3. 部署到**微信云托管静态资源存储**，绑自定义域名（需先完成 ICP 备案）。
4. 接普通商户号 1748196955：**Phase 1 先接 Native + H5 两路**（订阅号即可收款，覆盖 PC 扫码 + 手机外部浏览器）；**JSAPI 列为 Phase 2**（需另行注册并认证一个服务号后才实现，本期不写）。

---

## 2. 前端改动（H5）← 本节全是【你要改的代码】，后端不在你范围

### 2.1 生产构建去密码 + 开发构建保留密码（双轨）
- **生产（prod）构建**：沿用 `defineConstants` 机制，`config/prod.ts` 填空串，确保 `273456` / `wenying2026` **不进生产包**。验收：`grep` 生产产物无这两串。
- **开发（dev）构建**：`config/dev.ts` 填真值，**保留两密码**，专供 Coze 预览环境当"真机测试"用（用户在 Coze 预览里输入 273456 / wenying2026 即可解锁会员/内部视图）。**请勿把 dev 构建上传到生产静态存储**。
- **密码后端化**：内部密码 `wenying2026` 已后端校验（MySQL `config.internal_pwd` + `/api/internal/verify`）；测试会员 `273456` 建议同样改为后端校验（新增 `/api/test-member/verify` 或并入现有逻辑），使生产态即便漏网也不裸奔。本期至少保证 prod 构建不含明文密码。

### 2.2 支付模块重构（替换两处 `Taro.requestPayment`）
- 已知调用点：`PaidUnlockArea/index.tsx:223`、`pages/payment/index.tsx:166`。
- 新增**环境探测**工具：判断是否微信内（`/MicroMessenger/i` UA）、是否移动端。
- 分支逻辑：
  - **PC（非微信）** → `POST /api/payment/native-order` → 后端返回 `code_url` → 前端用 qrcode 库渲染二维码 → 用户微信扫码 → 轮询/后端查单拿到支付结果。
  - **手机外部浏览器** → `POST /api/payment/h5-order` → 后端返回 `h5_url` → `location.href = h5_url` 跳转拉起微信客户端。
  - **微信内** → `POST /api/payment/jsapi-order`（需 openid）→ 返回 `prepay_id` → `WeixinJSBridge.invoke('getBrandWCPayRequest', ...)` 调起。**若公众号为订阅号，此分支禁用并提示"请用浏览器打开"**。
- 三路下单后统一处理支付结果 → 解锁权益（沿用现有 `benefits` / 额度逻辑）。

### 2.3 知识库前端侧
- 移除 `paid-knowledge.json` 的 81 组 fullText 出包（**防爬治本**）。
- 免费预览保留本地（`edu-knowledge.ts` 特质标签 + 短述）。
- 付费全文改为：`GET /api/paid-knowledge?code=xxx`（带登录态 + 已支付校验），未购返回 402。
- 验收：前端包内**无** `paid-knowledge.json`，或该文件不含 fullText。

---

## 3. 后端接口契约（⚠️ 由用户实现，你【只调用、不实现】）

> **重要**：`express-0t0n` 后端容器里的代码**全部由用户自己写、自己部署**，你（项目 AI）**碰不到也别碰**——不要新增/修改任何后端文件。
> 下面列的是「前端要调用的接口契约」：路径、请求体、响应体长什么样。**你只需按此契约在前端用 `fetch`/`axios` 调用**；字段名以本契约为准，用户会后端对齐。联调时若后端实际返回字段名有出入，以用户给出的后端实际返回为准，前端相应调整即可。

### 3.1 前端要调用的接口（契约）
- `POST /api/payment/native-order`
  - 请求：`{ productType: 'single' | 'month' | 'year', code?: string }`（`single` 传 3 位联合码；`month`/`year` 为会员包）
  - 响应：`{ code: 0, data: { codeUrl: string } }`（`codeUrl` 为微信付款码串/二维码链接，前端用 qrcode 库渲染成二维码）
- `POST /api/payment/h5-order`
  - 请求：同上 `{ productType, code? }`
  - 响应：`{ code: 0, data: { h5Url: string } }`（前端 `location.href = h5Url` 跳转拉起微信支付）
- `POST /api/payment/query`（Native 轮询查单）
  - 请求：`{ outTradeNo: string }`
  - 响应：`{ code: 0, data: { paid: boolean, token?: string } }`（`paid=true` 时带回 `token`，用于拉取全文）
- `GET /api/paid-knowledge?code=xxx&token=yyy`
  - `token` = 支付成功后后端签发的「已购凭证」（Native 轮询拿到 / H5 回跳带参）
  - 未带有效 `token` → 返回 `402`；有效 → `{ code: 0, data: { fullText: string } }`
- `POST /api/payment/jsapi-order`：**Phase 2（订阅号暂不可用），本期不接**，仅列契约备用
  - 请求：`{ productType, code?, openid }`；响应：`{ code: 0, data: { prepayId: string } }`
- 复用已有：`/api/payment/create-order`（订单/金额/商品逻辑）、`/api/internal/verify`（内部密码校验）

### 3.2 用户后端自行实现的部分（你不用管，仅知悉）
- `/api/payment/notify`：微信支付 APIv3 回调，做**验签 + 金额校验**（防伪造），成功后写订单状态、签发 `token`、解锁权益。
- 订单表 / 用户表 / 额度表（MySQL）的读写。
- openid 获取（仅 JSAPI 需要）：公众号网页授权 `snsapi_base` 静默拿 code → 后端换 openid（AppSecret 仅后端）。
- Native / H5 不需要 openid，Phase 1 不涉及 openid。

### 3.3 前端联调要点
- 支付结果获取两路：**Native** 用 `query` 轮询直到 `paid=true`；**H5** 在 `h5Url` 回跳地址（用户后端配置）带 `token` 回前端页面。
- 拿到 `token` 后存本地，调 `paid-knowledge` 时带上，拿到 `fullText` 渲染。

---

## 4. 部署（微信云托管，与小程序同平台）

> ⚠️ **澄清**：开通「静态资源存储」+ 上传文件 + 用平台分配的**默认域名**访问，**不需要买域名、不需要 ICP 备案，现在就能做**。
> **只有"绑你自己的自定义域名"（如 wenying.com）才需要：先买域名 + 完成 ICP 备案**。所以"备案"只卡自定义域名这一步，不卡整个云托管。

1. 云托管控制台（与小程序后端同一个：`https://cloud.weixin.qq.com/cloudrun/`）→ 左侧菜单 **「静态资源存储」** → 开通（约 3 分钟，免费）。
2. 上传 `projects/dist/`（根目录有 `index.html`），开通后即可用**默认域名**访问，**无需等备案**。
3. （待用户买域名 + 备案完成后）绑自定义域名 → 此时才需要 ICP 备案通过。
4. 后端容器 express-0t0n 不动，公网域名 `*.sh.run.tcloudbase.com` 复用。
5. 静态存储安全开关（控制台开启）：防盗链（referer 白名单=你的域名）、访问限频（IP/频率限制）、HTTPS（默认开）。

---

## 5. 安全（H5 是公开网页，前端包谁都能下，守卫原则：敏感内容绝不进前端）

### 5.1 哪些需要守卫、哪些不需要
| 内容 | 是否进前端 | 守卫方式 |
|---|---|---|
| **付费 81 组 fullText**（深度解读） | ❌ 绝不进前端 | 挪后端 `/api/paid-knowledge`，openid + 已支付校验，未购 402 |
| **内部视图 / 数字盘原始数据** | ❌ 公开站不暴露 | 若 H5 需内部视图，同样后端校验 `isInternal`（复用 `/api/internal/verify`），不落前端 |
| **测试会员 273456 / 内部密码 wenying2026** | ❌ 生产包不含明文 | 后端校验（见 2.1）；dev 构建仅用于 Coze 预览 |
| **免费预览（81 组特质标签 + 短述）** | ✅ 可进前端 | **故意公开**，是引流钩子，被爬/被看无所谓，反而利于 SEO 与获客 |
| **联合码算法（如何算 abc）** | ⚠️ 在 JS 中 | 可被逆向，但算法不是核心 IP（核心是解读文案），可接受 |

→ 结论：**除"免费预览"外，凡不想白送人的内容都挪后端 + 鉴权**。不要指望"前端藏起来"，H5 前端无秘密。

### 5.2 防爬 / 防入侵 实操
- **治本**：敏感内容不进前端（上表），爬虫下 JS 也拿不到全文。
- **云托管静态存储控制台开启**：防盗链（referer 白名单限你的域名）、访问限频（单 IP 频率上限）、IP 黑名单。
- **后端**：`/api/paid-knowledge` 按 openid + IP 限频；`/api/payment/notify` 做 APIv3 验签 + 金额校验（防伪造支付通知）；AppSecret 仅后端。
- **传输**：全站 HTTPS（云托管默认提供）。
- **DDoS / 入侵**：云托管网关原生防 DDoS、免运维，无需你管。

---

## 6. 验收标准（必须读源码核验，不信道听途说）

- [ ] 生产构建包内 `grep` 不到 `273456` / `wenying2026`。
- [ ] 前端支付三处调用均非 `Taro.requestPayment`，按环境分支（PC/Native、手机/H5、微信内/JSAPI）。
- [ ] 前端包内无 `paid-knowledge.json`（或不含 fullText）。
- [ ] 后端接口（`native-order` / `h5-order` / `paid-knowledge` / `notify` / `query`）**由用户自实现并自测**；你（项目 AI）只保证前端按第 3 节契约调用，**验收以【联调通过】为准**（PC 出二维码、手机跳 `h5Url`、支付后 `paid-knowledge` 返回 `fullText`）。**jsapi-order 为 Phase 2，本期不要求**。
- [ ] 模拟：PC 出二维码、手机浏览器跳 `h5_url`、微信内（服务号时）出 JSAPI 调起。
- [ ] 未支付调 `/api/paid-knowledge` 返回 402；支付后返回 fullText。

---

## 7. 注意（别踩坑）

- H5（`projects/dist/`）与小程序（`projects/dist-weapp/`）是**不同构建产物**，勿混。
- 解压含 `dist/` + `dist-weapp/` 的 tar 用 **7-Zip 或 Python `tarfile`**，**勿用 Windows 资源管理器右键解压**（会把两个同名 `app-origin.wxss` 撞路径写串 → UI 崩）。
- 内容合规：外站 81 组可原样放，但保持「性格特质 / 教育方案 / 自我认知 / 民俗文化参考」擦边 + 免责，别用"算命改运/祛病招财"硬红线话术。

---

*本稿由 WorkBuddy 生成，配套落地方案见 `C:\Users\13224\Desktop\文影外站整改方案_超详细.md`。*
