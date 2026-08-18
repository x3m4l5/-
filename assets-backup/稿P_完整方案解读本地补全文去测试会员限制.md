# 稿P：完整方案解读本地补全文（去除"仅测试会员"限制）

## 背景（用户真机残留盲区）
稿O（扣子 v23 / 版本 9979ecc）放宽了历史详情页 `unlocked` 初值为 `isPaid===true || !!fullText || !!result`，并新增"测试会员本地补全文"逻辑（L69-76）。但实测仍有一个残留盲区：

历史详情页「文影专属成长方案」记录实际有**三块内容**：
- 块A「主性格联合码解读」（免费短解读）
- 块B「完整方案解读 - 免费预览」
- 块B「完整方案解读 - 付费长文」——依赖 `fullText` 存档格，即 `src/pages/history-detail/index.tsx` 第 359-370 行的"完整方案解读"卡片

盲区位于**块B 付费长文**：该卡片内容只认 `fullText` 一个来源（L363-367，空则显示"加载中..."）。
而"从本地付费库补 `fullText`"的动作（L69-76）**只在 `isTestMember==='1'` 时执行并 early-return**；纯非会员态（退出会员、未开测试会员）走 L84 起的网络分支——该分支仅在 `isActive`（当前真会员）且 `record.fullText` 已存在时才 `setFullText`，**`fullText` 为空时不补**。

后果：真实买过会员、后来过期的人，以**纯非会员身份**翻**稿N 之前**存的旧记录（当时 `fullText` 为空，但 `result` 存在 → `unlocked` 初值已为 true），「完整方案解读」付费长文显示"加载中..."空白。
（用测试会员 273456 复查因走 L69-76 补档不中招，但真实过期用户会中招。）

## 修改方案（仅动 `history-detail/index.tsx` 显示端）
新增一个与会员态无关的"统一补全文" effect：只要 `unlocked` 为真且 `fullText` 缺失、记录含 `result`，即从本地付费库 `getPaidKnowledge(efgCode)` 补回。覆盖测试会员、当前真会员、过期真会员（result 兜底）三类已授权记录。

在现有"查询权益状态" useEffect（约 L103 `}, []`）之后、`// 消耗解锁`（L105）之前插入：

```tsx
  // 稿P：已解锁记录若 fullText 缺失，从本地付费库实时补全（不限测试会员）
  // 覆盖：过期真会员翻稿N之前老记录 / 纯非会员态查看已授权记录
  useEffect(() => {
    if (!unlocked) return
    if (record?.fullText) {
      setFullText(record.fullText)
      return
    }
    if (record?.result) {
      const { E = 0, F = 0, G = 0 } = record.result
      const efgCode = `${E}${F}${G}`
      const paid = getPaidKnowledge(efgCode)
      if (paid?.fullText) {
        updateRecordById(record.id, { fullText: paid.fullText, isPaid: true })
        setFullText(paid.fullText)
      }
    }
  }, [unlocked])
```

说明：
- 此 effect 依赖 `unlocked`，而 `unlocked` 已由初值（isPaid/fullText/result）及测试会员/网络分支设定，授权判定与稿O 一致，**不会扩大付费内容泄露面**（历史记录均为本机用户自有、且教育功能仅付费可生成）。
- 原测试会员块（L69-76）的 fill 动作与新 effect 幂等重复，可保留（无害）或删除以精简；若删除须保留 `setUnlocked(true)` 等权益逻辑。
- `getPaidKnowledge` 已在 L17 导入（`import { getPaidKnowledge } from '@/utils/paid-knowledge'`），无需重复导入。

## 不动项（铁律）
- 数字藏 `***` 守卫（L269 `isInternal || isMember`）保持不变。
- 数字盘守卫、消耗解锁按钮（L337 `!unlocked` 显示）保持不变。
- 保存端（稿N）/ 测试密码分离（稿M）逻辑保持不变。

## 验收 4 点（WorkBuddy 逐行读真代码核验，不凭截图/不凭自称）
1. 新增 effect 存在且依赖 `[unlocked]`，逻辑为 `unlocked && !fullText && result → getPaidKnowledge 补全文`。
2. 过期真会员（非测试会员、`isActive=false`）查看稿N 之前旧记录：块B 付费长文正常显示「完整方案解读」内容，不再"加载中..."。
3. 测试会员 273456 查看旧记录：块B 仍正常（回归不破坏）。
4. 纯非会员查看**从未付费**的免费功能记录（birthday/phone/name）：不受影响（这些记录无 education 付费全文，`getPaidKnowledge` 对其 efg 返回空，不误填）。
