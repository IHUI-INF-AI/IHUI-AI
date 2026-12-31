// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​‌​‌‌​‍⁠

/**
 * 提示气泡(Tooltip)唯一实现的外观回归判据(2026-12-31 李总「杜绝这种问题再发生 根治」)。
 *
 * 立因:去箭头后仍被连续反馈「圆角弧度不一样」「上下直径不同」。逐层排查确认不是圆角数值
 * (四角同为 6px),而是三处渲染根因叠加:
 *   ① 文本行高沿用 text-xs 默认 13.6px ⇒ 气泡总高 26.7px 非整数,上下描边落在半像素抗锯齿行;
 *   ② 描边用 CSS border 占布局高度,叠在小数高度上让上下边框落点错位;
 *   ③ 外部投影向下偏移,只加重下沿,把下圆角糊出一圈,观感上下不对称。
 * 治本形态:固定行高 16px(leading-4)+ 6px 上下内边距 ⇒ 总高整数 28px;描边改 1px 内描边
 * (ring-1 ring-inset,不占布局高度);去掉外部投影(shadow-none);保持 6px 圆角与 8px 间距。
 *
 * 本文件是判据单一源:pre-commit 守门 check-tooltip-single-source.mjs(T12)与推送中继
 * push-gate-check.mjs 都从这里导入,禁止在别处再抄一份规则。
 */

export const WEB_TOOLTIP_FILE = 'packages/ui-react/src/components/tooltip.tsx'
export const RN_TOOLTIP_FILE = 'packages/ui-native/src/tooltip.tsx'

/** 剥注释但保留字符串(避免说明文字里的 "border"/"shadow" 误判) */
function stripComments(src) {
  let out = ''
  let mode = 'code'
  let quote = ''
  for (let i = 0; i < src.length; i += 1) {
    const c = src.charAt(i)
    const n = src.charAt(i + 1)
    if (mode === 'code') {
      if (quote !== '') {
        out += c
        if (c === '\\') {
          out += n
          i += 1
        } else if (c === quote) {
          quote = ''
        }
        continue
      }
      if (c === '/' && n === '/') {
        mode = 'line'
        out += '  '
        i += 1
        continue
      }
      if (c === '/' && n === '*') {
        mode = 'block'
        out += '  '
        i += 1
        continue
      }
      if (c === "'" || c === '"' || c === '`') quote = c
      out += c
      continue
    }
    if (mode === 'line') {
      if (c === '\n') {
        mode = 'code'
        out += c
      } else {
        out += ' '
      }
      continue
    }
    if (c === '*' && n === '/') {
      mode = 'code'
      out += '  '
      i += 1
      continue
    }
    out += c === '\n' ? c : ' '
  }
  return out
}

/** 取 `const NAME = cn(...)` 括号内正文(按括号配平,不依赖换行格式) */
function extractCnBlock(code, constName) {
  const re = new RegExp(`const\\s+${constName}\\s*=\\s*cn\\(`)
  const match = re.exec(code)
  if (!match) return null
  const start = match.index + match[0].length
  let depth = 1
  for (let i = start; i < code.length; i += 1) {
    const c = code.charAt(i)
    if (c === '(') depth += 1
    else if (c === ')') {
      depth -= 1
      if (depth === 0) return code.slice(start, i)
    }
  }
  return null
}

/** 收集代码块内字符串字面量里的 className token */
function stringTokens(block) {
  const tokens = []
  for (const match of block.matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)) {
    const raw = match[1] ?? match[2] ?? match[3] ?? ''
    for (const token of raw.split(/\s+/)) if (token) tokens.push(token)
  }
  return tokens
}

