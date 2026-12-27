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
import { tryResolveSource as tryResolve } from './lib/i18n-source-resolve.mjs'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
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
  '/workflows',
  '/skills/market',
  '/image-gen',
  '/ai-generation',
  '/news/ai-world',
  '/knowledge-graph',
  '/knowledge-rag',
  '/feature-center/documents',
  '/publish/history',
  '/news/articles',
  '/developer',
  '/enterprise',
  '/mcp-projects',
  '/connectors',
  '/capability-market',
  '/ai-skills',
  '/assets',
  '/assets/bank-cards',
  '/user/profile',
  '/invitations',
  '/earnings',
  '/subscriptions',
  '/purchase',
  '/checkin',
  '/context',
  '/schedule',
  '/student',
  '/exam',
  '/comments',
  '/following',
  '/ranking',
  '/playground',
  '/agent-canvas',
]
// 第五轮：把站点其余 327 条可直出页一并纳入（清单与单包构建器共用同一份文件）。
const EXTRA_ROUTE_FILE = join(HERE, 'edge-bundle-app-routes.json')
const EXTRA_ROUTES = existsSync(EXTRA_ROUTE_FILE)
  ? JSON.parse(readFileSync(EXTRA_ROUTE_FILE, 'utf8'))
  : []
// 第八轮：动态详情模板（源目录带 [id]/[slug]）的白名单同样按模板键生成，边缘命中正则后按模板键取词库。
const PATTERN_ROUTE_FILE = join(HERE, 'edge-bundle-pattern-routes.json')
const PATTERN_KEYS = existsSync(PATTERN_ROUTE_FILE)
  ? JSON.parse(readFileSync(PATTERN_ROUTE_FILE, 'utf8'))
      .map((p) => p && p.key)
      .filter((k) => typeof k === 'string')
  : []
const ALL_ROUTES = Array.from(new Set([...ROUTES, ...EXTRA_ROUTES, ...PATTERN_KEYS]))
// 全局壳/AI 侧栏/模型选择器/用户菜单常驻组件会取词的小命名空间，统一保留避免首屏缺词。
const GLOBAL_APP_NS = ['ai', 'models', 'user', 'llmSettings']

