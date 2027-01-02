// 液态玻璃实现全站扫描器(单一判据;测试与 Web 构建前置守门共用)。
import fs from 'node:fs'
import path from 'node:path'

export const SCAN_ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'apps/web/public',
  'packages/ui-react/src',
  'packages/ui-native/src',
  'packages/app/src',
  'packages/shared/src',
  'packages/design-tokens/src',
  'apps/mobile-rn/src',
  'apps/mobile-rn/modules',
  'apps/mobile-rn/harmony',
  'apps/mobile-rn/tests/__mocks__',
  'apps/miniapp-taro/src',
  'apps/extension',
  'apps/api/src',
  'apps/desktop/src-tauri/shell',
  'apps/desktop/src-tauri/src',
  'apps/desktop/src-tauri/offline',
  'apps/desktop/src-tauri/resources',
  'deploy/oneclick',
]

// 其余没有静态源码目录的产品文件(留作扩展位,避免每次改目录结构)
export const EXTRA_FILES = [
  'apps/mobile-rn/App.tsx',
  'apps/mobile-rn/global.css',
  'apps/desktop/scripts/build-offline-page.mjs',
  'apps/desktop/scripts/sync-offline-shell.mjs',
]

const SKIP_DIRS = new Set([
  'node_modules', '.next', 'dist', 'build', 'app-tests', '__snapshots__', 'rescue', '.git', '.turbo', 'coverage',
  '.output', '.wxt', '.vite', '.cache', 'target', 'pdfjs', 'vs',
])
export const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|css|scss|less|sass|wxss|html|htm|vue|svelte|rs|ets|kt|java|swift|m|mm|h)$/
export const isTestFile = (name) => /\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)

export const RULES = [
  { name: 'backdrop 滤镜工具类', re: /backdrop-(?:blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia|\[)/ },
  { name: 'backdrop-filter 声明或条件', re: /backdrop-filter|backdropFilter/i },
  { name: 'BlurView 组件', re: /<BlurView/ },
  { name: '原生背景模糊 API', re: /\b(?:backdropBlur|backgroundBlurStyle|backgroundBlurRadius|createBlurEffect|setRenderEffect|BlurMaskFilter|FLAG_BLUR_BEHIND|setBackgroundBlurRadius|UIBlurEffect|UIVisualEffectView|NSVisualEffectView|DwmEnableBlurBehindWindow|SetWindowCompositionAttribute|GlassBlurView|GlassBlurModule|IHUIGlassBlur)\b/ },
  { name: '模糊库依赖', re: /(?:from\s+|require\(\s*)['"](?:expo-blur|@react-native-community\/blur|react-native-blur)['"]/ },
]

const SURFACE_ALPHA_PATTERNS = [
  /((?:[a-z0-9-]+:)*)(bg-(?:card|background|popover|shell-panel|sidebar|master-surface|master-canvas))\/([0-9]{1,3}|\[[0-9.]+\])/g,
  /((?:[a-z0-9-]+:)*)(bg-\[[^\]]+\])\/([0-9]{1,3}|\[[0-9.]+\])/g,
]
const SURFACE_TOKEN_RE =
  /(--color-(?:card|background|popover|shell-panel|sidebar|master-surface|master-canvas|notification-bg|link-bg|track-active-bg|success-tag-bg|warm-bg|rank-top1-bg|gold-muted|(?:success|warning|danger|info|pink|gold|vip-gold|brand-accent)-tint(?:-strong)?)|--(?:panel|surface)(?:-[a-z0-9]+)*)\s*:\s*([^;}\n]+)/g
const COLOR_FN_RE = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(([^()]*)\)/gi

/** 结构面 CSS 令牌取值是否带透明度(transparent / rgba alpha<1 / hex4|8)。 */
function isTranslucentSurfaceValue(raw) {
  const value = raw.trim()
  if (/\btransparent\b/i.test(value)) return true
  if (/#(?:[0-9a-f]{4}|[0-9a-f]{8})\b/i.test(value)) return true
  COLOR_FN_RE.lastIndex = 0
  let match
  while ((match = COLOR_FN_RE.exec(value))) {
    const args = match[1]
    const slash = args.split('/')
    if (slash.length > 1) {
      const alpha = slash.slice(1).join('/').trim()
      const num = alpha.endsWith('%') ? parseFloat(alpha) / 100 : parseFloat(alpha)
      if (Number.isFinite(num) && num < 1) return true
    }
    const parts = args.split(',')
    if (parts.length >= 4) {
      const alpha = parts[parts.length - 1].trim()
      const num = alpha.endsWith('%') ? parseFloat(alpha) / 100 : parseFloat(alpha)
      if (Number.isFinite(num) && num < 1) return true
    }
  }
  return false
}
const INTERACTIVE_VARIANT =
  /^(?:hover|group-hover|focus|focus-visible|active|disabled|checked|open|data-[a-z-]+|peer-[a-z-]+):$/
const OVERLAY_LINE = /(?:fixed|absolute)\s+inset-0(?![\w-])/
const isCodeComment = (line) => /^\s*(\*|\/\/|\/\*|expect\()/.test(line)

const blank = (m) => m.replace(/[^\n]/g, ' ')

/** 去掉块注释、HTML 注释与行尾/整行 // 注释,保留行号;URL 中的 https:// 不会被误删。 */
export function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(^|[ \t])\/\/.*$/gm, '$1')
}

const OFFLINE_ARTIFACT_RE = /\/offline\/(?:source\/shell\.css|index\.html)$/
const isOfflineArtifact = (rel) => OFFLINE_ARTIFACT_RE.test('/' + rel)

export function collectEntries(repoRoot, filter = () => true) {
  const files = []
  for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root), files, filter)
  for (const rel of EXTRA_FILES) {
    const full = path.join(repoRoot, rel)
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue
    if (filter(full)) files.push(full)
  }
  return files.map((file) => {
    const source = fs.readFileSync(file, 'utf8')
    return {
      file,
      rel: path.relative(repoRoot, file).replace(/\\/g, '/'),
      source,
      raw: stripComments(source),
    }
  })
}

function walk(dir, out, filter = () => true) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    // 扩展原子构建换出的旧产物目录（.output.stale-<时间戳>）不是源码，必须与 .output 同等跳过；
    // 否则 next build 前置 no-glass-check 会把旧包里的残留当源码扫到并阻断上线。
    if (SKIP_DIRS.has(name) || name.startsWith('.output.stale-')) continue
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) walk(full, out, filter)
    else if (EXT.test(name) && !isTestFile(name) && filter(full)) out.push(full)
  }
}

/**
 * 结构面 CSS 令牌半透明扫描:类名后缀能守住 `bg-card/80`,但
 * `--color-shell-panel: color-mix(... transparent)` 这类令牌本身变透明同样会漏出底图,
 * 因此结构面令牌定义一律要求实色(2026-12-31 补口)。
 */
export function scanSurfaceTokens(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, raw } of list) {
    SURFACE_TOKEN_RE.lastIndex = 0
    let match
    while ((match = SURFACE_TOKEN_RE.exec(raw))) {
      if (!isTranslucentSurfaceValue(match[2])) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(
        `${rel}:${line} [结构面令牌半透明] ${match[1]}: ${match[2].trim().slice(0, 140)}`,
      )
    }
  }
  return violations
}

/**
 * 浮层/提示标签的近实心半透明底扫描(2026-12-31 补口):
 * 直接写 `background: rgba(..., .94)` / `background: color-mix(... 94%, transparent)` 的浮层
 * 既不属于 Tailwind 类名,也不是结构面令牌,但仍是会透出底图的“假实色”;只豁免：
 * 开发者显式标注“豁免类别”的效果光、::highlight、元素电气节点装饰与全屏 fixed/absolute + inset:0 遮罩。
 */
function topLevelMixPercents(value) {
  let depth = 0
  let digits = ''
  const pcts = []
  for (const ch of value) {
    if (ch === '(') {
      depth++
      digits = ''
    } else if (ch === ')') {
      depth--
      digits = ''
    } else if (depth === 1) {
      if (/\d/.test(ch)) digits += ch
      else if (ch === '%') {
        if (digits) pcts.push(Number(digits))
        digits = ''
      } else digits = ''
    }
  }
  return pcts
}

const NEAR_ALPHA_MIN = 0.8
const BG_PROP_RE = /(?:^|[^a-zA-Z0-9_-])(background(?:-color|-image)?|backgroundColor|backgroundImage)\s*[:=]/g

function parseAlphaValue(raw) {
  const text = String(raw).trim()
  const num = text.endsWith('%') ? parseFloat(text) / 100 : parseFloat(text)
  return Number.isFinite(num) ? num : null
}

function isNearOpaqueAlpha(alpha) {
  return alpha != null && alpha >= NEAR_ALPHA_MIN && alpha < 1
}

