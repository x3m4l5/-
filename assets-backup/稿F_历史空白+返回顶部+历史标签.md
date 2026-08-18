# 稿F：历史详情空白修复 + 返回顶部 + 历史标签区分

> WorkBuddy 已对 v15 包（project_20260804_151552.tar.gz）真代码核验，以下根因均来自真实代码行号，请逐项落实。

---

## 一、问题①：历史记录中"其他三个功能"（生日 / 手机号后四位 / 姓名）详情页空白（高优先）

### 重要前提（用户明确，务必遵守）
生日、手机号后四位、姓名 这三个功能**没有付费一说**（不像"文影专属成长方案"要消耗/会员）。
→ 它们的**主结果应直接对所有用户开放，绝不能用任何付费守卫（isMember / eduUnlocked）去遮挡**。

### 根因（已验证）
`src/pages/history-detail/index.tsx` 的 `renderFullResult()`（约 L534-615，负责 birthday/phone/name 三类）里，**所有内容块都被 `isInternal &&` 守卫**：
- 板块1 数理盘 `L556 {isInternal && <DigitalDisk .../>}`
- 板块2 12组联合码 `L568 {isInternal && renderResultCard(...)}`  ← 这是主结果
- 板块3 基础数字位血亲定位 `L601 {isInternal && renderBloodRelation(...)}`
- 板块4 十神关系分析 `L604 {isInternal && renderShiShenAnalysis(...)}`
- 板块5 血亲链推演 `L607 {isInternal && renderBloodChain(...)}`
- 板块6 免责声明 `L610 {renderDisclaimer()}` —— **唯一不守卫**

→ 普通/会员用户（isInternal=false）打开这三类历史，**只剩免责声明=整页空白**。

### 对比实时页（应以此为准对齐，不得发明新守卫）
`src/pages/index/index.tsx` 的 `renderResult()`（约 L1098-1233）对"其他三功能"的可见性是：
- **主结果「多维特质拆解」（12组联合码解读）`L1133` —— 无守卫，所有用户可见**
- 数理盘（数字盘）`L1119 {(isMember || eduUnlocked) && ...}` —— 会员/消耗可见
- 基础数字位 / 十神 / 血亲 `L1168/1207/1233 {isInternal && ...}` —— 仅内部可见

### 修复要求（历史页对齐实时页，且严格守住"联合码数字不显示"）
1. **板块2（12组联合码 = 主结果，`L568`）：把整块结构改成与实时页 `index.tsx` L1133-1165 一致，而非简单去掉 isInternal**：
   - **块级 `{isInternal &&` 去掉**（L568）—— 让"解读内容"对所有用户可见（三功能无付费，主结果本就该人人可见）。
   - **L580 原始数字 `{code}` 必须改为不显示原始码**：对齐实时页 L1145，只显示分组标签 `kbLabel`（如"81组/19组"），**绝不把"911"这类原始联合码数字露给非内部用户**（用户明确红线：联合码数字是锚点，不显示）。
   - **L584-586 的 `shiShen` 标签、L587-590 的 `bloodLabel` 标签必须加 `isInternal &&` 守卫**（对齐实时页 L1149/1154）—— 十神/血亲属防偷师深层内容，仅内部可见。
   - **L593 的 `interpretation` 解读文字保持对所有用户可见**（"具体解读内容可以"的体现）。
2. 板块1（数理盘，`L556`）：`isInternal` → 改为 `(isMember || eduUnlocked)`（对齐实时页 L1119）。⚠️ **此项仍待用户拍板**：早年规则曾要求"数字盘仅内部"，实时页放宽到"会员/消耗"，用户本次仅澄清了联合码、未表态数字盘；故暂保留与实时页一致，若用户后续要求数字盘也仅内部再改回 `isInternal`。
3. 板块3/4/5（基础数字位 / 十神 / 血亲，`L601/604/607`）：保持 `isInternal` 守卫（防偷师，对齐实时页）。
4. 板块6 免责声明：保持始终显示。
5. **严禁**把主结果整段包进 `isInternal` 或付费守卫；同时**严禁在"非内部可见"的板块里直接渲染原始联合码数字**（锚点必须藏，只显示分组标签）。

