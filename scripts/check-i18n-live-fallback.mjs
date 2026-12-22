#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * check-i18n-live-fallback.mjs — 运行期页面「文案暂不可用」兜底巡检(2026-12-22 立)。
 *
 * 静态预检(check-i18n-production-preflight.mjs)在构建前挡住缺键/缺命名空间/缺占位符参数;
 * 本脚本在部署切流后直接抓取真实页面 HTML,去掉 <script>/<style>/注释后检查可见文本里
 * 是否仍出现五语兜底文案(common.textUnavailable,单一来源取自语言包,不手写第二份词表)。
 * 由 deploy/win/verify-deploy-facts.ps1 以 i18n_fallback 断言接入部署验收;也可单独执行:
 *
 *   node scripts/check-i18n-live-fallback.mjs --base http://127.0.0.1:8801
 *   node scripts/check-i18n-live-fallback.mjs --base https://www.aizhs.top --json
 *   node scripts/check-i18n-live-fallback.mjs --self-test
 *
 * 退出码:0 全量受检路由无兜底 / 1 至少一页可见兜底文案 / 2 未判定(路由清单缺失、参数非法、
 *         请求失败或零页面真正检查)。未判定绝不记绿。
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
const HARD_FALLBACK = '文案暂不可用'
const EXTRA_ROUTES = [
  '/',
  '/news',
  '/community',
  '/about',
  '/feature-center/agents',
  '/feature-center/apis',
  '/sso/auth',
  '/ranking',
  '/business-card/edit',
]
export const DEFAULT_BASE_URL = 'http://127.0.0.1:8801'
const DEFAULT_CONCURRENCY = 24
const DEFAULT_TIMEOUT_MS = 15000
const MAX_FAILED = 25

/** 读取五语兜底文案(单一真相源:packages/i18n/messages/shared/*.json 的 common.textUnavailable) */
export function loadFallbackNeedles(root = ROOT) {
  const needles = new Set([HARD_FALLBACK])
  const missing = []
  const sharedDir = path.join(root, 'packages', 'i18n', 'messages', 'shared')
  for (const locale of LOCALES) {
    const file = path.join(sharedDir, `${locale}.json`)
    if (!existsSync(file)) {
      missing.push(locale)
      continue
    }
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      const text = parsed?.common?.textUnavailable
      if (typeof text === 'string' && text.trim()) needles.add(text.trim())
      else missing.push(`${locale}:common.textUnavailable`)
    } catch {
      missing.push(`${locale}:unreadable`)
    }
  }
  return { needles: [...needles], missing }
}

/** 收集静态路由清单:route-ns-map 去掉通配路由,再补上首页/社区等关键入口 */
export function collectRoutes(root = ROOT) {
  const mapPath = path.join(root, 'apps', 'web', 'src', 'i18n', 'route-ns-map.json')
  if (!existsSync(mapPath)) return { routes: [], error: `缺少路由词库映射 ${mapPath}` }
  let map
  try {
    map = JSON.parse(readFileSync(mapPath, 'utf8'))
  } catch (error) {
    return { routes: [], error: `路由词库映射无法解析:${error?.message || error}` }
  }
  if (!map || typeof map !== 'object' || Array.isArray(map)) {
    return { routes: [], error: '路由词库映射结构不符合预期' }
  }
  const routes = []
  const seen = new Set()
  const add = (route) => {
    if (typeof route !== 'string' || !route.startsWith('/') || route.includes('*')) return
    if (seen.has(route)) return
    seen.add(route)
    routes.push(route)
  }
  for (const route of Object.keys(map)) add(route)
  for (const route of EXTRA_ROUTES) add(route)
  return { routes, error: null }
}

/** 去掉脚本/样式/注释,只留下页面真实可见文本 */
export function stripNonVisible(html) {
  return String(html ?? '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
}

/** 返回页面可见文本中命中的兜底文案 */
export function findVisibleFallback(html, needles) {
  const visible = stripNonVisible(html)
  return needles.filter((needle) => needle && visible.includes(needle))
}

function parseArgs(argv) {
  const opts = {
    base: DEFAULT_BASE_URL,
    json: false,
    concurrency: DEFAULT_CONCURRENCY,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    root: ROOT,
  }
  const takeValue = (name, inline, index) => {
    if (inline !== undefined) return { value: inline, next: index }
    const next = argv[index + 1]
    if (next === undefined || next.startsWith('--')) return { value: null, next: index }
    return { value: next, next: index + 1 }
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--json') {
      opts.json = true
      continue
    }
    if (arg === '--base' || arg.startsWith('--base=')) {
      const inline = arg.startsWith('--base=') ? arg.slice('--base='.length) : undefined
      const { value, next } = takeValue('--base', inline, i)
      if (!value) return { error: '--base 需要一个 URL' }
      opts.base = value
      i = next
      continue
    }
    if (arg === '--concurrency' || arg.startsWith('--concurrency=')) {
      const inline = arg.startsWith('--concurrency=') ? arg.slice('--concurrency='.length) : undefined
      const { value, next } = takeValue('--concurrency', inline, i)
      const n = Number(value)
      if (!Number.isInteger(n) || n < 1 || n > 64) return { error: '--concurrency 需要 1-64 的整数' }
      opts.concurrency = n
      i = next
      continue
    }
    if (arg === '--timeout-ms' || arg.startsWith('--timeout-ms=')) {
      const inline = arg.startsWith('--timeout-ms=') ? arg.slice('--timeout-ms='.length) : undefined
      const { value, next } = takeValue('--timeout-ms', inline, i)
      const n = Number(value)
      if (!Number.isInteger(n) || n < 1000 || n > 60000) {
        return { error: '--timeout-ms 需要 1000-60000 的整数' }
      }
      opts.timeoutMs = n
      i = next
      continue
    }
    if (arg === '--root' || arg.startsWith('--root=')) {
      const inline = arg.startsWith('--root=') ? arg.slice('--root='.length) : undefined
      const { value, next } = takeValue('--root', inline, i)
      if (!value) return { error: '--root 需要一个目录' }
      opts.root = path.resolve(value)
      i = next
      continue
    }
    return { error: `未识别的参数:${arg}` }
  }
  try {
    const parsed = new URL(opts.base)
    if (!['http:', 'https:'].includes(parsed.protocol)) return { error: '--base 必须是 http(s) URL' }
    opts.base = opts.base.replace(/\/+$/, '')
  } catch {
    return { error: `--base 不是合法 URL:${opts.base}` }
  }
  return { opts }
}