function findColorMixCalls(value) {
  const out = []
  const re = /color-mix\(/gi
  let m
  while ((m = re.exec(value))) {
    let depth = 0
    let i = m.index + m[0].length - 1
    for (; i < value.length; i++) {
      if (value[i] === '(') depth++
      else if (value[i] === ')') {
        depth--
        if (depth === 0) break
      }
    }
    if (depth === 0) out.push(value.slice(m.index, i + 1))
  }
  return out
}

/** 从属性冒号后截取到顶层终止符(; , } 或换行)，允许跨行渐变与 JSX 三元表达式。 */
function extractDeclarationValue(text, start) {
  let i = start
  const n = text.length
  while (i < n && /\s/.test(text[i])) i++
  let paren = 0
  let bracket = 0
  let brace = 0
  let quote = null
  let out = ''
  for (; i < n && out.length < 600; i++) {
    const ch = text[i]
    if (quote) {
      out += ch
      if (ch === '\\' && i + 1 < n) {
        out += text[++i]
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      out += ch
      continue
    }
    if (ch === '(') paren++
    else if (ch === ')') paren = Math.max(0, paren - 1)
    else if (ch === '[') bracket++
    else if (ch === ']') bracket = Math.max(0, bracket - 1)
    else if (ch === '{') brace++
    else if (ch === '}') {
      if (paren === 0 && bracket === 0 && brace === 0) break
      brace = Math.max(0, brace - 1)
    }
    const top = paren === 0 && bracket === 0 && brace === 0
    if (top && ch === ';') break
    if (top && ch === ',') {
      // CSS 多层背景(渐变、阴影)用顶层逗号分层;只有逗号后紧跟 JS 对象键 `key:` 才是属性分隔。
      const rest = text.slice(i + 1)
      if (/^\s*(?:[A-Za-z_$][\w$]*|['"][^'"]+['"])\s*:/.test(rest)) break
      out += ch
      continue
    }
    if (top && ch === '\n') {
      const rest = text.slice(i + 1).match(/^\s*(\S)/)
      const next = rest ? rest[1] : ''
      const prev = out.trimEnd().slice(-1)
      if (!/[?:+\-*/&|,(]/.test(prev) && next !== '?' && next !== ':' && next !== '+' && next !== '&' && next !== '|') break
    }
    out += ch
  }
  return out.trim()
}

/** 从一个背景值里找出所有近实心半透明颜色(支持 rgba/hsl/现代颜色函数、逗号与斜杠语法、hex4/8、withAlpha、color-mix、渐变内嵌)。 */
function nearOpaqueColorTokens(value) {
  const out = []
  const fnRe = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(([^()]*)\)/gi
  let m
  while ((m = fnRe.exec(value))) {
    const fn = m[1].toLowerCase()
    const args = m[2]
    let alpha = null
    const slash = args.lastIndexOf('/')
    if (slash >= 0) {
      const tail = args.slice(slash + 1).match(/^\s*([0-9.]+%?)/)
      if (tail) alpha = parseAlphaValue(tail[1])
    } else if (fn === 'rgb' || fn === 'rgba' || fn === 'hsl' || fn === 'hsla') {
      const parts = args.split(',')
      if (parts.length >= 4) alpha = parseAlphaValue(parts[parts.length - 1])
    }
    if (isNearOpaqueAlpha(alpha)) out.push(m[0])
  }
  const varFnRe = /\b(?:rgba?|hsla?)\(\s*var\([^)]*\)\s*[,/]\s*([0-9.]+%?)\s*\)/gi
  while ((m = varFnRe.exec(value))) {
    if (isNearOpaqueAlpha(parseAlphaValue(m[1]))) out.push(m[0])
  }
  for (const hex of value.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{4})\b/g)) {
    const digits = hex[1]
    const alpha = digits.length === 4 ? parseInt(digits[3] + digits[3], 16) / 255 : parseInt(digits.slice(6), 16) / 255
    if (alpha >= NEAR_ALPHA_MIN && alpha < 1) out.push(hex[0])
  }
  const helperRe = /\b(?:withAlpha|withOpacity|alpha)\(\s*[^,()]+,\s*([0-9.]+%?)\s*\)/gi
  while ((m = helperRe.exec(value))) {
    if (isNearOpaqueAlpha(parseAlphaValue(m[1]))) out.push(m[0])
  }
  for (const mix of findColorMixCalls(value)) {
    if (!/\btransparent\b/i.test(mix)) continue
    const pcts = topLevelMixPercents(mix)
    const transparentPct = mix.match(/\btransparent\s+([0-9.]+)%/i) || mix.match(/([0-9.]+)%\s+transparent\b/i)
    const tPct = transparentPct ? Number(transparentPct[1]) : null
    if (pcts.some((pct) => pct >= 80) || (tPct != null && tPct > 0 && tPct <= 20)) out.push(mix)
  }
  return out
}

function isNearOpaqueAllowed(raw, start, prop, value, sourceContext = '') {
  const before = raw.slice(Math.max(0, start - 240), start)
  const after = raw.slice(start, start + prop.length + value.length + 240)
  if (/豁免类别/.test(before + after + '\n' + sourceContext)) return true
  const context = before + prop + ':' + value
  if (/ihui-electric-node|::highlight/.test(context)) return true
  if (/(?:position\s*:\s*['"]?(?:fixed|absolute)['"]?)/.test(context) && /inset\s*:\s*['"]?0/.test(context)) return true
  const selectorChunk = before.slice(Math.max(0, before.lastIndexOf('}') + 1))
  if (/:(?:hover|focus|focus-visible|active|disabled)\b/.test(selectorChunk)) return true
  return false
}

function sourceContextAt(source, raw, start) {
  const line = raw.slice(0, start).split('\n').length - 1
  return source.split('\n').slice(Math.max(0, line - 3), line + 1).join('\n')
}

export function scanNearOpaqueBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (isOfflineArtifact(rel)) continue
    BG_PROP_RE.lastIndex = 0
    let match
    while ((match = BG_PROP_RE.exec(raw))) {
      const prop = match[1]
      const start = match.index + match[0].length
      const value = extractDeclarationValue(raw, start)
      BG_PROP_RE.lastIndex = Math.max(BG_PROP_RE.lastIndex, start + value.length)
      if (!value) continue
      const tokens = nearOpaqueColorTokens(value)
      if (!tokens.length) continue
      const propStart = match.index + match[0].indexOf(prop)
      const line = raw.slice(0, propStart).split('\n').length
      if (isNearOpaqueAllowed(raw, propStart, prop, value, sourceContextAt(source, raw, propStart))) continue
      const summary = `${prop}:${value}`.slice(0, 160)
      violations.push(`${rel}:${line} [浮层背景近实心半透明] ${summary}`)
    }
  }
  return violations
}

/** 字符串/对象字面量里的近实心底色变量(如 tooltipBg = 'rgba(...,0.95)'、带 TS 类型标注的 HEADER_BG 映射)。 */
export function scanNearOpaqueConstants(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const declRe = /(?:^|[\s{,(;])(?:(const|let|var)\s+)?([A-Za-z_$][A-Za-z0-9_$]*(?:bg|background|surface|panel|tooltip|popover|toast|hud|dock|drawer|tip)[A-Za-z0-9_$]*)\s*([:=])/gi
  const directBgProp = /^(?:background|background-color|background-image|backgroundColor|backgroundImage)$/i
  for (const { rel, source, raw } of list) {
    if (isOfflineArtifact(rel)) continue
    declRe.lastIndex = 0
    let match
    while ((match = declRe.exec(raw))) {
      const keyword = match[1]
      const name = match[2]
      const sep = match[3]
      if (directBgProp.test(name)) continue
      const nameStart = raw.indexOf(name, match.index)
      if (nameStart < 0) continue
      const lineStart = raw.lastIndexOf('\n', nameStart) + 1
      const lineEndIdx = raw.indexOf('\n', nameStart)
      const lineText = raw.slice(lineStart, lineEndIdx < 0 ? raw.length : lineEndIdx)
      if (isCodeComment(lineText)) continue
      let startsAt = match.index + match[0].length
      if (sep === ':' && keyword) {
        // const HEADER_BG: Record<Kind, string> = { ... } —— 冒号是 TS 类型标注,值要从类型后的 = 起算。
        const typed = raw.slice(nameStart + name.length).match(/^\s*:\s*[^=;{}\n]+?=\s*/)
        if (!typed) {
          declRe.lastIndex = nameStart + name.length + 1
          continue
        }
        startsAt = nameStart + name.length + typed[0].length
      }
      const value = extractDeclarationValue(raw, startsAt)
      declRe.lastIndex = Math.max(declRe.lastIndex, startsAt + value.length)
      if (!value || value.length > 600) continue
      const tokens = nearOpaqueColorTokens(value)
      if (!tokens.length) continue
      if (isNearOpaqueAllowed(raw, nameStart, name, value, sourceContextAt(source, raw, nameStart))) continue
      const line = raw.slice(0, nameStart).split('\n').length
      violations.push(`${rel}:${line} [近实心变量底色] ${name}:${value}`.slice(0, 170))
    }
  }
  return violations
}

/** 静态近实心背景类(bg-white/90、bg-red-500/95、bg-muted/90、bg-master-soft/80 等)只拦非交互、非全屏遮罩残色。 */
export function scanNearOpaqueUtilityClasses(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const classRe = /((?:[a-z0-9-]+:)*)bg-([a-z0-9][a-z0-9.-]*|\[[^\]]+\])\/([0-9]{1,3}|\[[0-9.]+\])/g
  const bracketRe = /((?:[a-z0-9-]+:)*)bg-(\[[^\]]+\])(?!\/)/g
  const isOverlay = (line) => /\boverlayClassName\s*=/.test(line) || (/(?:\bfixed\b|\babsolute\b)/.test(line) && /\binset-(?:0|x-0|y-0)\b/.test(line))
  const exempt = (source, raw, index) => {
    const lineStart = raw.lastIndexOf('\n', index) + 1
    const nextNl = raw.indexOf('\n', index)
    const lineText = raw.slice(lineStart, nextNl < 0 ? raw.length : nextNl)
    return isCodeComment(lineText) || isOverlay(lineText) || /豁免类别/.test(sourceContextAt(source, raw, index))
  }
  for (const { rel, source, raw } of list) {
    if (isOfflineArtifact(rel) || !raw.includes('bg-')) continue
    classRe.lastIndex = 0
    let match
    while ((match = classRe.exec(raw))) {
      const variants = (match[1] || '').split(':').filter(Boolean)
      if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
      const rawToken = match[3].replace(/^\[|\]$/g, '')
      const pct = parseAlphaValue(rawToken)
      const percent = rawToken.endsWith('%') || rawToken.includes('.') ? (pct ?? 0) * 100 : pct ?? 0
      if (percent < 80 || percent >= 100) continue
      if (exempt(source, raw, match.index)) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [近实心浅底标签] ${match[0]}`)
    }
    // 方括号任意色值本身带近实心 alpha(如 bg-[rgba(0,0,0,0.92)]、bg-[#ffffffeb])同样禁止,
    // 不能只拦尾部 `/90` 这种写法。
    bracketRe.lastIndex = 0
    while ((match = bracketRe.exec(raw))) {
      const variants = (match[1] || '').split(':').filter(Boolean)
      if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
      const inner = match[2].slice(1, -1).replace(/_/g, ' ')
      if (!nearOpaqueColorTokens(inner).length) continue
      if (exempt(source, raw, match.index)) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [近实心浅底标签] ${match[0]}`)
    }
  }
  return violations
}

const NEAR_OPAQUE_ALPHA_TOKEN_SRC = '(?:white|black)-?(?:80|85|87|90|95|98)'
const NEAR_OPAQUE_ALPHA_TOKEN_CLASS_RE = new RegExp(
  `((?:[a-z0-9-]+:)*)bg-(?:\\[[^\\]]*(?:--(?:color-)?${NEAR_OPAQUE_ALPHA_TOKEN_SRC})\\b[^\\]]*\\]|\\([^)]*(?:--(?:color-)?${NEAR_OPAQUE_ALPHA_TOKEN_SRC})\\b[^)]*\\)|${NEAR_OPAQUE_ALPHA_TOKEN_SRC}\\b)(?!\\/)`,
  'g',
)
const NEAR_OPAQUE_ALPHA_TOKEN_RE = new RegExp(`\\b${NEAR_OPAQUE_ALPHA_TOKEN_SRC}\\b`)

/**
 * 近实心白色/黑色透明档令牌间接用作背景(如 bg-[var(--color-black-90)]、rnCssLight.white98):
 * 类名与属性值本身看不出颜色字面量,但令牌取值是 alpha≥0.8 的近实心假底,同样必须改实色令牌。
 * 只拦背景类/背景声明;`text-[var(--color-white-98)]`、图标 color 等文字/前景色不在此列。
 */
