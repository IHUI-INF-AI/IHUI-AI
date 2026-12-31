#!/usr/bin/env node
// 页签 / 分段控件 / 宫格按钮长宽比区间守门(2026-12-31 立,UI_GUIDELINES §16 最小高宽比 1:2.5)。
//
// 立因:手机远控控制中心的页签与宫格按钮属于"固定宽度容器里的等宽网格",
// 只要列数变化(两列)或高度没跟上,就会出现 123×32 这类矮胖按钮,而原有
// Button 高度档守门只管"怎么写高度档",看不到"宽 ÷ 高"是否超过 2.5。
//
// 判据(全部仅拦新增/扩大违规,存量与单纯挪行不误伤):
//   1) grid-ratio:带明确宽度(自身或祖先 w-[...] / w-N)的 grid-cols-N 容器,
//      其直接子控件(Button/StackTile/KeyTile/RowTile/TabsTrigger)若高度可解析,
//      计算单格宽度 ÷ 高度,超过 2.5:1 判红。
//   2) fixed-box-ratio:控件自身同时写明固定宽度(非 w-full / w-auto)与高度且比值超过 2.5:1 判红。
//   3) row-tile-multicol:横向 RowTile 放进列数 ≥2 的网格,但网格宽度不可测(没有明确的宽度祖先)时判红。
//      远程控制中心面板宽度可测,旧的两列 RowTile(123×32)会由规则 1 直接命中。
//   4) remote-tab-grid:带 data-remote-tab 的页签必须位于 grid-cols-4 的等宽网格(铺满列宽)。
//
// 例外(文档 §16):整行通栏 CTA(单列 grid-cols-1 或 w-full)与输入框不参与比例判定。
// 退出码:0 通过 / 1 判红 / 2 未判定;本模块只提供区间函数,由 ui-redline-range.mjs 统一调度。
import { spawnSync } from 'node:child_process'

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const MAX_RATIO = 2.5
const EPS = 1e-6

// 手机远控 Tile 组件(remote-mobile-ui.tsx):StackTile / KeyTile 走 Button size="sm"(32px),
// RowTile 走 size="auto" + min-h-8(32px)。改为组件级尺寸时同步更新这里与单测。
const TILE_HEIGHT = 32
const BUTTON_SIZES = {
  xs: 28,
  sm: 32,
  default: 36,
  lg: 40,
  'icon-xs': 28,
  icon: 32,
  'icon-lg': 36,
  'icon-xl': 40,
}
const INTERACTIVE = new Set(['Button', 'StackTile', 'KeyTile', 'RowTile', 'TabsTrigger'])
const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])
// 只收 TSX 里常见的原生标签,避免把 `a < b` 之类的比较误当成标签。
const HTML_TAGS = new Set([
  'a',
  'aside',
  'article',
  'button',
  'code',
  'div',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'input',
  'label',
  'li',
  'main',
  'nav',
  'ol',
  'option',
  'p',
  'pre',
  'section',
  'select',
  'small',
  'span',
  'strong',
  'table',
  'tbody',
  'td',
  'textarea',
  'th',
  'thead',
  'tr',
  'ul',
])
const FRAGMENT = '#fragment'
const ROOT = '#root'

function lineAt(src, index) {
  let line = 1
  for (let i = 0; i < index && i < src.length; i++) if (src[i] === '\n') line++
  return line
}

/** 去掉注释(保留长度与换行,行号不漂移),字符串/JSX 原样保留。 */
function maskComments(src) {
  const out = src.split('')
  let i = 0
  while (i < src.length) {
    const c = src[i]
    const n = src[i + 1]
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') out[i++] = ' '
      continue
    }
    if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2)
      const stop = end < 0 ? src.length : end + 2
      for (; i < stop; i++) if (src[i] !== '\n') out[i] = ' '
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c
      i++
      while (i < src.length) {
        if (src[i] === '\\') {
          i += 2
          continue
        }
        if (src[i] === q) {
          i++
          break
        }
        i++
      }
      continue
    }
    i++
  }
  return out.join('')
}

