# 稿R：接入微信官方隐私授权接口（替代现有自定义弹窗）

> 发给：项目AI（扣子）｜ 类型：代码改动指令 ｜ WorkBuddy 核验后会给出新包导入路径

## 一、背景与目的

当前 `pages/index/index.tsx` 用的是**自定义弹窗 + 本地 `agreePrivacy()`**（`utils/privacy.ts` 的 `isPrivacyAgreed` 闸门）实现隐私同意。

但微信合规要求（developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize）：用户"同意"必须经由**官方 `<button open-type="agreePrivacyAuthorization">` 按钮**点击，微信才会在该点击同步"用户已同意"状态。**只本地记一笔不算数**——你声明了隐私收集却没走官方授权流，审核/线上可能被判不合规。

目标：接入官方隐私授权流，**同时保留现有本地 `agreePrivacy()` 记录**（首页闸门、付费前确认都依赖它，不能删）。

## 二、具体改动清单

### 1. `src/app.config.ts`
在配置对象里加一行（开发者工具内才能触发隐私弹窗检测）：
```ts
"__usePrivacyCheck__": true
```

### 2. `pages/index/index.tsx` 隐私弹窗
- "同意"按钮从普通按钮改为**官方授权按钮**（Taro 写法）：
  ```tsx
  <Button openType="agreePrivacyAuthorization" onAgreePrivacyAuthorization={handleAgreePrivacy}>
    同意
  </Button>
  ```
- `handleAgreePrivacy` 回调里：
  ① 调用 `agreePrivacy()` 写本地记录（保持现有 `isPrivacyAgreed` 闸门继续生效）
  ② `setShowPrivacyModal(false)` 关闭弹窗
  （微信在官方按钮点击时已自动同步同意，无需你额外调接口）
- "查看隐私协议"按钮：保留现有 `navigateTo` 到自家 `pages/privacy/index`；另可加 `wx.openPrivacyContract()` 作为"查看微信备案版指引"入口（可选）。

### 3. 弹窗触发条件（`useDidShow` 处）
把原来的 `if (!isPrivacyAgreed())` 改为同时判断微信侧：
```ts
wx.getPrivacySetting({
  success: (res) => {
    if (res.needAuthorization || !isPrivacyAgreed()) {
      setShowPrivacyModal(true)
    } else {
      setShowPrivacyModal(false)
      if (shouldShow('app_intro_dismissed')) setShowIntroModal(true)
    }
  },
  fail: () => { /* 兜底：按本地记录判断 */ if (!isPrivacyAgreed()) setShowPrivacyModal(true) }
})
```
即：**微信要求授权 或 本地未同意 → 都弹窗**。

### 4. （可选兜底）`src/app.tsx`
加全局监听，当前项目未调用 `getUserProfile`/`getPhoneNumber` 等强隐私接口，可暂缓，但加上更稳：
```ts
wx.onNeedPrivacyAuthorization((resolve) => {
  setShowPrivacyModal(true)
  // 用户点"同意"时调用 resolve()（在 handleAgreePrivacy 里补一行 resolve?.()）
})
```

## 三、约束

- **dev 与 prod 构建均生效**，不受密码注入影响，不改动业务功能、不触碰密码模块。
- 不删 `utils/privacy.ts` 的 `isPrivacyAgreed`/`agreePrivacy`（现有闸门逻辑继续用）。

## 四、验证（WorkBuddy 会核验）

- dev 含密码版（273456 / wenying2026）导入真机：首次打开弹官方同意窗，点"同意"→ 本地记录 + 微信同步，后续不再弹；历史记录 / 付费等功能正常。
- 源码核验点：① `app.config.ts` 含 `__usePrivacyCheck__` ② 同意按钮是 `agreePrivacyAuthorization` 类型 ③ `agreePrivacy()` 仍在点击回调里。

## 五、导出要求

改完后导出时：
- `dist-weapp` 用 **development 模式**（`NODE_ENV=development`，注入测试密码 273456 / wenying2026），方便真机验。
- `dist-h5` 用 production 模式。
- 两份目录都要打进导出包。