export function scanNearOpaqueAlphaTokenSurfaces(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const isOverlay = (line) => /\boverlayClassName\s*=/.test(line) || (/(?:\bfixed\b|\babsolute\b)/.test(line) && /\binset-(?:0|x-0|y-0)\b/.test(line))
  for (const { rel, source, raw } of list) {
    // 离线兜底页是构建生成快照(offline/source/shell.css),非产品源码 —— 与其余扫描面同口径豁免。
    if (isOfflineArtifact(rel)) continue
    let match
    NEAR_OPAQUE_ALPHA_TOKEN_CLASS_RE.lastIndex = 0
    while ((match = NEAR_OPAQUE_ALPHA_TOKEN_CLASS_RE.exec(raw))) {
      const variants = (match[1] || '').split(':').filter(Boolean)
      if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
      const lineStart = raw.lastIndexOf('\n', match.index) + 1
      const nextNl = raw.indexOf('\n', match.index)
      const lineText = raw.slice(lineStart, nextNl < 0 ? raw.length : nextNl)
      if (isCodeComment(lineText) || isOverlay(lineText) || /豁免类别/.test(sourceContextAt(source, raw, match.index))) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [近实心透明档底色] ${match[0]}`)
    }
    BG_PROP_RE.lastIndex = 0
    while ((match = BG_PROP_RE.exec(raw))) {
      const prop = match[1]
      const start = match.index + match[0].length
      const value = extractDeclarationValue(raw, start)
      BG_PROP_RE.lastIndex = Math.max(BG_PROP_RE.lastIndex, start + value.length)
      if (!value || !NEAR_OPAQUE_ALPHA_TOKEN_RE.test(value)) continue
      const propStart = match.index + match[0].indexOf(prop)
      if (isNearOpaqueAllowed(raw, propStart, prop, value, sourceContextAt(source, raw, propStart))) continue
      const line = raw.slice(0, propStart).split('\n').length
      violations.push(`${rel}:${line} [近实心透明档底色] ${prop}:${value}`.slice(0, 170))
    }
  }
  return violations
}

/** 渐变停靠点(from / via / to 类)里的近实心透明色同样是假底:结构面板渐变、浮层渐变、任意色值都不得透底。 */
export function scanNearOpaqueGradientStops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const stopRe = /((?:[a-z0-9-]+:)*)(?:from|via|to)-(?:\[[^\]]+\]|[a-z0-9][a-z0-9.-]*)\/([0-9]{1,3}|\[[0-9.]+\])/g
  const stopBracketRe = /((?:[a-z0-9-]+:)*)(?:from|via|to)-(\[[^\]]+\]|\([^)]*\))(?!\/)/g
  const stopTokenRe = new RegExp(
    `((?:[a-z0-9-]+:)*)(?:from|via|to)-(?:${NEAR_OPAQUE_ALPHA_TOKEN_SRC})\\b(?!\\/)`,
    'g',
  )
  const tokenRefRe = new RegExp(`--[a-z0-9-]*(?:${NEAR_OPAQUE_ALPHA_TOKEN_SRC})\\b`)
  const isOverlay = (line) =>
    /\boverlayClassName\s*=/.test(line) ||
    (/(?:\bfixed\b|\babsolute\b)/.test(line) && /\binset-(?:0|x-0|y-0)\b/.test(line))
  const isHoverScoped = (line) => /\b(?:group-hover|group-focus-within|peer-[a-z0-9-]+):/.test(line)
  for (const { rel, source, raw } of list) {
    if (!/(?:from|via|to)-/.test(raw)) continue
    const hits = []
    const collect = (match) => {
      const variants = (match[1] || '').split(':').filter(Boolean)
      if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) return
      const lineStart = raw.lastIndexOf('\n', match.index) + 1
      const nextNl = raw.indexOf('\n', match.index)
      const lineText = raw.slice(lineStart, nextNl < 0 ? raw.length : nextNl)
      if (isCodeComment(lineText) || isOverlay(lineText) || isHoverScoped(lineText)) return
      if (/豁免类别/.test(sourceContextAt(source, raw, match.index))) return
      hits.push({ index: match.index, text: match[0] })
    }
    let match
    stopRe.lastIndex = 0
    while ((match = stopRe.exec(raw))) {
      const rawToken = match[2].replace(/^\[|\]$/g, '')
      const pct = parseAlphaValue(rawToken)
      const percent = rawToken.endsWith('%') || rawToken.includes('.') ? (pct ?? 0) * 100 : pct ?? 0
      if (percent < 80 || percent >= 100) continue
      collect(match)
    }
    stopBracketRe.lastIndex = 0
    while ((match = stopBracketRe.exec(raw))) {
      const inner = match[2].slice(1, -1).replace(/_/g, ' ')
      if (!nearOpaqueColorTokens(inner).length && !tokenRefRe.test(inner)) continue
      collect(match)
    }
    stopTokenRe.lastIndex = 0
    while ((match = stopTokenRe.exec(raw))) collect(match)
    hits.sort((a, b) => a.index - b.index)
    for (const hit of hits) {
      const line = raw.slice(0, hit.index).split('\n').length
      violations.push(`${rel}:${line} [近实心渐变底色] ${hit.text}`)
    }
  }
  return violations
}

/** Canvas 矩形填充里的近实心半透明底色(如打印页码底板)必须改实色;文字色 fillText 不在此列。 */
export function scanNearOpaqueCanvasFills(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const fillRe = /(?:\.fillStyle\s*=|fillStyle\s*:)\s*(['"`])([^'"`]+)\1/g
  for (const { rel, source, raw } of list) {
    if (isOfflineArtifact(rel) || !raw.includes('fillStyle')) continue
    fillRe.lastIndex = 0
    let match
    while ((match = fillRe.exec(raw))) {
      const value = match[2]
      if (!nearOpaqueColorTokens(value).length) continue
      const tail = raw.slice(fillRe.lastIndex, fillRe.lastIndex + 500)
      const nextFill = tail.search(/(?:\.fillStyle\s*=|fillStyle\s*:)/)
      const windowText = nextFill >= 0 ? tail.slice(0, nextFill) : tail
      if (!/\bfillRect\s*\(/.test(windowText) && !(/\broundRect\s*\(/.test(windowText) && /\.fill\s*\(/.test(windowText))) continue
      if (exemptNearOpaque(source, raw, match.index)) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [Canvas 近实心表面填充] fillStyle:${value}`)
    }
  }
  return violations
}

/**
 * 吸顶/吸底(sticky)元素会盖在滚动内容之上,背景必须实色(仅悬停等交互态除外);
 * 低透明度 bg-muted/30、bg-white/[0.06] 同样会透出下方内容。
 */
export function scanStickyTranslucentBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const stickyRe = /\bsticky\b/g
  const stickyBgRe =
    /((?:[a-z0-9-]+:)*)bg-(?:[a-z0-9][a-z0-9.-]*|\[[^\]]+\]|\([^)]*\))\/([0-9]{1,3}|[0-9.]+%|\[[0-9.]+%?\])/g
  for (const { rel, source, raw } of list) {
    if (isOfflineArtifact(rel) || !/\bsticky\b/.test(raw) || !/bg-/.test(raw)) continue
    const seen = new Set()
    stickyRe.lastIndex = 0
    let sticky
    while ((sticky = stickyRe.exec(raw))) {
      const start = raw.lastIndexOf('<', sticky.index)
      const end = raw.indexOf('>', sticky.index)
      if (start < 0 || end < 0 || sticky.index - start > 2000) continue
      const key = `${start}:${end}`
      if (seen.has(key)) continue
      seen.add(key)
      const chunk = raw.slice(start, end + 1)
      if (/豁免类别/.test(sourceContextAt(source, raw, sticky.index))) continue
      stickyBgRe.lastIndex = 0
      let match
      while ((match = stickyBgRe.exec(chunk))) {
        const variants = (match[1] || '').split(':').filter(Boolean)
        if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
        const rawToken = match[2].replace(/^\[|\]$/g, '')
        const pct = parseAlphaValue(rawToken)
        const percent = rawToken.endsWith('%') || rawToken.includes('.') ? (pct ?? 0) * 100 : pct ?? 0
        if (percent <= 0 || percent >= 100) continue
        const line = raw.slice(0, start + match.index).split('\n').length
        violations.push(`${rel}:${line} [吸顶半透明底] ${match[0]}`)
      }
    }
  }
  return violations
}

const SEMANTIC_STRUCT_TAGS = new Set([
  'aside', 'header', 'footer', 'nav', 'section', 'main', 'form', 'table', 'thead', 'tfoot', 'dialog', 'article', 'fieldset',
])
const SEMANTIC_STRUCT_COMPONENTS = new Set([
  'Card', 'Section', 'TableHeader', 'TableFooter', 'TableRow', 'DialogContent', 'DialogHeader', 'DialogFooter',
  'PopoverContent', 'DropdownMenuContent', 'DropdownMenuItem', 'SheetContent', 'DrawerContent', 'TabsList',
  'Sidebar', 'SidebarHeader', 'SidebarFooter', 'SidebarContent', 'Nav', 'Header', 'Footer', 'Panel', 'Form', 'Article',
  'Aside', 'Main', 'Fieldset',
])
const SEMANTIC_ROLE_RE =
  /role\s*=\s*['"](?:dialog|menu|listbox|alertdialog|tooltip|complementary|navigation|banner|main|region|tablist|tree|grid|table)['"]/
const SEMANTIC_BG_ALPHA_RE =
  /((?:[a-z0-9-]+:)*)bg-(?:[a-z0-9][a-z0-9.-]*|\[[^\]]+\]|\([^)]*\))\/(\[[0-9.]+\]|\d+%?)/g

function findJsxOpeningTags(raw) {
  const tags = []
  let i = 0
  while (i < raw.length) {
    const idx = raw.indexOf('<', i)
    if (idx < 0) break
    if (!/[A-Za-z]/.test(raw[idx + 1] || '')) {
      i = idx + 1
      continue
    }
    let j = idx + 1
    while (j < raw.length && /[A-Za-z0-9_.$]/.test(raw[j])) j++
    const name = raw.slice(idx + 1, j)
    let quote = null
    let brace = 0
    let end = -1
    for (let k = j; k < raw.length; k++) {
      const ch = raw[k]
      if (quote) {
        if (ch === '\\' && quote !== '`') {
          k++
          continue
        }
        if (ch === quote) quote = null
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        brace++
        continue
      }
      if (ch === '}') {
        brace = Math.max(0, brace - 1)
        continue
      }
      if (ch === '>' && brace === 0) {
        end = k
        break
      }
    }
    if (end < 0) {
      i = idx + 1
      continue
    }
    tags.push({ start: idx, name, text: raw.slice(idx, end + 1) })
    i = end + 1
  }
  return tags
}

/**
 * 结构语义标签(Card / Section / TableHeader / table / thead / aside / nav / form / dialog 等)
 * 的静止态背景一律实色,彩色淡底也算结构面半透明底;悬停等交互态、全屏遮罩与标注豁免除外。
 * 覆盖共享原语里的 `bg-muted/40`、`bg-primary/5`、`bg-emerald-500/8` 等写法。
 */
export function scanSemanticStructuralBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const tsxExt = /\.(tsx|jsx|html|vue|svelte)$/
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!tsxExt.test(rel) || !/bg-/.test(raw)) continue
    const tags = findJsxOpeningTags(raw)
    for (const tag of tags) {
      if (!SEMANTIC_STRUCT_TAGS.has(tag.name) && !SEMANTIC_STRUCT_COMPONENTS.has(tag.name) && !SEMANTIC_ROLE_RE.test(tag.text)) continue
      if (/(?:fixed|absolute)\s+inset-(?:0|x-0|y-0)/.test(tag.text) || /overlayClassName/.test(tag.text)) continue
      if (/豁免类别/.test(sourceContextAt(source, raw, tag.start))) continue
      SEMANTIC_BG_ALPHA_RE.lastIndex = 0
      let match
      while ((match = SEMANTIC_BG_ALPHA_RE.exec(tag.text))) {
        const before = tag.text[match.index - 1]
        if (before === '[' || before === '&' || before === ':' || before === '-') continue
        const variants = (match[1] || '').split(':').filter(Boolean)
        if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`) || /^aria-/.test(variant))) continue
        const alphaText = match[2].replace(/^\[|\]$/g, '')
        const pct = alphaText.endsWith('%')
          ? parseFloat(alphaText)
          : alphaText.includes('.')
            ? parseFloat(alphaText) * 100
            : parseFloat(alphaText)
        if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) continue
        const line = raw.slice(0, tag.start + match.index).split('\n').length
        violations.push(`${rel}:${line} [结构语义半透明底] ${match[0]}`)
      }
    }
  }
  return violations
}

const ROUNDED_TOKEN_RE = /\brounded(?:-[^\s"'{}]+)?/
const BORDER_TOKEN_RE = /\bborder(?:-[^\s"'{}]+)?/

/**
 * 圆角结构块半透明底(2027-01-01 round29 初版,round30 扩面):
 * 提示块/代码块/面板/徽章用 div/pre/details/span/label 等非语义标签加 rounded(无论是否带 border)组成结构块,
 * 静止态背景仍必须实色;已由语义标签规则覆盖的标签、悬停等交互态、全屏遮罩与标注豁免除外。
 */
export function scanAlphaStructuralBlocks(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const ext = /\.(tsx|jsx)$/
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!ext.test(rel) || !/bg-/.test(raw)) continue
    const tags = findJsxOpeningTags(raw)
    for (const tag of tags) {
      if (!/\bclass(?:Name)?\s*=/.test(tag.text)) continue
      if (!ROUNDED_TOKEN_RE.test(tag.text)) continue
      if (SEMANTIC_STRUCT_TAGS.has(tag.name) || SEMANTIC_STRUCT_COMPONENTS.has(tag.name) || SEMANTIC_ROLE_RE.test(tag.text)) continue
      if (/(?:fixed|absolute)\s+inset-(?:0|x-0|y-0)/.test(tag.text) || /overlayClassName/.test(tag.text)) continue
      if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, tag.start))) continue
      SEMANTIC_BG_ALPHA_RE.lastIndex = 0
      let match
      while ((match = SEMANTIC_BG_ALPHA_RE.exec(tag.text))) {
        const before = tag.text[match.index - 1]
        if (before === '[' || before === '&' || before === ':' || before === '-') continue
        const variants = (match[1] || '').split(':').filter(Boolean)
        if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`) || /^(?:before|after|group-|peer-)/.test(variant) || /^aria-/.test(variant))) continue
        const alphaText = match[2].replace(/^\[|\]$/g, '')
        const pct = alphaText.endsWith('%')
          ? parseFloat(alphaText)
          : alphaText.includes('.')
            ? parseFloat(alphaText) * 100
            : parseFloat(alphaText)
        if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) continue
        const line = raw.slice(0, tag.start + match.index).split('\n').length
        violations.push(`${rel}:${line} [圆角结构块半透明底] ${match[0]}`)
      }
    }
  }
  return violations
}

