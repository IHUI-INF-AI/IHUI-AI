#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 构建 fast.aizhs.top 公开页首屏 CSS 合并包：
// 公开页已用 IHUI Public Sans 路由字体覆盖全局字体变量，原 Next 引入的纯 HarmonyOS Sans SC 切片 @font-face 文件
// （9aa1…css，约 11.7KB br）在公开页不会被任何元素命中，合并时剔除；其余关键 CSS 合并为单个渲染阻塞请求。
// 产物写到 deploy/win/public-edge/css-bundles/，由 ihui-local-edge.mjs 的 /__edge/css/* 路由下发。
// 若后续构建改动 CSS 链接表，边缘校验链接列表不一致会自动回退原 CSS 链接，不会破版。

import { brotliQ11, stylesheetLinks } from './lib/edge-bundle-shared.mjs'
import http from 'node:http'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  unlinkSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
// 与 JS 合并包构建器同口径：优先直连当前活跃蓝绿端口（8851/8852），避开切流瞬间 8801 路由挂起。
function activeBuildBase() {
  try {
    const state = JSON.parse(readFileSync(join(REPO_ROOT, 'deploy', 'run', 'web-bluegreen.json'), 'utf8'))
    const color = state && (state.active === 'green' || state.active === 'blue') ? state.active : ''
    const port = color ? Number(state[color]) : 0
    if (port > 0) return `http://127.0.0.1:${port}`
  } catch {}
  return 'http://127.0.0.1:8801'
}
const OUT_DIR = process.env.IHUI_EDGE_CSS_OUT_DIR || join(HERE, 'public-edge', 'css-bundles')
const BASE = process.env.IHUI_EDGE_BUILD_BASE || activeBuildBase()
const HOST = process.env.IHUI_EDGE_BUILD_HOST || 'fast.aizhs.top'
const cssKeepAliveAgent = new http.Agent({ keepAlive: true, maxSockets: 8, keepAliveMsecs: 10000 })
const ROUTES = [
  '/',
  '/pricing',
  '/plugins',
  '/agents',
  '/artifacts',
  '/community',
  '/about',
  '/self-media/automation',
  '/company',
  '/news',
  '/ecosystem',
  '/all',
  '/vip/enterprise',
  '/vip',
  '/vip/details',
  '/vip/license',
  '/vip/referral',
  '/vip/refund',
  '/agreement',
  '/agreement/user-agreement',
  '/agreement/privacy-policy',
  '/models-pricing',
  '/login',
]

function requestOnce(_client, path, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(BASE)
    const h = { host: HOST, ...headers }
    delete h[':method']
    delete h[':path']
    const req = http.request(
      { host: u.hostname, port: Number(u.port || 80), method: 'GET', path, headers: h, agent: cssKeepAliveAgent },
      (res) => {
        const chunks = []
        res.on('data', (d) => chunks.push(d))
        res.on('end', () => {
          let buf = Buffer.concat(chunks)
          try {
            if (res.headers['content-encoding'] === 'br') buf = zlib.brotliDecompressSync(buf)
            else if (res.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf)
          } catch (err) {
            reject(new Error('decompress ' + path + ': ' + err.message))
            return
          }
          resolve({ status: res.statusCode, headers: res.headers, body: buf })
        })
      },
    )
    req.setTimeout(12000, () => req.destroy(new Error('timeout ' + path)))
    req.on('error', reject)
    req.end()
  })
}

// 部署切流瞬间上游偶发单路由超时/连接重置：逐路由重试，避免整轮 CSS 合并包重建白跑并长时间占锁。
async function request(client, path, headers) {
  let lastErr
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await requestOnce(client, path, headers)
    } catch (err) {
      lastErr = err
      if (attempt < 2) await new Promise((r) => setTimeout(r, 600 * attempt))
    }
  }
  throw lastErr
}

