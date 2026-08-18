# Bug1 内部视图联合码解读空白 — 覆盖指令（projectAI 专用）

> 【WorkBuddy 指令】以下 3 个文件**原样覆盖**到 Coze 仓库对应路径，覆盖后构建即可。
> **红线**：只覆盖这 3 个文件，严禁改其他任何文件、严禁重构、严禁加脚本、严禁自由发挥。
> 覆盖包：`D:/WorkBuddyData/coze_export/Bug1内部视图联合码解读修复_20260818_192924.zip`

## 覆盖清单（zip 内路径 → Coze 仓库路径）

| zip 内路径 | 覆盖到 Coze 路径 |
|---|---|
| `projects/server/src/payment/interpretation.controller.ts` | `/workspace/projects/server/src/payment/interpretation.controller.ts` |
| `projects/src/pages/index/index.tsx` | `/workspace/projects/src/pages/index/index.tsx` |
| `projects/src/pages/history-detail/index.tsx` | `/workspace/projects/src/pages/history-detail/index.tsx` |

## 本次改动目的（一句话，便于你确认没覆盖错）

- **后端 `interpretation.controller.ts`**：`/api/payment/interpretation/consume` 现接受 `code`（联合码，免生日计算）与 `isInternal`（内部视图=true 时**免额度校验、免扣减**）。内部视图直接拿全文，不会误扣用户额度。
- **前端 `index.tsx`（首页测算结果）**：内部视图/会员态新增 `paidFullText` 状态，`useEffect` 异步从后端拉全文（生产 H5 本地 safe 包只有 preview 无 fullText）。渲染卡片用 `paidFullText || paidKnowledgeText`。
- **前端 `history-detail/index.tsx`（历史详情）**：`useEffect` 增加 `isInternal` 分支——内部视图走后端接口取全文；渲染从 `paidUnlocked &&` 改为 `(paidUnlocked \|\| isInternal) &&`，内部视图直接展示完整方案。

## 构建验证（覆盖后必做）

- `build:server` ✅
- `build:web` ✅（H5 生产）
- `build:weapp` ✅（如仍需）

## 不涉及 / 不要动

- 不要动 `numerology.ts` 的 `SHISHEN_TO_BLOOD`（女命 正财=姑姑、正官=丈夫 已正确，无需改）。
- 不要动 `paid-knowledge.safe.json` / `paid-knowledge.json`（safe 桥不动）。
- 不要动任何 auth / CORS / refund 文件。