const STATIC_ALPHA_BG_RE =
  /(?:^|[\s"'`{(])((?:[a-z0-9-]+:)*)bg-(?:[a-z0-9][a-z0-9.-]*|\[[^\]]+\]|\([^)]*\))\/(\[[0-9.]+\]|[0-9]+(?:\.[0-9]+)?%?)/g

/**
 * 全站静止态半透明背景工具类(2027-01-01 round31 补口):
 * 圆角结构块之外,`.ts` 色表/对象映射里的背景字符串、无圆角 JSX 标签、data-* 状态底等
 * 同样不得保留静止态 `bg-*` alpha 写法(如 bg-emerald-500/10、bg-muted/40、bg-black/50)。
 * 仅豁免交互态、伪元素/分组态、全屏遮罩与显式豁免批注。
 */
export function scanStaticAlphaBackgrounds(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const ext = /\.(ts|tsx|js|jsx|mjs|cjs|html|htm|vue|svelte)$/
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!ext.test(rel) || isTestFile(rel) || rel.includes('/app-tests/')) continue
    if (!/bg-/.test(raw)) continue
    const lines = raw.split('\n')
    let offset = 0
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      if (!isCodeComment(line) && !OVERLAY_LINE.test(line)) {
        STATIC_ALPHA_BG_RE.lastIndex = 0
        let match
        while ((match = STATIC_ALPHA_BG_RE.exec(line))) {
          const before = line[match.index - 1]
          if (before === '[' || before === '&' || before === ':' || before === '-') continue
          const variants = (match[1] || '').split(':').filter(Boolean)
          if (
            variants.some(
              (variant) =>
                INTERACTIVE_VARIANT.test(`${variant}:`) ||
                /^(?:before|after|group-|peer-|aria-)/.test(variant) ||
                /^data-/.test(variant),
            )
          ) {
            continue
          }
          const alphaText = match[2].replace(/^\[|\]$/g, '')
          const pct = alphaText.endsWith('%')
            ? parseFloat(alphaText)
            : alphaText.includes('.')
              ? parseFloat(alphaText) * 100
              : parseFloat(alphaText)
          if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) continue
          if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, offset + match.index))) continue
          violations.push(
            `${rel}:${index + 1} [静止态半透明底] ${match[0].replace(/^[\s"'`{(]+/, '')}`,
          )
        }
      }
      offset += line.length + 1
    }
  }
  return violations
}

const GENERATED_TAILWIND_BLUR_FILES = new Set([
  'apps/desktop/src-tauri/offline/index.html',
  'apps/desktop/src-tauri/offline/source/shell.css',
])
const LARGE_BLUR_UTILITY_RE = /\bblur-(?:xl|2xl|3xl|4xl)\b/g
const LARGE_BLUR_ARBITRARY_RE = /\bblur-\[(\d+(?:\.\d+)?)px\]/g
const LARGE_FILTER_BLUR_DECL_RE = /(?:-webkit-)?filter\s*:\s*['"\x60]?blur\(\s*(\d+(?:\.\d+)?)px\s*\)['"\x60]?/gi

/**
 * 大半径装饰性 filter 模糊(2027-01-01 round25 补口):
 * backdrop-filter 之外,blur-xl(24px) 以上和 CSS filter: blur(≥24px) 同样会形成光斑/雾化玻璃观感。
 * 扫描器覆盖全产品源码(含已编译离线 Tailwind 产物跳过类名定义,避免误报未使用工具类),
 * 仅允许带“豁免类别”/glass-scan-allow 批注的刻意效果。
 */
export function scanLargeFilterBlur(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (GENERATED_TAILWIND_BLUR_FILES.has(rel)) continue
    const lines = raw.split('\n')
    let offset = 0
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      if (!isCodeComment(line)) {
        const hits = []
        for (const re of [LARGE_BLUR_UTILITY_RE, LARGE_BLUR_ARBITRARY_RE]) {
          re.lastIndex = 0
          let match
          while ((match = re.exec(line))) {
            if (re === LARGE_BLUR_ARBITRARY_RE && parseFloat(match[1]) < 24) continue
            hits.push({ index: match.index, text: match[0] })
          }
        }
        LARGE_FILTER_BLUR_DECL_RE.lastIndex = 0
        let decl
        while ((decl = LARGE_FILTER_BLUR_DECL_RE.exec(line))) {
          if (parseFloat(decl[1]) >= 24) hits.push({ index: decl.index, text: decl[0].trim() })
        }
        hits.sort((a, b) => a.index - b.index)
        for (const hit of hits) {
          if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, offset + hit.index))) continue
          violations.push(`${rel}:${index + 1} [大半径滤镜模糊] ${hit.text}`)
        }
      }
      offset += line.length + 1
    }
  }
  return violations
}

const SMALL_BLUR_UTILITY_RE = /\bblur-(?:sm|md|lg)\b/g
const ALPHA_BG_UTILITY_HINT_RE = /\b(?:bg|from|via|to)-[a-z0-9-]+(?:\/[0-9]{1,3}|\[[^\]]+\])/

/**
 * 小范围 alpha 底模糊光晕(2027-01-01 round27 补口):
 * 手机语音悬浮按钮底部那层 bg-cta/25 + blur-md 柔光会形成半透明模糊光晕,已整体移除;
 * 扫描器禁止任何带 alpha 背景的节点再配 blur-sm/md/lg,明确豁免批注除外。
 */
const ALPHA_BG_CSS_DECL_RE =
  /background(?:-color)?\s*:\s*[^;}]*?(?:rgba\(|color-mix\([^;}]*transparent)/i
const FILTER_BLUR_CSS_DECL_RE = /(?:-webkit-)?filter\s*:\s*[^;]*blur\s*\(\s*\d/i

/** 按真实 CSS 规则块识别“半透明底 + filter blur”同规则光晕;编译产物里分散的 Tailwind 工具类定义不算。 */
function scanAlphaBlurCssBlocks(rel, raw, source, violations, baseOffset) {
  const blockRe = /([^{}]+)\{([^{}]*)\}/g
  let match
  while ((match = blockRe.exec(raw))) {
    const decls = match[2]
    if (!ALPHA_BG_CSS_DECL_RE.test(decls) || !FILTER_BLUR_CSS_DECL_RE.test(decls)) continue
    const absolute = baseOffset + match.index + match[1].length
    if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, source, absolute))) continue
    const line = source.slice(0, absolute).split('\n').length
    const blur = decls.match(/blur\([^)]*\)/i)
    violations.push(`${rel}:${line} [小范围模糊光晕] ${blur ? blur[0] : 'filter:blur'}`)
  }
}

export function scanAlphaBlurGlow(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!/\.(ts|tsx|js|jsx|mjs|cjs|css|scss|less|html|htm|vue|svelte)$/.test(rel)) continue
    if (/\.(css|scss|less)$/.test(rel)) {
      scanAlphaBlurCssBlocks(rel, raw, source, violations, 0)
      continue
    }
    if (/\.(html|htm)$/.test(rel)) {
      const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi
      let styleMatch
      while ((styleMatch = styleRe.exec(raw))) {
        const base = styleMatch.index + styleMatch[0].indexOf('>') + 1
        scanAlphaBlurCssBlocks(rel, styleMatch[1], source, violations, base)
      }
      const markup = raw.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (block) => ' '.repeat(block.length))
      const attrRe = /\bclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)')/g
      let attr
      while ((attr = attrRe.exec(markup))) {
        const value = attr[1] ?? attr[2] ?? ''
        if (!ALPHA_BG_UTILITY_HINT_RE.test(value)) continue
        SMALL_BLUR_UTILITY_RE.lastIndex = 0
        let match
        while ((match = SMALL_BLUR_UTILITY_RE.exec(value))) {
          const index = attr.index + attr[0].indexOf(value) + match.index
          if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, index))) continue
          const line = raw.slice(0, index).split('\n').length
          violations.push(`${rel}:${line} [小范围模糊光晕] ${match[0]}`)
        }
      }
      continue
    }
    const lines = raw.split('\n')
    let offset = 0
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      if (!isCodeComment(line) && ALPHA_BG_UTILITY_HINT_RE.test(line)) {
        SMALL_BLUR_UTILITY_RE.lastIndex = 0
        let match
        while ((match = SMALL_BLUR_UTILITY_RE.exec(line))) {
          if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, offset + match.index))) continue
          violations.push(`${rel}:${index + 1} [小范围模糊光晕] ${match[0]}`)
        }
      }
      offset += line.length + 1
    }
  }
  return violations
}

const SEMANTIC_GRADIENT_STOP_RE =
  /\b(?:from|via|to)-(?:[a-z0-9][a-z0-9.-]*|\[[^\]]+\]|\([^)]*\))\/(?:\d{1,3}|\[[0-9.]+%?\]|\d+(?:\.\d+)?%)/g

/**
 * 全色系渐变透底(2027-01-01 round26 初立,round32 扩到全部色系):
 * `from-primary/10`、`to-muted/20`、`from-info/30`、`via-cyan-300/70`、`via-[#05070a]/75` 等
 * 把结构面/封面/提示块/图表做成淡色或半透明渐变底,实际是在实色底上叠半透明渐变;
 * 统一改用实底令牌(bg-muted-soft / bg-background / bg-card / bg-info / bg-danger 等)或预混不透明色。
 * 仅跳过真全屏装饰叠层(fixed/absolute inset-0)、交互态/伪元素/分组变体与显式豁免批注。
 */
export function scanSemanticAlphaGradientStops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!/\.(ts|tsx|js|jsx|mjs|cjs|css|scss|less|html|htm|vue|svelte)$/.test(rel)) continue
    const lines = raw.split('\n')
    let offset = 0
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      if (!isCodeComment(line) && !OVERLAY_LINE.test(line)) {
        SEMANTIC_GRADIENT_STOP_RE.lastIndex = 0
        let match
        while ((match = SEMANTIC_GRADIENT_STOP_RE.exec(line))) {
          const before = line.slice(0, match.index)
          const prefix = (before.match(/(?:^|\s)([^\s"']*)$/) || [null, ''])[1] || ''
          const variants = prefix.split(':').filter(Boolean)
          if (
            variants.some(
              (variant) =>
                INTERACTIVE_VARIANT.test(`${variant}:`) ||
                /^(?:before|after|group-|peer-|aria-|data-)/.test(variant),
            )
          ) {
            continue
          }
          if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, offset + match.index))) continue
          violations.push(`${rel}:${index + 1} [渐变透底] ${match[0]}`)
        }
      }
      offset += line.length + 1
    }
  }
  return violations
}

