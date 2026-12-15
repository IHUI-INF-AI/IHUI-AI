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

const args = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const i = args.indexOf(flag)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const repoRoot = resolve(argOf('--root', process.cwd()))
const distName = argOf('--dist', '.next-prod')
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
