# 稿H：真实会员历史标签补全（稿G 标签写端偏差修正）

> 基于 v17 包（project_20260804_164030.tar.gz，commit bb566c4）真代码核验。稿G 数字盘三处已全部 PASS；标签写端基础设施已做，但**调用方用 `isTestMember` 而非真实会员态 `isMember` 决定 'member' 标签，导致真实付费会员被误标为"免费"**。本稿补缺。

## 一、核验已 PASS 项（稿G）
- ✅ 数字盘三处守卫统一为 `isInternal || isMember`（剔除消耗）：`src/pages/index/index.tsx` L1120、`src/pages/history-detail/index.tsx` L269、L556。
- ✅ 不动项保住：index.tsx L949 基础信息（会员/消耗可见）、history-detail.tsx L285 文影付费联合码解读（付费守卫）。
- ✅ `src/utils/history.ts`：saveRecord 参数接口(L81) + 创建 record 写入(L101) 已加 `accessType`；index.tsx `saveHistory` 接受 `memberTag` 并传入(L442)；消耗态教育记录经 L313 `updateRecordById` 标 `'consumed'`。
- ✅ `src/pages/history/index.tsx` L212/217/222 列表标签渲染完好（会员/已消耗/免费）。

## 二、偏差（待修）
`src/pages/index/index.tsx` 四处 `saveHistory` 调用只用 `Taro.getStorageSync('isTestMember')` 判断 'member'，**未用真实会员态 `isMember`（组件状态 L167，由 benefits/status 赋值 L271）**：
- L482 / L498 / L518（生日 / 手机 / 姓名）：`Taro.getStorageSync('isTestMember') ? 'member' : 'free'`
- L536（文影）：硬编码 `'free'`

→ 真实付费会员（isMember=true、非测试态）解读后，历史标签显「免费」而非「会员」。不符合稿G"isMember ? 'member'"意图。

## 三、修复（4 处，改用"真实会员 或 测试会员"判定）
L482 / L498 / L518 改为：
```tsx
saveHistory('birthday' /* 或 phone / name */, `${y}年${m}月${d}日`, r, false, (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free')
```
L536（文影）改为：
```tsx
saveHistory('education', `${y}年${m}月${d}日 ${eduGender}`, r, false, (isMember || Taro.getStorageSync('isTestMember')) ? 'member' : 'free')
```
说明：
- `isMember` 为组件级状态，四处调用点均在 `handleCalculate` 内，闭包可访问 L167 的 `isMember`。
- 测试会员存储位 `'1'` 仍兼容（truthy 判定）。
- 文影消耗成功后由 L313 `updateRecordById` 覆盖为 `'consumed'`，与本次 'member' 判定不冲突。
- 生日/手机/姓名三功能本就免费，'consumed' 不适用，故 `'member' : 'free'` 即可。

## 四、验收
- 真实会员态解读任意功能 → 历史列表显「会员」。
- 测试会员态 → 仍显「会员」。
- 消耗一次文影 → 显「已消耗」（L313 不变）。
- 普通用户 → 显「免费」。
- 数字盘显隐规则不受影响（稿G 已定：仅内部或会员可见，消耗不显）。

## 五、交付铁律（沿用）
1. 真 build 部署（手动上传代码包，镜像拉取模式不重编）。
2. 出包后 WorkBuddy 真解包逐行核验（自报 PASS 不算数）。
3. 改完附变更视图/diff，说明每处对应本稿哪条。