const CSS_STRUCTURAL_SELECTOR_RE =
  /(?:^|[\s,>+~])(?:\.(?:card|panel|surface|sheet|drawer|sidebar|toolbar|dock|hud|form-error|form-error-box)\b|details\b|dialog\b|section\b|aside\b|header\b|footer\b|nav\b|main\b|form\b|article\b|tbody\s+tr\b)/

const CSS_ALPHA_BG_EXT_RE = /\.(css|scss|less|sass|wxss)$/
const CSS_ALPHA_MARKUP_EXT_RE = /\.(html|htm|vue|svelte)$/

/** 值本身是清空背景的合法重置(不是半透明表面)；#0000/#00000000 是编译后的全透明等价写法。 */
function isCssTransparentReset(value) {
  return /^(?:transparent|none|inherit|initial|unset|#0000|#00000000)(?:\s*!important)?$/i.test(
    value.trim(),
  )
}

/** CSS 背景值是否含任何 alpha(现代/传统颜色函数、color-mix transparent、渐变透明停靠点、4/8 位 hex)。 */
function hasCssAlphaBackgroundValue(value) {
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (isCssTransparentReset(normalized)) return false
  if (/\btransparent\b/i.test(normalized)) return true
  if (/\b(?:rgba|hsla)\(/i.test(normalized)) return true
  if (
    /\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color)\([^)]*\/\s*(?:0?\.\d+|\d+(?:\.\d+)?%)\s*\)/i.test(
      normalized,
    )
  ) {
    return true
  }
  if (/#[0-9a-f]{4}\b|#[0-9a-f]{8}\b/i.test(normalized)) return true
  return false
}

/** 交互态/伪元素、keyframes 步、编译后 Tailwind 转义工具类不算静止结构面。 */
function isCssAlphaBackgroundSkippedSelector(selector) {
  if (!selector || selector.startsWith('@') || selector.includes('\\')) return true
  if (/^\s*(?:from|to|\d+(?:\.\d+)?%)(?:\s*,\s*(?:from|to|\d+(?:\.\d+)?%))*\s*$/i.test(selector)) {
    return true
  }
  return /:(?:hover|focus|focus-visible|focus-within|active|disabled|checked|open|target|visited)\b|::?(?:before|after|selection|placeholder|marker|backdrop)\b/i.test(
    selector,
  )
}

/**
 * CSS 半透明背景清零(2027-01-01 round32 补口):
 * 判据从结构选择器扩到全部静止态 CSS 规则块(含 Web/小程序/共享样式与 HTML/Vue/Svelte 的 <style>),
 * 凡 background/background-color/background-image 的值含 rgba/hsla、斜杠 alpha、4/8 位 alpha hex、
 * color-mix(... transparent) 或渐变里的 transparent 停靠点都判红。
 * 仅豁免: 值恰好为 transparent 的合法重置、交互态/伪元素、keyframes 步、background-clip:text 文字渐变、
 * 带“豁免类别/glass-scan-allow”批注的装饰扫光/光束/光晕/网格效果。
 */
export function scanCssAlphaBackgrounds(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  const scanRules = (rel, raw, text, offsetBase) => {
    const normalizeSelector = (value) =>
      value.replace(/\/\*[\s\S]*?\*\//g, ' ').trim().replace(/\s+/g, ' ')
    const ruleRe = /([^{}]+)\{([^{}]*)\}/g
    // 文字渐变（background-clip:text）在压缩产物里可能拆成同选择器的多条规则，先收集再统一豁免。
    const textClipSelectors = new Set()
    let pre
    while ((pre = ruleRe.exec(text))) {
      if (/background-clip\s*:\s*text|-webkit-background-clip\s*:\s*text/i.test(pre[2])) {
        textClipSelectors.add(normalizeSelector(pre[1]))
      }
    }
    ruleRe.lastIndex = 0
    let match
    while ((match = ruleRe.exec(text))) {
      const selector = normalizeSelector(match[1])
      if (isCssAlphaBackgroundSkippedSelector(selector)) continue
      const body = match[2]
      if (textClipSelectors.has(selector)) continue
      if (/background-clip\s*:\s*text|-webkit-background-clip\s*:\s*text/i.test(body)) continue
      const ruleAbs = offsetBase + match.index
      const context = raw.slice(Math.max(0, ruleAbs - 300), offsetBase + match.index + match[0].length)
      if (/豁免类别|glass-scan-allow/.test(context)) continue
      const bgRe = /(?:^|[;\s])background(?:-color|-image)?\s*:([^;]+)/g
      let bg
      while ((bg = bgRe.exec(body))) {
        const value = bg[1].trim().replace(/\s+/g, ' ')
        if (!hasCssAlphaBackgroundValue(value)) continue
        const declAbs = offsetBase + match.index + match[0].indexOf('{') + 1 + bg.index
        const line = raw.slice(0, declAbs).split('\n').length
        violations.push(
          `${rel}:${line} [CSS 半透明背景] ${selector.slice(0, 70)} { background:${value.slice(0, 100)} }`,
        )
      }
    }
  }
  for (const { rel, source } of list) {
    if (isTestFile(rel) || rel.includes('/app-tests/')) continue
    // 2027-01-01 round32 补口时漏了这一格:离线兜底页是构建生成的快照(offline/source/shell.css、offline/index.html),
    // 其余扫描面(near-opaque/className/fillStyle/sticky/大模糊)都按 isOfflineArtifact 豁免,这一条没豁免 ⇒
    // 21:41 起 next build 被快照里的量化光效渐变整轮拦住(build-fail ×N,全站发不出去)。快照不是产品源码,同口径跳过。
    if (isOfflineArtifact(rel)) continue
    if (CSS_ALPHA_BG_EXT_RE.test(rel)) {
      scanRules(rel, source, source, 0)
      continue
    }
    if (!CSS_ALPHA_MARKUP_EXT_RE.test(rel)) continue
    const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi
    let sm
    while ((sm = styleRe.exec(source))) {
      const contentStart = sm.index + sm[0].indexOf('>') + 1
      scanRules(rel, source, sm[1], contentStart)
    }
  }
  return violations
}

/** 静态 CSS/HTML 里的 .card、details、panel 等结构容器背景同样锁成实色。 */
export function scanCssStructuralBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const cssExt = /\.(css|scss|less|sass|wxss|html|vue|svelte)$/
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!cssExt.test(rel)) continue
    const ruleRe = /([^{}]+)\{([^{}]*)\}/g
    let match
    while ((match = ruleRe.exec(raw))) {
      const selector = match[1].trim()
      const isOneclickPage = rel.startsWith('deploy/oneclick/')
      if (!selector || selector.startsWith('@') || (!CSS_STRUCTURAL_SELECTOR_RE.test(selector) && !isOneclickPage)) continue
      const lastCompound = selector.replace(/\s+/g, ' ').split(/[>,+~]|\s+(?![^[\]]*\])/).pop() || ''
      const isInkNavSelected = /\bnav\s+a\.bg-cta\b/.test(selector)
      if (
        (!isInkNavSelected && /^(?:a|button|input|textarea|select)\b/.test(lastCompound)) ||
        /:(?:hover|focus|focus-visible|active|disabled)|::?(?:before|after)\b|\.(?:active|is-active)\b|aria-selected|data-state/.test(
          lastCompound,
        )
      ) {
        continue
      }
      const bgMatch = match[2].match(/(?:^|;|\s)background(?:-color|-image)?\s*:([^;]+)/)
      if (!bgMatch || !isTranslucentSurfaceValue(bgMatch[1])) continue
      if (/豁免类别/.test(sourceContextAt(source, raw, match.index))) continue
      const line = raw.slice(0, match.index + match[0].indexOf('{')).split('\n').length
      const value = bgMatch[1].trim().replace(/\s+/g, ' ').slice(0, 100)
      violations.push(`${rel}:${line} [CSS 结构面半透明底] ${selector.replace(/\s+/g, ' ').slice(0, 70)} { background:${value} }`)
    }
  }
  return violations
}

