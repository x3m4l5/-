// 修复 TailwindCSS v4 在微信小程序(WXSS)中不兼容的 CSS 语法
// 微信 WXSS 解析器不支持：@supports / :has() / color(display-p3 ...) / :where()
// :initial 保留不动（强改成 :0 会导致行高/字重/缓动变量生效，引发文字重叠/UI错乱）

module.exports = () => ({
  postcssPlugin: 'postcss-fix-initial',
  
  // 1. color(display-p3 ...) 色值 -> 等价 rgb
  Declaration(decl) {
    if (/color\(\s*display-p3/i.test(decl.value)) {
      decl.value = decl.value.replace(/color\(\s*display-p3[^)]*\)/gi, 'rgb(0,0,0)');
    }
  },

  // 2. 选择器兼容：:has() 微信完全不支持 -> 删整条规则；:where() -> 剥离包装保留内部选择器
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

  // 3. @supports 块：微信 WXSS 完全不支持（官方文档 at-rule 列表未收录）
  // 直接删除【所有】@supports 块（其内部 display-p3/backdrop-filter 属渐进增强，微信本就不支持）
  AtRule(atRule) {
    if (atRule.name === 'supports') {
      atRule.remove();
    }
  },
});
module.exports.postcss = true;
