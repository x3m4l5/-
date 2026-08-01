# 稿A 补充修正 —— pages/payment 支付调用必须走 containerRequest

> WB 用 v6 真代码（D:\project_20260801_194653.tar.gz 解压）核验稿A，发现修复2/修复3 在 `pages/payment/index.tsx` 用了**错误的传输通道**，体验版/生产会失效。本文件是给编程 AI 的补丁指令。

## 问题（确凿，已读真代码）
`pages/payment/index.tsx` 中有两处支付相关调用用了 `Network.request`：
- 第 21 行 `pollOrderStatus` 内：`const res = await Network.request({ url: \`/api/payment/order/status?outTradeNo=${outTradeNo}\`, method: 'GET' })`
- 第 83 行：`const benefitsRes = await Network.request({ url: '/api/payment/benefits/status', method: 'GET' })`

`Network.request` 会拼 `PROJECT_DOMAIN`（兜底 = 未备案测试域名 `*.sh.run.tcloudbase.com`），走 `Taro.request` 直连公网。
微信在体验版/生产**强制校验 request 合法域名**，该测试域名未备案、未配白名单 → 这两个调用被拦截。

**后果**：
1. 支付成功轮询永远失败 → 用户真付了钱也一直显示"支付确认中，请稍后查看"（修复2 在生产失效）；
2. 重复购买确认查不到 `singleRemain` → 弹窗静默不出现，连点仍会重复扣款（修复3 在生产失效）。

开发工具关掉"不校验合法域名"时能跑，所以 `pnpm validate` 看不出 → AI 自报 PASS 不实。
**对照**：同项目的 `PaidUnlockArea/index.tsx`（benefits 查询/创建订单/轮询，line 124/165/233）和本页 `create-order`（line 124）都用 `Network.containerRequest`（云调用通道，免域名、自动注入 X-WX-OPENID），唯独本页这两处漏了。

## 修复（与 PaidUnlockArea、create-order 保持一致）
把 `pages/payment/index.tsx` 两处 `Network.request` 改为 `Network.containerRequest`：

1. `pollOrderStatus` 内（约第 21 行）：
```ts
const res = await Network.containerRequest({
  url: `/api/payment/order/status?outTradeNo=${outTradeNo}`,
  method: 'GET',
})
```

2. benefits 查询（约第 83 行）：
```ts
const benefitsRes = await Network.containerRequest({
  url: '/api/payment/benefits/status',
  method: 'GET',
})
```
> 注：`containerRequest` 经 `cloud.callContainer` 自动注入 `X-WX-OPENID`，`benefits/status` 照常读取 openid，无需改后端。

## 顺手小修（非阻塞，建议一起做）
该页用 `Taro.showLoading` 起加载，但结束用的是 `safeHideToast()`（hideToast 关不掉 showLoading）→ loading 菊花可能不消失。
把第 130、154 行的 `safeHideToast()` 改为 `Taro.hideLoading()`（catch 分支 line 169 的 `safeHideToast()` 保留兜底即可）。

## 验收结论（WB 已逐行读 v6 真代码）
- ✅ 修复1 预热真发请求：`network.ts:94-116` 现真发 `cloud.callContainer` 到 `/api/payment/benefits/status`，根治 102002。
- ✅ 修复2（PaidUnlockArea 页）：轮询+无乐观成功+catch safeHideToast，全用 containerRequest，正确。
- ✅ 修复3（PaidUnlockArea 页）：singleRemain 确认弹窗在 createOrder 前，正确。
- ✅ 修复4 崩溃：两页均加 `safeHideToast`，`hideToast:fail` 崩溃根因消除。
- ✅ 后端：`benefits/status` 返回 `singleRemain`(=single_count)，退款也相应减 single_count（`benefits.repository.ts`）。
- ❌ **修复2/修复3 在 `pages/payment` 页因传输通道写错（Network.request）→ 体验版/生产失效，必须改完再发我复核。**