const NS_RE =
  /\b(?:useTranslations|getTranslations|createTranslator|useMessages)\s*\(\s*['"]([A-Za-z0-9_-]+)['"]/g
const QUALIFIED_KEY_RE = /\bt\(\s*['"]([A-Za-z0-9_-]+)\./g
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g
const DYN_RE = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g

const resolveCache = new Map()
function resolveImport(spec, fromFile) {
  const cacheKey = fromFile + '\0' + spec
  if (resolveCache.has(cacheKey)) return resolveCache.get(cacheKey)
  let hit = null
  if (spec.startsWith('@/')) {
    const rel = spec.slice(2)
    for (const root of [join(SRC_DIR, rel), join(APP_DIR, rel)]) {
      hit = tryResolve(root)
      if (hit) break
    }
  } else if (spec.startsWith('.')) {
    hit = tryResolve(resolve(dirname(fromFile), spec))
  } else if (spec.startsWith('@ihui/rn-app/')) {
    hit = tryResolve(join(PKG_APP_SRC, spec.slice('@ihui/rn-app/'.length)))
  }
  resolveCache.set(cacheKey, hit)
  return hit
}
const fileInfoCache = new Map()
function getFileInfo(file) {
  if (fileInfoCache.has(file)) return fileInfoCache.get(file)
  const info = { ns: new Set(), imports: [] }
  let text = ''
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    fileInfoCache.set(file, info)
    return info
  }
  for (const m of text.matchAll(NS_RE)) info.ns.add(m[1])
  // 无命名空间调用 useTranslations() 后用限定键 t('ns.key') 取词的写法，按前缀补齐命名空间。
  for (const m of text.matchAll(QUALIFIED_KEY_RE)) info.ns.add(m[1])
  for (const re of [IMPORT_RE, DYN_RE]) {
    for (const m of text.matchAll(re)) {
      const target = resolveImport(m[1], file)
      if (target) info.imports.push(target)
    }
  }
  fileInfoCache.set(file, info)
  return info
}
function collectNamespaces(entryFiles, maxDepth) {
  const namespaces = new Set()
  const seen = new Set()
  const queue = entryFiles.map((file) => [file, maxDepth])
  while (queue.length) {
    const [file, left] = queue.shift()
    if (seen.has(file) || left < 0) continue
    seen.add(file)
    const info = getFileInfo(file)
    for (const ns of info.ns) namespaces.add(ns)
    if (left === 0) continue
    for (const target of info.imports) {
      if (!seen.has(target)) queue.push([target, left - 1])
    }
  }
  return namespaces
}

// 路由 → 页面目录索引（兼容 (main)/(marketing) 等路由组与公开页目录）。
const routeDirIndex = new Map()
function indexAppDir(dir, segs) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  const hasPage = entries.some((e) => e.isFile() && e.name === 'page.tsx')
  if (hasPage) {
    const route = '/' + segs.join('/')
    if (!routeDirIndex.has(route)) routeDirIndex.set(route, dir)
  }
  for (const e of entries) {
    if (!e.isDirectory()) continue
    const name = e.name
    if (name.startsWith('.') || name.startsWith('_') || name.startsWith('@')) continue
    if (name.startsWith('(')) {
      indexAppDir(join(dir, name), segs)
      continue
    }
    if (segs.length === 0 && ['en', 'ja', 'ko', 'zh-TW'].includes(name)) continue
    indexAppDir(join(dir, name), [...segs, name])
  }
}
indexAppDir(APP_DIR, [])

// 2026-12-20：白名单改为「壳词库（shell-ns.json）+ 路由映射（route-ns-map.json）」两份扫描产物，
// 不再把 (main)/layout 深 12 层闭包 + 公开营销页壳（publicShell）全量灌进每个应用页 ——
// 旧口径 /chat 放行 285 个命名空间（合并词典约 558KB），改写后只剩约 105 个（约 404KB）。
// 动态路由模板键（/news/[id]）按通配键（/news/*）查映射。
const routeNsMap = JSON.parse(
  readFileSync(join(REPO, 'apps/web/src/i18n/route-ns-map.json'), 'utf8'),
)
const shellNs = JSON.parse(readFileSync(join(REPO, 'apps/web/src/i18n/shell-ns.json'), 'utf8'))
const layout = join(APP_DIR, '(main)/layout.tsx')
const rootLayout = join(APP_DIR, 'layout.tsx')

const routes = {}
let fallbackRoutes = 0
// 动态模板键（如 /sso/[provider]）在边缘是多个同级具体路由共用同一份合并包，
// 白名单必须并入所有匹配该模板的具体路由命名空间（否则 /sso/mobile-auth 首屏缺 sso）。
function patternRouteNamespaces(route) {
  if (!route.includes('[')) return []
  const re = new RegExp('^' + route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\[[^\]]+\\\]/g, '[^/]+') + '$')
  const union = new Set()
  for (const [key, list] of Object.entries(routeNsMap)) {
    if (!Array.isArray(list) || !re.test(key)) continue
    for (const ns of list) union.add(ns)
  }
  return [...union]
}
for (const route of ALL_ROUTES) {
  const mapped = routeNsMap[route] ?? routeNsMap[route.replace(/\[[^\]]+\]/g, '*')]
  if (Array.isArray(mapped)) {
    const extra = patternRouteNamespaces(route)
    routes[route] = [...new Set([...shellNs, ...mapped, ...extra])].sort()
    continue
  }
  // 映射缺失时的兜底（旧口径闭包）：正常两份扫描产物应覆盖全部路由，缺失会点名告警
  const dir = routeDirIndex.get(route)
  const candidates = dir
    ? ['page.tsx', 'layout.tsx', 'loading.tsx', 'error.tsx']
        .map((f) => join(dir, f))
        .filter(existsSync)
    : []
  const namespaces = collectNamespaces([layout, rootLayout, ...candidates], 12)
  routes[route] = [...new Set([...shellNs, ...GLOBAL_APP_NS, ...namespaces])].sort()
  fallbackRoutes += 1
  console.warn('[app-keys] 路由未命中 route-ns-map，已回落旧闭包:', route)
}

const json = JSON.stringify({ version: 1, builtAt: new Date().toISOString(), routes })
writeFileSync(OUT, json)
const routeKeys = Object.keys(routes)
const avgNs = (routeKeys.reduce((a, k) => a + routes[k].length, 0) / routeKeys.length).toFixed(1)
console.log(
  `app-keys.json ${json.length} bytes, routes ${routeKeys.length}, avg ns ${avgNs}, fallback ${fallbackRoutes}`,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
