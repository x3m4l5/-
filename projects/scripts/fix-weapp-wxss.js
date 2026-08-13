const fs = require('fs');
const path = require('path');

// 括号平衡：从 start（应为 '('）找到匹配 ')'（支持任意层级嵌套）
function findParenClose(s, start) {
  let d = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === '(') d++;
    else if (s[i] === ')') { d--; if (d === 0) return i; }
  }
  return -1;
}

// 花括号平衡：从 start（应为 '{'）找到匹配 '}'。
// ⚠️ @supports 块以 {} 分隔，绝不能用品上面的 () 匹配——否则会截断在块内 rgb(...) 的 ')' 处导致花括号失衡。
function findBraceClose(s, start) {
  let d = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === '{') d++;
    else if (s[i] === '}') { d--; if (d === 0) return i; }
  }
  return -1;
}

// 删除全部 @supports ... { ... } 块（微信 WXSS 不支持 @supports，留着必报 unexpected token ')'）
function removeSupportsBlocks(s) {
  let out = '', i = 0;
  while (i < s.length) {
    const idx = s.indexOf('@supports', i);
    if (idx === -1) { out += s.slice(i); break; }
    const brace = s.indexOf('{', idx);
    if (brace === -1) { out += s.slice(i); break; }
    const close = findBraceClose(s, brace);
    if (close === -1) { out += s.slice(i); break; }
    i = close + 1; // 删除整块（从 @supports 到匹配 }）
  }
  return out;
}

// marker 形态：':where' / ':has' / 'color(display-p3'
// mode: 'unwrap' -> :where(X) 变成 X（保留内部选择器）
//       'remove' -> :has(X) 整段删除（保留其余选择器）
//       'replace' -> color(display-p3 X) 变成 rgb(0,0,0)
function stripMarker(s, marker, mode) {
  let out = '', i = 0;
  while (i < s.length) {
    const idx = s.indexOf(marker, i);
    if (idx === -1) { out += s.slice(i); break; }
    out += s.slice(i, idx);
    const paren = s.indexOf('(', idx);
    if (paren === -1 || paren > idx + marker.length + 4) {
      out += s.slice(idx, idx + marker.length);
      i = idx + marker.length; continue;
    }
    const close = findParenClose(s, paren);
    if (close === -1) { out += s.slice(idx); break; }
    if (mode === 'unwrap') out += s.slice(paren + 1, close);
    else if (mode === 'replace') out += 'rgb(0,0,0)';
    // 'remove' 模式整段丢弃
    i = close + 1;
  }
  return out;
}

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) { walk(p); continue; }
    if (!name.endsWith('.wxss')) continue;
    let c = fs.readFileSync(p, 'utf-8');
    c = removeSupportsBlocks(c);                  // ① 先删 @supports 整块（花括号平衡，微信不支持）
    c = stripMarker(c, ':where', 'unwrap');        // ② 剥离 :where 包装（平衡括号）
    c = stripMarker(c, ':has', 'remove');          // ③ 删 :has 整段
    c = stripMarker(c, 'color(display-p3', 'replace'); // ④ display-p3 -> rgb
    // ⑤ :initial 保留：它是 Tailwind CSS 变量默认值（如 --tw-leading:initial），
    //    强改成 :0 会让行高/字重/缓动等变量生效，导致文字重叠、UI 错乱。
    fs.writeFileSync(p, c);
  }
}
walk('dist-weapp');
console.log('[Fix] weapp wxss incompatible cleaned (recursive, @supports removed + balanced-paren safe)');
