# 稿B 补充返工 —— 额度钱包前端落地问题（WB 用 v9=20:17 包真代码核验）

> WB 解包 `D:\project_20260801_201731.tar.gz`（v9）逐行核验稿B。结论：**后端全部真落地 ✅；前端大面积返工 ❌**，多项直接违反稿B 铁律（0节禁码字、0.5 可见性分层、第2/3节合并逻辑）。本文件是给编程 AI 的返工补丁。

## 后端已真落地（无需改，列此为免 AI 重复动手）
- `config` 表 + seed `internal_pwd='wenying2026'`（server/schema.sql:22,28）
- `POST /api/internal/verify` 后端比对 config 表（interpretation.controller.ts:106-138），密码绝不上前端判断 ✅
- `POST /api/interpretation/consume`：后端按 birthday 算码（防前端造假）、会员免扣、single_count>0 扣减、返 `{fullText, code, birthday}`（interpretation.controller.ts:25-91）✅
- ` GET /api/payment/benefits/status` 返 `singleQuota`/`singleRemain`（=single_count，扁平结构 `{isActive, singleQuota, singleRemain,...}`）（benefits.repository.ts:86-91；payment.controller.ts:183 返 `data: status`）✅
- single_count 复用/扣减/退款逻辑齐全 ✅

## 前端必须返工（确凿，已读真代码，附行号）

### 修复1 内部密码验证页不存在（入口是坏的）
- `profile/index.tsx:72` `Taro.navigateTo({ url: '/pages/internal/index' })` —— 该页面**不存在**（glob 搜 `src/pages/internal/index.tsx` 无结果），连点 7 下跳空白页/报错。
- **必须新建 `/pages/internal/index.tsx`**：密码输入框 → 调 `POST /api/internal/verify { pwd }` → 成功 `Taro.setStorageSync('isInternal', true)` + Toast"已切换内部视图" + 返回（`navigateBack` 或 `reLaunch` 到功能页）；失败提示"密码错误"。

### 修复2 功能页 isInternal 写死 false（内部视图整体失效）
- `index/index.tsx:151` `const [isInternal] = useState(false)` —— 永不读 storage；即使修复1 存了 isInternal，功能页也永远是 false → 内部人员看不到算法露出。
- 改为：`const [isInternal] = useState(() => Taro.getStorageSync('isInternal') || false)`；并在页面 `useDidShow` / 返回本页时重读（或 internal 页验证成功后 `Taro.reLaunch('/pages/index/index')`），确保切换生效。

### 修复3 education 三块必须彻底移除渲染（稿B 铁律 0.5 / 第4节）
- `index/index.tsx` 的 `renderEducationResult()`：**删除** `<DigitalDisk>`(878) + `12组联合码`块(889-921) + `基础数字位血亲定位`块(924 起)。education 只保留"基础信息" + "成长方案解读"(eduInterp 段 121-154)。
- `history-detail/index.tsx`：**删除** education 分支的 `<DigitalDisk>`(112) + `主性格联合码`(117)。education 只保留"成长方案解读"(121-154) + 免责声明(161-162)。当前 history-detail 仅用 `featureType!=='education'` 守卫了血亲三块(156-159)，但 DigitalDisk/主联合码 对 education 仍渲染，违反"三块彻底不渲染"。

### 修复4 非 education 三块加 isInternal 守卫（稿B 铁律 0.5 / 第4节）
- `history-detail/index.tsx` 的 `renderFullResult()`：`DigitalDisk`(332) / `12组联合码`(344) / 血亲三块(377-383) 全部包裹 `{isInternal && (...)}`（普通用户完全不渲染、不传数据）。当前这三块条件反射渲染，普通用户看得到血亲命理。
- `index/index.tsx` 的 `renderResult()`（非 education）：`DigitalDisk`(1062) / `12组联合码`(1074) / 血亲三块 同样包裹 `{isInternal && (...)}`。
- `PaidUnlockArea/index.tsx:363` 已有 `{isInternal && (...)}` 守卫，待修复2 生效即可（确认调用方传入真 isInternal，不要永远 false）。

