# 稿T：实时页「消耗解锁」后付费内容不显示的修复

> 给项目 AI（扣子）的指令稿。WB 已读一手源码核验，本稿只修一处一致性 bug。

## 背景（已核验的事实）
- `pages/history-detail/index.tsx` 的付费内容守卫已正确拆分为：
  - `hasResult = !!record?.result`（控制基础内容/数字盘）
  - `paidUnlocked = record?.isPaid === true || !!record?.fullText`（控制付费内容）
  - 付费内容块：`{paidUnlocked && (…完整方案解读…)}` —— 消耗解锁（`isPaid=true`）可正常显示。✅
- 但 `pages/index/index.tsx`（文影实时页 · 教育方案 `renderEducationResult`）存在**不一致**：
  - 解锁按钮：`{!isInternal && !eduUnlocked && !isMember && quota <= 0 && (…)}`（L1079）
  - 付费内容块：`{(isInternal || isMember) && (…)}`（L1125）—— **只认内部/会员，没包含 `eduUnlocked`**
- `handleConsumeEdu`（L252）消耗成功后只 `setEduUnlocked(true)` 并写本地历史，**不跳页**，停留在实时页。

## Bug 现象
用户（非会员/非内部）在实时页点「用1次解读解锁（¥38）」→ 消耗成功 → `eduUnlocked=true`：
- 解锁按钮因 `!eduUnlocked` 被隐藏（L1079）→ 正确；
- 但付费内容块（L1125）因不含 `eduUnlocked` 仍不渲染 → **用户付了钱，在当前页面看不到刚解锁的「付费完整解读 / 主性格联合码 / 月度落地计划」，必须去历史记录里才能看到**。

## 修复（改 1 处）
文件：`projects/src/pages/index/index.tsx`

**L1125** 原：
```tsx
{(isInternal || isMember) && (
```
改为：
```tsx
{(isInternal || isMember || eduUnlocked) && (
```
（这一处改动同时覆盖其内部的「主性格联合码」展示与「付费完整解读 / 月度落地计划」渲染，无需再动内部子节点。）

## 验证
1. `pnpm build:weapp` 编译通过、无 WXSS 报错（本包稿S 已焊死，勿回退）。
2. 真机/开发者工具：非会员态下，实时页教育方案 → 点解锁消耗 → 成功后当前页应立即显示「付费完整解读」（与历史详情页一致）。
3. 会员态、内部态原有显示不受影响。

## 架构提醒（供后续付费功能参考，本次不强制改）
当前付费守卫是散落在各页的 `isInternal || isMember || xxxUnlocked` 写法，易漏。建议后续新增付费功能时统一沿用本稿模式：
- 基础内容：`hasResult`（有 result 即可）
- 付费内容：`paidUnlocked`（isPaid || fullText || 消耗态）
- 数字盘/原始码数字：`isInternal || isMember`（消耗不显示，防偷师）
避免再出现「免费也能看付费内容」或「付了钱看不到」两类回归。