function extractStringLiterals(expr) {
  const out = []
  let i = 0
  while (i < expr.length) {
    const c = expr[i]
    if (c === '"' || c === "'" || c === '`') {
      const q = c
      let buf = ''
      i++
      while (i < expr.length) {
        if (expr[i] === '\\') {
          buf += expr[i + 1] ?? ''
          i += 2
          continue
        }
        if (expr[i] === q) {
          i++
          break
        }
        // 模板串插值 ${...} 跳过到配对 },后面的静态片段仍按类名收
        if (q === '`' && expr[i] === '$' && expr[i + 1] === '{') {
          let depth = 0
          i++
          while (i < expr.length) {
            if (expr[i] === '{') depth++
            else if (expr[i] === '}') {
              depth--
              if (depth === 0) {
                i++
                break
              }
            }
            i++
          }
          buf += ' '
          continue
        }
        buf += expr[i++]
      }
      out.push(buf)
      continue
    }
    i++
  }
  return out
}

/** 从一个开标签原文里取 className 所有字面量类名 token。 */
function classNameTokens(tagText) {
  const tokens = []
  const re = /\bclassName\s*=\s*/g
  let m
  while ((m = re.exec(tagText))) {
    let j = m.index + m[0].length
    let expr = ''
    let plain = false
    const c = tagText[j]
    if (c === '"' || c === "'") {
      const end = tagText.indexOf(c, j + 1)
      if (end < 0) continue
      expr = tagText.slice(j + 1, end)
      plain = true
      j = end + 1
    } else if (c === '{') {
      let depth = 0
      let quote = null
      let k = j
      while (k < tagText.length) {
        const ch = tagText[k]
        if (quote) {
          if (ch === '\\') k++
          else if (ch === quote) quote = null
        } else if (ch === '"' || ch === "'" || ch === '`') quote = ch
        else if (ch === '{') depth++
        else if (ch === '}') {
          depth--
          if (depth === 0) {
            k++
            break
          }
        }
        k++
      }
      expr = tagText.slice(j + 1, k - 1)
      j = k
    } else {
      continue
    }
    for (const lit of plain ? [expr] : extractStringLiterals(expr)) {
      for (const t of lit.split(/\s+/)) if (t) tokens.push(t)
    }
    re.lastIndex = j
  }
  return tokens
}

function extractAttrString(tagText, name) {
  const re = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\})`,
  )
  const m = re.exec(tagText)
  return m ? (m[1] ?? m[2] ?? m[3] ?? null) : null
}

/**
 * 极简 JSX 标签扫描:建立父子关系,只关心开标签/自闭合标签/className/size。
 * 非 JSX 的 TS 泛型(`useState<DockTab>` 等)靠前一个字符是标识符时跳过。
 */
function scanElements(rawSrc) {
  const src = maskComments(rawSrc)
  const root = { name: ROOT, parent: null, classTokens: [], size: null, tagText: '', line: 1 }
  const stack = [root]
  const all = []
  let i = 0
  while (i < src.length) {
    if (src[i] !== '<') {
      i++
      continue
    }
    const prev = i > 0 ? src[i - 1] : ''
    if (prev && /[A-Za-z0-9_$)\].]/.test(prev)) {
      i++
      continue
    }
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4)
      i = end < 0 ? src.length : end + 3
      continue
    }
    if (src[i + 1] === '!') {
      i += 2
      continue
    }
    if (src[i + 1] === '/') {
      const m = /^<\/\s*([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)?)?/.exec(src.slice(i))
      if (!m) {
        i++
        continue
      }
      const name = m[1] || FRAGMENT
      const close = src.indexOf('>', i + 2)
      if (close < 0) break
      // 从栈顶找到同名标签;途中丢弃被误判的残片也安全
      for (let k = stack.length - 1; k >= 1; k--) {
        if (stack[k].name === name) {
          stack.length = k
          break
        }
      }
      i = close + 1
      continue
    }
    if (src[i + 1] === '>') {
      const el = {
        name: FRAGMENT,
        parent: stack[stack.length - 1],
        classTokens: [],
        size: null,
        tagText: '',
        line: lineAt(src, i),
      }
      stack[stack.length - 1].children = stack[stack.length - 1].children || []
      stack[stack.length - 1].children.push(el)
      all.push(el)
      stack.push(el)
      i += 2
      continue
    }
    if (!/[A-Za-z]/.test(src[i + 1] || '')) {
      i++
      continue
    }
    const nm = /^<([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)?)/.exec(src.slice(i))
    if (!nm) {
      i++
      continue
    }
    const name = nm[1]
    if (/^[a-z]/.test(name) && !HTML_TAGS.has(name)) {
      i++
      continue
    }
    let j = i + nm[0].length
    let depth = 0
    let quote = null
    let end = -1
    while (j < src.length) {
      const c = src[j]
      if (quote) {
        if (c === '\\') j++
        else if (c === quote) quote = null
      } else if (c === '"' || c === "'" || c === '`') quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) {
        end = j
        break
      }
      j++
    }
    if (end < 0) break
    const tagText = src.slice(i, end + 1)
    const selfClosing = /\/\s*>$/.test(tagText)
    const el = {
      name,
      parent: stack[stack.length - 1],
      classTokens: classNameTokens(tagText),
      size: extractAttrString(tagText, 'size'),
      raw: tagText,
      tagText,
      line: lineAt(src, i),
    }
    stack[stack.length - 1].children = stack[stack.length - 1].children || []
    stack[stack.length - 1].children.push(el)
    all.push(el)
    if (!selfClosing && !VOID_TAGS.has(name.toLowerCase())) stack.push(el)
    i = end + 1
  }
  return all
}

