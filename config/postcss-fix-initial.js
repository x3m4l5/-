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
