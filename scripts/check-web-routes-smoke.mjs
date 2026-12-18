#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 全站路由 SSR 冒烟守门(2026-12-15 立)
//
// 背景(事故):`/models/usage`、`/settings/usage` 等 6 个页面在 webpack 生产构建下服务端渲染抛
// `Element type is invalid ... got: undefined`,HTTP 仍是 200,页面被 loading 骨架屏永久兜住。
// 只看状态码抓不到这种故障,所以本脚本用「请求前后服务端错误日志增量」作为判据。
//
// 判据:
//   R1 每个静态路由必须返回 HTTP 200。
//   R2 带 --errlog 时,该路由引起的错误日志增量里不得出现崩溃特征串
//      (`Element type is invalid` / `Minified React error` / `Unhandled Runtime Error`)。
//   R3 路由清单默认从 apps/web/app 扫 page.tsx 自动生成(含 [param] 的动态路由跳过并报数)。
//
// 用法:
//   node scripts/check-web-routes-smoke.mjs
//   node scripts/check-web-routes-smoke.mjs --base http://127.0.0.1:8801 --errlog logs/web-prod-231500.err.log
//   node scripts/check-web-routes-smoke.mjs --routes /models,/models/usage --json
//
// 退出码:0 全绿 / 1 有失败 / 2 取不到输入(未判定)

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(SCRIPT_DIR, '..')
const APP_DIR = join(REPO_ROOT, 'apps', 'web', 'app')

const CRASH_MARKERS = [
  'Element type is invalid',
  'Minified React error',
  'Unhandled Runtime Error',
  'Cannot read properties of undefined (reading',
]

function parseArgs(argv) {
  const out = { base: 'http://127.0.0.1:8801', errlog: '', routes: [], json: false, timeout: 30000, limit: 0 }
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--base') out.base = argv[++i]
    else if (a === '--errlog') out.errlog = argv[++i]
    else if (a === '--routes') out.routes = String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean)
    else if (a === '--timeout') out.timeout = Number(argv[++i]) || out.timeout
    else if (a === '--limit') out.limit = Number(argv[++i]) || 0
    else if (a === '--json') out.json = true
    else if (a === '--help' || a === '-h') {
      console.log('用法: node scripts/check-web-routes-smoke.mjs [--base URL] [--errlog PATH] [--routes a,b] [--json]')
      process.exit(0)
    } else {
      console.error(`未知参数: ${a}`)
      process.exit(2)
    }
  }
  return out
}

function collectStaticRoutes(dir, acc, skipped) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return acc
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
      collectStaticRoutes(full, acc, skipped)
      continue
    }
    if (entry.name !== 'page.tsx') continue
    const relDir = relative(APP_DIR, dirname(full))
    const segs = relDir === '' ? [] : relDir.split(sep)
    if (segs.some((s) => s.startsWith('['))) {
      skipped.push('/' + segs.join('/'))
      continue
    }
    const routeSegs = segs.filter((s) => !(s.startsWith('(') && s.endsWith(')')))
    acc.push(routeSegs.length ? '/' + routeSegs.join('/') : '/')
  }
  return acc
}

function errlogSnapshot(path) {
  if (!path || !existsSync(path)) return null
  try {
    const text = readFileSync(path, 'utf8')
    return { size: statSync(path).size, text }
  } catch {
    return null
  }
}

function crashFailure(before, after) {
  if (!before || !after) return ''
  const grew = after.text.slice(before.text.length)
  if (!grew) return ''
  const hit = CRASH_MARKERS.find((m) => grew.includes(m))
  return hit ? `服务端日志新增崩溃特征「${hit}」` : ''
}

async function main() {
  const args = parseArgs(process.argv)
  const skipped = []
  const routes = args.routes.length ? args.routes : collectStaticRoutes(APP_DIR, [], skipped)
  if (!routes.length) {
    console.error('[routes-smoke] 取不到任何路由(apps/web/app 下没有 page.tsx),未判定')
    process.exit(2)
  }
  const targets = args.limit > 0 ? routes.slice(0, args.limit) : routes
  if (routes.length !== targets.length) {
    console.log(`[routes-smoke] 共 ${routes.length} 条静态路由,本轮只测前 ${targets.length} 条(--limit)`)
  }

  const failures = []
  const results = []
  for (const route of targets) {
    const url = args.base.replace(/\/$/, '') + route
    const before = errlogSnapshot(args.errlog)
    let code = 0
    let note = ''
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), args.timeout)
    try {
      const res = await fetch(url, { signal: ac.signal, redirect: 'manual', headers: { 'user-agent': 'ihui-routes-smoke' } })
      code = res.status
      const body = await res.text()
      // 2xx 正常;3xx 是中间件重定向(未登录跳登录页等),也算页面可用;4xx/5xx 才算失败。
      if (res.status >= 200 && res.status < 400) {
        if (res.status < 300 && /<!--\$!-->/.test(body) && body.length < 8000) note = 'SSR 逃逸到骨架屏(响应体过短且含 Suspense 逃逸标记)'
      } else {
        note = `HTTP ${res.status}`
      }
    } catch (e) {
      note = `请求失败: ${e && e.message ? e.message : String(e)}`
    } finally {
      clearTimeout(timer)
    }
    const after = errlogSnapshot(args.errlog)
    const crash = crashFailure(before, after)
    if (!note && crash) note = crash
    results.push({ route, code, ok: !note, note })
    if (note) failures.push({ route, code, note })
    process.stdout.write(`${note ? '❌' : '✅'} ${route}${note ? '  ← ' + note : ''}\n`)
  }

  if (skipped.length) console.log(`[routes-smoke] 跳过动态路由 ${skipped.length} 条: ${skipped.slice(0, 6).join(', ')}${skipped.length > 6 ? ' …' : ''}`)

  const summary = { total: targets.length, passed: targets.length - failures.length, failed: failures.length, skippedDynamic: skipped.length, failures }
  if (args.json) console.log(JSON.stringify(summary, null, 2))
  else console.log(`[routes-smoke] 通过 ${summary.passed}/${summary.total},失败 ${summary.failed}`)
  process.exit(failures.length ? 1 : 0)
}

main().catch((e) => {
  console.error('[routes-smoke] 未判定:', e && e.stack ? e.stack : String(e))
  process.exit(2)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