function asPx(raw) {
  const s = String(raw).trim()
  if (/^-?\d+(?:\.\d+)?px$/.test(s)) return parseFloat(s)
  if (/^-?\d+(?:\.\d+)?rem$/.test(s)) return parseFloat(s) * 16
  return null
}

function tailwindSpacing(n) {
  const v = parseFloat(n)
  return Number.isFinite(v) ? v * 4 : null
}

function spacingFromToken(token, prefixes, factor = 4) {
  for (const p of prefixes) {
    if (!token.startsWith(p)) continue
    const rest = token.slice(p.length)
    const m = /^(\d+(?:\.\d+)?)$/.exec(rest)
    if (m) return parseFloat(m[1]) * factor
    const bracket = /^\[(.+)\]$/.exec(rest)
    if (bracket) return asPx(bracket[1])
  }
  return null
}

function explicitWidth(tokens) {
  for (const t of tokens) {
    if (t === 'w-full' || t === 'w-screen') return { full: true }
    if (t === 'w-auto' || t === 'w-min' || t === 'w-max' || t === 'w-fit') return { unknown: true }
    if (!t.startsWith('w-')) continue
    const rest = t.slice(2)
    if (rest.startsWith('[') && rest.endsWith(']')) {
      let inside = rest.slice(1, -1)
      const min = /^min\((.+)\)$/.exec(inside)
      if (min) {
        // min(17rem, calc(...)):按第一个固定长度参数算(如 17rem=272px)
        const fixed = /^([^,]+)/.exec(min[1])
        inside = fixed ? fixed[1] : inside
      }
      const px = asPx(inside)
      if (px !== null) return { width: px }
      return { unknown: true }
    }
    const n = /^(\d+(?:\.\d+)?)$/.exec(rest)
    if (n) return { width: parseFloat(n[1]) * 4 }
    return { unknown: true }
  }
  return null
}

function horizontalPadding(tokens) {
  let total = 0
  for (const t of tokens) {
    if (t.includes(':') || t.startsWith('gap')) continue
    let v = spacingFromToken(t, ['px-'])
    if (v !== null) total += v * 2
    v = spacingFromToken(t, ['pl-', 'pr-'])
    if (v !== null) total += v
    v = spacingFromToken(t, ['p-'])
    if (v !== null) total += v * 2
  }
  return total
}

function horizontalMargins(tokens) {
  let total = 0
  for (const t of tokens) {
    if (t.includes(':') || t.startsWith('gap')) continue
    let v = spacingFromToken(t, ['mx-'])
    if (v !== null) total += v * 2
    v = spacingFromToken(t, ['ml-', 'mr-'])
    if (v !== null) total += v
    v = spacingFromToken(t, ['m-'])
    if (v !== null) total += v * 2
  }
  return total
}

