# 稿U：历史详情页·教育方案「内部视图」付费内容不显示修复

> 发给：项目 AI（扣子）｜ 基于包：`project_20260809_182213.tar.gz`
> 性质：一致性 bug 修复（非泄漏，是内部视图在历史页漏显付费内容）

## 问题现象
开「内部视图」（`isInternal=true`，非会员）后：
- 在**实时页**打开文影专属成长方案 → 「完整方案解读」付费内容**能显示**（实时页 `pages/index/index.tsx` 第 1125 行守卫为 `(isInternal || isMember)`）。
- 在历史记录页打开**同一条「免费生成」**的教育记录 → 「完整方案解读」**不显示**。

两页行为不一致，内部视图在历史页漏了付费内容。

## 根因
`pages/history-detail/index.tsx` 教育结果渲染中，付费内容块守卫用的是 `paidUnlocked`：

```tsx
// 当前（第 380 行附近）
{paidUnlocked && (
  <Card ...>
    <Text ...>完整方案解读</Text>
    ...
  </Card>
)}
```

而 `paidUnlocked` 的初始值（第 52 行）只认记录本身是否已付费：

```tsx
const [paidUnlocked, setPaidUnlocked] = useState(
  record?.isPaid === true || !!record?.fullText
)
```

对于「免费用户生成、从未消耗」的教育记录：`record.isPaid===false` 且 `record.fullText` 为空 → `paidUnlocked=false` → 付费内容被藏。
`paidUnlocked` 不含 `isInternal`，所以内部视图也看不到。但实时页把内部视图算进去了 —— 这就是两页不一致的来源。

## 修复方案（与实时页对齐）
把历史页教育付费内容守卫改成 `paidUnlocked || isInternal`，与实时页 `(isInternal || isMember)` 的语义对齐（内部视图视同可看付费内容）：

```tsx
// 修改后
{(paidUnlocked || isInternal) && (
  <Card ...>
    <Text ...>完整方案解读</Text>
    {fullText ? (
      <Text ...>{fullText}</Text>
    ) : (
      <Text ...>加载中...</Text>
    )}
  </Card>
)}
```

> 注意：`isInternal` 在 `history-detail` 第 24 行已从本地存储读入（`Taro.getStorageSync('isInternal')`），无需新增变量。
> 数字盘（第 273 行 `(isInternal || isMember)`）与联合码数字（第 290 行）已正确包含 `isInternal`，**不要动**。

## 验证（修复后请 WB 复核）
- 开内部视图 → 打开一条免费生成的教育历史记录 → 「完整方案解读」应显示（与实时页一致）。
- 不开内部视图的免费用户 → 同一记录付费内容仍不显示（无泄漏）。
- 测试会员 / 真实会员 → 行为不变（仍由 `paidUnlocked` 覆盖）。
- 跑 `pnpm validate` + `pnpm build:weapp`，确认 WXSS 无 `@supports`/`:has(`/`:where(`/`display-p3` 残留（沿用稿S 兜底脚本）。

## 关联
- BUG A（实时页 F1 消耗解锁后付费内容不显）见 `稿T_实时页消耗解锁付费内容显示修复.md`，两稿可合并提交。
- 验收矩阵：`D:\WorkBuddyData\验收_20260809_权限回归矩阵.md`
