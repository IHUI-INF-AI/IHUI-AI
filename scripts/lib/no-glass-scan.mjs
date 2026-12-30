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
  'apps/mobile-rn/src',
  'apps/mobile-rn/tests/__mocks__',
  'apps/miniapp-taro/src',
  'apps/api/src',
  'apps/desktop/src-tauri/shell',
]

// Rust 源码里的内嵌 HTML 页面不在目录扫描扩展名内,单独列入。
export const EXTRA_FILES = ['apps/desktop/src-tauri/src/net_accel.rs']

const SKIP_DIRS = new Set([
  'node_modules', '.next', 'dist', 'build', 'app-tests', '__snapshots__', 'rescue', '.git', '.turbo', 'coverage',
])
const EXT = /\.(ts|tsx|css|html)$/
const isTestFile = (name) => /\.(test|spec)\.(ts|tsx)$/.test(name)

export const RULES = [
  { name: 'backdrop-blur 工具类', re: /backdrop-blur/ },
  { name: 'backdrop-filter 声明或条件', re: /backdrop-filter|backdropFilter/i },
  { name: 'BlurView 组件', re: /<BlurView/ },
  { name: 'expo-blur 依赖', re: /from\s+['"]expo-blur['"]/ },
]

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

function walk(dir, out) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) walk(full, out)
    else if (EXT.test(name) && !isTestFile(name)) out.push(full)
  }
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
  return violations
}