function gridGap(tokens) {
  for (const t of tokens) {
    if (t.includes(':')) continue
    if (!t.startsWith('gap-')) continue
    if (t.startsWith('gap-x-') || t.startsWith('gap-y-')) continue
    const rest = t.slice(4)
    if (rest === 'px') return 1
    const m = /^(\d+(?:\.\d+)?)$/.exec(rest)
    if (m) return parseFloat(m[1]) * 4
    const bracket = /^\[(.+)\]$/.exec(rest)
    if (bracket) {
      const px = asPx(bracket[1])
      if (px !== null) return px
    }
  }
  return 0
}

function gridCols(tokens) {
  for (const t of tokens) {
    if (t.includes(':')) continue
    const m = /^grid-cols-(\d+)$/.exec(t)
    if (m) return parseInt(m[1], 10)
  }
  return null
}

function tokenHeight(tokens) {
  let h = null
  let cleared = false
  for (const t of tokens) {
    if (t.includes(':')) continue
    if (t === 'h-auto' || t === 'h-full') {
      cleared = true
      continue
    }
    let v = spacingFromToken(t, ['min-h-'])
    if (v !== null) {
      h = h === null ? v : Math.max(h, v)
      continue
    }
    if (t.startsWith('min-h-[') && t.endsWith(']')) {
      const px = asPx(t.slice(7, -1))
      if (px !== null) h = h === null ? px : Math.max(h, px)
      continue
    }
    v = spacingFromToken(t, ['h-'])
    if (v !== null) {
      h = h === null ? v : Math.max(h, v)
      continue
    }
    if (t.startsWith('h-[') && t.endsWith(']')) {
      const px = asPx(t.slice(3, -1))
      if (px !== null) h = h === null ? px : Math.max(h, px)
    }
  }
  if (cleared && h === null) return null
  return h
}

function controlHeight(el) {
  if (el.name === 'StackTile' || el.name === 'KeyTile' || el.name === 'RowTile') return TILE_HEIGHT
  const classH = tokenHeight(el.classTokens)
  let sizeH = null
  if (el.name === 'Button' || el.name === 'TabsTrigger') {
    const sz = el.size
    if (sz && Object.prototype.hasOwnProperty.call(BUTTON_SIZES, sz)) sizeH = BUTTON_SIZES[sz]
    else if (!sz) sizeH = BUTTON_SIZES.default
    if (sz === 'auto') sizeH = null
  }
  if (classH !== null) return classH
  return sizeH
}

/**
 * 计算某个 grid 容器的内宽:从最近一个声明了明确宽度的祖先(含自身)继承,
 * 沿链扣除水平 margin/padding。链上出现横向 flex 或嵌套 grid 时宽度不可测,返回 null。
 */
function gridContentWidth(gridEl, fallbackWidth = null) {
  const chain = []
  let cur = gridEl
  while (cur && cur.name !== ROOT) {
    chain.unshift(cur)
    cur = cur.parent
  }
  let width = null
  let rootIdx = -1
  for (let k = chain.length - 1; k >= 0; k--) {
    const w = explicitWidth(chain[k].classTokens)
    if (w && w.unknown) continue
    if (w && typeof w.width === 'number') {
      width = w.width
      rootIdx = k
      break
    }
    if (w && w.full) continue
  }
  if (rootIdx < 0) {
    if (typeof fallbackWidth === 'number' && fallbackWidth > 0) {
      width = fallbackWidth
      rootIdx = -1
    } else return null
  }
  for (let k = Math.max(0, rootIdx + 1); k < chain.length; k++) {
    const toks = chain[k].classTokens
    const isFlex = toks.includes('flex')
    const isCol = toks.includes('flex-col')
    if (isFlex && !isCol) return null
    if (toks.some((t) => /^grid-cols-/.test(t) || t === 'grid' || t === 'inline-grid')) {
      // 嵌套 grid 的 item 不是整宽,不能按父宽推算
      if (k !== chain.length - 1) return null
    }
    if (toks.some((t) => t === 'inline' || t === 'inline-block' || t === 'inline-flex')) return null
  }
  let content = rootIdx >= 0 ? width - horizontalPadding(chain[rootIdx].classTokens) : width
  for (let k = rootIdx + 1; k < chain.length; k++) {
    content -= horizontalMargins(chain[k].classTokens)
    content -= horizontalPadding(chain[k].classTokens)
    if (content <= 0) return null
  }
  return content
}

