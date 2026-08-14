# 稿T2：微信小程序 CSS 变量根因修复（独立 page 块）

## 根因（已用产物核验确认）
源码 `src/app.css` 里主题变量定义在 `:root, page, root-portal { --background:#F8F6F0; ... }` 多选择器块中。
weapp-tailwindcss 编译时，把该块转成含 `:host` 的选择器列表：
`page,.tw-root,wx-root-portal-content,page,root-portal,:host{--background:#F8F6F0;...}`
微信小程序普通页面不支持 `:host` 伪类，按 CSS 规范**整条选择器列表失效**——连 `page` 变量也一起丢失。
结果：600+ 处 `var()` 在微信里全部失效 → 元素失去尺寸/定位 → 卡片重叠、标题与输入框叠在一起。
浏览器里 `:root` 有效，整条规则存活，所以 H5 预览正常。这与稿S 修的"白屏语法"是两码事。

## 修复动作（只追加，不改动原块）
在 `src/app.css` 文件**末尾追加**一个独立的 `page { ... }` 变量块，变量值从上方 `:root,page,root-portal` 块**原样复制**（一个字不改）。
这样编译后产物会出现纯 `page{--background:#F8F6F0;...}` 独立块（无 `:host` 掺和），微信认 `page` → 变量生效 → 不重叠。

## 纪律红线
- 只"追加"独立 page 块，**严禁删除/修改**原有的 `:root, page, root-portal { ... }` 块（浏览器/H5 端要靠它）。
- page 块里的变量值必须与原来完全一致，不得自行改颜色/尺寸。
- 严禁重构、严禁改 H5/后端、严禁动稿S 已修的 @supports 等清理逻辑。
- 改完必须 `pnpm build:weapp` 重新构建并核验。

## 验证（重 build 后必须做）
1. `pnpm build:weapp` 重新构建
2. 打开产物 `dist-weapp/app-origin.wxss`，确认存在纯 `page{--background:#F8F6F0;--spacing...}` 独立块（注意是独立 `page{`，不是 `page,.tw-root,...,:host{`）
3. 用微信开发者工具导入 `dist-weapp`，首页卡片不再重叠、标题与输入框不叠 = 修复成功
4. 递归核验所有 `.wxss` 仍无 @supports/:has(/display-p3/:where(/)){（稿S 修复不能丢）