/** Web 唯一实现的外观回归判据(T12) */
export function tooltipWebSurfaceProblems(src) {
  const code = stripComments(src)
  const out = []

  if (/<TooltipPrimitive\.Arrow\b/.test(code)) {
    out.push('气泡壳回潮 TooltipPrimitive.Arrow(全站去箭头,不得再加小尾巴)')
  }
  if (/\bTooltipArrowGlyph\b|\bTOOLTIP_ARROW_[A-Z0-9_]*\b|data-ihui-tooltip-arrow/.test(code)) {
    out.push('气泡壳残留箭头字形/标记(全站去箭头后不得保留第二套箭头实现)')
  }
  if (/<svg\b/i.test(code)) {
    out.push('提示气泡壳内禁止渲染 svg(去箭头后气泡本体不画任何图形)')
  }
  if (/\boverflow-hidden\b/.test(code)) {
    out.push('气泡壳回潮 overflow-hidden(气泡必须完整可见,不靠裁剪)')
  }

  const chrome = extractCnBlock(code, 'TOOLTIP_SURFACE_CHROME_CLASS')
  if (chrome === null) {
    out.push('缺少 TOOLTIP_SURFACE_CHROME_CLASS(气泡统一表面骨架单一源)')
  } else {
    const tokens = stringTokens(chrome)
    if (!tokens.includes('ring-1')) {
      out.push('表面骨架缺少 ring-1(1px 内描边)')
    }
    if (!tokens.includes('ring-inset')) {
      out.push('表面骨架必须是 ring-inset 内描边(border 会占布局高度导致上下边缘错位)')
    }
    if (!tokens.includes('ring-line-container-strong')) {
      out.push('表面骨架缺少 ring-line-container-strong 描边色令牌')
    }
    if (tokens.some((token) => /^border(?:$|-)/.test(token))) {
      out.push('表面骨架回潮 border 描边(改用 ring-1 ring-inset,不占布局高度)')
    }
    if (tokens.some((token) => /^shadow(?:$|-)/.test(token))) {
      out.push('表面骨架内联了 shadow 类(投影档唯一源=SHADOW_CLASS 映射的 shadow-none)')
    }
  }

  if (!/const\s+SHADOW_CLASS[^=]*=\s*\{\s*none\s*:\s*['"]shadow-none['"]\s*,?\s*\}/.test(code)) {
    out.push('SHADOW_CLASS 必须把 none 档映射为 shadow-none(禁止回潮外部投影)')
  }

  if (!/const\s+LINE_HEIGHT_CLASS[^=]*=\s*\{\s*16\s*:\s*['"]leading-4['"]\s*,?\s*\}/.test(code)) {
    out.push('缺少 LINE_HEIGHT_CLASS 16→leading-4(固定行高 16px 让气泡总高为整数 28px)')
  }

  const surface = extractCnBlock(code, 'TOOLTIP_SURFACE_CLASS')
  if (surface === null) {
    out.push('缺少 TOOLTIP_SURFACE_CLASS(全站气泡统一外观出口)')
  } else if (!/\bLINE_HEIGHT_CLASS\s*\[\s*TOOLTIP_LINE_HEIGHT_PX\s*\]/.test(surface)) {
    out.push(
      'TOOLTIP_SURFACE_CLASS 未消费 LINE_HEIGHT_CLASS[TOOLTIP_LINE_HEIGHT_PX](行高档必须从 tooltip-spec 接走)',
    )
  }

  return out
}

/** RN 唯一实现的外观回归判据(T12) */
export function tooltipRnSurfaceProblems(src) {
  const code = stripComments(src)
  const out = []
  if (!/const\s+SHADOW_CLASS[^=]*=\s*\{\s*none\s*:\s*['"]shadow-none['"]\s*,?\s*\}/.test(code)) {
    out.push('RN SHADOW_CLASS 必须把 none 档映射为 shadow-none(与 web 同源无投影)')
  }
  if (
    !/const\s+SHADOW_ELEVATION[^=]*=\s*\{\s*['"]shadow-none['"]\s*:\s*ELEVATION_STEPS\.none\s*,?\s*\}/.test(
      code,
    )
  ) {
    out.push('RN SHADOW_ELEVATION 必须把 shadow-none 映射为 ELEVATION_STEPS.none')
  }
  if (!/lineHeight\s*:\s*TOOLTIP_LINE_HEIGHT_PX/.test(code)) {
    out.push('RN Text 未消费 TOOLTIP_LINE_HEIGHT_PX(固定行高 16dp,总高保持整数)')
  }
  return out
}
