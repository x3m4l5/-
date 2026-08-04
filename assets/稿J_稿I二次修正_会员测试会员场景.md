# 稿J：稿I 二次修正（会员/测试会员场景仍未彻底）

## 核验发现（v19 = 执行稿I 包，commit 20b6877）
稿I 大部分改对，但两处偏差导致「测试会员」场景下历史详情「完整方案解读」仍可能"加载中"：

1. **`index.tsx` `handleEduCalculate`（L538-541）用了 `getStorageSync('lastEduFullText')` 而非 `getPaidKnowledge` 直查**
   - `lastEduFullText` 仅在**消耗成功**时写入（L305 `Taro.setStorageSync('lastEduFullText', consumeData.data.fullText)`）。
   - 会员/测试会员在实时页看 education 时，读的是本地付费库 `paidKnowledge` 渲染，**不写** `lastEduFullText`。
   - → 测试会员生成记录时 `lastEduFullText` 为空 → 记录 `fullText` 为空 → 历史详情只能走"重新获取"，而重新获取调后端 `/api/interpretation/consume`，后端**不认前端测试会员状态** → 大概率失败 → "加载中…"。**这正是用户复现的核心场景，未解决。**

2. **`history-detail/index.tsx` L167（consume 成功分支）仍写错字段**
   - L79 / L112（重新获取成功）已正确写成 `updateRecordById(record.id, { fullText: ... })` ✅
   - 但 L165-168（用户在点"用1次解读解锁"按钮后 consume 成功）仍写成 `updateRecordById(record.id, { isPaid: true, result: { ...record.result, fullText: resData.data.fullText } })` ❌ —— 写了 `result.fullText` 而非 `record.fullText`，历史详情下次读取（`record.fullText`）仍读不到。

## 修法

### 1. `index.tsx` `handleEduCalculate`：改用 `getPaidKnowledge` 直查（删除 lastEduFullText 写法）
```typescript
// L530-542 改为：
setTimeout(() => {
  const r = calculateLifeCode(y, m, d, eduGender)
  const efgCode = `${r.E}${r.F}${r.G}`
  const paidKnowledge = getPaidKnowledge(efgCode)
  const hasFullAccess = isMember || Taro.getStorageSync('isTestMember')
  const eduFullText = hasFullAccess ? (paidKnowledge?.fullText || '') : undefined

  setResult(r)
  setInputType('education')
  setShowResult(true)
  finishProgress()
  saveHistory(
    'education',
    `${y}年${m}月${d}日 ${eduGender}`,
    r,
    false,
    hasFullAccess ? 'member' : 'free',
    eduFullText
  )
}, 800)
```
说明：会员/测试会员时前端本地就有付费库 `paidKnowledge.json`，有权读取，直接把 `fullText` 存入记录，历史详情读本地 `record.fullText` 即可，**完全不依赖后端重新获取**。`getPaidKnowledge` 已在 L9 导入，可直接用。

### 2. `history-detail/index.tsx` L165-168：写对字段
```typescript
if (resData.data.fullText) {
  setFullText(resData.data.fullText)
  // 合并进既有记录（UPDATE，不新增第二条）
  updateRecordById(record.id, {
    isPaid: true,
    fullText: resData.data.fullText, // ← 直接写 record.fullText，不要写 result.fullText
  })
}
```

## 不动项（严禁改动）
- 数字盘守卫 `(isInternal || isMember)`。
- 历史标签 `accessType` 及列表渲染。
- 主性格联合码解读免费库 `eduKnowledge` 显示。
- 基础信息、血亲/十神/血亲链守卫。
- 免费预览 education 仍不显示「完整方案解读」卡片（保持原逻辑）。
- L79 / L112 已正确，不要动。

## 交付与验收
1. 真 build 后上传体验版。
2. 导出 `.tar.gz` 发给 WorkBuddy 解包核验：
   - `index.tsx` `handleEduCalculate` 不再引用 `lastEduFullText`，改为 `getPaidKnowledge(efgCode)?.fullText`。
   - `history-detail/index.tsx` L167 确实 `updateRecordById({ isPaid: true, fullText })`（无 `result.fullText`）。
3. 真机验证：用**测试会员**身份生成一条「文影专属成长方案」记录 → 历史列表进入详情 →「完整方案解读」**直接显示全文**，不再"加载中…"。