function exemptNearOpaque(source, raw, index) {
  const lineStart = raw.lastIndexOf('\n', index) + 1
  const nextNl = raw.indexOf('\n', index)
  const lineText = raw.slice(lineStart, nextNl < 0 ? raw.length : nextNl)
  return isCodeComment(lineText) || /豁免类别/.test(sourceContextAt(source, raw, index))
}

const REMOTE_OVERLAY_ROOT_RE = /^(?:apps\/web\/app\/\(main\)\/remote|apps\/web\/src\/components\/remote)\//
const REMOTE_BG_ALPHA_RE =
  /((?:[a-z0-9-]+:)*)bg-(?:[a-z0-9][a-z0-9.-]*|\[[^\]]+\]|\([^)]*\))\/([0-9]{1,3}|[0-9.]+%|\[[0-9.]+%?\])/g

/**
 * 远控台与手机远控域的静止态背景一律实色(2026-12-31 round8 补口):
 * 暗色沉浸浮层里的 bg-white/[0.06]、bg-red-500/15 等低透明度假按钮底不属于结构语义标签,
 * 之前的通用扫描器扫不到;同目录普通页面的状态提示底色也统一锁实色。
 * 只豁免 hover/focus 等交互态、全屏遮罩与显式豁免标注。
 */
const SHELL_ROOT_RE = /^apps\/desktop\/src-tauri\/shell\//
const SHELL_FLAT_BG_RE = /background(?:-color)?\s*:\s*rgba\(([^)]*)\)/g

/**
 * 桌面内嵌壳(设置/统计/HUD/截屏等)的静止态扁平 rgba 背景同样必须实色(2026-12-31 round11 补口):
 * 这些选择器多是 .btn-xxx / .chip / .outcome 等小组件,不在结构容器选择器内,
 * 但 rgba 白底叠在深色面板上仍会透出下层内容或被背景色带偏。
 * 只豁免显式“豁免类别”批注叠层;渐变背景不在此函数范围。
 */
const OFFLINE_TEMPLATE_RE = /^(?:apps\/desktop\/scripts\/(?:build-offline-page|sync-offline-shell)\.mjs|apps\/desktop\/src-tauri\/offline\/index\.html)$/
const OFFLINE_STATUS_BACKDROP_RE = /--status-(?:bg|border)\s*:\s*color-mix\([^;]*?transparent\)/g

/** 桌面端离线兜底页模板的状态底/描边同样不得用 color-mix(..., transparent) 透底。 */
export function scanOfflineTemplateStatusBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot, (rel) => OFFLINE_TEMPLATE_RE.test(rel))
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!OFFLINE_TEMPLATE_RE.test(rel)) continue
    OFFLINE_STATUS_BACKDROP_RE.lastIndex = 0
    let match
    while ((match = OFFLINE_STATUS_BACKDROP_RE.exec(raw))) {
      if (/豁免类别/.test(sourceContextAt(source, raw, match.index))) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [离线模板半透明底] ${match[0].trim()}`)
    }
  }
  return violations
}

export function scanDesktopShellFlatBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!SHELL_ROOT_RE.test(rel) || !/\.(html|css)$/.test(rel)) continue
    SHELL_FLAT_BG_RE.lastIndex = 0
    let match
    while ((match = SHELL_FLAT_BG_RE.exec(raw))) {
      if (/豁免类别/.test(sourceContextAt(source, raw, match.index))) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [桌面壳半透明底] ${match[0].trim()}`)
    }
    // 桌面壳变量定义成 rgba 且被 background: var(--x) 直接当静态背景使用时同样锁实色(round20)
    const rgbaVars = new Set()
    const varDefRe = /(--[a-z0-9-]+)\s*:\s*rgba\(/g
    while ((match = varDefRe.exec(raw))) rgbaVars.add(match[1])
    for (const name of rgbaVars) {
      const esc = name.replace(/-/g, '\\-')
      const useRe = new RegExp(`([^{}]*)\\{[^{}]*background(?:-color)?\\s*:\\s*var\\(${esc}\\)[^}]*\\}`, 'g')
      let usedAsStaticBg = false
      let useMatch
      while ((useMatch = useRe.exec(raw))) {
        if (!/:(?:hover|focus|focus-visible|active|disabled)/.test(useMatch[1])) {
          usedAsStaticBg = true
          break
        }
      }
      if (!usedAsStaticBg) continue
      const defRe = new RegExp(`${esc}\\s*:\\s*rgba\\([^)]*\\)`, 'g')
      let defMatch
      while ((defMatch = defRe.exec(raw))) {
        if (/豁免类别/.test(sourceContextAt(source, raw, defMatch.index))) continue
        const line = raw.slice(0, defMatch.index).split('\n').length
        violations.push(`${rel}:${line} [桌面壳半透明变量底] ${defMatch[0].trim()}`)
      }
    }
  }
  return violations
}

const PUBLIC_HTML_ROOT_RE = /^apps\/web\/public\//
const PUBLIC_HTML_FLAT_BG_RE = /background(?:-color)?\s*:\s*rgba\(([^)]*)\)/g

/**
 * 公开静态页(极速下载页、验证码页及二维码样式)的静止态与交互态扁平 rgba 背景
 * 同样不得留半透明底(2026-12-31 round12 补口):这些页面的 .chip/.bar/.code:hover 等
 * 小组件选择器不在结构容器选择器内,且 .htm 之前未被扫描扩展名纳入。
 * 只豁免显式“豁免类别”标注;渐变背景不在此函数范围。
 */
export function scanPublicHtmlFlatBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!PUBLIC_HTML_ROOT_RE.test(rel) || !/\.(html?|css)$/.test(rel)) continue
    PUBLIC_HTML_FLAT_BG_RE.lastIndex = 0
    let match
    while ((match = PUBLIC_HTML_FLAT_BG_RE.exec(raw))) {
      if (/豁免类别/.test(sourceContextAt(source, raw, match.index))) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [静态页半透明底] ${match[0].trim()}`)
    }
  }
  return violations
}

export function scanRemoteTranslucentBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (!REMOTE_OVERLAY_ROOT_RE.test(rel) || !/bg-/.test(raw)) continue
    REMOTE_BG_ALPHA_RE.lastIndex = 0
    let match
    while ((match = REMOTE_BG_ALPHA_RE.exec(raw))) {
      const variants = (match[1] || '').split(':').filter(Boolean)
      if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
      const lineStart = raw.lastIndexOf('\n', match.index) + 1
      const nextNl = raw.indexOf('\n', match.index)
      const lineText = raw.slice(lineStart, nextNl < 0 ? raw.length : nextNl)
      if (isCodeComment(lineText) || OVERLAY_LINE.test(lineText)) continue
      if (/豁免类别/.test(sourceContextAt(source, raw, match.index))) continue
      const rawToken = match[2].replace(/^\[|\]$/g, '')
      const pct = parseAlphaValue(rawToken)
      const percent = rawToken.endsWith('%') || rawToken.includes('.') ? (pct ?? 0) * 100 : pct ?? 0
      if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) continue
      const line = raw.slice(0, match.index).split('\n').length
      violations.push(`${rel}:${line} [远控浮层半透明底] ${match[0]}`)
    }
  }
  return violations
}

/**
 * 结构面半透明底扫描(2026-12-05 立;2026-12-31 并入统一去玻璃判据并覆盖全部产品面)。
 * 只允许交互态与遮罩继续用 alpha,其余结构面(含任意色值底、方括号透明度)锁成实底,
 * 防止 Web、共享组件、浏览器扩展、RN、小程序与桌面内嵌页再长出“浅玻璃”。
 */
const AI_SERVICE_RENDERER_RELS = ['apps/ai-service/app/skills/content_engine/lib']
const AI_SERVICE_FLAT_BG_RE = /(background\s*:\s*rgba\([^)]*\))/g

/**
 * 内容引擎渲染器生成的内联 HTML 里,静止态扁平 rgba 背景同样必须改成实色
 * (2026-12-31 round14 补口):此前扫描根不含 apps/ai-service 且扩展名不含 .py,
 * 导致封面标签、药丸标签底漏网。渐变装饰线不属于扁平底色,不放行范围只认显式豁免。
 */
export function scanAiServiceFlatBackdrops(repoRoot) {
  const violations = []
  for (const relDir of AI_SERVICE_RENDERER_RELS) {
    const dir = path.join(repoRoot, relDir)
    if (!fs.existsSync(dir)) continue
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!ent.isFile() || !ent.name.endsWith('.py')) continue
      const rel = relDir + '/' + ent.name
      const raw = fs.readFileSync(path.join(dir, ent.name), 'utf8')
      AI_SERVICE_FLAT_BG_RE.lastIndex = 0
      let match
      while ((match = AI_SERVICE_FLAT_BG_RE.exec(raw))) {
        if (/豁免类别/.test(sourceContextAt(raw, raw, match.index))) continue
        const line = raw.slice(0, match.index).split('\n').length
        violations.push(`${rel}:${line} [内容渲染器半透明底] ${match[1].trim()}`)
      }
    }
  }
  return violations
}

const API_ARTIFACT_FLAT_BG_RE =
  /background\s*:\s*(rgba?\([^;}]*\)|color-mix\([^;}]*transparent[^;}]*\))/g
const API_ARTIFACT_FILE_RE = /^relay-magpie-artifacts-[^/]+\.(?:ts|html)$/

/**
 * 内嵌产物壳/运行时模板静态半透明底(2027-01-01 round27 补口):
 * relay-magpie 产物壳 CSS 模板与自定义控件 Shadow DOM UI_STYLE 中的扁平 rgba/透底 color-mix
 * 同样会形成半透明结构面;仅跳过 hover/focus/active 交互态、全屏遮罩(position:fixed;inset:0)与
 * 框选叠层(pointer-events:none / .pinarea),静态底色一律改为按 var(--card) 预混的不透明色。
 */
function apiArtifactCssContext(raw, index) {
  const open = raw.lastIndexOf('{', index)
  const close = raw.indexOf('}', index)
  const prev =
    open < 0
      ? -1
      : Math.max(raw.lastIndexOf('}', open - 1), raw.lastIndexOf('\n', open - 1), raw.lastIndexOf(';', open - 1))
  const selector = open < 0 ? '' : raw.slice(prev + 1, open).replace(/\s+/g, ' ').trim()
  const rule = close < 0 || open < 0 ? '' : raw.slice(open + 1, close)
  return { open, selector, rule }
}

function isAlphaBackgroundValue(value) {
  return /rgba\(/.test(value) || /color-mix\([^;}]*transparent/.test(value)
}

export function scanApiArtifactFlatBackdrops(repoRoot) {
  const relDir = 'apps/api/src/services'
  const dir = path.join(repoRoot, relDir)
  if (!fs.existsSync(dir)) return []
  const violations = []
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isFile() || !API_ARTIFACT_FILE_RE.test(ent.name)) continue
    const rel = relDir + '/' + ent.name
    const raw = fs.readFileSync(path.join(dir, ent.name), 'utf8')
    const overrideStart = raw.indexOf('ARTIFACT_SHELL_SOLID_BACKDROP_CSS')
    const backgrounds = []
    const anyBgRe = /background\s*:\s*([^;}]+)/g
    let bgMatch
    while ((bgMatch = anyBgRe.exec(raw))) {
      const ctx = apiArtifactCssContext(raw, bgMatch.index)
      backgrounds.push({
        index: bgMatch.index,
        selector: ctx.selector,
        rule: ctx.rule,
        value: bgMatch[1].trim(),
        text: bgMatch[0].trim(),
      })
    }
    for (const item of backgrounds) {
      if (!isAlphaBackgroundValue(item.value)) continue
      if (/豁免类别|glass-scan-allow/.test(sourceContextAt(raw, raw, item.index))) continue
      const { selector, rule } = item
      if (/:(?:hover|focus|focus-visible|active|disabled)\b/.test(selector)) continue
      if (/\.pinarea\b/.test(selector)) continue
      if (/pointer-events\s*:\s*none/.test(rule)) continue
      if (/position\s*:\s*fixed/.test(rule) && /inset\s*:\s*0/.test(rule)) continue
      const overridden =
        overrideStart >= 0 &&
        backgrounds.some(
          (later) =>
            later.index > Math.max(item.index, overrideStart) &&
            later.selector === selector &&
            !isAlphaBackgroundValue(later.value),
        )
      if (overridden) continue
      const line = raw.slice(0, item.index).split('\n').length
      violations.push(
        `${rel}:${line} [产物模板半透明底] ${(selector || '(rule)').slice(-70)} { ${item.text} }`,
      )
    }
  }
  return violations
}

/**
 * RN/共享屏色相底档表(2027-01-01 round23)不得再产出半透明 rgba 或 4/8 位 hex 底档。
 * 该表把 tint/tintStrong 直接当卡片、徽标、模块背景用;一旦退回 alpha 写法,
 * 就会在全端重新长出透底与圆角方形灰块。注释里的写法示例不算违规。
 */
const RN_HUE_TINTS_REL = 'packages/design-tokens/src/hue-tints.js'
const RN_HUE_TRANSLUCENT_RE = /rgba?\s*\([^)]*\)|#[0-9a-fA-F]{4}\b|#[0-9a-fA-F]{8}\b/g
export function scanRnHueTints(repoRoot) {
  const abs = path.join(repoRoot, RN_HUE_TINTS_REL)
  if (!fs.existsSync(abs)) return []
  const raw = fs.readFileSync(abs, 'utf8')
  const stripped = stripComments(raw)
  const violations = []
  RN_HUE_TRANSLUCENT_RE.lastIndex = 0
  let match
  while ((match = RN_HUE_TRANSLUCENT_RE.exec(stripped))) {
    const line = stripped.slice(0, match.index).split('\n').length
    violations.push(`${RN_HUE_TINTS_REL}:${line} [色相底档半透明] ${match[0]}`)
  }
  return violations
}

/**
 * 动态拼接/withAlpha 结构底色扫描(2027-01-01 round24 补口):
 * 静态令牌扫描抓不到 `${color}1a` / `${tk.success.DEFAULT}1A` 这类模板串,
 * 也抓不到直接写进 backgroundColor 的 withAlpha(...) 低透明度色;它们同样是会透底的结构面。
 * 仅豁免全屏遮罩(样式块含 Overlay + flex:1)与画布骨架预览占位(规范允许的中性灰弱对比)。
 */
const DYNAMIC_ALPHA_BG_PATTERNS = [
  /\bbackground(?:Color)?\s*:\s*withAlpha\([^)\n]*\)/g,
  /\bbackground(?:Color)?\s*:\s*`[^`\n]*\$\{[^}\n]+\}\s*[0-9a-fA-F]{2}`/g,
]
const DYNAMIC_ALPHA_ALLOW_FILES = new Set(['apps/mobile-rn/src/components/canvas/CanvasNodePreview.tsx'])

function isAllowedDynamicAlphaBackdrop(rel, raw, index) {
  if (DYNAMIC_ALPHA_ALLOW_FILES.has(rel)) return true
  const before = raw.slice(Math.max(0, index - 420), index)
  const block = before.slice(-320)
  if (/\b\w*Overlay\s*:\s*\{/.test(block) && /\bflex\s*:\s*1\b/.test(block)) return true
  if (/glass-scan-allow\s*[:：]/.test(before)) return true
  return false
}

export function scanDynamicAlphaBackdrops(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const exts = /\.(ts|tsx|js|jsx|mjs|cjs)$/
  const violations = []
  for (const { rel, raw } of list) {
    if (!exts.test(rel) || isTestFile(rel) || rel.includes('/app-tests/')) continue
    if (!/background(?:Color)?\s*:/.test(raw)) continue
    const stripped = stripComments(raw)
    for (const pattern of DYNAMIC_ALPHA_BG_PATTERNS) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(stripped))) {
        if (isAllowedDynamicAlphaBackdrop(rel, raw, match.index)) continue
        const line = stripped.slice(0, match.index).split('\n').length
        violations.push(`${rel}:${line} [动态色底半透明] ${match[0].trim()}`)
      }
    }
  }
  return violations
}

