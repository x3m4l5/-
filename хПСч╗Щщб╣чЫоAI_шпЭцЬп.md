# 发给项目AI（原样转发，勿改口吻）

【WorkBuddy 指令·治本稿T2】

## 闸门四问（执行前先回）
1. **可行性**：把本次 zip 内的 `projects/src/app.css` 原样覆盖到仓库 `src/app.css`，并在末尾已有独立 `page{...}` 变量块（WB 已加好），技术上是否可行？
2. **隐患**：覆盖后原有 `:root,page,root-portal` 块是否完整保留（H5/浏览器端不能坏）？
3. **做法**：解压 zip → `projects/src/app.css` 按原路径覆盖 → `pnpm build:weapp` 重新构建。
4. **改动量**：仅覆盖这 1 个文件（app.css），无其他改动？

## 红线
- zip 内 `projects/src/app.css` 已是改好的版本（末尾含独立 page 变量块），你**只覆盖、不另写**。
- 严禁改其他文件、严禁重构、严禁动 H5/后端、严禁动稿S 的清理逻辑。
- 覆盖后必须重新 build。

## 执行后回执
回"已覆盖 src/app.css（含独立 page 块）；重新 build 完成；产物 app-origin.wxss 存在纯 page{--background:#F8F6F0;...} 独立块（非 :host 组合）；递归核验所有 .wxss 无 @supports/:has(/display-p3/:where(/)){" 即可。
