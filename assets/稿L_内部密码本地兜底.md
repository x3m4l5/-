# 稿L · 内部密码"后端为主 + 本地兜底"改造

> 给编程 AI 的指令稿。目标：内部视图解锁优先走后端 `/api/internal/verify`（密码可在控制台 SQL 改、免部署）；当后端不可达（云托管抖动 / 测试环境断网 / 容器调用失败）时，前端用本地写死密码 `wenying2026` 兜底解锁，解决"调用不了后端就开不了内部视图"的痛点。

## 一、当前结构（v20 真代码）
- `src/pages/internal/index.tsx`
  - L24-41：测试会员 `${'273456'}` 纯本地解锁（`setStorageSync('isTestMember','1')` + `testMemberQuota=999`），不调后端。
  - L43-73：`handleSubmit` 真实路径 —— `try` 调 `/api/internal/verify`，成功(`code===200 && data.ok`)才 `setStorageSync('isInternal', true)`；`catch` 只弹"验证失败，请重试"（L68-70），**断网时直接失败、无法解锁**。
- 后端 `server/src/payment/interpretation.controller.ts` L116/L135-138：本身已有 MySQL→硬编码 `wenying2026` 的 fallback。本稿**不改后端**，只在前端补一层"网络层"兜底。

## 二、改造方案（仅改 `src/pages/internal/index.tsx` 的 catch 分支）

将 L68-70 的 `catch` 分支替换为"本地兜底"逻辑（其余 try 内成功/密码错误逻辑不变）：

```ts
    } catch (err) {
      // 后端不可达（云托管抖动 / 测试环境断网 / 容器调用失败）时，用本地兜底密码解锁内部视图
      // 与后端 interpretation.controller.ts 的 hardcoded fallback 保持一致：wenying2026
      console.warn('[Internal] backend unreachable, try local fallback:', err)
      if (pwd.trim() === 'wenying2026') {
        Taro.setStorageSync('isInternal', true)
        Taro.showToast({
          title: '已切换内部视图（本地兜底）',
          icon: 'success',
          duration: 1500
        })
        setTimeout(() => {
          Taro.navigateBack()
        }, 1500)
      } else {
        setError('验证失败，请重试')
      }
    }
```

> 说明：仅当 `Network.containerRequest` **抛出异常（网络/后端不可达）**时才走兜底；若后端可达但返回错误（如 500），走 `try` 内的 `else` 分支提示"密码错误"，不触发兜底——避免掩盖"密码输错"。

## 三、验收标准（WorkBuddy 会逐行核验）
1. ✅ 后端可达 + 密码正确 → 仍走 `/api/internal/verify` 成功解锁（原有逻辑不变）。
2. ✅ 后端可达 + 密码错 → 仍提示"密码错误"（不变）。
3. ✅ 后端不可达（断网/容器失败）时，输入 `wenying2026` → 前端本地解锁内部视图，toast 显示"已切换内部视图（本地兜底）"。
4. ✅ 后端不可达 + 输入非 `wenying2026` → 仍提示"验证失败，请重试"。
5. ✅ 测试会员 `273456` 本地解锁逻辑（L24-41）**不受影响**，仍正常。
6. ✅ 仅改动前端 `internal/index.tsx` 的 catch 分支，后端 `server/` 不动，`isInternal` 在其他页面的守卫逻辑（`index.tsx:1126 / history-detail:269,556,583,604,607` 等）不动。

## 四、明确不动项（红线）
- 数字盘守卫（`isInternal || isMember`）、付费联合码解读、`getPaidKnowledge` 付费库逻辑、历史标签 `accessType`、稿K 的主页主推 UI —— **一律不动**。
- 后端 `/api/internal/verify` 保留（仍作为主路径），不删除。

## 五、交付铁律（沿用）
- 真机/模拟器实跑：分别测"联网输对密码""联网输错""断网输 wenying2026""断网输错""输 273456 开测试会员"五种场景确认。
- 改动仅限 `src/pages/internal/index.tsx` 的 catch 分支。
