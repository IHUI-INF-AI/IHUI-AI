#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 构建 fast.aizhs.top 公开页首屏 CSS 合并包：
// 公开页已用 IHUI Public Sans 路由字体覆盖全局字体变量，原 Next 引入的纯 HarmonyOS Sans SC 切片 @font-face 文件
// （9aa1…css，约 11.7KB br）在公开页不会被任何元素命中，合并时剔除；其余关键 CSS 合并为单个渲染阻塞请求。
// 产物写到 deploy/win/public-edge/css-bundles/，由 ihui-local-edge.mjs 的 /__edge/css/* 路由下发。
// 若后续构建改动 CSS 链接表，边缘校验链接列表不一致会自动回退原 CSS 链接，不会破版。

import { brotliQ11, mapLimit, readActiveBuildInfo, stylesheetLinks } from './lib/edge-bundle-shared.mjs'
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
  statSync,
  openSync,
  readSync,
  closeSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
const startBuild = readActiveBuildInfo(REPO_ROOT)
const OUT_DIR = process.env.IHUI_EDGE_CSS_OUT_DIR || join(HERE, 'public-edge', 'css-bundles')
const BASE =
  process.env.IHUI_EDGE_BUILD_BASE ||
  (startBuild.port ? `http://127.0.0.1:${startBuild.port}` : 'http://127.0.0.1:8801')
const HOST = process.env.IHUI_EDGE_BUILD_HOST || 'fast.aizhs.top'
const cssKeepAliveAgent = new http.Agent({ keepAlive: true, maxSockets: 8, keepAliveMsecs: 10000 })
const BASE_ROUTES = [
  '/',
  '/en',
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
  '/models/pricing',
  '/models/pricing',
  '/models',
  '/docs',
  '/tools',
  '/use-cases',
  '/compare',
  '/enterprise',
  '/contact',
  '/tags',
  '/help',
  '/faq',
  '/dashboard',
  '/workspace',
  '/assets',
  '/settings',
  '/chat',
  '/apps',
  '/knowledge-base',
  '/workflows',
  '/agent-workbench',
  '/agent-canvas',
  '/login',
]

// 2026-12-22：CSS 合并包与 JS 合并包同口径覆盖全部已建路由（含 [id]/[slug] 动态模板，
// 边缘通过 JS 清单的 patternResolvers 把实际路径归一成模板键），登录后工作页与内容详情页同样只加载 1 个阻塞样式。
// 2026-12-31 极致提速：CSS 构建不再等 JS 清单写盘，直接复用同一批静态路由源文件（单一真相源），
// 从而可与 JS 预构建并行执行，切流闸再省约 5~6s。
function readRouteList(name) {
  try {
    const v = JSON.parse(readFileSync(join(HERE, name), 'utf8'))
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
const ROUTES = [
  ...new Set([
    ...BASE_ROUTES,
    ...readRouteList('edge-bundle-base-routes.json'),
    ...readRouteList('edge-bundle-app-routes.json'),
    ...readRouteList('edge-auth-app-routes.json'),
    ...readRouteList('edge-bundle-pattern-routes.json')
      .map((s) => s && s.key)
      .filter((k) => typeof k === 'string'),
  ]),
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

// 2026-12-21：与 JS 合并包构建器同口径，直接从活跃构建产物的 page_client-reference-manifest.js
// 读取 entryCSSFiles，不再逐条 HTTP 抓页面（切流后 /all 等重页偶发 10s+ 会拖慢整轮 CSS 重建，
// 导致边缘 20 多秒用不上 CSS 合并包）。每份 CSS 同样直接读磁盘。
function entryCssFilesOf(file) {
  // 2026-12-30 提速：与 JS 构建器同因同解——页面清单平均 787KB，entryCSSFiles 固定在文件尾部
  // （实测 744/744 全部落在最后 96KB 内）；只读尾部 96KB，读不到才回落整文件读取。
  let s = ''
  try {
    const st = statSync(file)
    const len = Math.min(st.size, 96 * 1024)
    if (len > 0) {
      const buf = Buffer.allocUnsafe(len)
      const fd = openSync(file, 'r')
      try {
        readSync(fd, buf, 0, len, st.size - len)
      } finally {
        closeSync(fd)
      }
      s = buf.toString('utf8')
    }
  } catch {
    s = ''
  }
  let idx = s.indexOf('"entryCSSFiles":')
  if (idx < 0) {
    try {
      s = readFileSync(file, 'utf8')
      idx = s.indexOf('"entryCSSFiles":')
    } catch {
      return null
    }
  }
  if (idx < 0) return null
  const start = s.indexOf('{', idx + 15)
  if (start < 0) return null
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < s.length; i++) {
    const c = s[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') {
      inStr = true
      continue
    }
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) return JSON.parse(s.slice(start, i + 1))
    }
  }
  return null
}

