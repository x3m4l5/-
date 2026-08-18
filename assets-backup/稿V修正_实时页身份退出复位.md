# 稿V修正：实时页（index.tsx）身份"退出复位"——上一版只开不关，属假修好

> 适用包：`project_20260809_192057.tar.gz` 的 `projects/src/pages/index/index.tsx`
> 背景：稿V 要求"退出会员/内部视图后返回首页，内容立即消失"。上一版（192057）只做了"开通时置真"，**退出时完全没有复位**，且没订阅 `internalStatusChanged` 事件 → 退出后返回 index，会员/内部内容残留。本稿为纠正指令。

---

## 一、上一版实测问题（已读一手源码确认）
1. `useDidShow#1`（L61-81）是**条件置真**：`if (internalStatus && !isInternal) setIsInternal(true)` —— 退出内部视图时 storage 已空、当前 isInternal=true，该分支进不去 → **isInternal 永不置回 false**。
2. 全源码 `setIsInternal(false)` 出现 **0 次** → 内部视图退出毫无线索。
3. `index.tsx` 中 `internalStatusChanged` 出现 **0 次** → 没订阅内部页退出时触发的事件（internal 页 L24 有 `eventCenter.trigger('internalStatusChanged')`，但首页没接）。
4. 退出测试会员：`useDidShow` 仅在 `isTestMember` 真时 `setIsMember(true)`、不为假时置回；而 `refreshBenefits()`（L219）第一行 `if (!token) return` 早退——测试会员是纯本地存储、通常**无 authToken** → `isMember` 无法复位 → 残留。
5. **双源冲突**：旧的 `benefits/status` 的 `useEffect`（L259-277）仍在，又新增 `refreshBenefits` 命中新端点 `/api/payment/benefits` → 两个不同源都写 `isMember`，且新端点/鉴权（authToken）未经核实，真实会员状态有隐患。

---

## 二、正确修法（只动 `index.tsx`，替换 useDidShow#1 + 删冗余 useEffect）

### 改动 ①：整段替换 `useDidShow#1`（当前 L61-81）
```tsx
// 旧（只开不关，错误）
  useDidShow(() => {
    // 同步 isInternal 状态
    const internalStatus = Taro.getStorageSync('isInternal')
    if (internalStatus && !isInternal) {
      setIsInternal(true)
    }
    // 同步测试会员状态
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) {
      setQuota(999)
      setIsMember(true)
    }
    // 刷新会员权益（实时同步余额/会员状态）
    refreshBenefits()
    // 监听测试会员激活事件
    const onTestMemberActivated = () => {
      setQuota(999)
      setIsMember(true)
    }
    eventCenter.on('testMemberActivated', onTestMemberActivated)
  })

// 新（无条件同步：开即真、退即假；并订阅内部视图事件）
  // 每次页面显示时同步身份状态 + 刷新会员权益
  useDidShow(() => {
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    // ① 会员态：无条件同步（测试会员直接定真/假；非测试会员先置假，再靠 refreshBenefits 恢复真实会员）
    setIsMember(isTestMember)
    setQuota(isTestMember ? 999 : 0)
    // ② 内部视图：无条件从本地开关同步（开即真、退即假）—— 必须用存储值本身，不能只写"为真时才置真"
    setIsInternal(Taro.getStorageSync('isInternal') || false)
    // ③ 非测试会员时向后端核对真实会员（退出测试态后恢复真实付费会员）
    if (!isTestMember) {
      refreshBenefits()
    }
    // 监听测试会员激活 / 内部视图状态变化
    const onTestMemberActivated = () => {
      setQuota(999)
      setIsMember(true)
    }
    const onInternalStatusChanged = () => {
      setIsInternal(Taro.getStorageSync('isInternal') || false)
    }
    eventCenter.on('testMemberActivated', onTestMemberActivated)
    eventCenter.on('internalStatusChanged', onInternalStatusChanged)
  })
```

### 改动 ②：删除冗余的旧 `benefits/status` useEffect（当前 L258-277）
```tsx
// 整段删除（refreshBenefits 已接管真实会员同步，避免双源冲突写 isMember）
  // 查询权益状态（数据库）
  useEffect(() => {
    const openid = getOpenid()
    if (!openid) return
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) return
    Network.containerRequest({
      url: '/api/payment/benefits/status',
      method: 'GET',
    }).then(res => { ... }).catch(() => {})
  }, [showResult])
```

### 改动 ③：`refreshBenefits` 后端契约务必核实（当前 L219-236）
当前它调 `/api/payment/benefits` 且用 `authToken` 鉴权、读取 `{data:{quota,is_member}}`。请确认：
- 后端**确实存在** `/api/payment/benefits` 且返回上述结构；或
- 若不存在/不确定，**改为复用已验证的 `/api/payment/benefits/status`（containerRequest + openid）**，响应结构为 `{data:{singleQuota, isActive}}`，把 `setQuota(resData.data.singleQuota||0); setIsMember(resData.data.isActive||false)`。
> 注意：`refreshBenefits` 第一行 `if (!token) return` 对**真实会员**无害（他们有 token）；测试会员退出由改动①的 `setIsMember(isTestMember)` 直接复位，不依赖它。

### 保持不变
- L178 `const [isInternal, setIsInternal] = useState(...)` 的 setter 已加，无需再动。
- `refreshBenefits` 函数体本身可保留（仅核对上面契约）。

---

## 三、验证清单（导出后交 WorkBuddy grep 复核）
1. `index.tsx` 中 `setIsInternal(false)` 至少出现 1 次（改动① 的 `setIsInternal(Taro.getStorageSync('isInternal') || false)` 即覆盖）。
2. `useDidShow#1` 含 `eventCenter.on('internalStatusChanged'`。
3. `useDidShow#1` 含无条件 `setIsMember(isTestMember)`（非仅 `if(isTestMember)` 置真）。
4. 旧的 `benefits/status` 整段 `useEffect` 已删除（grep `useEffect` 与 `benefits/status` 不应再成对出现于同一查询块）。
5. 真机：开测试会员→四功能跑→「我的」退会员→**直接返回首页**（不重开）→ 数字盘/付费/命理全消失；开内部密码→返回首页确认出现→内部页退出→返回首页确认消失。
