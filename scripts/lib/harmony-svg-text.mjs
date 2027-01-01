// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 把项目 SVG 中 HarmonyOS Sans SC 的 <text> 转成 <path>，让 sharp 光栅化不依赖系统字体。
// 字形轮廓来自项目 TTF（fontTools 预生成的 harmony-installer-outlines.mjs）。
import { HARMONY_FONT_UPEM, HARMONY_OUTLINES } from './harmony-installer-outlines.mjs';

const STYLE_KEYS = ['font-family', 'font-size', 'font-weight', 'fill', 'fill-opacity', 'text-anchor', 'letter-spacing', 'opacity'];

function decodeXml(s) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escAttr(v) {
  return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function parseAttrs(attrText) {
  const attrs = {};
  const re = /([A-Za-z_:][\w:.\-]*)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(attrText))) attrs[m[1]] = decodeXml(m[2]);
  return attrs;
}

function parseStyleAttr(styleText) {
  const out = {};
  for (const part of styleText.split(';')) {
    const idx = part.indexOf(':');
    if (idx >= 0) out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

function fmtNum(n) {
  const v = Math.round(n * 100) / 100;
  if (Object.is(v, -0)) return '0';
  return String(v);
}

function transformPath(d, tx, ty, scale) {
  // 字形表里的 SVGPathPen 输出全部为绝对坐标命令（M/L/Q/C/H/V/Z）。
  const out = [];
  let i = 0;
  let cmd = '';
  const nextNum = () => {
    while (i < d.length && (d[i] === ' ' || d[i] === ',' || d[i] === '\n')) i++;
    const start = i;
    while (i < d.length && /[-+0-9.eE]/.test(d[i])) i++;
    return parseFloat(d.slice(start, i));
  };
  while (i < d.length) {
    if (/[A-Za-z]/.test(d[i])) {
      cmd = d[i++];
      out.push(cmd);
      if (cmd === 'Z') continue;
    }
    const isRel = cmd >= 'a' && cmd <= 'z';
    const c = cmd.toUpperCase();
    if (!c) throw new Error('bad path');
    if (c === 'H') {
      const x = nextNum();
      out.push(fmtNum(isRel ? tx + x * scale : tx + x * scale)); // glyph path uses absolute only
    } else if (c === 'V') {
      const y = nextNum();
      out.push(fmtNum(ty + y * scale));
    } else {
      const arity = c === 'M' || c === 'L' ? 2 : c === 'Q' ? 4 : c === 'C' ? 6 : 0;
      if (!arity) throw new Error('unsupported path cmd ' + cmd);
      const nums = [];
      for (let k = 0; k < arity; k++) nums.push(nextNum());
      for (let k = 0; k < arity; k += 2) {
        out.push(fmtNum(tx + nums[k] * scale), fmtNum(ty + nums[k + 1] * scale));
      }
    }
  }
  return out.join(' ');
}

function splitRuns(inner, baseStyle) {
  // 解析 <tspan> 或纯文本为 [{text, style}]；安装器只使用简单文本/tspan。
  const runs = [];
  const re = /<tspan\b([^>]*)>([\s\S]*?)<\/tspan>|([^<]+)/gi;
  let m;
  while ((m = re.exec(inner))) {
    if (m[1] !== undefined) {
      const st = { ...baseStyle, ...parseStyleAttr(parseAttrs(m[1]).style || ''), ...parseAttrs(m[1]) };
      for (const k of STYLE_KEYS) {
        if (parseAttrs(m[1])[k] !== undefined) st[k] = parseAttrs(m[1])[k];
      }
      runs.push({ text: decodeXml(m[2]), style: st });
    } else if (m[3] !== undefined) {
      runs.push({ text: decodeXml(m[3]), style: { ...baseStyle } });
    }
  }
  return runs;
}

function numeric(v, fallback) {
  if (v === undefined) return fallback;
  const n = parseFloat(String(v).replace(/px$/i, '').trim());
  return Number.isFinite(n) ? n : fallback;
}

function fontWeight(v) {
  if (v === undefined) return 400;
  const s = String(v).trim().toLowerCase();
  if (s === 'bold' || s === 'bolder') return 700;
  if (s === 'normal' || s === 'lighter') return 400;
  return numeric(v, 400);
}

function glyphInfo(style) {
  const weight = fontWeight(style['font-weight']);
  const table = weight >= 600 ? HARMONY_OUTLINES.bold : HARMONY_OUTLINES.regular;
  return { table, scale: numeric(style['font-size'], 14) / HARMONY_FONT_UPEM };
}

function measureRuns(runs) {
  let total = 0;
  for (const run of runs) {
    const { table, scale } = glyphInfo(run.style);
    const ls = numeric(run.style['letter-spacing'], 0);
    for (const ch of run.text) {
      const g = table[ch];
      if (!g) {
        // ✓/✕ 不在 HarmonyOS Sans SC 里，保留原图标字符回退符号字体；其余缺字必须补字形表。
        if (ch === '✓' || ch === '✕') return null;
        throw new Error('HarmonyOS Sans SC glyph missing: ' + ch + ' (run scripts/lib glyph regeneration)');
      }
      total += g[0] * scale + ls;
    }
    // letter-spacing 尾字符也计入宽度，匹配浏览器/Sharp 对齐
  }
  return total;
}

function buildPathForRun(run, startX, baselineY) {
  const { table, scale } = glyphInfo(run.style);
  const ls = numeric(run.style['letter-spacing'], 0);
  let cursor = startX;
  const parts = [];
  for (const ch of run.text) {
    const g = table[ch];
    if (!g) return null;
    if (g[1]) parts.push(transformPath(g[1], cursor, baselineY, scale));
    cursor += g[0] * scale + ls;
  }
  const st = run.style;
  const attrs = [];
  attrs.push(`d="${parts.join(' ')}"`);
  if (st.fill !== undefined) attrs.push(`fill="${escAttr(st.fill)}"`);
  if (st['fill-opacity'] !== undefined) attrs.push(`fill-opacity="${escAttr(st['fill-opacity'])}"`);
  if (st.opacity !== undefined) attrs.push(`opacity="${escAttr(st.opacity)}"`);
  return `<path ${attrs.join(' ')}/>`;
}

export function outlineHarmonySvgText(svg) {
  const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  return svg.replace(textRe, (whole, attrText, inner) => {
    const attrs = parseAttrs(attrText);
    const family = attrs['font-family'] || '';
    if (family && !/HarmonyOS/i.test(family)) return whole;
    const baseStyle = { ...parseStyleAttr(attrs.style || '') };
    for (const k of STYLE_KEYS) if (attrs[k] !== undefined) baseStyle[k] = attrs[k];
    if (!baseStyle['font-size']) baseStyle['font-size'] = '14';
    const runs = splitRuns(inner, baseStyle);
    if (!runs.length) return whole;
    const total = measureRuns(runs);
    if (total === null) return whole; // 例如 ✓/✕ 不在项目字体里，保留原图标字符回退系统符号字体
    let x = numeric(attrs.x, 0);
    const y = numeric(attrs.y, 0);
    const anchor = baseStyle['text-anchor'] || 'start';
    if (anchor === 'middle') x -= total / 2;
    else if (anchor === 'end') x -= total;
    const out = [];
    let cursor = x;
    for (const run of runs) {
      const path = buildPathForRun(run, cursor, y);
      if (path === null) return whole;
      if (path !== '<path d=""/>') out.push(path);
      const { table, scale } = glyphInfo(run.style);
      const ls = numeric(run.style['letter-spacing'], 0);
      for (const ch of run.text) cursor += table[ch][0] * scale + ls;
    }
    return out.join('');
  });
}

