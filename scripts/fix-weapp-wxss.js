const fs = require('fs');
const path = require('path');

// 括号平衡扫描：从 start（应为 '('）找到与之匹配的 ')'，支持任意层级嵌套
function findParenClose(s, start) {
  let d = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === '(') d++;
    else if (s[i] === ')') { d--; if (d === 0) return i; }
  }
  return -1;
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
    // 顺序：先剥离 :where 包装，再转换 color(display-p3)，最后删除 :has
    c = stripMarker(c, ':where', 'unwrap')
        .replace(/:initial/g, ':0')
        .replace(/color\(display-p3[^)]*\)/gi, 'rgb(0,0,0)');
    c = stripMarker(c, 'color(display-p3', 'replace');
    c = stripMarker(c, ':has', 'remove');
    fs.writeFileSync(p, c);
  }
}
walk('dist-weapp');
console.log('[Fix] weapp wxss incompatible cleaned (recursive, balanced-paren safe)');
