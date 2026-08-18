# 稿V：实时页（index.tsx）身份状态即时刷新 —— 修复退出会员/内部视图后内容不刷新的 stale-state

> 适用包：当前 working 的 Taro 小程序源码（`projects/src/pages/index/index.tsx`）
> 目的：修复「在「我的」页退出测试会员、或在内部页退出内部视图后，直接返回仍挂在页面栈里的 index 实时页，会员/内部内容不立即消失」的问题。
> 涉及文件：**仅 `pages/index/index.tsx` 一处**，无需改动 profile / internal 页（那两页的退出按钮就在本页，已就地复位）。

---

## 一、根因（已读一手源码核实）

`pages/index/index.tsx` 是底部 tab 页，退出会员/内部视图发生在别的页面（profile / internal），返回 index 时页面**未重挂载**，但身份状态没被重新同步：

1. **L170** `const [isInternal] = useState(() => Taro.getStorageSync('isInternal') || false)`
   —— `isInternal` 是**挂载时一次性读取的常量，没有 setter**，之后永远不会更新。内部页退出时已 `removeStorageSync('isInternal')` 并 `eventCenter.trigger('internalStatusChanged')`，但 index 既没重读存储、也没订阅该事件 → 内部内容残留。

2. **L61-73** `useDidShow#1` 只写 `if (isTestMember) { setQuota(999); setIsMember(true) }`，**从不把 isMember 置回 false**；且只 `eventCenter.on('testMemberActivated', ...)`，**没订阅 `internalStatusChanged`**。
   —— 「我的」页退出测试会员（`removeStorageSync('isTestMember')`）后，index 的 `isMember` 仍为 true → 会员内容残留。

3. 真实会员（付费）状态来自后端 `GET /api/payment/benefits/status`（L231-249 的 useEffect，依赖 `[showResult]`）。切换 tab 返回时 `showResult` 未必变化 → 该回查不触发，导致「无条件复位 isMember」会误伤真实会员。

**修复原则**：每次 `useDidShow` 无条件从存储重同步两个身份；非测试会员时调用后端回查恢复真实会员；订阅 `internalStatusChanged` 兜底即时刷新。

---

## 二、具体改动（3 处，均在同一文件）

### 改动 ①：L170 给 `isInternal` 增加 setter
```tsx
// 旧
const [isInternal] = useState(() => Taro.getStorageSync('isInternal') || false) // 内部模式（通过关于页隐藏入口触发）
// 新
const [isInternal, setIsInternal] = useState(() => Taro.getStorageSync('isInternal') || false) // 内部模式（通过关于页隐藏入口触发）
```

### 改动 ②：L231-249 把权益查询抽成可复用函数 `refreshBenefits`
```tsx
// 旧（整段 useEffect 内联）
  // 查询权益状态（数据库）
  useEffect(() => {
    const openid = getOpenid()
    if (!openid) return

    // 如果是测试会员，跳过数据库查询
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) return

    Network.containerRequest({
      url: '/api/payment/benefits/status',
      method: 'GET',
    }).then(res => {
      const resData = res?.data as any
      if (resData?.code === 200 && resData?.data) {
        setQuota(resData.data.singleQuota || 0)
        setIsMember(resData.data.isActive || false)
      }
    }).catch(() => {})
  }, [showResult])

// 新（抽成 useCallback，供 useDidShow 复用）
  // 查询权益状态（数据库）—— 抽成可复用函数，供 useDidShow 在退出测试态后重新核对真实会员
  const refreshBenefits = useCallback(() => {
    const openid = getOpenid()
    if (!openid) return

    // 如果是测试会员，跳过数据库查询
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) return

    Network.containerRequest({
      url: '/api/payment/benefits/status',
      method: 'GET',
    }).then(res => {
      const resData = res?.data as any
      if (resData?.code === 200 && resData?.data) {
        setQuota(resData.data.singleQuota || 0)
        setIsMember(resData.data.isActive || false)
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    refreshBenefits()
  }, [showResult, refreshBenefits])
```
> 注：`useCallback` 已在文件顶部 import（L1：`import { useState, useRef, useCallback, useEffect } from 'react'`），无需新增导入。

### 改动 ③：L61-73 重写 `useDidShow#1`，无条件重同步身份 + 订阅内部视图事件
```tsx
// 旧
  // 每次页面显示时检查测试会员状态
  useDidShow(() => {
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    if (isTestMember) {
      setQuota(999)
      setIsMember(true)
    }
    // 监听测试会员激活事件
    const onTestMemberActivated = () => {
      setQuota(999)
      setIsMember(true)
    }
    eventCenter.on('testMemberActivated', onTestMemberActivated)
  })

// 新
  // 每次页面显示时同步身份状态（修复退出会员/内部视图后内容不刷新的 stale-state）
  useDidShow(() => {
    const isTestMember = Taro.getStorageSync('isTestMember') === '1'
    // 无条件重置会员态：测试会员直接定真/假；非测试会员先置假，再向后端核对真实会员
    setIsMember(isTestMember)
    setQuota(isTestMember ? 999 : 0)
    // 内部视图只看本地开关，退出即消失，进入即出现
    setIsInternal(Taro.getStorageSync('isInternal') || false)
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

---

## 三、为什么这版不会误伤真实会员
- 内部视图只有本地开关（无后端），`setIsInternal(getStorageSync('isInternal'))` 重读 100% 正确。
- 会员态：退出测试态时先 `setIsMember(false)` + `setQuota(0)`，随即 `refreshBenefits()` 向后端 `/api/payment/benefits/status` 核对；真实付费会员会在回查成功后重新 `setIsMember(true)`，至多短暂闪一下即恢复，不会丢权限。
- 测试会员（273456）退出后：`isTestMember` 存储已清 → `setIsMember(false)`，且无真实会员 → 保持免费态，正确。

## 四、验证清单（导出后交给 WorkBuddy 用脚本 grep 复核 + 真机点数）
1. `index.tsx` L170 含 `setIsInternal`（不再是无 setter 的解构）。
2. `useDidShow#1` 含 `setIsInternal(` 与 `eventCenter.on('internalStatusChanged'` 与 `refreshBenefits()`。
3. 文件内新增 `const refreshBenefits = useCallback(` 定义，且无残留旧的内联 `useEffect` 权益查询（旧 L231-249 那段删除）。
4. 真机：开测试会员(273456) → 四功能跑一遍 → 「我的」退出测试会员 → **直接返回 index**（不重开小程序）→ 确认数字盘/付费/命理三块全部消失；再开内部视图（关于页连点7下）→ 返回 index 确认命理三块+数字盘出现 → 内部页退出 → 返回 index 确认消失。
5. 真机：真实会员（或测试会员）状态下，切换 tab 来回，确认会员内容稳定不闪退。

---

## 五、验收口径（与历史页对照）
- 历史页（history-detail）每次新打开即重建状态，本 bug 与它无关，无需改。
- 本稿仅修复 **实时页 index** 的 stale-state；组合身份（会员+内部视图并集解锁）、权限守卫逻辑维持现状，不在本稿范围。
