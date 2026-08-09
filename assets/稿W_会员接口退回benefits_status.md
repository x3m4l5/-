# 稿W：会员查询接口退回 `/api/payment/benefits/status`

## 背景（必读）
193338 版（稿V修正）把 `pages/index/index.tsx` 里会员查询接口从 `/api/payment/benefits/status` 改成了 `/api/payment/benefits`。但经全源码扫描发现：

- 全 app **其余 7 处**会员相关接口调用**全部仍用 `/api/payment/benefits/status`**，包括中央路径定义 `network.ts:104`、以及 `PaidUnlockArea / history-detail / payment / profile` 等页面。
- 仅 `pages/index/index.tsx` 被改成 `/benefits`，造成**前端内部不一致**。
- 后端（微信云托管 NestJS，沙箱外、项目AI不可见）几乎确定只接 `/status`（否则其余 7 处早失效）。

结论：**不能赌后端有没有 `/benefits`，应退回 `/status` 与全 app 对齐。**

## 改动（仅 1 个文件，2 行）
文件：`projects/src/pages/index/index.tsx`

将以下两处：
- L224：`url: '/api/payment/benefits',`（在 `refreshBenefits` 内）
- L275：`url: '/api/payment/benefits',`

**全部改为：**
```
url: '/api/payment/benefits/status',
```

**保持不变**（稿V修正的成果全部保留）：
- `useDidShow` 无条件同步会员态 + 内部视图态（L60-81）
- 订阅 `internalStatusChanged` 事件（L80）
- 退出内部视图复位（L77 `setIsInternal(getStorageSync('isInternal')||false)`）
- 旧 `benefits/status` useEffect 已删除

## 验证（项目AI出包后，由 WorkBuddy 复核）
- `pages/index/index.tsx` 中 `/api/payment/benefits` 出现次数 = **0**（即两处均已退回 `/status`）。
- `pages/index/index.tsx` 中 `/api/payment/benefits/status` 出现次数 = **≥2**（与全 app 一致）。
- 全 app 会员接口调用**统一为 `/status`**，无残留 `/benefits`（无 `/status`）写法。
- 稿V修正三标杆仍 PASS：退内部视图复位、订阅 `internalStatusChanged`、`setIsInternal` 复位逻辑在。

## 注意
- 此改动**只动前端接口字符串**，不动后端。后端接口保持 `/api/payment/benefits/status` 不变（即现状）。
- 出包后请确认 dist-weapp 刷新；上传审核前须替换为 prod 无密码构建。
