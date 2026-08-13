# 稿S：TailwindCSS → 微信 WXSS 兼容治本（覆盖版）

你是项目AI。本包是 WorkBuddy 产出的"治本覆盖包"，只需**按路径原样覆盖**，不要自由发挥、不要重写、不要重构。

## 背景
微信小程序 WXSS 解析器不支持 `@supports` / `:has()` / `:where()` / `color(display-p3 ...)`，而 TailwindCSS v4 会产出这些语法，导致导入微信开发者工具后白屏 / UI 错位乱。之前 WB 只是本地临时手修产物（治标），每次重新构建还会复发。本次从**构建链路源头**修掉，彻底治本。

## 你要做的（照做，不发挥）
1. 解压本 zip，把 `projects/` 目录下的文件**原样覆盖**进你的代码仓库根目录（路径已对齐）：
   - `projects/config/postcss-fix-initial.js`  —— PostCSS 插件，已含 `:where` 平衡括号修复（朴素正则会留 `)` 残骸导致白屏）
   - `projects/scripts/fix-weapp-wxss.js`     —— 递归清理脚本，括号平衡扫描（双重保险）
   - `projects/package.json`                  —— `build:weapp` 已接 `&& node scripts/fix-weapp-wxss.js`
   - `projects/config/index.ts`               —— 已接入 `postcss-fix-initial` 插件 + postcss 配置段
2. 运行 `pnpm build:weapp` 重新构建微信小程序产物。
3. 构建后按下方"核验"递归检查 `dist-weapp` 下所有 `.wxss`，确认零不兼容语法。

## 核验（必须做，递归）
在 `dist-weapp` 目录下**递归**检查（不要只查顶层，grep 要带 `-r` / `--include=*.wxss`）：
- 无 `@supports`
- 无 `:has(`
- 无 `display-p3`
- 无 `:where(`
- 无残括号 `)){` / ` ){` / `>>`

以上任一出现即未修干净，需重查。`:initial` **允许保留**（强改 `:0` 会让行高/字重变量生效致 UI 错乱），不要把它加进 grep。
确认干净后回复"已覆盖并构建完成，递归核验通过"。

## 红线
- 仅覆盖本包列出的 4 个文件，严禁改其他任何文件。
- 严禁重写 / 重构 / 加脚本。
- 若这 4 个文件在你仓库里路径对不上、或覆盖后 build 报错，先停下回报，不要自行调整。
