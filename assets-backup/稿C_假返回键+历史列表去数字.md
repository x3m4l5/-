# 稿C：假返回键（导航栏双重）+ 历史列表"主性格:X"单数字

> 验收基线：`project_20260801_205445.tar.gz` 解压的 v12 真代码。以下行号均来自 v12。
> 两项都是**纯前端可见性 bug**，不涉及支付/后端，改完导出新包发 WB 真代码核验即可。

---

## Bug④ 假返回键（导航栏双重显示）

### 根因（真代码确认）
- `pages/index/index.tsx` 自己画了一整条自定义导航栏 `renderNavBar`（507–541 行）：顶部预留了 `statusBarHeight` 状态栏高度，下面放标题 + 返回箭头（ArrowLeft，522 行）。首页宫格（547 行）和结果页都用它。
- `pages/history-detail/index.tsx` 同理自绘导航栏（187–192 行、432–437 行，含 ArrowLeft + `goBack`）。
- 但这两个页面的 `.config.ts` **没设 `navigationStyle:'custom'`**，全局 `app.config.ts` 也没设 → 微信默认 `'default'` → **系统导航栏（带标题"文影数理盘"/"历史解读详情"）和自绘导航栏同时显示**。视觉上就像"两个返回键、其中一个嵌在背景里当装饰"——系统那个是 ghost（无交互或叠在自绘上），自绘箭头才是真能点的。

### 修复（两页配置加 `navigationStyle: 'custom'`）
这两页本来就用 `statusBarHeight` 预留了状态栏高度，切 custom **不会顶到刘海/状态栏**，安全。

**改动文件 1：`pages/index/index.config.ts`** —— 两个分支都加 `navigationStyle: 'custom'`：
```ts
export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '文影数理盘',
      navigationStyle: 'custom',        // ← 新增
      enableShareAppMessage: true,
      enableShareTimeline: true,
    })
  : {
      navigationBarTitleText: '文影数理盘',
      navigationStyle: 'custom',        // ← 新增
      enableShareAppMessage: true,
      enableShareTimeline: true,
    }
```

**改动文件 2：`pages/history-detail/index.config.ts`** —— 两个分支都加 `navigationStyle: 'custom'`：
```ts
export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '历史解读详情', navigationStyle: 'custom' })  // ← 新增
  : { navigationBarTitleText: '历史解读详情', navigationStyle: 'custom' }                   // ← 新增
```

### ⚠️ 注意
- 其他页面（history / payment / terms / privacy / profile / settings / internal）用的是**系统导航栏**，请**不要**给它们加 custom，保持原样。
- index 是 tabBar 首页，tab 页设 `navigationStyle:'custom'` 是支持的（底部 tabBar 仍在，仅顶部变自绘）。确认后真机进首页结果页，应只看到自绘返回键，系统 ghost 栏消失。

---

## Bug⑤ 历史列表"主性格:X"单数字泄漏

### 根因（真代码确认）
- `pages/index/index.tsx` 的 `saveHistory`（355 行）构造摘要 `summaryParts` 时，把单数字推给了用户可见摘要：
  - 362–364 行：`if (resultData?.lifeCode && type !== 'education') summaryParts.push(\`主性格: ${resultData.lifeCode}\`)`
  - 365–367 行：`if (resultData?.masterNum) summaryParts.push(\`主性格: ${resultData.masterNum}\`)`（**这行没有 education 守卫，连教育方案也会推**）
- `pages/history/index.tsx:118` 历史列表直接显示 `record.result_summary` → 普通用户在历史列表就能看到 `主性格: 3` 这类单数字。

### 修复（删除这两条 push）
**改动文件：`pages/index/index.tsx`（355–368 行的 `saveHistory` 内）**
把以下两段 **整段删除**（362–364、365–367 两个 if 块）：
```ts
    if (resultData?.lifeCode && type !== 'education') {
      summaryParts.push(`主性格: ${resultData.lifeCode}`)
    }
    if (resultData?.masterNum) {
      summaryParts.push(`主性格: ${resultData.masterNum}`)
    }
```
删除后：
- 非 education 摘要 = `'已生成多维特质解读'`（中性，无数字）
- education 摘要 = `'已生成专属成长方案解读'`（中性，无数字）
- fallback `'已解读'` 不受影响。

### ⚠️ 注意
- 不要动 `numerology.ts` 里 `主性格` 的**内部算法注释/变量名**（那些不在 UI 摘要，不用改）。
- 历史列表其它字段（feature_type、时间等）本来就是中性的，无需动。

---

## 验收清单（改完导出新包发 WB 核验）
1. `grep "navigationStyle: 'custom'"` 命中 `pages/index/index.config.ts` 与 `pages/history-detail/index.config.ts`（两页各两处）；
2. `grep "主性格:"` 在 `src` 中除 `numerology.ts`（内部算法）外，页面 UI 摘要相关 **0 命中**（确认 saveHistory 那段已删）；
3. 真机/preview 进首页结果页、历史详情页 → **只看到一个自绘返回键**（系统 ghost 导航栏消失）；
4. 历史列表中每条显示的摘要**不再含任何数字**（只有"已生成…解读"这类中性文案）。

> 这两项与已验收 PASS 的稿A/稿B 互不冲突（只动两个 .config.ts + saveHistory 一段），可单独发、单独验。