function buildOfflineCssResolver(buildDir) {
  if (
    !buildDir ||
    !existsSync(join(buildDir, 'app-path-routes-manifest.json'))
  )
    return null
  const appPaths = JSON.parse(readFileSync(join(buildDir, 'app-path-routes-manifest.json'), 'utf8'))
  if (!appPaths || typeof appPaths !== 'object') return null
  const entries = Object.entries(appPaths).filter(([k]) => k.endsWith('/page'))
  const exactPathKeys = new Map()
  for (const [k, v] of entries) {
    if (!exactPathKeys.has(v)) exactPathKeys.set(v, [])
    exactPathKeys.get(v).push(k)
  }
  const resolveKeys = (route) => {
    const exact = exactPathKeys.get(route)
    if (exact && exact.length) return exact
    const segs = String(route).split('/').filter(Boolean)
    const out = []
    for (const [k] of entries) {
      const ks = k
        .replace(/\/page$/, '')
        .split('/')
        .filter(Boolean)
        .filter((s) => !/^\(.+\)$/.test(s))
      let i = 0
      let j = 0
      let ok = true
      while (i < ks.length && j < segs.length) {
        const a = ks[i]
        const b = segs[j]
        if (/^\[\.\.\..+\]$/.test(a)) {
          i++
          j = segs.length
          break
        }
        if (/^\[.+\]$/.test(a) || a === b) {
          i++
          j++
          continue
        }
        ok = false
        break
      }
      if (ok && i === ks.length && j === segs.length) out.push(k)
    }
    return out
  }
  const cssCache = new Map()
  return (route) => {
    const keys = resolveKeys(route)
    if (!keys.length) return null
    for (const k of keys) {
      const dirKey = k.replace(/\/page$/, '')
      const f = join(buildDir, 'server', 'app', dirKey, 'page_client-reference-manifest.js')
      if (!existsSync(f)) continue
      let entry = cssCache.get(f)
      if (entry === undefined) {
        try {
          entry = entryCssFilesOf(f)
        } catch {
          entry = null
        }
        cssCache.set(f, entry)
      }
      if (!entry) continue
      const out = []
      for (const arr of Object.values(entry)) {
        if (!Array.isArray(arr)) continue
        for (const item of arr) {
          const p = item && item.path
          if (typeof p !== 'string' || !p.endsWith('.css')) continue
          const href = '/_next/' + p
          if (!out.includes(href)) out.push(href)
        }
      }
      if (out.length) return out
    }
    return null
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const client = null
  const manifestName = process.env.IHUI_EDGE_CSS_MANIFEST_NAME || 'manifest.json'
  const manifestPath = join(OUT_DIR, manifestName)
  const existing = existsSync(join(OUT_DIR, 'manifest.json'))
    ? JSON.parse(readFileSync(join(OUT_DIR, 'manifest.json'), 'utf8'))
    : { routes: {} }
  const linksByRoute = new Map()
  const builtRoutes = []
  const routeFetchHeaders = {
    cookie: 'locale=zh-CN',
    'accept-language': 'zh-CN,zh;q=0.9',
    'accept-encoding': 'br',
    accept: 'text/html,*/*;q=0.8',
  }
  let offlineResolve = null
  let offlineUsed = false
  if (startBuild.dir) {
    try {
      const resolver = buildOfflineCssResolver(startBuild.dir)
      if (!resolver) throw new Error('app-path-routes-manifest unavailable')
      // 抽 2 条公开页用真实 HTML 复核离线链接清单逐项一致；不一致则整轮回退旧的 HTTP 逐页扫描。
      for (const sample of ['/', '/pricing']) {
        const res = await request(client, sample, routeFetchHeaders)
        if (res.status !== 200) throw new Error(`verify sample ${sample} status ${res.status}`)
        const actual = stylesheetLinks(res.body.toString('utf8'))
        const off = resolver(sample) || []
        if (actual.length !== off.length || actual.some((u, i) => u !== off[i])) {
          throw new Error(`offline css mismatch at ${sample} (http ${actual.length} vs offline ${off.length})`)
        }
      }
      offlineResolve = resolver
      offlineUsed = true
    } catch (err) {
      console.log(`offline css extraction unavailable -> fallback HTTP scan: ${err.message}`)
      offlineResolve = null
      offlineUsed = false
    }
  }
  if (offlineUsed) {
    let skipped = 0
    for (const route of ROUTES) {
      const links = offlineResolve(route)
      if (!links || !links.length) {
        skipped++
        continue
      }
      linksByRoute.set(route, links)
      builtRoutes.push(route)
    }
    // 不在 app-path-routes-manifest 里的别名/重写路由（如 /news/story/[id] 实际复用 /news/[id] 页面）
    // 按 patterns 样例补抓一次原始 HTML，避免这类高频详情页退回 3 个阻塞 CSS。
    if (skipped > 0) {
      let sampleByKey = new Map()
      try {
        const specs = JSON.parse(readFileSync(join(HERE, 'edge-bundle-pattern-routes.json'), 'utf8'))
        sampleByKey = new Map(specs.map((s) => [s.key, s.sample]))
      } catch {}
      // 2026-12-31：回退样例请求并发 4 路，避免 5 条动态模板串行等 2~3s。
      const fallbackRoutes = ROUTES.filter((route) => !linksByRoute.has(route))
      const fallbackResults = await mapLimit(fallbackRoutes, 4, async (route) => {
        const sample = sampleByKey.get(route) || (!/[\[\]]/.test(route) ? route : null)
        if (!sample) {
          console.log(`SKIP ${route} (no page manifest in active build, edge falls back to raw upstream)`)
          return null
        }
        try {
          const res = await request(client, sample, routeFetchHeaders)
          if (res.status < 200 || res.status >= 300) {
            console.log(`SKIP ${route} (sample ${sample} status ${res.status})`)
            return null
          }
          const html = res.body.toString('utf8')
          let links = stylesheetLinks(html)
          if (!links.length && html.includes('/__edge/css/')) {
            const prev = existing.routes?.[route]
            if (prev?.links?.length) links = prev.links
          }
          if (!links.length) {
            console.log(`SKIP ${route} (sample ${sample} has no css links)`)
            return null
          }
          return { route, sample, links }
        } catch (err) {
          console.log(`SKIP ${route} (sample ${sample} failed: ${err.message})`)
          return null
        }
      })
      for (const item of fallbackResults) {
        if (!item) continue
        linksByRoute.set(item.route, item.links)
        builtRoutes.push(item.route)
        console.log(`FALLBACK ${item.route} sample=${item.sample} links=${item.links.length}`)
      }
    }
    console.log(`css links resolved offline count=${builtRoutes.length}/${ROUTES.length} skipped=${ROUTES.length - builtRoutes.length}`)
  } else {
    const routeResults = await mapLimit(ROUTES, 6, async (route) => {
      const res = await request(client, route, routeFetchHeaders)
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
  }
  const cssCache = new Map()
  async function cssBody(href) {
    if (cssCache.has(href)) return cssCache.get(href)
    let body = null
    if (offlineUsed && startBuild.dir && href.startsWith('/_next/')) {
      const f = join(startBuild.dir, href.slice('/_next/'.length))
      if (existsSync(f)) body = readFileSync(f)
    }
    if (!body) {
      const res = await request(client, href, {
        'accept-encoding': 'identity',
        accept: 'text/css,*/*;q=0.1',
      })
      if (res.status !== 200) throw new Error(`css ${href} status ${res.status}`)
      body = res.body
    }
    cssCache.set(href, body)
    return body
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
      const baseFile = join(OUT_DIR, name)
      if (existsSync(baseFile) && existsSync(baseFile + '.br') && existsSync(baseFile + '.gz')) {
        outputs.set(name, {
          reuse: true,
          rawLen: statSync(baseFile).size,
          brLen: statSync(baseFile + '.br').size,
          gzLen: statSync(baseFile + '.gz').size,
        })
      } else {
        const br = zlib.brotliCompressSync(raw, {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 9,
            [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
          },
        })
        const gz = zlib.gzipSync(raw, { level: 4 })
        outputs.set(name, {
          reuse: false,
          raw,
          br,
          gz,
          rawLen: raw.length,
          brLen: br.length,
          gzLen: gz.length,
        })
      }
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
  for (const [name, data] of outputs) {
    if (data.reuse) continue
    writeFileSync(join(OUT_DIR, name), data.raw)
    writeFileSync(join(OUT_DIR, name + '.br'), data.br)
    writeFileSync(join(OUT_DIR, name + '.gz'), data.gz)
  }
  // 构建期间若生产 Next 被并发重建/切蓝绿，拒绝把旧构建的 CSS 清单写出去。
  const endBuild = readActiveBuildInfo(REPO_ROOT)
  if (!startBuild.snapshot || !endBuild.snapshot || endBuild.snapshot !== startBuild.snapshot) {
    throw new Error(
      `active web build changed during css bundle build (${startBuild.snapshot || 'unknown'} -> ${endBuild.snapshot || 'unknown'}), refusing stale manifest`,
    )
  }
  const manifest = { version: 1, build: startBuild.snapshot, builtAt: new Date().toISOString(), routes: routeMeta }
  // R50：时间戳取实际写盘时刻，避免压缩/写文件期间活跃构建标记更新后清单被误判过期。
  manifest.builtAt = new Date().toISOString()
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 1))
  const keep = new Set(outputs.keys())
  for (const file of readdirSync(OUT_DIR)) {
    if (!/^manifest\.prebuild-(?:blue|green)\.json$/.test(file)) continue
    try {
      const pre = JSON.parse(readFileSync(join(OUT_DIR, file), 'utf8'))
      for (const r of Object.values(pre.routes || {})) if (r && r.bundle) keep.add(r.bundle)
    } catch {}
  }
  if (manifestName === 'manifest.json') {
    for (const file of readdirSync(OUT_DIR)) {
      if (!/^css-[0-9a-f]{12}\.css(?:\.br|\.gz)?$/.test(file)) continue
      const base = file.replace(/\.(?:br|gz)$/, '')
      if (!keep.has(base)) {
        try {
          unlinkSync(join(OUT_DIR, file))
        } catch {}
      }
    }
  }
  for (const [name, data] of outputs) {
    console.log(
      JSON.stringify({
        bundle: name,
        raw: data.rawLen,
        br: data.brLen,
        gz: data.gzLen,
        reuse: Boolean(data.reuse),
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
