// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成「路由 → 首屏所需 i18n 命名空间」映射表。
// 用途：app/layout.tsx 对所有路由按路由裁剪 RSC payload 里的词库，
// 把 940KB 的全量词库压到当前页真正需要的那一份。
// 安全网：任何页面只要在映射里命中，就按映射下发；未命中的路由由调用方回退全量。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APP_DIR = path.join(ROOT, 'apps/web/app')
const SRC_DIR = path.join(ROOT, 'apps/web/src')
const OUT = process.argv[2] || path.join(ROOT, 'apps/web/src/i18n/route-ns-map.json')
const SKIP_DIR = new Set(['node_modules', '__tests__', 'tests', '.next', 'dist'])
const CODE_EXT = /\.(tsx|ts)$/
// 命名空间可带点路径（如 `useTranslations('operation.hotNews')`），首屏裁剪只认顶层命名空间，
// 旧正则要求点号后立刻闭合引号，导致整批嵌套取词被漏扫、页面退化成「文案暂不可用」。
const NS_RE = /\b(?:useTranslations|getTranslations|createTranslator|useMessages)\s*\(\s*['"]([A-Za-z0-9_-]+)(?:\.[A-Za-z0-9_.-]+)?['"]/g
// next-intl 的 useTranslations 允许空参（= 当前 provider 的默认 ns），不拘。
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g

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
  const cands = [base, `${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]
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
  if (spec.startsWith('.')) return tryResolve(path.resolve(path.dirname(fromFile), spec))
  return null
}

function collectNamespaces(entryFiles, depth = 3) {
  const ns = new Set()
  const seen = new Set()
  const queue = entryFiles.map((f) => [f, depth])
  while (queue.length) {
    const [file, left] = queue.shift()
    if (seen.has(file) || left < 0) continue
    seen.add(file)
    let text
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch {
      continue
    }
    for (const m of text.matchAll(NS_RE)) ns.add(m[1])
    if (left === 0) continue
    for (const m of text.matchAll(IMPORT_RE)) {
      const target = resolveImport(m[1], file)
      if (target && !seen.has(target)) queue.push([target, left - 1])
    }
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

const pages = walk(APP_DIR).filter((f) => /[\\/]page\.tsx$/.test(f) || /[\\/]page\.ts$/.test(f))
const map = {}
const collisions = []
for (const page of pages) {
  const route = routeFromPage(page).replace(/\/+/g, '/').replace(/\/$/, '') || '/'
  const dirFiles = walk(path.dirname(page))
  // 目录内文件全收（PageClient / layout / 同目录组件），再顺着 import 走 2 层
  const ns = collectNamespaces([page, ...dirFiles.filter((f) => f !== page)], 2)
  // 深层功能目录全收（2026-12-19 补）：嵌套面板的取词常在第 3~5 层 import 之外，
  // 固定 2 层扫描会漏命名空间，首屏整块退化成「文案暂不可用」。
  // 仅对登记的功能目录做全收，避免像 components/admin 这种大目录把无关命名空间灌进所有路由。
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

// 归一化：动态段相邻路由可能重复，排序输出
const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)))
fs.writeFileSync(OUT, JSON.stringify(sorted, null, 0))
const keys = Object.keys(sorted)
console.log('routes:', keys.length)
console.log('routes with empty ns:', keys.filter((k) => sorted[k].length === 0).length)
console.log('collisions merged:', collisions.length)
console.log('sample /vip/details =>', JSON.stringify(sorted['/vip/details']))
console.log('sample /pricing =>', JSON.stringify(sorted['/pricing']))
console.log('sample / =>', JSON.stringify(sorted['/']))
console.log('avg ns per route:', (keys.reduce((a, k) => a + sorted[k].length, 0) / keys.length).toFixed(1))
console.log('written:', OUT)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
