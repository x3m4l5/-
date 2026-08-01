# 稿B补充2：history-detail 整页漏做 + 历史列表码泄漏 + education 错标付费

> 验收基线：`D:\project_20260801_203115.tar.gz`（解压 v10）
> 验收方式：真代码逐行核对（非 AI 自报）

## 验收结论
稿B补充的前端返工，**功能页(index)已做对**，但 **history-detail 整页漏做**，外加两处遗留泄漏（历史列表、education 错标付费）。

### ✅ 已真落地（v10）
- 内部验证页 `/pages/internal/index` 真建，调 `/api/internal/verify` 并存 `storage.isInternal` ✅
- `index.tsx:151` `isInternal` 改读本地存储（`useState(() => Taro.getStorageSync('isInternal') || false)`）✅
- `index.tsx` 非 education 三块已加 `isInternal &&` 守卫（978/992/1024/1063/1089）✅
- `PaidUnlockArea:362` 三块 `isInternal &&` 守卫 ✅
- consume 契约已对齐：`index.tsx:234-245` 发 `{ birthday }`、读 `{ code:200, data.success, data.quota }` ✅
- `quota` 读 `singleQuota`（201/216）、`membership` 读扁平 `isActive`（202/217）✅

### ❌ 仍需返工（7 项，附真代码行号）
1. **history-detail 整页未读 `isInternal`**（grep 零命中）→ 内部守卫机制在该页完全缺失。
2. **education 分支（`renderEducationResult:100-167`）仍裸显** `DigitalDisk:112` + `主性格联合码 ${efgCode}:117` → 违反铁律"文影专属成长方案彻底不显示数字盘/主联合码"，且把码数字亮给普通用户。
3. **非 education 分支（`renderFullResult:311-390`）** `DigitalDisk:332` + `12组联合码:344` + 血亲三块(376-383) **全无条件渲染、无 `isInternal` 守卫** → 普通用户看得到命理 + 码数字。
4. **码数字裸显**：`history-detail:117`（`主性格联合码${efgCode}`）、`:356`（`<Text>{code}</Text>`）。
5. **历史列表泄漏码**：`index.tsx:358` `summaryParts.push(\`联合码: ${resultData.codes.slice(0,3).join('/')}\`)`，`history/index.tsx:207` 展示 → 所有用户历史列表看到"联合码:xxx/xxx/xxx"。
6. **education 仍错标付费**：`index.tsx:467` `saveHistory('education', …, r, true)` 硬传 `isPaid=true`（免费预览也带"付费"徽标）—— 旧 bug 未修。
7. **history-detail 无"用1次解锁"按钮** → 用户"从历史记录消耗次数"核心诉求仍未实现。

### 返工指令
- history-detail 顶部加 `const isInternal = Taro.getStorageSync('isInternal') || false`。
- education 分支：删除 `<DigitalDisk>(112)` 与"主性格联合码"卡片(117)；education 只显示 `eduInterp` 成长方案四段（性格特质/天赋优势/成长短板/科学教育建议）。
- 非 education 分支：`DigitalDisk(332)` / `12组联合码(344)` / 血亲三块(376-383) 全部用 `{isInternal && (…)}` 包住。
- 全页删除裸露 `{code}` / `${efgCode}` 文本（117、356）。
- `index.tsx:358` summary 改为中性（如"已生成专属成长方案解读"），**不得含"联合码"/码数字**。
- `index.tsx:467` education 免费预览改 `isPaid=false`；仅 `consume` 成功解锁后才以付费态存/标记。
- history-detail 加"用1次解读解锁"按钮：调 `/api/interpretation/consume({ birthday })`，成功后将 `fullText` 合并进该记录（**UPDATE 既有记录，不新增第二条**）。

### 改完 grep 复核
- 全前端 UI 文案 grep `联合码|全码|数字盘|主性格联合码` → education 分支 **0 命中**；非 education 命中处必须被 `isInternal &&` 包住。
- 全前端无 `{code}` / `${efgCode}` 裸显（内部模式也只内部算、不展示数字）。
- history-detail 顶部存在 `getStorageSync('isInternal')`。
- 历史列表（`history/index.tsx` 展示的 summary）不含"联合码"字样。
