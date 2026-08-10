# 稿R：修复主性格联合码解读缺失 + 数字盘放大无图 + 历史详情页付费引导异常

## 动作

请把附件 `稿R_修复主性格联合码解读缺失.zip` 里的 3 个文件按原路径原样覆盖到项目中：

- `src/utils/numerology-data-children.ts`
- `src/pages/history-detail/index.tsx`
- `src/components/DigitalDisk/index.tsx`

**只覆盖这 3 个文件，不要改其他任何文件，不要重构。**

## 修复内容

### 1. 主性格联合码解读显示「暂无解读」

**根因**：`src/utils/numerology-data-children.ts` 里的儿童成长版解读库只覆盖了 99 个码，而 81 组标准联合码里有 67 个缺失（例如 483、134、145、156、167、178、189、191、213、257、281、292、314、325、336、371、382、393、415 等）。实时页和历史详情页都调用 `getChildInterpretation(efgCode)`，码不在库里就返回 null，于是显示「暂无解读」。

**修复**：
- 从 `src/utils/paid-knowledge.json` 的 `fullText` 中自动提取每个缺失码的「先天性格特质」段落，生成兜底数据 `numerologyDataChildrenFallback`。
- 修改 `getChildInterpretation`：先查原库，没有再查兜底静态数据，若还缺失则运行时从 `paid-knowledge` 提取（dev/小程序完整包可用）。
- 这样 81 组标准联合码全覆盖，测试会员与真实会员看到的内容一致。

### 2. 数字盘点击放大后没图（微信小程序）

**根因**：微信小程序在 `fixed` 全屏弹层里直接渲染 `<svg>` 元素会全黑。

**修复**：微信小程序环境下，把 SVG 用 `react-dom/server` 序列化成字符串 → base64 → 用 `<Image>` 组件显示；H5 保持原来的 SVG 直接渲染不变。

### 3. 历史详情页底部显示「加载中」而非付费引导

**根因**：
1. 原条件 `(paidUnlocked || isInternal)` 让内部视图也进了「完整方案解读」内容区，但 H5 生产包没有 `fullText`，于是显示「加载中…」。
2. 付费引导按钮条件里用了 `!hasResult`，但 `hasResult = !!record?.result` 永远为 true，导致按钮根本不显示。

**修复**：
- 未解锁且非会员时统一显示引导卡片。
- 内部视图下无 `fullText` 时显示明确提示「当前为生产安全包，完整方案文本未包含…」，而非「加载中…」。
- 真实解锁/会员才显示「完整方案解读」内容区。

## 构建命令

覆盖后重新构建微信小程序包：

```bash
pnpm build:weapp
```

然后按常规把 `dist-weapp` 发给用户导入微信开发者工具验收。

## 验证点

1. 微信小程序里进入 education 类型历史详情 → 主性格联合码解读应显示具体解读（如 483 显示「4号严谨统筹+8号大局魄力+3号热情表达…」），不再是「暂无解读」。
2. 实时页「文影专属成长方案」结果页，主性格联合码解读板块应对 81 组任意码都显示内容。
3. 微信小程序里进入任意历史详情 → 点「数字能量盘」上方的「点击放大查看」→ 弹层里应能看到放大的数字盘图（不是全黑）。
4. 只开内部视图、未开会员/测试会员时，进入 education 类型的历史详情，滑到最底部「完整方案解读」区域应看到提示文案，而不是「加载中…」。
5. 普通非会员未解锁时应能看到「用1次解读解锁完整方案」按钮。
6. 测试会员与真实会员打开同一条 education 历史记录，主性格联合码解读和完整方案解读显示内容应一致。
7. H5 构建产物不因此次改动泄露 `fullText`（H5 仍走 `paid-knowledge.safe.json`，本次未改）。

## 注意

- `react-dom/server` 已在项目 `package.json` 依赖中，无需安装。
- 不要改动 `config/index.ts`、`config/prod.ts`、`config/dev.ts` 中的 H5 安全别名逻辑。
- 不要改动 `scripts/fix-weapp-wxss.js`。
