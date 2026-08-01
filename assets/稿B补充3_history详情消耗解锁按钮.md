# 稿B补充3：history-detail 加"用1次解读解锁"按钮（钱包消耗落地）

> 验收基线：`D:\project_20260801_204157.tar.gz`（解压 v11）
> 验收方式：真代码逐行核对（非 AI 自报）
> 前置：稿B补充2 的 6/7 项已真落地（history-detail 读 isInternal、education 三块删除、非 education 四块 isInternal 守卫、历史列表去"联合码"、education isPaid=false）。本稿只补第 7 项。

## 验收结论（v11）
稿B补充2 返工 **6/7 真落地**，仅剩：
- **history-detail 整页无任何"用1次解读解锁"按钮**（grep `用1次|解锁|interpretation/consume|consume(` 在 history-detail 目录 **0 命中**）。
- 用户"从『我的』买了单次 → 去历史记录消耗那次额度"的核心诉求**仍未实现**：消耗按钮只在功能页 `index.tsx:924-934`（handleConsumeEdu，调 `/api/interpretation/consume`）存在，history-detail 没有。

## 改造指令（仅 history-detail 一页）
参照 `index.tsx:207-248` 的 consume 逻辑（已对齐后端契约：发 `{ birthday }`，读 `{ code:200, data.success, data.quota, data.fullText }`）。

1. **取 birthday**：history-detail 已有 `result` 与 `record`。从 `record` 里读取当初输入的生日（年/月/日；若记录存的是 `codes` 而非生日，则按 `numerology.ts` 反算或让后端用 codes 也可——**优先直接用记录里的生日字段**，与 index.tsx 保持一致）。
2. **顶部状态**：加 `const [unlocked, setUnlocked] = useState(false)`、`const [quota, setQuota] = useState(0)`、`const [consuming, setConsuming] = useState(false)`。
3. **判断已解锁**：`record` 若已含 `result.fullText`（或新增 `unlockedFullText` 字段）且 `isPaid` 为真 → 直接 `setUnlocked(true)`，不重复消耗。
4. **加按钮**（在 eduInterp 卡片下方 / 非 education 已解锁区下方，仅在 `!unlocked && !isInternal` 时显示）：
   ```
   用1次解读解锁完整方案（¥38）
   ```
   onClick → `handleConsume()`：
   - `setConsuming(true)`；`Taro.showLoading`
   - `Network.containerRequest({ url:'/api/interpretation/consume', method:'POST', data:{ birthday } })`
   - `code===200 && data.success` → `setUnlocked(true)`、`setQuota(data.quota||0)`、把 `data.fullText` 存入本地 state 并显示；
   - **合并进既有记录（UPDATE，不新增第二条）**：调现有历史更新接口/函数（参考 `history.ts` 的写入方式），把该条记录的 `unlockedFullText = data.fullText`、`isPaid=true` 写回（本地 `numerology_history_v3` + 云 `history_records` 若适用）。**严禁新增一条记录**（避免用户担心的"一条真消耗付费内容、一条没消耗只有免费"的两条）。
   - 会员态（`isActive`）→ 直接 `setUnlocked(true)` 无需消耗（与后端免扣一致）。
   - 失败 → `Taro.showToast({ title: data.msg||'消耗失败', icon:'none' })`。
   - `finally`：`setConsuming(false)`、`Taro.hideLoading()`。
5. **解锁后展示**：`unlocked && data.fullText` 渲染一个"完整方案解读"卡片（中性标题，不显示码数字），内容即后端返回的 `fullText`。

## 改完 grep 复核
- history-detail 顶部存在 `interpretation/consume` 调用（或 handleConsume 引用）。
- history-detail 存在"用1次解读解锁"按钮文本。
- 全前端无 `<Text>{code}</Text>` / `${efgCode}` 裸显（内部模式也只内部算、不展示数字）。
- 消耗成功后该记录重开仍显示解锁内容（验证 UPDATE 合并生效、未新增第二条）。

## 完成后
- 导出新包发 WB 复核；复核 PASS 后 WB 会把该包移入 `D:\WorkBuddyData\阶段性备份\` 作为"额度钱包+可见性分层"里程碑；被取代的旧包（v11）移入 `D:\WorkBuddyData\导出包归档\`。
