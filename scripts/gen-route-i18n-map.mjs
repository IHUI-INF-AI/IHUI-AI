// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成两份首屏 i18n 词库真相源：
//   1) apps/web/src/i18n/shell-ns.json  —— 全局壳（根布局 + GlobalShell 可达组件）真正取词的命名空间
//   2) apps/web/src/i18n/route-ns-map.json —— 每条路由首屏所需命名空间（页面目录 + 祖先 layout + import 链）
//
// 用途：app/layout.tsx 对所有路由按路由裁剪 RSC payload 里的词库；deploy/win/build-app-i18n-keys.mjs
// 也用这两份产物生成边缘裁剪白名单（app-keys.json）。安全网：映射外的缺失命名空间由客户端
// `/i18n-messages?ns=` 定向补丁自愈。
//
// 2026-12-20 修订（次轮瘦身）：
//   - 旧版把 shared 全量 187 个命名空间当壳（CORE），/chat 一份切片 469KB；改为只认扫描出的 shell-ns。
//   - 页面目录内文件 + 全部祖先 layout 一起收词，import 链深度 2 → 3，并跟踪字面量动态 import()。
//   - `@ihui/rn-app/pilot` 是显式导出桶（250 屏单文件），按导入符号解析到具体屏幕，避免把整桶命名空间灌进每个路由。
//   - 共享屏（packages/app）常用根翻译器 `t('ns.key')` 取词，按点号前缀收命名空间；web 侧点号常是嵌套键，不参与。
//   - 空命名空间的路由也保留在映射里（旧版过滤掉后 /i18n-messages 命中不了只能回落全量）。
//
// 用法：node scripts/gen-route-i18n-map.mjs [shell-ns输出] [route-ns-map输出]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APP_DIR = path.join(ROOT, 'apps/web/app')
const SRC_DIR = path.join(ROOT, 'apps/web/src')
const PKG_APP_SRC = path.join(ROOT, 'packages/app/src')
const SKIP_DIR = new Set(['node_modules', '__tests__', 'tests', '.next', 'dist'])
const CODE_EXT = /\.(tsx|ts)$/
// 命名空间可带点路径（如 `useTranslations('operation.hotNews')`），首屏裁剪只认顶层命名空间。
const NS_RE =
  /\b(?:useTranslations|getTranslations|createTranslator|useMessages)\s*\(\s*['"]([A-Za-z0-9_-]+)(?:\.[A-Za-z0-9_.-]+)?['"]/g
// 共享屏（packages/app）根翻译器取词：t('ns.key') → 命名空间 ns。
const QUALIFIED_KEY_RE = /\bt\(\s*['"]([A-Za-z0-9_-]+)\.[A-Za-z0-9_.-]*['"]/g
// 组件 props 传入的命名空间：`<FeatureCenterListPage namespace="featureCenter.agents" />` 等。
const NAMESPACE_PROP_RE = /\bnamespace\s*=\s*["']([A-Za-z0-9_-]+)(?:\.[A-Za-z0-9_.-]+)?["']/g
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g
const DYN_IMPORT_RE = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g
const PILOT_NAMED_IMPORT_RE =
  /import\s+(?:type\s+)?\{([\s\S]*?)\}\s+from\s+['"]@ihui\/rn-app\/pilot['"]/g
const PILOT_EXPORT_RE = /export\s+(?:type\s+)?\{([\s\S]*?)\}\s+from\s+['"]([^'"]+)['"]/g

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name) || e.name.startsWith('.')) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (CODE_EXT.test(e.name) && !/\.(test|spec)\./.test(e.name)) out.push(p)
  }
  return out
}

function tryResolve(base) {
  const cands = [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    path.join(base, 'index.tsx'),
    path.join(base, 'index.ts'),
  ]
  for (const c of cands) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
  return null
}

function resolveImport(spec, fromFile) {
  if (spec.startsWith('@/')) {
    const rel = spec.slice(2)
    const roots = [path.join(SRC_DIR, rel), path.join(APP_DIR, rel)]
    for (const r of roots) {
      const hit = tryResolve(r)
      if (hit) return hit
    }
    return null
  }
  if (spec.startsWith('@ihui/rn-app/')) {
    if (spec === '@ihui/rn-app/pilot') return null // 显式导出桶：走按符号解析
    return tryResolve(path.join(PKG_APP_SRC, spec.slice('@ihui/rn-app/'.length)))
  }
  if (spec.startsWith('.')) return tryResolve(path.resolve(path.dirname(fromFile), spec))
  return null
}

let pilotExportIndex = null
function pilotTargetsFor(symbol) {
  if (!pilotExportIndex) {
    pilotExportIndex = new Map()
    const pilotFile = path.join(PKG_APP_SRC, 'pilot.ts')
    const text = fs.readFileSync(pilotFile, 'utf8')
    for (const m of text.matchAll(PILOT_EXPORT_RE)) {
      const resolved = tryResolve(path.resolve(PKG_APP_SRC, m[2]))
      if (!resolved) continue
      const names = new Set()
      for (const part of m[1].split(',')) {
        const p = part
          .replace(/\/\/.*$/gm, '')
          .trim()
          .replace(/^type\s+/, '')
        if (!p) continue
        const asMatch = p.match(/\bas\s+([A-Za-z0-9_$]+)$/)
        names.add(asMatch ? asMatch[1] : p.trim())
      }
      for (const n of names) {
        if (!pilotExportIndex.has(n)) pilotExportIndex.set(n, [])
        pilotExportIndex.get(n).push(resolved)
      }
    }
  }
  return pilotExportIndex.get(symbol) || []
}

// 2026-12-22 性能修复:此前每页 BFS 都重复 readFileSync + 跑正则扫描整棵 import 图,
// 750 条路由实测 75.5s;按文件缓存「命名空间 + 已解析依赖」后只读/扫每个文件一次。
const fileInfoCache = new Map()

function getFileInfo(file) {
  const cached = fileInfoCache.get(file)
  if (cached) return cached
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    const miss = { ok: false }
    fileInfoCache.set(file, miss)
    return miss
  }
  const namespaces = new Set()
  for (const m of text.matchAll(NS_RE)) namespaces.add(m[1])
  for (const m of text.matchAll(NAMESPACE_PROP_RE)) namespaces.add(m[1])
  // 根翻译器 `useTranslations()` + `t('ns.key')` 取词：共享屏与 web 侧都会用（如 AboutContent、
  // DesignPage），顶层命名空间只能从点号前缀判定；仅对根翻译器文件启用，避免把命名空间内的
  // 嵌套键 `t('a.b')` 误当成命名空间。
  if (file.startsWith(PKG_APP_SRC) || /\buseTranslations\s*\(\s*\)/.test(text)) {
    for (const m of text.matchAll(QUALIFIED_KEY_RE)) namespaces.add(m[1])
  }
  const staticImports = []
  for (const m of text.matchAll(IMPORT_RE)) {
    const target = resolveImport(m[1], file)
    if (target) staticImports.push(target)
  }
  const dynamicImports = []
  for (const m of text.matchAll(DYN_IMPORT_RE)) {
    const target = resolveImport(m[1], file)
    if (target) dynamicImports.push(target)
  }
  const pilotImports = []
  if (text.includes('@ihui/rn-app/pilot')) {
    for (const m of text.matchAll(PILOT_NAMED_IMPORT_RE)) {
      for (const part of m[1].split(',')) {
        const p = part
          .replace(/\/\/.*$/gm, '')
          .trim()
          .replace(/^type\s+/, '')
        if (!p) continue
        const orig = p.split(/\s+as\s+/)[0].trim()
        const alias = p.match(/\bas\s+([A-Za-z0-9_$]+)$/)
        for (const target of [
          ...pilotTargetsFor(orig),
          ...(alias ? pilotTargetsFor(alias[1]) : []),
        ]) {
          pilotImports.push(target)
        }
      }
    }
  }
  const info = {
    ok: true,
    namespaces: [...namespaces],
    staticImports: [...new Set(staticImports)],
    dynamicImports: [...new Set(dynamicImports)],
    pilotImports: [...new Set(pilotImports)],
  }
  fileInfoCache.set(file, info)
  return info
}

function collectNamespaces(entryFiles, depth = 3, followDynamic = true) {
  const ns = new Set()
  const seen = new Set()
  const queue = entryFiles.map((f) => [f, depth])
  while (queue.length) {
    const [file, left] = queue.shift()
    if (seen.has(file) || left < 0) continue
    seen.add(file)
    const info = getFileInfo(file)
    if (!info.ok) continue
    for (const n of info.namespaces) ns.add(n)
    if (left === 0) continue
    for (const target of info.staticImports) if (!seen.has(target)) queue.push([target, left - 1])
    if (followDynamic) {
      for (const target of info.dynamicImports) if (!seen.has(target)) queue.push([target, left - 1])
    }
    for (const target of info.pilotImports) if (!seen.has(target)) queue.push([target, left - 1])
  }
  return ns
}

// 需要整目录收词的嵌套功能目录（路由段同名）。只登记已证实会漏词的功能，别把大目录加进来。
const DEEP_FEATURE_DIRS = new Set(['master'])

function routeFromPage(pageFile) {
  const rel = path.relative(APP_DIR, pageFile).replace(/\\/g, '/')
  const dir = rel.split('/').slice(0, -1)
  const segs = dir.filter((s) => !(s.startsWith('(') && s.endsWith(')')) && s !== '.')
  const mapped = segs.map((s) => (s.startsWith('[') ? '*' : s))
  return '/' + mapped.join('/')
}

function ancestorLayoutFiles(pageFile) {
  const out = []
  let dir = path.dirname(pageFile)
  const appAbs = path.resolve(APP_DIR)
  while (dir.length >= appAbs.length) {
    for (const name of ['layout.tsx', 'layout.ts']) {
      const f = path.join(dir, name)
      if (fs.existsSync(f) && fs.statSync(f).isFile()) out.push(f)
    }
    if (path.resolve(dir) === appAbs) break
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return out
}

export function buildRouteNamespaceMap() {
const pages = walk(APP_DIR).filter((f) => /[\\/]page\.tsx$/.test(f) || /[\\/]page\.ts$/.test(f))
const map = {}
const collisions = []
for (const page of pages) {
  const route = routeFromPage(page).replace(/\/+/g, '/').replace(/\/$/, '') || '/'
  const dirFiles = walk(path.dirname(page))
  const ancestors = ancestorLayoutFiles(page)
  const ns = collectNamespaces([page, ...dirFiles.filter((f) => f !== page), ...ancestors], 3)
  for (const seg of route.split('/').filter(Boolean)) {
    if (!DEEP_FEATURE_DIRS.has(seg)) continue
    const dir = path.join(SRC_DIR, 'components', seg)
    if (!fs.existsSync(dir)) continue
    for (const f of walk(dir)) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(NS_RE)) ns.add(m[1])
    }
  }
  if (map[route]) {
    const merged = new Set([...map[route], ...ns])
    map[route] = [...merged].sort()
    collisions.push(route)
  } else {
    map[route] = [...ns].sort()
  }
}

// 全局壳词库：根布局 + GlobalShell 的静态/动态 import 可达组件（首屏在任意路由都会挂载的壳）
const shellFileCandidates = [
  path.join(APP_DIR, 'layout.tsx'),
  path.join(SRC_DIR, 'components/layout/GlobalShell.tsx'),
]
// 壳层只收静态可达的命名空间：动态面板（next/dynamic 的智能体选择器、语音、权限弹层、
// 无限画布等）关闭态根本不渲染，把它们的词库塞进每个路由首屏只会白增几十 KB；
// 真打开时由 I18nProvider 的 /i18n-messages?ns= 定向补丁自愈。
const shellStaticSet = new Set(collectNamespaces(shellFileCandidates, 12, false))
// StreamErrorView 等组件通过常量命名空间（useTranslations(STREAM_ERRORS_NS)）取词，
// 静态字面量扫描抓不到；流式错误在任何挂载聊天流的页面都可能渲染，固定并入全局壳，
// 让服务端首屏切片与边缘 app-keys 白名单一起带上，避免 console 刷 MISSING_MESSAGE。
const MANDATORY_SHELL_NS = ['streamErrors']
const shellNsSet = new Set([...shellStaticSet, ...MANDATORY_SHELL_NS])
const shellNs = [...shellNsSet].sort()
// 动态可达但首屏不渲染的命名空间(会话内面板/弹层),供客户端空闲补词,避免首次打开面板闪「暂不可用」
const shellDeferredNs = [...collectNamespaces(shellFileCandidates, 12, true)]
  .filter((ns) => !shellNsSet.has(ns))
  .sort()

// 路由级补词（rewrite 路由的 page 不在扫描面内，按前缀补齐首屏命名空间）。
// 首页页脚与营业证照页都会挂「增值电信许可证」公示弹层，壳件/动态弹层
// 静态扫描抓不到这两个命名空间；显式补进首屏切片，避免弹层显示「文案暂不可用」。
const ROUTE_NS_EXTRAS = {
  '/': ['businessLicense', 'telecomLicense'],
  '/business-license': ['businessLicense', 'telecomLicense'],
  '/news/*': ['aiAssist', 'aiNews', 'aiNewsFeed'],
}
for (const [route, extra] of Object.entries(ROUTE_NS_EXTRAS)) {
  map[route] = [...new Set([...(map[route] ?? []), ...extra])].sort()
}
// 同口径兜底：凡是挂了营业执照公示弹层的路由，都必须同时带上电信许可证弹层的词库。
for (const [route, namespaces] of Object.entries(map)) {
  if (namespaces.includes('businessLicense') && !namespaces.includes('telecomLicense')) {
    map[route] = [...new Set([...namespaces, 'telecomLicense'])].sort()
  }
}

// rewrite 子视图复用目标页词库切片（next.config afterFiles 重写，浏览器地址是独立路径）。
// 不设这层时它们会在 route-ns-map 里未命中；2026-12-22 起未命中按壳级 CORE 兜底，
// 会缺目标页命名空间，因此每条资讯 rewrite 都显式继承 /news/ai-news 的完整切片。
const REWRITE_ROUTE_ALIASES = [
  '/news/hot',
  '/news/stories',
  '/news/topics',
  '/news/daily',
  '/news/daily/*',
  '/news/free-tokens',
  '/news/weekly',
  '/news/weekly/*',
  '/news/monthly',
  '/news/monthly/*',
  '/news/subscriptions',
  '/news/sources',
  '/news/leaderboard',
  '/news/models/*',
  '/news/reset',
  '/news/agent',
  '/news/story/*',
]
for (const alias of REWRITE_ROUTE_ALIASES) {
  if (map[alias] || !map['/news/ai-news']) continue
  map[alias] = [...map['/news/ai-news']]
}

// 标签标题命名空间补齐（2026-12-27 深度审计根治）:
// TagsView 的 TagLabel 在规格 ns 不在首屏切片时走 t.has 检查并静默回退英文 slug,
// 不会调用 t() 触发 next-intl MISSING_MESSAGE 自愈。route-ns-map 原先只扫 page/layout/import
// 链里的 useTranslations 字面量,path-labels.ts 的 ns 是数据字面量扫描不到,导致约 100 条路由
// (compare/use-cases/sso/ranking/ai-skills/resources/edit/subagents 等)首次打开标签退化成英文。
// 根治:从 path-labels.ts 同一份数据源提取 href→ns,按路由（含 i18n 前缀与动态段）补进切片。
function readPathLabelNamespaceEntries() {
  const file = path.join(SRC_DIR, 'lib/path-labels.ts')
  if (!fs.existsSync(file)) return []
  const source = fs.readFileSync(file, 'utf8')
  const re = /\{\s*href:\s*'([^']+)',\s*spec:\s*\{\s*ns:\s*'([^']+)'/g
  const entries = []
  for (const m of source.matchAll(re)) entries.push({ href: m[1], ns: m[2] })
  const specificity = (entry) => {
    const segments = entry.href.split('/').filter(Boolean)
    let staticCount = 0
    let catchAllRank = 0
    for (const segment of segments) {
      if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) catchAllRank = Math.max(catchAllRank, 2)
      else if (/^\[\.\.\.[^\]]+\]$/.test(segment)) catchAllRank = Math.max(catchAllRank, 1)
      else if (!segment.startsWith('[')) staticCount++
    }
    return [segments.length, staticCount, -catchAllRank, entry.href.length]
  }
  return entries.sort((a, b) => {
    const [aSeg, aStatic, aCatch, aLen] = specificity(a)
    const [bSeg, bStatic, bCatch, bLen] = specificity(b)
    return bSeg - aSeg || bStatic - aStatic || bCatch - aCatch || bLen - aLen
  })
}

