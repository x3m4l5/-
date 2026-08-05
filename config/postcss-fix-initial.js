// 修复 TailwindCSS v4 在微信小程序(WXSS)中不兼容的 CSS 语法
// 微信 WXSS 解析器不支持：:initial / :has() / color(display-p3 ...) / :where()
module.exports = () => ({
  postcssPlugin: 'postcss-fix-initial',
  // 1. :initial 值 -> 0
  Declaration(decl) {
    if (decl.value === 'initial') {
      decl.value = '0';
    }
    // 2. color(display-p3 ...) 色值 -> 等价 rgb
    if (/color\(\s*display-p3/i.test(decl.value)) {
      decl.value = decl.value.replace(/color\(\s*display-p3[^)]*\)/gi, 'rgb(0,0,0)');
    }
  },
  // 3. 选择器兼容：:has() 微信完全不支持 -> 删整条规则；:where() -> 剥离包装保留内部选择器
  Rule(rule) {
    if (!rule.selector) return;
    if (rule.selector.includes(':has(')) {
      rule.remove(); // Tailwind group-has-* 变体属渐进增强，删掉无功能损失
      return;
    }
    if (rule.selector.includes(':where(')) {
      rule.selector = rule.selector.replace(/:where\(([^)]*)\)/g, '$1');
    }
  },
  // 4. @supports 块：条件含 display-p3 的整块删除
  AtRule(atRule) {
    if (atRule.name === 'supports' && /display-p3/i.test(atRule.params)) {
      atRule.remove();
    }
  },
});
module.exports.postcss = true;
