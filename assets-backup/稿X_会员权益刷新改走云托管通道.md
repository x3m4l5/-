# 稿X：会员权益刷新改走云托管通道（containerRequest）

## 背景
`pages/index/index.tsx` 的 `refreshBenefits` 函数（约 L219-236）用于：非测试会员时，回到首页向后端实时核对真实会员权益（余额 / 是否会员）。

当前它用的是 `Network.request`（直连公网域名）：

```ts
// pages/index/index.tsx  L223
const res = await Network.request({
  url: '/api/payment/benefits/status',
  method: 'GET',
})
```

但全 app 其余 7 处支付类调用（network.ts 中央路径、PaidUnlockArea、payment、profile、history-detail 等）全部使用 `Network.containerRequest`（微信云托管容器通道）。

**实测证据**：在浏览器直接访问默认公网域名 + `/api/payment/benefits/status` 会返回：
```json
{"code":400,"msg":"openid is required (from X-WX-OPENID header)","data":null}
```
这说明两点：
1. 后端路由 `/api/payment/benefits/status` **真实存在**；
2. **不带 `X-WX-OPENID` header 会被拒绝**。

而 `Network.request` 封装（network.ts L19-24）只拼 `PROJECT_DOMAIN` 前缀、**不自动携带任何 header**；因此小程序里该调用也会 400，导致真实付费会员回到首页时权益/余额刷不出来（界面不报错，静默失败）。本地用测试会员 273456 测不出来，因为测试会员走本地存储、根本不触发这个请求。

相反，`Network.containerRequest`（network.ts L75-88）走 `wx.cloud.callContainer`，**自动注入 openid**，且免域名白名单、免备案，与后端 create-order 取 openid 的逻辑一致。

## 改动（仅 1 行）
文件：`projects/src/pages/index/index.tsx`

| 位置 | 改前 | 改后 |
|---|---|---|
| L223 | `const res = await Network.request({` | `const res = await Network.containerRequest({` |

其余 `url` / `method` / 处理逻辑（L224-236）**保持不变**。`containerRequest` 已自动携带 `X-WX-SERVICE` 等服务头，无需新增 header。

## 复核标杆（WorkBuddy 会逐条 grep）
1. `index.tsx` 中 `Network.request(` 后接 `/api/payment/benefits/status` 的出现次数 = **0**
2. `index.tsx` 中 `Network.containerRequest(` 后接 `/api/payment/benefits/status` 的出现次数 = **1**
3. 全 app 其余支付接口仍使用 `containerRequest`（无回归）

## 验证
- 扣子出新包后，WorkBuddy 跑脚本按上面 3 条标杆复核。
- 真机：真实付费会员（非 273456）登录 → 回到首页 → 确认余额/会员态正确显示；退会员后回首页确认复位。
