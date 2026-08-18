# 稿I：历史详情「完整方案解读」空白/加载中

## 问题
测试会员状态下，历史记录里「文影专属成长方案」点进去，「完整方案解读」卡片只显示「加载中…」，付费全文不显示。

## 根因（读 v18 真代码确认）
1. **`src/pages/index/index.tsx` 保存 education 记录时漏传 `fullText`**
   - `saveHistory` 函数（L425）只有 5 个参数，没接收/传递 `fullText`。
   - `handleEduCalculate`（L536）调用 `saveHistory('education', ...)` 时也没传 `fullText`。
   - 导致本地历史记录的 `record.fullText` 永远是空。

2. **`src/pages/history-detail/index.tsx` 重新获取逻辑字段名写错**
   - L56 正确地从 `record.fullText` 初始化 state。
   - 但 L68 / L101 判断是否需要重新获取时，错写成 `!record?.result?.fullText`（`fullText` 根本不在 `result` 里，而在 `record` 上），导致永远触发重新请求。
   - L167 `handleConsume` 成功后 `updateRecordById` 写成 `result: { ...record.result, fullText: ... }`，没写 `record.fullText`，历史详情页下次仍读不到。

3. **测试会员/真实会员重新获取成功后没持久化**
   - L78-80、L111-113 只 `setFullText`，没 `updateRecordById`，导致下次进历史还得重新拉。

## 修法

### 1. `src/pages/index/index.tsx`

#### 1.1 `saveHistory` 函数增加 `fullText` 参数并传递
```typescript
// L425 附近，增加第 6 个参数 fullText?: string
const saveHistory = useCallback((type: string, input: string, resultData: any, isPaid = false, memberTag?: 'member' | 'consumed' | 'free', fullText?: string) => {
  ...
  const saved = saveRecord({
    feature_type: type as 'birthday' | 'phone' | 'name' | 'education',
    input_data: input,
    result_summary: summary,
    result: resultData,
    isPaid,
    accessType: memberTag,
    fullText, // ← 补上
  })
  ...
}, [])
```

#### 1.2 `handleEduCalculate` 计算 efgCode，会员/测试会员时传 fullText
```typescript
// L530-536 附近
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

### 2. `src/pages/history-detail/index.tsx`

#### 2.1 判断条件改成读 `record.fullText`
- L68：`if (!record?.result?.fullText && record?.input_data)` → `if (!record?.fullText && record?.input_data)`
- L101：`if (!record?.result?.fullText && record?.input_data)` → `if (!record?.fullText && record?.input_data)`

#### 2.2 `handleConsume` 成功后写对字段
L167 附近：
```typescript
if (resData.data.fullText) {
  setFullText(resData.data.fullText)
  // 合并进既有记录（UPDATE，不新增第二条）
  updateRecordById(record.id, {
    isPaid: true,
    fullText: resData.data.fullText, // ← 直接写 record.fullText
    accessType: 'consumed',
  })
}
```

#### 2.3 测试会员重新获取成功后持久化
L78-80 附近：
```typescript
if (data?.code === 200 && data?.data?.fullText) {
  setFullText(data.data.fullText)
  if (record?.id) {
    updateRecordById(record.id, { fullText: data.data.fullText })
  }
}
```

#### 2.4 真实会员重新获取成功后持久化
L111-113 附近：
```typescript
if (data?.code === 200 && data?.data?.fullText) {
  setFullText(data.data.fullText)
  if (record?.id) {
    updateRecordById(record.id, { fullText: data.data.fullText })
  }
}
```

## 不动项（严禁改动）
- 数字盘守卫 `(isInternal || isMember)`。
- 历史标签 `accessType` 及列表渲染。
- 「主性格联合码解读」免费库 `eduKnowledge` 显示逻辑。
- 基础信息、血亲/十神/血亲链守卫。
- 免费预览 education 时仍不显示「完整方案解读」卡片（L350 按钮逻辑、L372 unlocked 判断保持）。

## 交付与验收
1. 真 build 后上传体验版。
2. 出包后导出 `.tar.gz` 发给 WorkBuddy 解包核验以下 5 处：
   - `index.tsx` `saveHistory` 签名确实多一个 `fullText?: string` 参数。
   - `index.tsx` `saveRecord` 调用确实传了 `fullText`。
   - `index.tsx` `handleEduCalculate` 确实计算 `efgCode` 并在会员/测试会员时传 `eduFullText`。
   - `history-detail/index.tsx` L68/L101 的判断确实是 `!record?.fullText`。
   - `history-detail/index.tsx` L167 及 L78/L111 成功后确实 `updateRecordById({ fullText: ... })`。
3. 真机验证：测试会员生成一条 education 记录 → 历史列表 → 进入详情 →「完整方案解读」直接显示全文，不再「加载中…」。
