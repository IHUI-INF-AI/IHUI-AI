// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成登录后应用页首帧词库命名空间白名单（app-keys.json）。
// 线上 CORE 切片会把 shared 全量 187 个命名空间 + 路由命名空间塞进 RSC initialMessages
// （/chat 约 490KB），其中 admin(119KB)/publish/developer 等与当前页首屏无关。
// 这里按「公开页实测全局壳命名空间 + 路由命名空间表 + 页面静态 import 闭包用到的命名空间」
// 生成本页白名单，边缘据此裁剪 initialMessages；未列入的命名空间若后续交互取到，
// 客户端 /i18n-messages?ns= 缺词定向补丁仍会自愈。
// 用法：node deploy/win/build-app-i18n-keys.mjs
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')
const APP_DIR = join(REPO, 'apps/web/app')
const SRC_DIR = join(REPO, 'apps/web/src')
const PKG_APP_SRC = join(REPO, 'packages/app/src')
const OUT = join(HERE, 'public-edge', 'i18n-trim', 'app-keys.json')

const ROUTES = [
  '/chat',
  '/master',
  '/agent-workbench',
  '/apps',
  '/automations',
  '/domains/hr',
  '/finance-ai',
  '/finance-accounting',
  '/domains/ai',
  '/domains/edu',
  '/domains/content',
  '/domains/trade',
  '/domains/personal',
  '/dashboard',
  '/settings',
  '/models',
  '/workspace',
  '/knowledge-base',
  '/notifications',
  '/orders',
  '/favorites',
  '/tools',
  '/memory',
  '/deep-research',
  '/design',
  '/stock',
  '/teams',
  '/mcp-store',
  '/developers',
  '/docs',
]
// 全局壳/AI 侧栏/模型选择器/用户菜单常驻组件会取词的小命名空间，统一保留避免首屏缺词。
const GLOBAL_APP_NS = ['ai', 'models', 'user', 'llmSettings']

const NS_RE = /\b(?:useTranslations|getTranslations|createTranslator|useMessages)\s*\(\s*['"]([A-Za-z0-9_-]+)['"]/g
const QUALIFIED_KEY_RE = /\bt\(\s*['"]([A-Za-z0-9_-]+)\./g
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g
const DYN_RE = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g

function tryResolve(base) {
  for (const cand of [base, `${base}.tsx`, `${base}.ts`, join(base, 'index.tsx'), join(base, 'index.ts')]) {
    if (existsSync(cand) && statSync(cand).isFile()) return cand
  }
  return null
}
function resolveImport(spec, fromFile) {
  if (spec.startsWith('@/')) {
    const rel = spec.slice(2)
    for (const root of [join(SRC_DIR, rel), join(APP_DIR, rel)]) {
      const hit = tryResolve(root)
      if (hit) return hit
    }
    return null
  }
  if (spec.startsWith('.')) return tryResolve(resolve(dirname(fromFile), spec))
  if (spec.startsWith('@ihui/rn-app/')) return tryResolve(join(PKG_APP_SRC, spec.slice('@ihui/rn-app/'.length)))
  return null
}
function collectNamespaces(entryFiles, maxDepth) {
  const namespaces = new Set()
  const seen = new Set()
  const queue = entryFiles.map((file) => [file, maxDepth])
  while (queue.length) {
    const [file, left] = queue.shift()
    if (seen.has(file) || left < 0) continue
    seen.add(file)
    let text
    try {
      text = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const m of text.matchAll(NS_RE)) namespaces.add(m[1])
    // 无命名空间调用 useTranslations() 后用限定键 t('ns.key') 取词的写法，按前缀补齐命名空间。
    for (const m of text.matchAll(QUALIFIED_KEY_RE)) namespaces.add(m[1])
    if (left === 0) continue
    for (const re of [IMPORT_RE, DYN_RE]) {
      for (const m of text.matchAll(re)) {
        const target = resolveImport(m[1], file)
        if (target && !seen.has(target)) queue.push([target, left - 1])
      }
    }
  }
  return namespaces
}

let publicShell = new Set()
try {
  const keys = JSON.parse(readFileSync(join(HERE, 'public-edge', 'i18n-trim', 'keys.json'), 'utf8'))
  if (Array.isArray(keys.publicShell)) publicShell = new Set(keys.publicShell)
} catch {}
const routeNsMap = JSON.parse(readFileSync(join(REPO, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'))
const layout = join(APP_DIR, '(main)/layout.tsx')
const rootLayout = join(APP_DIR, 'layout.tsx')

const routes = {}
for (const route of ROUTES) {
  const seg = route.slice(1).split('/')
  const candidates = [
    join(APP_DIR, '(main)', ...seg, 'page.tsx'),
    join(APP_DIR, '(main)', ...seg, 'layout.tsx'),
    join(APP_DIR, '(main)', ...seg, 'loading.tsx'),
    join(APP_DIR, '(main)', ...seg, 'error.tsx'),
  ].filter(existsSync)
  const namespaces = collectNamespaces([layout, rootLayout, ...candidates], 12)
  const allowed = new Set([...publicShell, ...GLOBAL_APP_NS, ...(routeNsMap[route] || []), ...namespaces])
  routes[route] = [...allowed].sort()
  console.log(`${route} -> ${routes[route].length} namespaces`)
}

const json = JSON.stringify({ version: 1, builtAt: new Date().toISOString(), routes })
writeFileSync(OUT, json)
console.log(`app-keys.json ${json.length} bytes`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