/* ============================================================================
 * round33(2027-01-01): 透明变量当背景 / 内嵌 CSS 与 JS 字面量半透明底 /
 * 任意值半透明工具类 / canvas 半透明涂色 四类漏网补口
 * ========================================================================== */

const ALPHA_VAR_EXT_RE = /\.(css|scss|less|sass|wxss|ts|tsx|js|jsx|mjs|cjs|rs|html|htm|vue|svelte)$/
const EMBEDDED_BG_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|rs|py)$/
const ARBITRARY_BG_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|html|htm)$/
const CANVAS_FILL_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|html|htm)$/
const AI_ARTIFACT_DEDICATED_RE = /^apps\/api\/src\/services\/relay-magpie-artifacts-/

function alphaVarDefsFrom(text) {
  const map = new Map()
  const re = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+)/g
  let m
  while ((m = re.exec(text))) {
    if (hasCssAlphaBackgroundValue(m[2])) map.set(m[1], m[2].trim())
  }
  return map
}

function readAlphaVarDefs(repoRoot, rel) {
  const abs = path.join(repoRoot, rel)
  if (!fs.existsSync(abs)) return new Map()
  return alphaVarDefsFrom(stripComments(fs.readFileSync(abs, 'utf8')))
}

function mergeAlphaMaps(...maps) {
  const out = new Map()
  for (const m of maps) for (const [k, v] of m) out.set(k, v)
  return out
}

function tailwindInteractiveVariantBefore(before) {
  const m = before.match(/([a-z0-9_-]+(?::[a-z0-9_-]+)*:)$/i)
  if (!m) return false
  return m[1].split(':').filter(Boolean).some((v) => INTERACTIVE_VARIANT.test(`${v}:`))
}

function lineTextAt(raw, index) {
  const start = raw.lastIndexOf('\n', index) + 1
  const end = raw.indexOf('\n', index)
  return raw.slice(start, end < 0 ? raw.length : end)
}

function cssSelectorAt(raw, index) {
  const open = raw.lastIndexOf('{', index)
  if (open < 0) return ''
  const close = raw.indexOf('}', open)
  const nestedOpen = raw.indexOf('{', open + 1)
  if (nestedOpen >= 0 && nestedOpen < index && (close < 0 || nestedOpen < close)) return ''
  const prevBreak = Math.max(
    raw.lastIndexOf('}', open - 1),
    raw.lastIndexOf('\n', open - 1),
    raw.lastIndexOf(';', open - 1),
  )
  const selector = raw
    .slice(prevBreak + 1, open)
    .replace(/\s+/g, ' ')
    .trim()
  return selector.length > 180 ? selector.slice(-180) : selector
}

/**
 * 全屏遮罩判断: CSS 规则块或 JS 内联 style 以 position fixed/absolute + inset 0 /
 * 四边为 0(含小程序 inset-none 与四角 *-none)铺满视口;只豁免这种非结构面叠层。
 */
