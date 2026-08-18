# 支付链路修复指令（编程 AI 整体覆盖/定向修改）

**背景**：体验版真机测试暴露两个阻断支付的 bug。请按以下 4 处精确修改，**不要改动其他任何文件**，改完跑 `pnpm validate` 确认通过。

---

## 修复 1：pages/payment/index.tsx（第 84 行附近）

支付成功后跳"历史记录"页，但 history 是底部 tabBar 页，不能用 `navigateTo`（会报 `can not navigate to a tab bar page`）。

**修改**：把
```ts
setTimeout(() => {
  Taro.navigateTo({ url: '/pages/history/index' })
}, 1500)
```
改为
```ts
setTimeout(() => {
  Taro.switchTab({ url: '/pages/history/index' })
}, 1500)
```

---

## 修复 2：pages/profile/index.tsx（第 44 行附近）

"我的"页点历史记录按钮，同样跳 tabBar 页用了 `navigateTo`。

**修改**：把
```ts
Taro.navigateTo({ url: '/pages/history/index' })
```
改为
```ts
Taro.switchTab({ url: '/pages/history/index' })
```

---

## 修复 3：network.ts（在 `export namespace Network { ... }` 内部，紧接 `getContainerCloud` 函数定义之后新增）

用于根治 `cloud.callContainer` 首次调用 102002 超时（跨环境实例初始化耗时叠加微信网关路由 > 15 秒上限）。提前预热，把首次开销挪到 app 启动期。

**新增**（在 `getContainerCloud` 函数体结束的 `}` 之后、`containerRequest` 之前或之后均可，只要在 namespace 内）：
```ts
  /**
   * 预热跨环境云调用实例（app 启动时调用，避免用户首次点支付时 callContainer 跨环境 init 叠加网关路由 > 15s 超时 102002）
   */
  export const preloadContainerCloud = () => {
    getContainerCloud().catch((e) => {
      console.warn('[Network] preload container cloud failed', e)
    })
  }
```

---

## 修复 4：app.tsx（在 useEffect 的 isWeapp 分支内，initCloud/login 之后调用预热；顶部 import 补一行）

**顶部 import 新增**（保留 `import './polyfills'` 在最前，本行放在其他 import 之间即可）：
```ts
import { preloadContainerCloud } from '@/network'
```

**useEffect 内修改为**：
```ts
  useEffect(() => {
    const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP
    if (isWeapp) {
      const ok = initCloud()
      if (ok) {
        login().catch(() => {})
        preloadContainerCloud() // 新增：提前预热跨环境云调用，避免首次支付 callContainer 102002 超时
      }
    }
  }, [])
```

---

## 验证（你改完后）

1. `pnpm validate` 通过（编译无错）。
2. 用户重新扫体验版二维码，进小程序后：
   - 首页/解读页点"解锁完整方案"的 ¥38 按钮 → 应能**调起微信支付窗口**（不再 102002 超时、不再 navigateTo 报错）。
   - 点底部"我的"tab → 点历史记录入口 → 应正常跳到历史页（不再报 navigateTo tab bar 错）。
   - 支付成功后 → 应跳到历史 tab 页（switchTab 生效）。

**注意**：本修复只动前端 4 处。后端 v3 不动。`/api/payment/create-order` 用真实 openid 时能否成功，取决于商户号是否已绑定小程序 AppID（wx59ff44101d3bfb0e），由用户真机测试时从 CloudBase 后端日志确认（代码已 log 微信 400 完整原因）。
