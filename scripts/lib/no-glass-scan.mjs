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
  '.output', '.wxt', '.vite', '.cache', 'target', 'pdfjs',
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
 * 结构面半透明底扫描(2026-12-05 立;2026-12-31 并入统一去玻璃判据并覆盖全部产品面)。
 * 只允许交互态与遮罩继续用 alpha,其余结构面(含任意色值底、方括号透明度)锁成实底,
 * 防止 Web、共享组件、浏览器扩展、RN、小程序与桌面内嵌页再长出“浅玻璃”。
 */
export function scanSurfaceAlpha(repoRoot) {
  const files = []
  const surfaceFilter = (full) => /\.(ts|tsx|js|jsx|html|vue|svelte)$/.test(full)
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
  return violations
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