function isFullScreenOverlayAt(raw, index) {
  const line = lineTextAt(raw, index)
  if (/(?:^|[\s"'`])(?:fixed|absolute)\b[^"'`\n]*\binset-(?:0|none)\b/.test(line)) return true
  if (
    /\b(?:fixed|absolute)\b/.test(line) &&
    ['top', 'left', 'right', 'bottom'].every((e) => new RegExp(`\\b${e}-none\\b`).test(line))
  ) {
    return true
  }
  const before = raw.slice(Math.max(0, index - 700), index)
  const after = raw.slice(index, Math.min(raw.length, index + 200))
  const ctx = before + after
  const posOk = /position\s*:\s*['"]?(?:fixed|absolute)['"]?/.test(before)
  if (!posOk) return false
  if (/inset\s*:\s*['"]?0(?:px)?['"]?/.test(before)) return true
  const edges = ['top', 'right', 'bottom', 'left'].filter((e) =>
    new RegExp(`\\b${e}\\s*:\\s*['"]?0(?:px|rpx|%)?['"]?\\s*[,;}]`).test(ctx),
  ).length
  return edges >= 4
}

/**
 * 透明 CSS 变量被当背景用(2027-01-01 round33 补口):
 * 例: 小程序 --color-line-container: rgba(0,0,0,0.12) 被 background: var(--color-line-container)
 * 写成标签/时间线/按钮底色; --color-scrim / --color-black-40 / 扩展本地 --color-warning 同理。
 * 按文件所在域解析变量定义,避免跨文件同名变量误判;全屏遮罩/交互态/批注豁免。
 */
export function scanAlphaVarBackgrounds(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const tokensMap = readAlphaVarDefs(repoRoot, 'packages/design-tokens/src/styles/tokens.css')
  const webMap = readAlphaVarDefs(repoRoot, 'apps/web/app/globals.css')
  const miniappMap = readAlphaVarDefs(repoRoot, 'apps/miniapp-taro/src/app.css')
  const webMerged = mergeAlphaMaps(tokensMap, webMap)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (isOfflineArtifact(rel)) continue
    if (isTestFile(rel) || rel.includes('/app-tests/') || !ALPHA_VAR_EXT_RE.test(rel)) continue
    if (AI_ARTIFACT_DEDICATED_RE.test(rel)) continue
    const ownMap = alphaVarDefsFrom(raw)
    let base
    if (rel.startsWith('apps/miniapp-taro/')) base = miniappMap
    else if (rel.startsWith('apps/extension/')) base = new Map()
    else if (rel.startsWith('apps/desktop/')) base = tokensMap
    else base = webMerged
    const alphaVars = new Set([...base.keys(), ...ownMap.keys()])
    if (!alphaVars.size) continue
    const report = (index, value, label) => {
      if (isCodeComment(lineTextAt(raw, index))) return
      if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, index))) return
      const selector = cssSelectorAt(raw, index)
      if (selector && isCssAlphaBackgroundSkippedSelector(selector)) return
      if (isFullScreenOverlayAt(raw, index)) return
      const line = raw.slice(0, index).split('\n').length
      violations.push(`${rel}:${line} [${label}] ${value.replace(/\s+/g, ' ').trim().slice(0, 110)}`)
    }
    const hasAlphaRef = (value) => {
      const refs = [...value.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)].map((m) => m[1])
      return refs.some((v) => alphaVars.has(v))
    }
    let m
    const unquotedRe = /(?:^|[;{}\s])background(?:-color|-image)?\s*:\s*([^;{}"'\n]+)/g
    while ((m = unquotedRe.exec(raw))) {
      const value = m[1]
      if (!value.includes('var(') || !hasAlphaRef(value)) continue
      report(m.index + m[0].indexOf('background'), value, '透明变量当背景')
    }
    const quotedRe = /\bbackground(?:Color|Image)?\s*[:=]\s*(['"`])([^'"`\n]*)\1/g
    while ((m = quotedRe.exec(raw))) {
      const value = m[2]
      if (!value.includes('var(') || !hasAlphaRef(value)) continue
      report(m.index, value, '透明变量当背景')
    }
    const twRe = /\bbg-\[[^\]]+\]/g
    while ((m = twRe.exec(raw))) {
      const token = m[0]
      if (!hasAlphaRef(token)) continue
      const line = lineTextAt(raw, m.index)
      const before = line.slice(0, m.index - (raw.lastIndexOf('\n', m.index) + 1))
      if (tailwindInteractiveVariantBefore(before)) continue
      if (OVERLAY_LINE.test(line)) continue
      report(m.index, token, '透明变量当背景')
    }
  }
  return violations
}

/**
 * TS/JS/RS/PY 内嵌 CSS 模板与 JS 内联 style 的半透明背景字面量(2027-01-01 round33 补口):
 * 原 scanCssAlphaBackgrounds 只扫 .css 与 .html <style>,抓不到模板串里的
 * background: rgba(...)/color-mix(... transparent) 与 backgroundColor: 'rgba(...)'。
 */
export function scanEmbeddedAlphaBackgrounds(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (isTestFile(rel) || rel.includes('/app-tests/') || !EMBEDDED_BG_EXT_RE.test(rel)) continue
    if (AI_ARTIFACT_DEDICATED_RE.test(rel)) continue
    const seen = new Set()
    const report = (index, value, label) => {
      if (seen.has(index)) return
      if (isCodeComment(lineTextAt(raw, index))) return
      if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, index))) return
      const selector = cssSelectorAt(raw, index)
      if (selector && isCssAlphaBackgroundSkippedSelector(selector)) return
      if (isFullScreenOverlayAt(raw, index)) return
      seen.add(index)
      const line = raw.slice(0, index).split('\n').length
      violations.push(`${rel}:${line} [${label}] ${value.replace(/\s+/g, ' ').trim().slice(0, 110)}`)
    }
    let m
    const unquotedRe = /(?:^|[;{}\s])background(?:-color|-image)?\s*:\s*([^;{}"'\n]+)/g
    while ((m = unquotedRe.exec(raw))) {
      const value = m[1]
      if (!hasCssAlphaBackgroundValue(value)) continue
      report(m.index + m[0].indexOf('background'), value, '内嵌半透明底')
    }
    const quotedRe = /\bbackground(?:Color|Image)?\s*[:=]\s*(['"`])([^'"`\n]*)\1/g
    while ((m = quotedRe.exec(raw))) {
      const value = m[2]
      if (!hasCssAlphaBackgroundValue(value)) continue
      report(m.index, value, '内嵌半透明底')
    }
  }
  return violations
}

/**
 * Tailwind 任意值背景里的半透明色(2027-01-01 round33 补口):
 * bg-[...transparent...] / bg-[rgba(...)] / bg-[#hex8] 等,不限渐变;
 * 交互态变体、全屏遮罩、带批注装饰豁免。
 */
export function scanArbitraryAlphaUtilityBackgrounds(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (isTestFile(rel) || rel.includes('/app-tests/') || !ARBITRARY_BG_EXT_RE.test(rel)) continue
    if (!raw.includes('bg-[')) continue
    const lineRe = /[^\n]+/g
    let lm
    while ((lm = lineRe.exec(raw))) {
      const line = lm[0]
      if (!line.includes('bg-[') || isCodeComment(line)) continue
      const tokenRe = /\bbg-\[[^\]\n]+\]/g
      let tm
      while ((tm = tokenRe.exec(line))) {
        const token = tm[0]
        const value = token.slice(4, -1).replace(/_/g, ' ')
        if (!hasCssAlphaBackgroundValue(value)) continue
        const before = line.slice(0, tm.index)
        if (tailwindInteractiveVariantBefore(before)) continue
        if (OVERLAY_LINE.test(line)) continue
        if (/(?:fixed|absolute)\b[^"'\n]*\binset-none\b/.test(line)) continue
        const abs = lm.index + tm.index
        if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, abs))) continue
        const lineNo = raw.slice(0, abs).split('\n').length
        violations.push(`${rel}:${lineNo} [任意值半透明底] ${token}`)
      }
    }
  }
  return violations
}

/**
 * Canvas 2D 半透明涂色(2027-01-01 round33 补口):
 * fillStyle = 'rgba(...)' / addColorStop(..., 'rgba(...)') 会在海报/遮罩/图标上重新引入透底;
 * 文字选区/裁切遮罩/搜索高亮等功能叠层需显式“豁免类别”批注。
 */
export function scanCanvasAlphaFills(repoRoot, entries) {
  const list = entries ?? collectEntries(repoRoot)
  const violations = []
  for (const { rel, source, raw } of list) {
    if (isTestFile(rel) || rel.includes('/app-tests/') || !CANVAS_FILL_EXT_RE.test(rel)) continue
    if (!/fillStyle|addColorStop/.test(raw)) continue
    const re = /\b(?:fillStyle\s*=\s*|addColorStop\s*\([^,]+,\s*)(['"`])([^'"`\n]*)\1/g
    let m
    while ((m = re.exec(raw))) {
      const value = m[2]
      if (!hasCssAlphaBackgroundValue(value)) continue
      if (isCodeComment(lineTextAt(raw, m.index))) continue
      if (/豁免类别|glass-scan-allow/.test(sourceContextAt(source, raw, m.index))) continue
      const line = raw.slice(0, m.index).split('\n').length
      violations.push(`${rel}:${line} [Canvas 半透明涂色] ${value.replace(/\s+/g, ' ').trim().slice(0, 110)}`)
    }
  }
  return violations
}


export function scanSurfaceAlpha(repoRoot, sharedEntries) {
  const entries = sharedEntries ?? collectEntries(repoRoot)
  const surfaceExt = /\.(ts|tsx|js|jsx|mjs|cjs|html|htm|vue|svelte|rs)$/
  const violations = []
  for (const { rel, raw } of entries) {
    if (!surfaceExt.test(rel)) continue
    for (const pattern of SURFACE_ALPHA_PATTERNS) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(raw))) {
        const lineStart = raw.lastIndexOf('\n', match.index) + 1
        const nextNl = raw.indexOf('\n', match.index)
        const lineText = raw.slice(lineStart, nextNl < 0 ? raw.length : nextNl)
        if (isCodeComment(lineText) || OVERLAY_LINE.test(lineText)) continue
        const variants = (match[1] || '').split(':').filter(Boolean)
        if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
        const line = raw.slice(0, match.index).split('\n').length
        violations.push(`${rel}:${line} [结构面半透明底] ${match[0]}`)
      }
    }
  }
  return violations.concat(
    scanSurfaceTokens(repoRoot, entries),
    scanNearOpaqueBackdrops(repoRoot, entries),
    scanNearOpaqueConstants(repoRoot, entries),
    scanNearOpaqueUtilityClasses(repoRoot, entries),
    scanNearOpaqueAlphaTokenSurfaces(repoRoot, entries),
    scanNearOpaqueGradientStops(repoRoot, entries),
    scanNearOpaqueCanvasFills(repoRoot, entries),
    scanStickyTranslucentBackdrops(repoRoot, entries),
    scanSemanticStructuralBackdrops(repoRoot, entries),
    scanAlphaStructuralBlocks(repoRoot, entries),
    scanStaticAlphaBackgrounds(repoRoot, entries),
    scanCssStructuralBackdrops(repoRoot, entries),
    scanCssAlphaBackgrounds(repoRoot, entries),
    scanOfflineTemplateStatusBackdrops(repoRoot, entries),
    scanDesktopShellFlatBackdrops(repoRoot, entries),
    scanPublicHtmlFlatBackdrops(repoRoot, entries),
    scanRemoteTranslucentBackdrops(repoRoot, entries),
    scanAiServiceFlatBackdrops(repoRoot),
    scanApiArtifactFlatBackdrops(repoRoot),
    scanDynamicAlphaBackdrops(repoRoot, entries),
    scanLargeFilterBlur(repoRoot, entries),
    scanAlphaBlurGlow(repoRoot, entries),
    scanSemanticAlphaGradientStops(repoRoot, entries),
    scanRnHueTints(repoRoot),
    scanAlphaVarBackgrounds(repoRoot, entries),
    scanEmbeddedAlphaBackgrounds(repoRoot, entries),
    scanArbitraryAlphaUtilityBackgrounds(repoRoot, entries),
    scanCanvasAlphaFills(repoRoot, entries)
  )
}

const BACKDROP_ONLY_ROOTS = ['.ihui/skills/archify']

/** 研发技能模板只纳入去模糊硬规则,不纳入产品结构面半透明扫描(不属于产品界面)。 */
function scanBackdropOnlyRoots(repoRoot) {
  const violations = []
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(ent.name)) continue
      const abs = path.join(dir, ent.name)
      if (ent.isDirectory()) { walk(abs); continue }
      if (!EXT.test(ent.name) || isTestFile(ent.name)) continue
      const rel = path.relative(repoRoot, abs).split(path.sep).join('/')
      const raw = fs.readFileSync(abs, 'utf8')
      raw.split('\n').forEach((line, index) => {
        for (const rule of RULES) {
          if (rule.re.test(line)) violations.push(`${rel}:${index + 1} [${rule.name}] ${line.trim().slice(0, 140)}`)
        }
      })
    }
  }
  for (const root of BACKDROP_ONLY_ROOTS) walk(path.join(repoRoot, root))
  return violations
}

/** 扫描全部产品面,返回违规列表(空数组=通过)。 */
export function scanNoGlass(repoRoot) {
  const entries = collectEntries(repoRoot)
  const violations = []
  for (const { rel, raw } of entries) {
    const lines = raw.split('\n')
    lines.forEach((line, index) => {
      for (const rule of RULES) {
        if (rule.re.test(line)) {
          violations.push(`${rel}:${index + 1} [${rule.name}] ${line.trim().slice(0, 140)}`)
        }
      }
    })
  }
  return violations.concat(scanSurfaceAlpha(repoRoot, entries), scanBackdropOnlyRoots(repoRoot))
}