async function crawl({ base, routes, needles, concurrency, timeoutMs }) {
  const queue = [...routes]
  const bad = []
  const failed = []
  let checked = 0
  let skipped = 0
  let active = 0

  async function worker() {
    while (queue.length && failed.length < MAX_FAILED) {
      const route = queue.shift()
      active += 1
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await fetch(`${base}${route}`, {
          signal: controller.signal,
          redirect: 'follow',
          headers: { 'user-agent': 'IHUI-i18n-fallback-check/1.0' },
        })
        if (res.status >= 500) {
          failed.push({ route, status: res.status })
          continue
        }
        if (res.status !== 200) {
          skipped += 1
          continue
        }
        const html = await res.text()
        checked += 1
        const hits = findVisibleFallback(html, needles)
        if (hits.length) bad.push({ route, hits })
      } catch (error) {
        failed.push({ route, error: String(error?.message || error) })
      } finally {
        clearTimeout(timer)
        active -= 1
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, routes.length)) }, worker))
  return {
    base,
    total: routes.length,
    checked,
    skipped,
    active,
    aborted: queue.length > 0,
    bad,
    failed: failed.slice(0, 20),
    failedCount: failed.length,
  }
}

function selfTest() {
  const dirty = '<html><script>window.x="文案暂不可用"</script><style>.a{}</style><!-- 文案暂不可用 --><body>正常内容</body></html>'
  const visible = '<html><body><div>文案暂不可用</div></body></html>'
  const { needles, missing } = loadFallbackNeedles(ROOT)
  const { routes, error } = collectRoutes(ROOT)
  const checks = [
    ['脚本/样式/注释里的兜底文案不算可见兜底', findVisibleFallback(dirty, needles).length === 0],
    ['正文可见兜底文案能被检出', findVisibleFallback(visible, ['文案暂不可用']).length === 1],
    ['五语兜底词条读取完整', missing.length === 0 && needles.length >= 5],
    ['路由清单非空且不含通配路由', !error && routes.length > 0 && routes.every((r) => !r.includes('*'))],
  ]
  for (const [name, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${name}`)
  process.exit(checks.every(([, ok]) => ok) ? 0 : 1)
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const parsed = parseArgs(argv)
  if (parsed.error) {
    console.error(`❌ 未判定:${parsed.error}`)
    process.exit(2)
  }
  const { opts } = parsed
  const { needles, missing } = loadFallbackNeedles(opts.root)
  if (missing.length) {
    console.error(`❌ 未判定:兜底词条缺失(${missing.join(', ')})`)
    process.exit(2)
  }
  const { routes, error } = collectRoutes(opts.root)
  if (error || routes.length === 0) {
    console.error(`❌ 未判定:${error || '路由清单为空'}`)
    process.exit(2)
  }
  const startedAt = Date.now()
  const result = await crawl({
    base: opts.base,
    routes,
    needles,
    concurrency: opts.concurrency,
    timeoutMs: opts.timeoutMs,
  })
  result.elapsedSec = Number(((Date.now() - startedAt) / 1000).toFixed(1))
  if (opts.json) {
    console.log(JSON.stringify(result))
  } else {
    console.log(
      `i18n 运行期兜底巡检 base=${result.base} 路由=${result.total} 已检=${result.checked} 跳过=${result.skipped} 失败=${result.failedCount} 命中=${result.bad.length} 耗时=${result.elapsedSec}s`,
    )
    for (const item of result.bad.slice(0, 20)) console.log(`  BAD ${item.route} :: ${item.hits.join(' / ')}`)
    for (const item of result.failed) console.log(`  WARN ${item.route} :: ${item.status || item.error}`)
  }
  if (result.bad.length > 0) process.exit(1)
  if (result.failedCount > 0 || result.checked === 0 || result.aborted) process.exit(2)
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) main()