function elementWidth(el, gridEl, fallbackWidth = null) {
  const explicit = explicitWidth(el.classTokens)
  if (explicit && typeof explicit.width === 'number') return explicit.width
  if (explicit && explicit.unknown) return null
  const gridW = gridContentWidth(gridEl, fallbackWidth)
  if (gridW === null) return null
  const cols = gridCols(gridEl.classTokens)
  if (!cols || cols < 2) return null
  const gap = gridGap(gridEl.classTokens)
  const itemW = (gridW - gap * (cols - 1)) / cols
  // grid item 的外框宽就是单格宽,Tailwind 下 w-* / 按钮自带的 px-* 都是内边距(border-box),不再从宽度里扣
  const inner = itemW - horizontalMargins(el.classTokens)
  return inner > 0 ? inner : null
}

/**
 * 纯源码扫描:返回该文件里所有长宽比违规(不含区间差值)。
 * @param {string} rawSrc
 * @param {string} file
 */
export function collectControlAspectViolations(rawSrc, file, { fallbackWidth = null } = {}) {
  const els = scanElements(rawSrc)
  const violations = []
  const add = (el, rule, detail) => {
    violations.push({ file, line: el.line, rule, detail })
  }

  for (const el of els) {
    // 4) 远控顶部四页签:必须是 4 列等宽网格,否则铺满列宽后比例不可控
    if (el.name === 'Button' && /\bdata-remote-tab\b/.test(el.tagText)) {
      const parent = el.parent
      const cols = parent ? gridCols(parent.classTokens) : null
      if (!parent || parent.name !== 'div' || cols !== 4) {
        add(
          el,
          'remote-tab-grid',
          '远控页签必须放在 grid-cols-4 的等宽网格内(当前父级列数=' + (cols ?? '未知') + ')',
        )
      }
    }

    if (!INTERACTIVE.has(el.name)) continue
    const h = controlHeight(el)

    // 2) 控件自身明确固定宽度的:直接算。
    const selfW = explicitWidth(el.classTokens)
    if (selfW && typeof selfW.width === 'number') {
      if (h === null || h <= 0) continue
      const w = selfW.width
      const ratio = w / h
      if (ratio > MAX_RATIO + EPS) {
        add(
          el,
          'fixed-box-ratio',
          `${el.name} 固定宽 ${w.toFixed(1)}px ÷ 高 ${h}px = ${ratio.toFixed(2)}:1，超过 ${MAX_RATIO}:1`,
        )
      }
      continue
    }

    const gridEl = el.parent
    const cols = gridEl ? gridCols(gridEl.classTokens) : null
    if (!gridEl || !cols || cols < 2) continue
    const w = elementWidth(el, gridEl, fallbackWidth)
    if (w === null) {
      // 3) 未知宽度的多列网格里出现横向 RowTile:无法证明 ≤2.5,同样判红
      if (el.name === 'RowTile') {
        add(
          el,
          'row-tile-multicol',
          'RowTile 横向控件放在多列网格里但网格宽度不可测;请放进声明了明确宽度的容器并改用 3 列/加高',
        )
      }
      continue
    }
    if (h === null || h <= 0) {
      // 宽度能算、高度算不出(如 size="auto" 且未写 min-h):不能证明 ≤2.5,同样判红
      add(
        el,
        'grid-ratio-unknown-height',
        `grid-cols-${cols} 单格 ${w.toFixed(1)}px，但 ${el.name} 高度无法解析(请改用 size="sm" 或补 min-h-*);按 ${MAX_RATIO}:1 反推高度至少需 ${(w / MAX_RATIO).toFixed(1)}px`,
      )
      continue
    }
    const ratio = w / h
    if (ratio > MAX_RATIO + EPS) {
      add(
        el,
        'grid-ratio',
        `grid-cols-${cols} 单格 ${w.toFixed(1)}px × 高 ${h}px = ${ratio.toFixed(2)}:1，超过 ${MAX_RATIO}:1（${el.name}）`,
      )
    }
  }
  return violations
}

