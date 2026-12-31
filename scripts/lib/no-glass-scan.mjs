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
  'apps/mobile-rn/tests/__mocks__',
  'apps/miniapp-taro/src',
  'apps/extension',
  'apps/api/src',
  'apps/desktop/src-tauri/shell',
  'apps/desktop/src-tauri/src',
  'apps/desktop/src-tauri/offline',
]

// 其余没有静态源码目录的产品文件(留作扩展位,避免每次改目录结构)
export const EXTRA_FILES = []

const SKIP_DIRS = new Set([
  'node_modules', '.next', 'dist', 'build', 'app-tests', '__snapshots__', 'rescue', '.git', '.turbo', 'coverage',
  '.output', '.wxt', '.vite', '.cache', 'target', 'pdfjs', 'vs',
])
const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|css|scss|less|sass|wxss|html|vue|svelte|rs)$/
const isTestFile = (name) => /\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)

export const RULES = [
  { name: 'backdrop 滤镜工具类', re: /backdrop-(?:blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia|\[)/ },
  { name: 'backdrop-filter 声明或条件', re: /backdrop-filter|backdropFilter/i },
  { name: 'BlurView 组件', re: /<BlurView/ },
  { name: '模糊库依赖', re: /(?:from\s+|require\(\s*)['"](?:expo-blur|@react-native-community\/blur|react-native-blur)['"]/ },
]

const SURFACE_ALPHA_PATTERNS = [
  /((?:[a-z0-9-]+:)*)(bg-(?:card|background|popover|shell-panel|master-surface|master-canvas))\/([0-9]{1,3}|\[[0-9.]+\])/g,
  /((?:[a-z0-9-]+:)*)(bg-\[[^\]]+\])\/([0-9]{1,3}|\[[0-9.]+\])/g,
]
const SURFACE_TOKEN_RE =
  /(--color-(?:card|background|popover|shell-panel|sidebar|master-surface|master-canvas)|--(?:panel|surface)(?:-\d+)?)\s*:\s*([^;}\n]+)/g
const COLOR_FN_RE = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(([^()]*)\)/gi
const DIRECT_BG_RGBA_RE =
  /(?:background|backgroundColor)\s*:\s*['"`]?\s*rgba?\(\s*[^)]*?,\s*(0?\.\d+)\s*\)/g
const DIRECT_BG_MIX_RE =
  /(?:background|backgroundColor)\s*:\s*['"`]?\s*(color-mix\([^;{}]+\))/g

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
const OVERLAY_LINE = /(?:fixed|absolute)\s+inset-(?:0|x-0|y-0)/
const isCodeComment = (line) => /^\s*(\*|\/\/|\/\*|expect\()/.test(line)

const blank = (m) => m.replace(/[^\n]/g, ' ')

/** 去掉块注释、HTML 注释与行尾/整行 // 注释,保留行号;URL 中的 https:// 不会被误删。 */
export function stripComments(text) {
  const out = text
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/<!--[\s\S]*?-->/g, blank)
  return out
    .split('\n')
    .map((line) => line.replace(/(^|[ \t])\/\/.*$/, '$1'))
    .join('\n')
}

function walk(dir, out, filter = () => true) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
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
export function scanSurfaceTokens(repoRoot) {
  const files = []
  const tokenFilter = (full) =>
    /\.(css|scss|less|sass|wxss|html|vue|svelte|ts|tsx|js|jsx|mjs|cjs|rs)$/.test(full)
  for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root), files, tokenFilter)
  const violations = []
  for (const file of files) {
    const lines = stripComments(fs.readFileSync(file, 'utf8')).split('\n')
    lines.forEach((line, index) => {
      SURFACE_TOKEN_RE.lastIndex = 0
      let match
      while ((match = SURFACE_TOKEN_RE.exec(line))) {
        if (!isTranslucentSurfaceValue(match[2])) continue
        const rel = path.relative(repoRoot, file).replace(/\\/g, '/')
        violations.push(
          `${rel}:${index + 1} [结构面令牌半透明] ${match[1]}: ${match[2].trim().slice(0, 140)}`,
        )
      }
    })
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

export function scanNearOpaqueBackdrops(repoRoot) {
  const files = []
  const backdropFilter = (full) => {
    const posix = full.replace(/\\/g, '/')
    return !/\/offline\/(?:source\/shell\.css|index\.html)$/.test(posix)
  }
  for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root), files, backdropFilter)
  const violations = []
  const allow = (raw, index, matched) => {
    const before = raw.slice(Math.max(0, index - 240), index)
    const after = raw.slice(index + matched.length, index + matched.length + 240)
    if (/豁免类别/.test(before + after)) return true
    if (/ihui-electric-node|::highlight/.test(before + matched)) return true
    if (/(?:position\s*:\s*['"]?(?:fixed|absolute)['"]?)/.test(before) && /inset\s*:\s*['"]?0/.test(before)) return true
    return false
  }
  const report = (file, raw, index, matched) => {
    if (allow(raw, index, matched)) return
    const rel = path.relative(repoRoot, file).replace(/\\/g, '/')
    const line = raw.slice(0, index).split('\n').length
    violations.push(`${rel}:${line} [浮层背景近实心半透明] ${matched.slice(0, 160)}`)
  }
  for (const file of files) {
    const raw = stripComments(fs.readFileSync(file, 'utf8'))
    DIRECT_BG_RGBA_RE.lastIndex = 0
    let match
    while ((match = DIRECT_BG_RGBA_RE.exec(raw))) {
      const alpha = parseFloat(match[1])
      if (Number.isFinite(alpha) && alpha >= 0.8 && alpha < 1) report(file, raw, match.index, match[0])
    }
    DIRECT_BG_MIX_RE.lastIndex = 0
    while ((match = DIRECT_BG_MIX_RE.exec(raw))) {
      const value = match[1]
      if (!/\btransparent\b/i.test(value)) continue
      const pcts = topLevelMixPercents(value)
      if (pcts.some((pct) => pct >= 80)) report(file, raw, match.index, match[0])
    }
  }
  return violations
}

/**
 * 结构面半透明底扫描(2026-12-05 立;2026-12-31 并入统一去玻璃判据并覆盖全部产品面)。
 * 只允许交互态与遮罩继续用 alpha,其余结构面(含任意色值底、方括号透明度)锁成实底,
 * 防止 Web、共享组件、浏览器扩展、RN、小程序与桌面内嵌页再长出“浅玻璃”。
 */
export function scanSurfaceAlpha(repoRoot) {
  const files = []
  const surfaceFilter = (full) => /\.(ts|tsx|js|jsx|mjs|cjs|html|vue|svelte|rs)$/.test(full)
  for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root), files, surfaceFilter)
  const violations = []
  for (const file of files) {
    const lines = stripComments(fs.readFileSync(file, 'utf8')).split('\n')
    lines.forEach((line, index) => {
      if (isCodeComment(line) || OVERLAY_LINE.test(line)) return
      for (const pattern of SURFACE_ALPHA_PATTERNS) {
        pattern.lastIndex = 0
        let match
        while ((match = pattern.exec(line))) {
          const variants = (match[1] || '').split(':').filter(Boolean)
          if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
          const rel = path.relative(repoRoot, file).replace(/\\/g, '/')
          violations.push(`${rel}:${index + 1} [结构面半透明底] ${match[0]}`)
        }
      }
    })
  }
  return violations.concat(scanSurfaceTokens(repoRoot), scanNearOpaqueBackdrops(repoRoot))
}

/** 扫描全部产品面,返回违规列表(空数组=通过)。 */
export function scanNoGlass(repoRoot) {
  const files = []
  for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root), files)
  for (const rel of EXTRA_FILES) {
    const full = path.join(repoRoot, rel)
    if (fs.existsSync(full) && fs.statSync(full).isFile()) files.push(full)
  }
  const violations = []
  for (const file of files) {
    const lines = stripComments(fs.readFileSync(file, 'utf8')).split('\n')
    lines.forEach((line, index) => {
      for (const rule of RULES) {
        if (rule.re.test(line)) {
          const rel = path.relative(repoRoot, file).replace(/\\/g, '/')
          violations.push(`${rel}:${index + 1} [${rule.name}] ${line.trim().slice(0, 140)}`)
        }
      }
    })
  }
  return violations.concat(scanSurfaceAlpha(repoRoot))
}