// 仅当文件全部内容都是 font-family:"HarmonyOS Sans SC"（不含 UI/Home 等变体）的 @font-face 时才可安全剔除。
function isLegacyFontOnlyCss(css) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\{[^}]*\}/g, '').trim()
  if (stripped) return false
  const families = [...css.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1].trim().replace(/^["']|["']$/g, ''))
  return families.length > 0 && families.every((f) => f === 'HarmonyOS Sans SC')
}

/**
 * 公开页字体已由 IHUI Public Sans 覆盖全局 --font-sans / --font-sans-sc；
 * 构建产物里混入的纯 HarmonyOS Sans SC / HarmonyOS Sans SC UI @font-face 不会被任何公开页正文命中
 * （UI 变体只遗留在 EDIX 品牌字体的兜底栈里，EDIX 自带字体正常加载时不会回退），逐条剔除再省约 3.5KB Brotli；
 * EDIX / Lexend / Public Sans Full 等其他字体族保持原样。
 */
function stripLegacyFontFaces(css) {
  return css.replace(/@font-face\s*\{[^}]*\}/g, (rule) => {
    const m = /font-family:\s*([^;]+);/.exec(rule)
    if (!m) return rule
    const family = m[1].trim().replace(/^["']|["']$/g, '')
    return family === 'HarmonyOS Sans SC' || family === 'HarmonyOS Sans SC UI' ? '' : rule
  })
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await fn(items[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const client = null
  const manifestPath = join(OUT_DIR, 'manifest.json')
  const existing = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, 'utf8'))
    : { routes: {} }
  const linksByRoute = new Map()
  const builtRoutes = []
  const routeResults = await mapLimit(ROUTES, 6, async (route) => {
    const res = await request(client, route, {
      cookie: 'locale=zh-CN',
      'accept-language': 'zh-CN,zh;q=0.9',
      'accept-encoding': 'br',
      accept: 'text/html,*/*;q=0.8',
    })
    if (res.status === 404) {
      console.log(`SKIP ${route} (404, edge falls back to raw upstream)`)
      return null
    }
    if (res.status >= 300 && res.status < 400) {
      console.log(`SKIP ${route} (${res.status} redirect, edge falls back to raw upstream)`)
      return null
    }
    if (res.status !== 200) throw new Error(`route ${route} status ${res.status}`)
    const html = res.body.toString('utf8')
    let links = stylesheetLinks(html)
    // 边缘已把原 CSS 链接改写为合并包后，线上 HTML 不再含原始 /_next/static/css 链接；
    // 重跑构建时沿用现有 manifest 的链接清单，保持产物幂等。
    if (!links.length && html.includes('/__edge/css/')) {
      const prev = existing.routes?.[route]
      if (prev?.links?.length) links = prev.links
    }
    if (!links.length) throw new Error(`route ${route}: no css links`)
    return { route, links }
  })
  for (const item of routeResults) {
    if (!item) continue
    linksByRoute.set(item.route, item.links)
    builtRoutes.push(item.route)
  }
  const cssCache = new Map()
  async function cssBody(href) {
    if (cssCache.has(href)) return cssCache.get(href)
    const res = await request(client, href, {
      'accept-encoding': 'identity',
      accept: 'text/css,*/*;q=0.1',
    })
    if (res.status !== 200) throw new Error(`css ${href} status ${res.status}`)
    cssCache.set(href, res.body)
    return res.body
  }
  const hrefs = [...new Set([...linksByRoute.values()].flat())].filter((h) => !cssCache.has(h))
  await mapLimit(hrefs, 6, cssBody)

  const outputs = new Map()
  const bundleByKey = new Map()
  function bundleFor(links) {
    const skipped = links.filter((h) => isLegacyFontOnlyCss(cssCache.get(h).toString('utf8')))
    const kept = links.filter((h) => !skipped.includes(h))
    if (!kept.length) throw new Error('no css kept')
    const key = kept.join('|')
    if (bundleByKey.has(key)) return { bundle: bundleByKey.get(key), skipped }
    const parts = []
    for (const h of kept) {
      parts.push(Buffer.from(stripLegacyFontFaces(cssCache.get(h).toString('utf8')), 'utf8'))
      parts.push(Buffer.from('\n'))
    }
    const raw = Buffer.concat(parts)
    const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12)
    const name = `css-${hash}.css`
    if (!outputs.has(name)) {
      outputs.set(name, { raw, br: brotliQ11(raw), gz: zlib.gzipSync(raw, { level: 9 }) })
    }
    bundleByKey.set(key, name)
    return { bundle: name, skipped }
  }

  const routeMeta = {}
  for (const route of builtRoutes) {
    const links = linksByRoute.get(route)
    const { bundle, skipped } = bundleFor(links)
    routeMeta[route] = { links, skipped, bundle }
  }
  const manifest = { version: 1, builtAt: new Date().toISOString(), routes: routeMeta }
  for (const [name, data] of outputs) {
    writeFileSync(join(OUT_DIR, name), data.raw)
    writeFileSync(join(OUT_DIR, name + '.br'), data.br)
    writeFileSync(join(OUT_DIR, name + '.gz'), data.gz)
  }
  // R50：时间戳取实际写盘时刻，避免压缩/写文件期间活跃构建标记更新后清单被误判过期。
  manifest.builtAt = new Date().toISOString()
  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1))
  for (const file of readdirSync(OUT_DIR)) {
    if (!/^css-[0-9a-f]{12}\.css(?:\.br|\.gz)?$/.test(file)) continue
    const base = file.replace(/\.(?:br|gz)$/, '')
    if (!outputs.has(base)) {
      try {
        unlinkSync(join(OUT_DIR, file))
      } catch {}
    }
  }
  for (const [name, data] of outputs) {
    console.log(
      JSON.stringify({
        bundle: name,
        raw: data.raw.length,
        br: data.br.length,
        gz: data.gz.length,
      }),
    )
  }
  for (const [route, m] of Object.entries(routeMeta)) {
    console.log(
      `ROUTE ${route.padEnd(28)} links=${m.links.length} skipped=${m.skipped.length} bundle=${m.bundle}`,
    )
  }
}

main()
  .then(() => { try { cssKeepAliveAgent.destroy() } catch {} })
  .catch((err) => {
    try { cssKeepAliveAgent.destroy() } catch {}
    console.error(err)
    process.exit(1)
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
