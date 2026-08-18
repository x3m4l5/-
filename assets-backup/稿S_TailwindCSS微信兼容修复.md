项目AI 你好，发现一个编译兼容性问题需要修复：

## 问题

当前 Taro 项目用了 TailwindCSS v4.1.18，编译产出 `dist-weapp/app-origin.wxss` 和 `common.wxss` 中包含大量 CSS 自定义属性的 `:initial` 值，例如：
```css
--tw-rotate-x:initial;
--tw-skew-y:initial;
--tw-border-style:solid;
```

**微信小程序的 WXSS 解析器不支持 CSS 关键字 `initial`**，导致真机调试和线上报错：
```
./app-origin.wxss(1:17512): error at token ':'
```

## 修复方案

在 Taro 编译配置中加一个 PostCSS 插件，编译时自动把 `:initial` 替换为中性值 `:0`。

### 具体改法

1. 在项目根目录创建一个 PostCSS 插件文件 `config/postcss-fix-initial.js`：
```js
// 修复 TailwindCSS v4 在微信小程序中 :initial 关键字不兼容的问题
module.exports = () => ({
  postcssPlugin: 'postcss-fix-initial',
  Declaration(decl) {
    if (decl.value === 'initial') {
      decl.value = '0';
    }
  },
});
module.exports.postcss = true;
```

2. 在 `config/index.ts` 的 PostCSS 配置中引入该插件（找到 postcss 配置段，在 plugins 数组首部加 `${__dirname}/postcss-fix-initial`）：
```ts
postcss: {
  pxtransform: { enable: true },
  cssModules: { enable: false },
  url: { enable: true, config: { limit: 1024 } },
  htmltransform: { enable: false },
  // 新增：修复 TailwindCSS v4 initial 兼容性
  'postcss-fix-initial': { enable: true },
},
```

3. 构建时用 `TARO_ENV=weapp` 编译即可自动处理。

## 注意

- 这个修复只影响 `dist-weapp`（微信小程序产物），不影响 `dist-h5`（H5 网页版中 `initial` 是合法 CSS）
- WorkBuddy 已验证：修复后真机调试通过，无副作用
- 请导出时 `dist-weapp` 仍用 development 模式（含测试密码 273456/wenying2026，方便验证），正式上线前 WorkBuddy 会重编一份干净的 production 版