function pathLabelHrefMatches(href, normalized) {
  if (normalized === href) return true
  if (!href.includes('[')) return normalized.startsWith(`${href}/`)
  const segments = href.split('/').filter(Boolean)
  let pattern = ''
  for (const segment of segments) {
    if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) pattern += '(?:/[^/]+)*'
    else if (/^\[\.\.\.[^\]]+\]$/.test(segment)) pattern += '(?:/[^/]+)+'
    else if (/^\[[^/]+\]$/.test(segment)) pattern += '/[^/]+'
    else pattern += '/' + segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${pattern}(?:/|$)`).test(normalized)
}

const pathLabelNsEntries = readPathLabelNamespaceEntries()
for (const [route, nsList] of Object.entries(map)) {
  const normalized = route.replace(/^\/(?:en|ja|ko|zh-TW|zh-CN)(?=\/|$)/, '') || '/'
  const sample = normalized
    .split('/')
    .filter(Boolean)
    .map((segment) => (segment === '*' ? '__sample__' : segment))
    .join('/')
  const samplePath = sample ? `/${sample}` : '/'
  const exactNs = pathLabelNsEntries.filter((entry) => entry.href === samplePath).map((e) => e.ns)
  const matchedNs =
    exactNs.length > 0
      ? exactNs
      : pathLabelNsEntries
          .filter((entry) => pathLabelHrefMatches(entry.href, samplePath))
          .slice(0, 1)
          .map((e) => e.ns)
  if (matchedNs.length > 0) map[route] = [...new Set([...nsList, ...matchedNs])].sort()
}

const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)))
return { map: sorted, collisions, shellNs, shellDeferredNs }
}

function main() {
  const shellOut = process.argv[2] || path.join(ROOT, 'apps/web/src/i18n/shell-ns.json')
  const mapOut = process.argv[3] || path.join(ROOT, 'apps/web/src/i18n/route-ns-map.json')
  // 壳层动态分包专用词库(不进首屏,加载完成后的空闲时段由 I18nProvider 分批补回)
  const deferredOut = path.join(path.dirname(shellOut), 'shell-deferred-ns.json')
  const { map: sorted, collisions, shellNs, shellDeferredNs } = buildRouteNamespaceMap()
  fs.writeFileSync(mapOut, JSON.stringify(sorted, null, 0))
  fs.writeFileSync(shellOut, JSON.stringify(shellNs, null, 0))
  fs.writeFileSync(deferredOut, JSON.stringify(shellDeferredNs, null, 0))
  const keys = Object.keys(sorted)
  console.log('routes:', keys.length)
  console.log('routes with empty ns:', keys.filter((k) => sorted[k].length === 0).length)
  console.log('collisions merged:', collisions.length)
  console.log('shell ns:', shellNs.length, 'deferred:', shellDeferredNs.length)
  console.log(
    'avg ns per route:',
    (keys.reduce((a, k) => a + sorted[k].length, 0) / keys.length).toFixed(1),
  )
  console.log('written:', mapOut)
  console.log('written:', shellOut)
  console.log('written:', deferredOut)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