### 修复5 consume 前后端契约脱节（教育消耗解锁跑不通）
- 前端 `index/index.tsx:237` 调 consume 传 `data: { type: 'education' }` —— 后端要 `body:{ birthday }`（interpretation.controller.ts:28,35）→ 返回 400 "birthday format invalid"。改为传 `data: { birthday: <用户生日 YYYY-M-D> }`（由 eduYear/eduMonth/eduDay 拼）。
- 前端 `index/index.tsx:240` 读 `consumeData.data?.success`、`:242` 读 `consumeData.data?.quota` —— 后端返 `{ fullText, code, birthday }` 无 success/quota → 永远判失败。
  - **后端补**（推荐，改动最小）：interpretation.controller.ts:78-86 返回体加 `success: true`、`quota: 扣减后剩余 single_count`（consume 成功后 `benefitsRepo.getMembershipStatus(openid).singleRemain` 即可）；
  - 前端改读 `consumeData.code === 200 && consumeData.data?.success`，成功用 `consumeData.data.quota` 更新本地 quota、`consumeData.data.fullText` 渲染、`consumeData.data.code` 仅存记录严禁展示。

### 修复6 会员态识别错误（前端读错嵌套）
- `index/index.tsx:202` `resData.data.membership?.isActive` 与 `:217` 同写法 —— 后端返扁平 `data.isActive`（payment.controller.ts:183 返 `data: status`，status 无 `membership` 嵌套）。改为 `resData.data.isActive`。

### 修复7 文案去"码/数字盘" + 绝不泄露码数字（稿B 铁律第0节）
- `index/index.tsx:1438` 营销文案"本文影数字盘依托专属数理体系" → 删"数字盘"（"文影专属成长方案依托专属体系完成深度拆解…"）。
- `index/index.tsx:890`(education) / `:1074`(非education) `12组联合码` 标签 → 中性（如"多维特质拆解"）；且 **`:903` / `:1086` `<Text>{code}</Text>` 直接显示码数字必须删除**（用户侧绝不能出现这串数字，内部模式也不应直接裸显，改为隐藏或用中性占位）。
- `history-detail:117` `主性格联合码 ${efgCode}`（随修复3 删除该块一并处理，不再显示数字）。

### 修复8 消耗后写历史记录 + UPDATE 合并（稿B 第2.2/2.3/3节，当前缺失）
- 当前 `handleConsumeEdu` 成功后只 `setEduUnlocked(true)` + `setQuota(...)`，**未 `saveHistory`**（无 fullText 落库、不入历史列表）。
- `history-detail` 当前**无"用1次解读解锁"按钮**——用户从"我的→历史记录"点进去的免费预览记录无法消耗解锁（违反稿B 2.3，也违背用户"从历史记录消耗次数"的核心诉求）。
- 必须补：① `handleConsumeEdu` 成功后 `saveHistory({ isPaid:true, fullText, code(仅存), ... })` 按主键（openid+生日+功能类型）**UPDATE 不新增**；② `history-detail` 对无 `fullText` 记录显示"用1次解读解锁"按钮（仅当 `quota>0 || isMember`），点击 `consume(birthday)` → **UPDATE 该既有记录**存 fullText，绝不新增第二条（消除用户担心的"两条"）。

## 验收（WB 已读 v9 真代码）
- 后端 ✅ 全落地；前端 ❌ 8 项返工：① 验证页缺失 ② isInternal写死false ③ education未移除 ④ 非education无守卫 ⑤ consume契约脱节 ⑥ 会员态读错 ⑦ 码字/码数字残留 ⑧ 历史合并缺失。

## 改完必须 grep 复核（AI 贴结果）
1. education 分支 grep `联合码|全码|数字盘|主性格联合码` **0 命中**；
2. 非 education 命中处均被 `isInternal &&` 包裹（AI 贴每处上下文证明守卫）；
3. 全前端无 `<Text>{code}</Text>` 之类直接泄露码数字；
4. `src/pages/internal/index.tsx` 存在且调 `/api/internal/verify`、成功写 `setStorageSync('isInternal', true)`；
5. `pnpm validate` 通过截图。
