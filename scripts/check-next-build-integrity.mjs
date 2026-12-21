// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Next 产物自洽性守门(2026-12-15 立,实测事故驱动)。
 *
 * 事故现场:.next-prod 由多次增量构建 + robocopy 覆盖拼出来,服务端 chunk 引用的
 * 客户端模块 id(server/app/**\/page.js 里的 `c.bind(c,<id>)`)在 static/chunks 里
 * 已经不存在 —— 浏览器侧拿到 undefined 组件,React 抛
 * `Element type is invalid ... got: undefined`,页面被 loading.tsx 兜成永久骨架屏。
 * 表现极具迷惑性:HTTP 200、HTML 有内容,只有客户端打不开;涉及页面
 * /models/usage、/models/prompts、/models/eval、/models/channels、/models/trajectory、
 * /settings/usage 六个。
 *
 * 判据(全部命中才算完整产物):
 *   R1 BUILD_ID 存在且非空
 *   R2 server/preview-props.json、prerender-manifest.json、required-server-files.json 存在
 *   R3 static/chunks 下 .js 数量 >= 50
 *   R4 每个有客户端组件参与的路由,static/chunks/app<路由>/ 下必须有非空的 page-*.js
 *      (事故形态就是「服务端 page.js 在、客户端页 chunk 缺/空」→ 永远骨架屏)
 *      反例警戒:不要把 page.js 里的 `c.bind(c,<id>)` 当模块 id 去 static/chunks 找,
 *      那是 RSC client reference 序号,会全量误报(2026-12-15 实测)。
 *
 * 用法:
 *   node scripts/check-next-build-integrity.mjs                 # 默认查 apps/web/.next-prod
 *   node scripts/check-next-build-integrity.mjs --dist .next-candidate-t3
 *   node scripts/check-next-build-integrity.mjs --root C:\IHUI-AI --json
 * 退出码:0 通过 / 1 不自洽 / 2 取不到输入(目录不存在,§3 没判≠判过)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { flagArgValue } from './lib/flag-value.mjs'
import { flagArgValueOr } from './lib/flag-value.mjs'

const args = process.argv.slice(2)
const repoRoot = resolve(flagArgValueOr(args, '--root', process.cwd()))
const distName = flagArgValueOr(args, '--dist', '.next-prod')
const asJson = args.includes('--json')
const dist = resolve(repoRoot, 'apps', 'web', distName)

if (!existsSync(dist) || !statSync(dist).isDirectory()) {
  console.error(`[build-integrity] 取不到产物目录(未判定): ${dist}`)
  process.exit(2)
}

const failures = []
const notes = []

// R1
const buildIdFile = join(dist, 'BUILD_ID')
if (!existsSync(buildIdFile)) failures.push('R1 缺 BUILD_ID')
else {
  const id = readFileSync(buildIdFile, 'utf8').trim()
  if (!id) failures.push('R1 BUILD_ID 为空')
  else notes.push(`BUILD_ID=${id}`)
}

// R2
for (const rel of [
  'server/preview-props.json',
  'prerender-manifest.json',
  'required-server-files.json',
]) {
  if (!existsSync(join(dist, rel))) failures.push(`R2 缺 ${rel}`)
}

// R3 + 收集 cliente chunk 内容(用于 R4 查模块 id)
function walk(dir, filter, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full, filter, out)
    else if (filter(entry.name)) out.push(full)
  }
  return out
}

const chunkDir = join(dist, 'static', 'chunks')
const chunkFiles = walk(chunkDir, (n) => n.endsWith('.js'))
if (chunkFiles.length < 50) {
  failures.push(`R3 static/chunks 仅 ${chunkFiles.length} 个 js(< 50,像是半成品)`)
} else {
  notes.push(`static/chunks js=${chunkFiles.length}`)
}

// R4:每个有客户端组件参与的路由,static/chunks/app/<路由>/ 下必须有 page-*.js。
// 事故形态是「服务端有 page.js、客户端页 chunk 缺失」→ 页面永远骨架屏。
// 注意:不要把 page.js 里的 `c.bind(c,<id>)` 当成“该在 static/chunks 里出现的模块 id”
// —— 那是 RSC client reference 序号(住在 page_client-reference-manifest.js),不是 webpack 模块 id,
// 拿它去 static/chunks 里找会全量误报(2026-12-15 实测)。
const pageFiles = walk(join(dist, 'server', 'app'), (n) => n === 'page.js')
let checkedPages = 0
for (const pageFile of pageFiles) {
  const rel = pageFile.slice(join(dist, 'server', 'app').length).replace(/[\\/]page\.js$/, '')
  const clientDir = join(chunkDir, 'app', rel)
  if (!existsSync(clientDir)) continue // 完全静态/无客户端页跳过,不算失败
  const pageChunks = walk(clientDir, (n) => n.startsWith('page-') && n.endsWith('.js'))
  checkedPages += 1
  if (pageChunks.length === 0) {
    failures.push(`R4 ${rel} 有服务端 page.js 但缺客户端 page-*.js chunk`)
  }
  // 注:纯静态页的 page chunk 只有 150~300 字节(仅挂载占位),属正常,不设体积阈值。
}

// R5（可选，只有传了 --log 才跑）：构建日志里出现「不在已知 13 个桶优化黑洞名单里」的
// `Attempted import error: 'X' is not exported from '__barrel_optimize__...'` 即判红。
//
// 为什么这么判：这类告警意味着该名字在某个 chunk 里被解析成 undefined。2026-12-16 带
// admin 令牌跑完 790 条路由实测，13 个已知名字里多数由 webpack 回退到真实模块、渲染正常，
// 只有 ListTree / EyeOff 真崩过（见 apps/web/src/components/icons/lucide-safe.tsx 头部）。
// 已知名字属存量只报数（差值棘轮），**未知名字 = 新出现的 undefined 候选，必须当红**。
const logArg = flagArgValueOr(args, '--log', '')
if (logArg) {
  const logFile = resolve(repoRoot, logArg)
  if (!existsSync(logFile)) {
    failures.push(`R5 构建日志不存在：${logArg}`)
  } else {
    const known = new Set(
      JSON.parse(readFileSync(join(repoRoot, 'scripts/data/lucide-safe-icons-baseline.json'), 'utf8')).dangerousIcons,
    )
    const seen = new Map()
    // 判据单一源 = apps/web/src/config/lucide-barrel-guard.ts（next.config.ts 的 LucideBarrelGuard
    // 构建期硬闸同口径）。构建日志里是 Next format-webpack-messages 改写后的形态
    // （Attempted import error: 'X' is not exported from '__barrel_optimize__…'），也兼容
    // webpack 原始 message 形态（export 'X' … was not found in '__barrel_optimize__…'）。
    const barrelLostRe =
      /(?:Attempted import error: '([^']+)' is not exported from|export '([^']+)' \(imported as '[^']+'\) was not found in|export '([^']+)' was not found in) '__barrel_optimize__/g
    for (const m of readFileSync(logFile, 'utf8').matchAll(barrelLostRe)) {
      const name = m[1] ?? m[2] ?? m[3]
      // 同一名字会按模块重复报，去重后计数才有意义
      seen.set(name, (seen.get(name) ?? 0) + 1)
    }
    const unknown = [...seen.keys()].filter((n) => !known.has(n))
    notes.push(`R5 构建日志桶优化告警 ${seen.size} 个名字（已知存量 ${[...seen.keys()].filter((n) => known.has(n)).length}）`)
    for (const n of unknown) {
      failures.push(`R5 新出现的桶优化失败名字 ${n}（${seen.get(n)} 次）—— 它会在 SSR 变 undefined，请走 lucide-safe`)
    }
  }
}

const report = {
  dist,
  notes,
  checkedPageFiles: pageFiles.length,
  checkedClientPages: checkedPages,
  failures,
  ok: failures.length === 0,
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log(`[build-integrity] ${dist}`)
  for (const n of notes) console.log(`  · ${n}`)
  console.log(`  · 抽取 page.js ${pageFiles.length} 个 / 带客户端 chunk 的页 ${checkedPages} 个`)
  if (failures.length === 0) console.log('  ✅ 产物自洽')
  else for (const f of failures.slice(0, 40)) console.log(`  ❌ ${f}`)
  if (failures.length > 40) console.log(`  … 另有 ${failures.length - 40} 条`)
}

process.exit(report.ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