### 验收
- 普通用户（非会员、非内部）看一条 birthday/phone/name 历史 → **显示"12组联合码"主结果（非空白）**，且**只看得到分组标签（如"81组"）和解读文字，看不到任何原始联合码数字（如"911"）**；深层内容（数字盘 / 十神 / 血亲）不显。
- 内部人员 → 主结果 + 深层内容（含原始数字、十神、血亲标签）全显。
- 不再出现"只剩免责声明"的纯空白页。

---

## 二、问题②：解读页一键返回顶部不彻底（中优先）

### 根因（已验证）
`src/pages/index/index.tsx` 的 `scrollToTop`（约 L463-465）：
```ts
scrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' })
```
Taro 的 `ScrollView.scrollTo` **不识别 `behavior: 'smooth'`**（那是 Web API），只认 `duration` 参数。behavior 被静默忽略后，部分微信基础库下滚动落不到位 → 用户还要手动往上滑。

### 修复要求
1. 改为 Taro 写法：
```ts
scrollRef.current?.scrollTo?.({ top: 0, duration: 300 })
```
2. 核查 `index.tsx` 有多处 `<ScrollView ref={scrollRef}>`（L620/704/939/1116），确认返回顶部按钮所在 return 块的 scrollRef 绑定的是当前可见 ScrollView（条件渲染通常只挂一个，无碍；但请确认按钮与 ScrollView 在同一 return 块）。
3. 真机验证：长页下拉后点返回顶部，**scrollTop 精确归 0**，无需手动补滑。若仍差一点，改用滚动容器顶部锚点 `scrollIntoView`。

### 验收
真机实测返回顶部一步到位。

---

## 三、问题③：历史记录加"会员/消耗/免费"标签区分（中优先）

### 现状（已验证）
`src/utils/history.ts` 的 `HistoryRecord` 接口（L5-20）只有 `isPaid?` / `fullText?`，**无"会员解读 / 消耗解读 / 免费"区分字段**。`saveHistory`（index.tsx L425-442）只传 `isPaid`，不含访问来源。

### 修复要求
1. `history.ts`：`HistoryRecord` 接口新增 `accessType?: 'member' | 'consumed' | 'free'`。
2. 云端类型（如有 `saveHistoryToCloud` 入参约束）同步加该字段。
3. `index.tsx` 的 `saveHistory`（L425-442）内推导并写入：
   ```ts
   const accessType = isMember ? 'member' : (unlocked ? 'consumed' : 'free')
   ```
   传入 `saveRecord({ ..., accessType })`（`history.ts` saveRecord L69-110 接收并存储）。
4. `src/pages/history/index.tsx` 列表项：根据 `record.accessType` 渲染标签，例如：
   - `member` → 绿标「会员」
   - `consumed` → 橙标「消耗」
   - `free` → 灰标「免费」
5. （可选）`history-detail` 顶部也显示该标签。

### 验收
分别用会员态、消耗一次态、免费态各解读一条 → 历史列表对应记录显示正确标签，且旧记录（无 accessType）默认显示「免费」或不显示标签、不报错。

---

## 四、交付铁律（沿用，务必遵守）
1. **真 build 部署**：代码改动必须「手动上传代码包」走真 build，镜像拉取模式不会重编源码。
2. **守卫自检**：任何结果页不要把"主结果"整段包进 `isInternal` 守卫；且生日/手机/姓名三功能**无付费**，其主结果（12组联合码）必须**无守卫对所有用户开放**，绝不能用 isMember/eduUnlocked 付费守卫遮挡（参考稿D/本稿①教训）。**同时：非内部可见区块不得渲染原始联合码数字（锚点必须藏，只显示分组标签如"81组"），十神/血亲标签必须 `isInternal` 守卫。**
3. **出包后 WorkBuddy 真解包逐行核验**：扣子自报 PASS 不算数，WB 会读改后真代码核对行号。
4. 改完请附「变更视图/diff」供核验，并说明每处改动对应本稿哪一条。

---

## 五、本次不强制 / 留待下回合
- 历史同步"已同步 X 条"精确计数（当前仅文字"云端已同步/本地存储"）——非阻塞，下回合再补。
- 真实会员额度显示0——随真支付测试验证，不单独修（后端 benefits/status 逻辑已核验正确）。