function git(root, args, env, { allowFail = false } = {}) {
  const r = spawnSync('git', args, {
    cwd: root,
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024,
  })
  if (r.error) throw r.error
  if (r.status !== 0) {
    if (allowFail) return null
    throw new Error(
      `git ${args.slice(0, 4).join(' ')} 失败(status=${r.status}):${String(r.stderr || '')
        .trim()
        .slice(0, 300)}`,
    )
  }
  return r.stdout
}

/** 区间审计:只拦本次新增/扩大的长宽比违规。 */
export function checkControlAspectRange({
  root,
  base,
  target,
  only = null,
  env = process.env,
} = {}) {
  const violations = []
  if (!base || !target) return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  try {
    const onlyList = Array.isArray(only)
      ? only.map((p) => String(p).replace(/\\/g, '/')).filter(Boolean)
      : typeof only === 'string' && only.trim()
        ? only
            .split(/[;\n]/)
            .map((p) => p.trim().replace(/\\/g, '/'))
            .filter(Boolean)
        : null
    let candidates
    if (onlyList) candidates = [...new Set(onlyList)]
    else {
      const raw = git(
        root,
        ['diff', '--name-only', '--diff-filter=ACMR', '--no-renames', base, target, '--'],
        env,
      )
      candidates = String(raw || '')
        .split(/\r?\n/)
        .map((s) => s.trim().replace(/\\/g, '/'))
        .filter(Boolean)
    }
    const scoped = [...new Set(candidates)].filter((f) => /\.(tsx|jsx)$/.test(f))
    if (scoped.length === 0) return { ok: true, violations, scanned: 0, error: null }

    // 远控面板的子页签文件不含面板宽度声明:从 remote-floating-panel.tsx 现算滚动内容宽度,
    // 避免把 272px 面板 - 左右 px-2.5 = 252px 抄死成第二份真相源。
    let remoteTabFallback = null
    const panelFile = 'apps/web/app/(main)/remote/components/remote-floating-panel.tsx'
    const isRemoteTabFile = (f) =>
      /^apps\/web\/app\/\(main\)\/remote\/components\/remote-mobile-.*-tab\.tsx$/.test(f)
    if (scoped.some(isRemoteTabFile)) {
      const panelSrc = git(root, ['show', `${target}:${panelFile}`], env, { allowFail: true })
      if (typeof panelSrc === 'string' && panelSrc.trim()) {
        const panelEls = scanElements(panelSrc)
        const scroll = panelEls.find((el) =>
          /data-testid\s*=\s*["']remote-mobile-panel-scroll["']/.test(el.tagText),
        )
        if (scroll) remoteTabFallback = gridContentWidth(scroll)
      }
    }

    for (const file of scoped) {
      const targetText = git(root, ['show', `${target}:${file}`], env, { allowFail: true })
      if (typeof targetText !== 'string') continue
      const baseText =
        base === EMPTY_TREE
          ? ''
          : (git(root, ['show', `${base}:${file}`], env, { allowFail: true }) ?? '')
      const keyOf = (v) => `${v.file}::${v.rule}::${v.detail}`
      const options = { fallbackWidth: isRemoteTabFile(file) ? remoteTabFallback : null }
      const baseCounts = new Map()
      for (const v of baseText ? collectControlAspectViolations(baseText, file, options) : []) {
        baseCounts.set(keyOf(v), (baseCounts.get(keyOf(v)) ?? 0) + 1)
      }
      const seen = new Map()
      for (const v of collectControlAspectViolations(targetText, file, options)) {
        const k = keyOf(v)
        const idx = (seen.get(k) ?? 0) + 1
        seen.set(k, idx)
        if (idx > (baseCounts.get(k) ?? 0)) violations.push(v)
      }
    }
    return { ok: violations.length === 0, violations, scanned: scoped.length, error: null }
  } catch (e) {
    return { ok: false, violations, scanned: 0, error: e instanceof Error ? e.message : String(e) }
  }
}

export const __test__ = {
  collectControlAspectViolations,
  scanElements,
  explicitWidth,
  gridContentWidth,
  MAX_RATIO,
}
