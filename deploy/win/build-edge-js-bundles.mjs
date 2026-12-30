#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 构建 fast.aizhs.top 公开页首屏 JS 合并包：把所有页面共用的 79 个 chunk 合并成一个 core 包，
// 每页独有的少量 chunk 合并成该页的 route 包，整包 Brotli q11 比逐文件压缩再省约 140KB，
// 同时把每页约 90 个脚本请求压到 2 个，且 core 包跨页共享浏览器缓存。
// 产物写到 deploy/win/public-edge/js-bundles/，由 ihui-local-edge.mjs 的 /__edge/js/* 路由下发。

import { brotliQ11, mapLimit, readActiveBuildInfo } from './lib/edge-bundle-shared.mjs'
import http from 'node:http'
import zlib from 'node:zlib'
import vm from 'node:vm'
import crypto from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  appendFileSync,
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
import { cpus } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
const BUILD_LOG =
  process.env.IHUI_EDGE_BUILD_LOG || join(REPO_ROOT, 'logs', 'edge-bundle-build.log')
const BUILD_STARTED_AT = Date.now()
function mark(msg) {
  const line = `${new Date().toISOString()} +${Date.now() - BUILD_STARTED_AT}ms ${msg}`
  console.log(line)
  try {
    appendFileSync(BUILD_LOG, line + '\n', 'utf8')
  } catch {}
}
const OUT_DIR = process.env.IHUI_EDGE_JS_OUT_DIR || join(HERE, 'public-edge', 'js-bundles')
const BASE = process.env.IHUI_EDGE_BUILD_BASE || 'http://127.0.0.1:8801'
const HOST = process.env.IHUI_EDGE_BUILD_HOST || 'fast.aizhs.top'
const BASE_ROUTES = [
  '/',
  '/en',
  '/pricing',
  '/plugins',
  '/agents',
  '/artifacts',
  '/community',
  '/about',
  '/company',
  '/news',
  '/all',
  '/vip/enterprise',
  '/vip',
  '/vip/details',
  '/vip/license',
  '/vip/referral',
  '/vip/refund',
  '/agreement/user-agreement',
  '/agreement/privacy-policy',
  '/models/pricing',
  '/login',
  // 2026-12-19：登录后应用页同样并入单包清单（边缘对这类动态 SSR 页逐请求改写脚本标签，不走缓存）。
  // 实测这 13 条路由的初始脚本都完整包含公开页 85 个公共核心 chunk，不改变公开页 head/tail 包。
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
  // 2026-12-19 第三轮：再并入高频登录后工作页（匿名直出 200 且脚本齐全的 17 条）。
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
  // 2026-12-19 第四轮：再并入 32 条常用功能页 + /agent-canvas（实测匿名直出 200 且脚本齐全）。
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
  '/learn/me',
  '/exam',
  '/comments',
  '/following',
  '/ranking',
  '/playground',
  '/agent-canvas',
]
// 2026-12-19 第五轮：站内其余静态页面（匿名实测 200 且初始脚本齐全的 327 条）统一由清单文件维护。
const EXTRA_ROUTE_FILE = join(HERE, 'edge-bundle-app-routes.json')
const EXTRA_ROUTES = existsSync(EXTRA_ROUTE_FILE)
  ? JSON.parse(readFileSync(EXTRA_ROUTE_FILE, 'utf8'))
  : []
// 2026-12-24：登录后才可访问的后台/教务外壳页（226 条）也做首屏合并包，但必须排除在核心包交集之外，
// 避免个别管理页缺某核心分片时拖瘦全站公开页核心包；这些页面由边缘在验签通过后单独缓存，匿名请求绝不命中。
const AUTH_ROUTE_FILE = join(HERE, 'edge-auth-app-routes.json')
const AUTH_ROUTES = existsSync(AUTH_ROUTE_FILE)
  ? JSON.parse(readFileSync(AUTH_ROUTE_FILE, 'utf8'))
  : []
const AUTH_ROUTE_SET = new Set(AUTH_ROUTES)
const ROUTES = Array.from(new Set([...BASE_ROUTES, ...EXTRA_ROUTES, ...AUTH_ROUTES]))
// 2026-12-19 第八轮：动态详情模板（/news/[id]、/tags/[slug]、/help/[slug] 等）用真实样例页
// 生成同一份 head/tail/extra 单包，边缘按正则匹配具体地址下发，覆盖无穷多详情页。
const PATTERN_ROUTE_FILE = join(HERE, 'edge-bundle-pattern-routes.json')
const PATTERN_SPECS = existsSync(PATTERN_ROUTE_FILE)
  ? JSON.parse(readFileSync(PATTERN_ROUTE_FILE, 'utf8'))
  : []
// 2026-12-19：构建器同时支持 Turbopack 与 webpack 两种运行时。生产 Next 目前在 Turbopack
// 构建不可用时回退 webpack（chunk 为 webpackChunk_N_E JSONP 注册、运行时文件叫 webpack-<hash>.js，
// 且运行时天然排在 HTML 脚本序最后）。旧版只认 /turbopack-*.js 运行时，遇到 webpack 构建直接
// throw「runtime chunk not found in core」，导致公开页单包停更 9 小时、退回 89 个独立脚本请求。
const TURBO_RUNTIME_RE = /\/turbopack-[^/]+\.js$/
const WEBPACK_RUNTIME_RE = /\/webpack-[0-9a-f]+\.js$/

const httpKeepAliveAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 32,
  keepAliveMsecs: 10000,
})
const ROUTE_FETCH_CONCURRENCY = Math.max(
  1,
  Number(process.env.IHUI_EDGE_BUNDLE_FETCH_CONCURRENCY || 8) || 8,
)

// 默认走上游路由 8801；离线路径已识别活跃配色后改为直连该色端口（8851/8852），
// 避开蓝绿切流瞬间 8801 路由连接挂起造成的 45s×N 超时。
let buildBase = BASE
function requestOnce(_client, path, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(buildBase)
    const h = { host: HOST, ...headers }
    delete h[':method']
    delete h[':path']
    const req = http.request(
      {
        host: u.hostname,
        port: Number(u.port || 80),
        method: 'GET',
        path,
        headers: h,
        agent: httpKeepAliveAgent,
      },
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
    req.setTimeout(20000, () => req.destroy(new Error('timeout ' + path)))
    req.on('error', reject)
    req.end()
  })
}

// 构建器要顺序扫描数百条路由两遍，偶发单条连接重置/超时不应让整轮重建作废；GET 幂等，失败短暂退避后重试。
async function request(client, path, headers) {
  let lastErr
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await requestOnce(client, path, headers)
    } catch (err) {
      lastErr = err
      if (attempt < 1) await new Promise((r) => setTimeout(r, 500))
    }
  }
  throw lastErr
}

function externalChunkScripts(html) {
  const urls = []
  const re = /<script\b([^>]*)><\/script>/gi
  let m
  while ((m = re.exec(html))) {
    const attrs = m[1] || ''
    if (/\bnoModule\b/i.test(attrs)) continue
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1]
    if (!src) continue
    if (src.startsWith('/__edge/js/')) continue
    if (/^\/_next\/static\/chunks\/.+\.js$/.test(src)) urls.push(src)
  }
  return urls
}

function patchTurbopackRuntime(src) {
  // R40：核心 chunk 合并进 head/tail 后，运行时的 chunk 加载 Promise 已由注册桩 resolve；
  // 但原运行时只看 loadingStarted、不看 resolved，导致已合并 chunk 仍需查 DOM 占位脚本，
  // 而 <script type="text/plain" src> 仍会被浏览器真实请求（每页 50+ 个 411B 桩请求，
  // 在公网单请求可拖到数秒并占满连接）。这里让 resolved chunk 直接短路返回已就绪 Promise，
  // 配合 makeCoreStubRegistrar 去掉 DOM 占位脚本，彻底不再发无意义的桩请求。
  const s = src.toString('utf8')
  const needle = 'function G(e,t){let r=J(t);if(r.loadingStarted)return r.promise;'
  const replacement =
    'function G(e,t){let r=J(t);if(r.resolved)return r.promise;if(r.loadingStarted)return r.promise;'
  if (!s.includes(needle)) {
    throw new Error('Turbopack 运行时锚点未命中，拒绝生成会重复拉取已合并 chunk 的边包')
  }
  return Buffer.from(s.replace(needle, replacement), 'utf8')
}

function wrapChunk(src, url) {
  const out =
    !WEBPACK_RUNTIME_RE.test(url || '') && TURBO_RUNTIME_RE.test(url || '')
      ? patchTurbopackRuntime(src)
      : src
  // 每个 chunk 顶部都有 "use strict"；拼在一起时各自包进函数，既保住严格模式，
  // 又避免不同 chunk 的顶层词法声明互相冲突；.call(self) 保持顶层 this 指向全局。
  return Buffer.concat([Buffer.from(';(function(){\n'), out, Buffer.from('\n}).call(self);\n')])
}

function evalChunkModules(buf, url) {
  const captured = []
  const ctx = {
    self: null,
    globalThis: null,
    console,
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    setTimeout: () => 0,
    clearTimeout: () => {},
    queueMicrotask: () => {},
    performance: { now: () => 0 },
    AbortController,
    crypto: { getRandomValues: (a) => a },
  }
  ctx.self = ctx
  ctx.globalThis = ctx
  ctx.TURBOPACK = captured
  vm.createContext(ctx)
  try {
    vm.runInContext(buf.toString('utf8'), ctx, { timeout: 3000 })
  } catch {
    // turbopack 运行时 chunk 顶层会直接调用运行时 API，不推进模块工厂；其余 chunk 求值失败时整次放弃拆分兜底。
    if (captured.length === 0 && /\/turbopack-[^/]+\.js$/.test(url)) return new Map()
    return null
  }
  const modules = new Map()
  for (const entry of captured) {
    if (!Array.isArray(entry)) continue
    for (let i = 1; i < entry.length; i += 2) {
      const id = entry[i]
      const fn = entry[i + 1]
      if (typeof id !== 'number' || typeof fn !== 'function') continue
      const src = fn.toString()
      const deps = new Set()
      for (const m of src.matchAll(/\.r\((\d{3,9})\)/g)) deps.add(Number(m[1]))
      for (const m of src.matchAll(/\.i\((\d{3,9})\)/g)) deps.add(Number(m[1]))
      modules.set(id, [...deps])
    }
  }
  return modules
}

function autoDeferCoreChunks(builtRoutes, htmlByRoute, scriptsByRoute, core, coreSet, chunkCache) {
  const allMods = new Map()
  const modsByChunk = new Map()
  const allUrls = new Set([
    ...core,
    ...builtRoutes.flatMap((r) => [...scriptsByRoute.get(r)].filter((u) => !coreSet.has(u))),
  ])
  for (const url of allUrls) {
    const raw = chunkCache.get(url)
    if (!raw) return { deferred: [], reason: `missing raw ${url}` }
    const mods = evalChunkModules(raw, url)
    if (!mods) return { deferred: [], reason: `eval failed ${url}` }
    modsByChunk.set(url, [...mods.keys()])
    for (const [id, deps] of mods) allMods.set(id, deps)
  }
  const seen = new Set()
  const addClosure = (starts) => {
    const stack = []
    for (const id of starts) {
      if (!seen.has(id) && allMods.has(id)) {
        seen.add(id)
        stack.push(id)
      }
    }
    while (stack.length) {
      const id = stack.pop()
      for (const dep of allMods.get(id) || []) {
        if (!seen.has(dep) && allMods.has(dep)) {
          seen.add(dep)
          stack.push(dep)
        }
      }
    }
  }
  for (const route of builtRoutes) {
    const html = htmlByRoute.get(route) || ''
    const starts = new Set()
    for (const m of html.matchAll(/"runtimeModuleIds":\[([^\]]*)\]/g)) {
      for (const n of m[1].matchAll(/\d{4,8}/g)) starts.add(Number(n[0]))
    }
    for (const m of html.matchAll(/I\[(\d{4,8}),/g)) starts.add(Number(m[1]))
    addClosure(starts)
  }
  const deferred = []
  const info = []
  for (const url of core) {
    const ids = modsByChunk.get(url) || []
    if (!ids.length) continue
    if (ids.every((id) => !seen.has(id))) {
      deferred.push(url)
      info.push({ url, bytes: chunkCache.get(url).length, modules: ids.length })
    }
  }
  return { deferred, info, reason: 'ok', seenModules: seen.size, allModules: allMods.size }
}

function makeIdleScheduler(idleName) {
  const code = `\n;(function(){if(typeof document==="undefined")return;var done=false;function load(){if(done)return;done=true;var s=document.createElement("script");s.src="/__edge/js/${idleName}";s.async=true;s.fetchPriority="low";(document.head||document.documentElement).appendChild(s)}function schedule(){if(typeof requestIdleCallback==="function")requestIdleCallback(load,{timeout:2500});else setTimeout(load,500)}if(document.readyState==="complete")setTimeout(schedule,0);else if(document.readyState==="interactive")schedule();else document.addEventListener("DOMContentLoaded",schedule,{once:true})})();\n`
  return Buffer.from(code)
}

function makeCoreStubRegistrar(urls) {
  const list = urls.map((u) => '/__edge/chunks/' + u.replace(/^\/_next\//, ''))
  // R40：只向运行时登记并 resolve 已合并 chunk 的加载 Promise，不再插入 DOM <script> 占位：
  // 占位标签即使 type="text/plain" 也会被浏览器真实发起网络请求，公网每次首屏会多出
  // 50+ 个桩请求并长时间占用连接。运行时已改为 resolved 短路（见 patchTurbopackRuntime）。
  const code =
    ';(function(){var T=globalThis.TURBOPACK;if(!T){T=globalThis.TURBOPACK=[]}if(typeof T.push!=="function"||typeof document==="undefined")return;' +
    'var U=' +
    JSON.stringify(list) +
    ';' +
    'for(var i=0;i<U.length;i++){(function(u){' +
    'T.push([{getAttribute:function(n){return n==="src"?u:null}},{otherChunks:[],runtimeModuleIds:[]}])' +
    '})(U[i])}})();\n'
  return Buffer.from(code, 'utf8')
}

// 2026-12-21（重建提速根治）：直接从活跃构建产物里读取每条路由的首屏脚本清单，不再逐条 HTTP 抓 370+ 页面。
// Next 每个 page_client-reference-manifest.js 末尾的 entryJSFiles 就是该页所有入口 chunk 的集合，
// 与匿名访问 HTML 里的 <script src="/_next/static/chunks/*.js"> 集合逐项一致（构建时抽 4 条路由实测校验），
// 读取只需定位末尾字段做 JSON 解析，不做整份 JS 求值，435 条路由约 1 秒内完成。
function entryJsFilesOf(file) {
  // 2026-12-30 提速：page_client-reference-manifest.js 平均 787KB（全量 744 份约 572MB），
  // 而 entryJSFiles 字段固定在文件最末尾（实测全量 744/744 都落在最后 96KB 内，对象最大 17KB）。
  // 旧实现每路由整文件读 0.8MB + 全文 indexOf，切流前预构建仅离线解析就耗 9.7s；
  // 这里只读尾部 96KB，读不到再回落整文件，结果等价。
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
  let idx = s.indexOf('"entryJSFiles":')
  if (idx < 0) {
    try {
      s = readFileSync(file, 'utf8')
      idx = s.indexOf('"entryJSFiles":')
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

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const manifestName = process.env.IHUI_EDGE_MANIFEST_NAME || 'manifest.json'
  const manifestPath = join(OUT_DIR, manifestName)
  // 2026-12-21：记录本轮扫描开始时的活跃构建（配色+构建 SHA）。收尾时直接比对它变化，拒绝写出给旧构建的清单。
  const startBuild = readActiveBuildInfo(REPO_ROOT)
  const startBuildSnapshot = startBuild.snapshot
  if (startBuild.port) buildBase = `http://127.0.0.1:${startBuild.port}`
  mark(`start build snapshot=${startBuildSnapshot || 'unknown'} base=${buildBase}`)
  // 第四轮：产物名是内容哈希，同名即同内容；已压好的旧 bundle 直接复用，只压本轮新增包，
  // 否则每次扩路由都要把全部 bundle 重新 q11，构建时间从半分钟涨到近十分钟。
  const prevFiles = new Set(readdirSync(OUT_DIR))
  const htmlByRoute = new Map()
  const scriptsByRoute = new Map()
  const builtRoutes = []
  const routeFetchHeaders = {
    cookie: 'locale=zh-CN',
    'accept-language': 'zh-CN,zh;q=0.9',
    'accept-encoding': 'br',
    accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
  }
  let resolveOfflineScripts = null
  let offlineUsed = false
  if (
    startBuild.dir &&
    existsSync(join(startBuild.dir, 'app-path-routes-manifest.json')) &&
    existsSync(join(startBuild.dir, 'build-manifest.json'))
  ) {
    try {
      const appPaths = JSON.parse(
        readFileSync(join(startBuild.dir, 'app-path-routes-manifest.json'), 'utf8'),
      )
      const buildManifest = JSON.parse(
        readFileSync(join(startBuild.dir, 'build-manifest.json'), 'utf8'),
      )
      const rootMainFiles = Array.isArray(buildManifest.rootMainFiles)
        ? buildManifest.rootMainFiles
        : []
      if (!rootMainFiles.length || !appPaths || typeof appPaths !== 'object') {
        throw new Error('missing rootMainFiles/appPaths in build output')
      }
      const entries = Object.entries(appPaths).filter(([k]) => k.endsWith('/page'))
      const exactPathKeys = new Map()
      for (const [k, v] of entries) {
        if (!exactPathKeys.has(v)) exactPathKeys.set(v, [])
        exactPathKeys.get(v).push(k)
      }
      const entryCache = new Map()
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
      const offlineScripts = (route) => {
        const keys = resolveKeys(route)
        if (!keys.length) return null
        const out = new Set()
        for (const rel of rootMainFiles) out.add('/_next/' + rel)
        let found = false
        for (const k of keys) {
          const dirKey = k.replace(/\/page$/, '')
          const f = join(
            startBuild.dir,
            'server',
            'app',
            dirKey,
            'page_client-reference-manifest.js',
          )
          if (!existsSync(f)) continue
          let entry = entryCache.get(f)
          if (entry === undefined) {
            try {
              entry = entryJsFilesOf(f)
            } catch {
              entry = null
            }
            entryCache.set(f, entry)
          }
          if (!entry) continue
          found = true
          for (const arr of Object.values(entry)) {
            if (!Array.isArray(arr)) continue
            for (const rel of arr) out.add('/_next/' + rel)
          }
        }
        return found ? [...out].sort() : null
      }
      // 抽 4 条公开页用真实 HTML 复核离线清单的集合完全一致；不一致则整轮回退旧的逐页 HTTP 扫描。
      const verifySamples = ['/', '/pricing', '/about', '/agents']
      for (const sample of verifySamples) {
        const res = await request(null, sample, routeFetchHeaders)
        if (res.status !== 200) throw new Error(`verify sample ${sample} status ${res.status}`)
        const actual = [...new Set(externalChunkScripts(res.body.toString('utf8')))].sort()
        const off = offlineScripts(sample) || []
        if (actual.length !== off.length || actual.some((u, i) => u !== off[i])) {
          throw new Error(
            `offline scripts mismatch at ${sample} (http ${actual.length} vs offline ${off.length})`,
          )
        }
      }
      let skipped = 0
      for (const route of ROUTES) {
        const scripts = offlineScripts(route)
        if (!scripts || scripts.length === 0) {
          skipped++
          console.log(
            `SKIP ${route} (no page manifest in active build, edge falls back raw upstream)`,
          )
          continue
        }
        scriptsByRoute.set(route, scripts)
        builtRoutes.push(route)
      }
      resolveOfflineScripts = offlineScripts
      offlineUsed = true
      mark(
        `routes resolved offline count=${builtRoutes.length}/${ROUTES.length} skipped=${skipped}`,
      )
    } catch (err) {
      console.log(`offline route extraction unavailable -> fallback HTTP scan: ${err.message}`)
      scriptsByRoute.clear()
      builtRoutes.length = 0
      resolveOfflineScripts = null
      offlineUsed = false
    }
  }
  if (!offlineUsed) {
    // 旧路径：离线产物不可用（例如未来切回 webpack 构建）时逐条 HTTP 抓 HTML，慢但可用。
    for (const route of ROUTES) {
      const res = await request(null, route, routeFetchHeaders)
      if (res.status === 404) {
        console.log(`SKIP ${route} (404, edge falls back to raw upstream)`)
        continue
      }
      // 裸 /chat 已被产品定规为服务端 307 回项目首页(见 next.config.ts / ihui-local-edge.mjs),
      // 重定向路由没有 HTML 脚本可合并,不能当 200 页面要求;边缘会把 307 原样回给浏览器。
      if (res.status >= 300 && res.status < 400) {
        console.log(`SKIP ${route} (${res.status} redirect, edge falls back to raw upstream)`)
        continue
      }
      if (res.status !== 200) throw new Error(`route ${route} status ${res.status}`)
      const html = res.body.toString('utf8')
      htmlByRoute.set(route, html)
      const scripts = externalChunkScripts(html)
      if (scripts.length === 0)
        throw new Error(
          `route ${route}: no external chunk scripts found (raw upstream expected; refusing stale manifest fallback)`,
        )
      scriptsByRoute.set(route, scripts)
      builtRoutes.push(route)
    }
    mark(`routes scanned over HTTP count=${builtRoutes.length}/${ROUTES.length}`)
  }

  // 核心包只按公开页求交集；登录后页面只复用这份核心，不反向影响全站 head/tail 拆分。
  const publicBuiltRoutes = builtRoutes.filter((r) => !AUTH_ROUTE_SET.has(r))
  const sets = publicBuiltRoutes.map((r) => new Set(scriptsByRoute.get(r)))
  const coreSet = new Set([...sets[0]].filter((url) => sets.every((s) => s.has(url))))
  if (coreSet.size < 20) throw new Error(`shared core too small: ${coreSet.size}`)
  const core = []
  for (const route of publicBuiltRoutes) {
    for (const url of scriptsByRoute.get(route)) {
      if (coreSet.has(url) && !core.includes(url)) core.push(url)
    }
  }

  // 动态模板样例不参与核心包交集计算（避免样例缺块导致全站 head/tail 重新拆分），
  // 只要求它完整包含现有 85 个核心脚本；缺少核心脚本的模板直接跳过，边缘仍回退原始 HTML。
  // 2026-12-30 提速：35 条模板样例原来逐条串行 HTTP 抓取耗时 4.7s，改为并发 12 路抓取后
  // 仍按原顺序落表/打日志（结果数组由 mapLimit 按输入序返回），结果与串行完全一致。
  const patternMeta = []
  const coreUrlSet = new Set(core)
  const patternFetchConcurrency = Math.max(
    1,
    Number(process.env.IHUI_EDGE_PATTERN_FETCH_CONCURRENCY || 12) || 12,
  )
  const patternResults = await mapLimit(PATTERN_SPECS, patternFetchConcurrency, async (spec) => {
    if (
      !spec ||
      typeof spec.key !== 'string' ||
      typeof spec.regex !== 'string' ||
      typeof spec.sample !== 'string'
    ) {
      return { kind: 'invalid' }
    }
    try {
      new RegExp(spec.regex)
      // 模板样例必须以真实 HTML 的脚本集合为准：同一条 [platform] 模板下不同参数页
      // （如 /download/android-apk 与 /download/windows）会按 SSR 分支加载不同 chunk，
      // 离线 page_client-reference-manifest 只给合并后的并集，用来建包会被边缘集合校验拒绝并回退原始 55+ 分片。
      const res = await request(null, spec.sample, routeFetchHeaders)
      if (res.status !== 200) {
        return { kind: 'skip', msg: `SKIP pattern ${spec.key} (sample status ${res.status})` }
      }
      const scripts = externalChunkScripts(res.body.toString('utf8'))
      const set = new Set(scripts)
      const missing = core.filter((u) => !set.has(u))
      if (scripts.length === 0 || missing.length > 0) {
        return {
          kind: 'skip',
          msg: `SKIP pattern ${spec.key} (scripts ${scripts.length}, missing core ${missing.length})`,
        }
      }
      return {
        kind: 'ok',
        spec,
        scripts,
        msg: `PATTERN ${spec.key} sample=${spec.sample} scripts=${scripts.length} extra=${scripts.filter((u) => !coreUrlSet.has(u)).length}`,
      }
    } catch (err) {
      return { kind: 'skip', msg: `SKIP pattern ${spec.key} (${err.message})` }
    }
  })
  for (const item of patternResults) {
    if (!item || item.kind === 'invalid') continue
    if (item.kind !== 'ok') {
      console.log(item.msg)
      continue
    }
    const { spec, scripts } = item
    scriptsByRoute.set(spec.key, scripts)
    builtRoutes.push(spec.key)
    patternMeta.push({ key: spec.key, regex: spec.regex })
    console.log(item.msg)
  }
  mark(`patterns done count=${patternMeta.length}/${PATTERN_SPECS.length}`)

  const chunkCache = new Map()
  async function rawChunk(url) {
    if (chunkCache.has(url)) return chunkCache.get(url)
    // 离线路径直接从活跃构建目录读静态 chunk（省掉 56+ 次 HTTP 往返）；
    // 离线不可用时仍走上游拉取。
    if (offlineUsed && startBuild.dir) {
      const rel = url.replace(/^\/_next\//, '')
      const file = join(startBuild.dir, rel)
      const body = readFileSync(file)
      chunkCache.set(url, body)
      return body
    }
    const res = await request(null, url, { 'accept-encoding': 'identity', accept: '*/*' })
    if (res.status !== 200) throw new Error(`chunk ${url} status ${res.status}`)
    chunkCache.set(url, res.body)
    return res.body
  }

  const rIdx = core.findIndex((u) => TURBO_RUNTIME_RE.test(u) || WEBPACK_RUNTIME_RE.test(u))
  if (rIdx < 0)
    throw new Error('runtime chunk not found in core (neither turbopack-*.js nor webpack-*.js)')
  const isWebpack = WEBPACK_RUNTIME_RE.test(core[rIdx])
  console.log(
    `RUNTIME ${isWebpack ? 'webpack' : 'turbopack'} chunk=${core[rIdx]} index=${rIdx}/${core.length}`,
  )

  const outputs = new Map()
  function makeBundle(prefix, urls, tail) {
    const parts = []
    for (const url of urls) {
      const cached = chunkCache.get(url)
      if (!cached) throw new Error(`internal: chunk not prefetched ${url}`)
      parts.push(wrapChunk(cached, url))
      // R26d：运行时 chunk 一装好就同步预注册全部核心 chunk 的加载 Promise，并放入 inert script 占位，
      // Turbopack 动态加载时不再发 70+ 个请求，也不会有等 chunk 造成的 React #412。
      // webpack 的 JSONP 运行时自己维护 installedChunks，续载异步 chunk 仍走 /_next/static/chunks/ 上游，不适用此桩。
      if (!isWebpack && prefix === 'core' && TURBO_RUNTIME_RE.test(url))
        parts.push(makeCoreStubRegistrar(urls))
    }
    if (prefix === 'route' && !isWebpack) parts.push(makeCoreStubRegistrar(urls))
    // R26：Turbopack 动态按 chunk 路径拉取脚本时改走 /__edge/chunks/，避开浏览器里已缓存的
    // 旧 /_next/static/chunks 副本（否则会重复执行 React/Flight 客户端并触发 #412）。
    const CHUNK_BASE_PREFIX =
      prefix === 'core' && !isWebpack
        ? Buffer.from(
            "(function(){var g=typeof globalThis!=='undefined'?globalThis:self;g.TURBOPACK_CHUNK_BASE_PATH='/__edge/chunks/'})();\n",
            'utf8',
          )
        : Buffer.alloc(0)
    const raw = Buffer.concat([
      ...(CHUNK_BASE_PREFIX.length ? [CHUNK_BASE_PREFIX] : []),
      ...parts,
      ...(tail ? [tail] : []),
    ])
    const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12)
    const name = `${prefix}-${hash}.js`
    if (!outputs.has(name)) {
      outputs.set(name, { raw, br: null, gz: null })
    }
    return name
  }

  const CHUNK_BASE_PREFIX = isWebpack
    ? Buffer.alloc(0)
    : Buffer.from(
        "(function(){var g=typeof globalThis!=='undefined'?globalThis:self;g.TURBOPACK_CHUNK_BASE_PATH='/__edge/chunks/'})();\n",
        'utf8',
      )
  function emitBundle(prefix, parts) {
    const raw = Buffer.concat(parts)
    const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12)
    const name = `${prefix}-${hash}.js`
    if (!outputs.has(name)) outputs.set(name, { raw, br: null, gz: null })
    return name
  }
  // R39 修订：运行时 chunk 必须留在最后一段（tail 开头），让 head → route 独有包先排进 TURBOPACK 队列，
  // 由 tail 里的运行时统一接管后再触发入口模块；若运行时留在 head，head 结束后的微任务会抢在 route/tail
  // 模块工厂注册前启动水合，页面会卡在加载骨架。
  // webpack 构建里 webpack-<hash>.js 本就排在 HTML 脚本序最后，rIdx 指向它：head 为其余共用 chunk、
  // tail 仅含运行时，按 head → extra → tail 的 defer 顺序注入后与原 HTML 的注册顺序完全一致。
  function makeHeadBundle() {
    const parts = [
      ...(CHUNK_BASE_PREFIX.length ? [CHUNK_BASE_PREFIX] : []),
      ...core.slice(0, rIdx).map((u) => wrapChunk(chunkCache.get(u), u)),
    ]
    return emitBundle('head', parts)
  }
  function makeTailBundle() {
    const parts = []
    for (let i = rIdx; i < core.length; i++) {
      parts.push(wrapChunk(chunkCache.get(core[i]), core[i]))
      if (i === rIdx && !isWebpack) parts.push(makeCoreStubRegistrar(core))
    }
    return emitBundle('tail', parts)
  }
  function makeExtraBundle(extras) {
    if (!extras.length) return null
    const parts = [
      ...(isWebpack ? [] : [makeCoreStubRegistrar(extras)]),
      ...extras.map((u) => wrapChunk(chunkCache.get(u), u)),
    ]
    return emitBundle('route', parts)
  }

  const chunkUrls = [...new Set([...core, ...builtRoutes.flatMap((r) => scriptsByRoute.get(r))])]
  await mapLimit(chunkUrls, ROUTE_FETCH_CONCURRENCY, async (url) => {
    if (!chunkCache.has(url)) await rawChunk(url)
  })
  mark(`chunks fetched count=${chunkUrls.length}`)

  // R24-fix：多 id 共享工厂 + 动态 import 闭包分析未完全覆盖时禁止拆 idle 包，先保证所有模块核心包全量可用。
  const deferred = []
  const deferSet = new Set()
  const keptCore = core
  console.log('DEFER disabled (full core)')
  let idleName = null
  const coreName = makeBundle('core', core)
  const headName = makeHeadBundle()
  const tailName = makeTailBundle()
  const routeMeta = {}
  const routeExtras = {}
  for (const route of builtRoutes) {
    const extras = scriptsByRoute.get(route).filter((url) => !coreSet.has(url))
    const extraName = makeExtraBundle(extras)
    routeExtras[route] = extras
    routeMeta[route] = { extra: extraName, extraChunks: extras, head: headName, tail: tailName }
  }

  const manifest = {
    version: 1,
    build: startBuildSnapshot,
    builtAt: new Date().toISOString(),
    core: coreName,
    coreChunks: keptCore,
    idle: idleName,
    idleChunks: deferred,
    routes: routeMeta,
    patterns: patternMeta,
  }

  const queue = []
  for (const [name, data] of outputs) {
    const reused = prevFiles.has(name) && prevFiles.has(name + '.br') && prevFiles.has(name + '.gz')
    if (reused) {
      data.br = { length: statSync(join(OUT_DIR, name + '.br')).size }
      data.gz = { length: statSync(join(OUT_DIR, name + '.gz')).size }
      continue
    }
    writeFileSync(join(OUT_DIR, name), data.raw)
    queue.push(name)
  }
  // R26g：多核并行做 Brotli / gzip 压缩。2026-12-21 改为固定工作池：只启动少量 Worker
  // 各自连续处理一批产物，避免为数百个 bundle 逐个拉起 Node 工作线程的启动开销；
  // 默认占用 14 个逻辑核（留出余量给边缘转发、部署健康门禁与后台任务），可由
  // IHUI_EDGE_COMPRESS_WORKERS 显式覆盖。
  const configuredWorkers = Number.parseInt(process.env.IHUI_EDGE_COMPRESS_WORKERS || '', 10)
  const maxWorkers =
    Number.isFinite(configuredWorkers) && configuredWorkers > 0 ? configuredWorkers : 14
  const workerCount = Math.max(1, Math.min(queue.length, Math.min(cpus().length, maxWorkers)))
  const buckets = Array.from({ length: workerCount }, () => [])
  queue.forEach((name, i) => buckets[i % workerCount].push(name))
  await new Promise((resolve, reject) => {
    if (queue.length === 0) {
      resolve()
      return
    }
    let exited = 0,
      failed = false
    for (const names of buckets) {
      if (!names.length) {
        exited++
        continue
      }
      const w = new Worker(new URL(import.meta.url), {
        workerData: { __ihuiCompress: true, outDir: OUT_DIR, names },
      })
      w.on('message', (m) => {
        const d = outputs.get(m.name)
        if (d) {
          d.br = { length: m.br }
          d.gz = { length: m.gz }
        }
      })
      w.on('error', (err) => {
        if (failed) return
        failed = true
        reject(err)
      })
      w.on('exit', (code) => {
        exited++
        if (code !== 0 && !failed) {
          failed = true
          reject(new Error('compress worker exit ' + code))
          return
        }
        if (!failed && exited === buckets.length) resolve()
      })
    }
  })
  // 2026-12-21：构建期间若生产 Next 被并发重建/切蓝绿，chunk 清单会漂移，manifest 会立刻过期；
  // 写 manifest 前核对活跃构建快照 + 首页脚本清单（不再全量复扫 370 条路由，那一步占了重建总时长大半，
  // 切版后首页在这段时间只能退回原始 56 分片）。构建切换时全部 chunk URL 整体换新，快照+首页复核已足够拦住旧清单。
  mark(`compress done bundles=${outputs.size}`)
  const endBuildSnapshot = readActiveBuildInfo(REPO_ROOT).snapshot
  if (!startBuildSnapshot || !endBuildSnapshot || endBuildSnapshot !== startBuildSnapshot) {
    throw new Error(
      `upstream build changed during bundle build (${startBuildSnapshot || 'unknown'} -> ${endBuildSnapshot || 'unknown'}), refusing stale manifest`,
    )
  }
  {
    const route = '/'
    const chk = await request(null, route, routeFetchHeaders)
    const nowScripts = [...new Set(externalChunkScripts(chk.body.toString('utf8')))].sort()
    const beforeRaw = scriptsByRoute.get(route)
    const before = beforeRaw ? [...new Set(beforeRaw)].sort() : []
    if (
      chk.status !== 200 ||
      !before.length ||
      nowScripts.length !== before.length ||
      nowScripts.some((u, i) => u !== before[i])
    ) {
      throw new Error(
        'upstream build changed during bundle build at ' + route + ' (refusing stale manifest)',
      )
    }
  }
  // R50：builtAt 必须取「真正写盘」这一刻，而不是压缩开始前的时刻。Brotli q11 压缩耗时可达数分钟，
  // 期间若蓝绿部署重写活跃构建标记（即使页面 chunk 没有变化），旧时间戳会让边缘把刚生成的清单又判过期。
  manifest.builtAt = new Date().toISOString()
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 1))
  mark(`manifest written builtAt=${manifest.builtAt}`)

  const keep = new Set(outputs.keys())
  // 预构建清单（切流前为目标色准备的合并包）引用的产物同样保留，标准重建不得误删。
  for (const file of readdirSync(OUT_DIR)) {
    if (!/^manifest\.prebuild-(?:blue|green)\.json$/.test(file)) continue
    try {
      const pre = JSON.parse(readFileSync(join(OUT_DIR, file), 'utf8'))
      if (pre.core) keep.add(pre.core)
      if (pre.idle) keep.add(pre.idle)
      for (const r of Object.values(pre.routes || {})) {
        if (!r) continue
        for (const k of ['head', 'tail', 'extra', 'app']) if (r[k]) keep.add(r[k])
      }
    } catch {}
  }
  // 预构建写的是非标准清单名，不能动当前活跃色仍在使用的旧产物。
  const cleanupOld = manifestName === 'manifest.json'
  if (cleanupOld)
    for (const file of readdirSync(OUT_DIR)) {
      if (!/^(?:app|core|route|idle|head|tail)-[0-9a-f]{12}\.js(?:\.br|\.gz)?$/.test(file)) continue
      const base = file.replace(/\.(?:br|gz)$/, '')
      if (!keep.has(base)) {
        try {
          unlinkSync(join(OUT_DIR, file))
        } catch {}
      }
    }

  let rawTotal = 0,
    brTotal = 0,
    gzTotal = 0
  for (const data of outputs.values()) {
    rawTotal += data.raw.length
    brTotal += data.br.length
    gzTotal += data.gz.length
  }
  console.log(
    JSON.stringify(
      {
        ok: true,
        routes: builtRoutes.length,
        coreChunks: core.length,
        bundles: outputs.size,
        core: {
          name: coreName,
          raw: outputs.get(coreName).raw.length,
          br: outputs.get(coreName).br.length,
          gz: outputs.get(coreName).gz.length,
        },
        totalRaw: rawTotal,
        totalBr: brTotal,
        totalGz: gzTotal,
        manifestBytes: Buffer.byteLength(JSON.stringify(manifest)),
      },
      null,
      2,
    ),
  )

  // 页面脚本重写预览（仅日志，用于核对每页脚本数/包体积）
  for (const route of builtRoutes) {
    const extras = routeExtras[route]
    const headBr = outputs.get(headName).br.length
    const tailBr = outputs.get(tailName).br.length
    const extraBr = routeMeta[route].extra ? outputs.get(routeMeta[route].extra).br.length : 0
    console.log(
      `ROUTE ${route.padEnd(24)} scripts=${String(scriptsByRoute.get(route).length).padStart(2)} extras=${String(extras.length).padStart(2)} bundle_br=${headBr + tailBr + extraBr}`,
    )
  }
  try {
    httpKeepAliveAgent.destroy()
  } catch {}
}

if (!isMainThread && workerData && workerData.__ihuiCompress) {
  // 首屏 head/tail/core 三个主力包继续 q11 压到最小；数量可达数百个的 route 独有包用 q9，
  // 体积只差约 1~2%，但每次部署重建从近十分钟压到一分钟内，蓝绿切流后不再长时间退回原始脚本。
  for (const name of workerData.names) {
    const file = join(workerData.outDir, name)
    const raw = readFileSync(file)
    const quality = /^(?:head|tail|core)-/.test(name) ? 11 : 9
    const br = zlib.brotliCompressSync(raw, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: quality,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
      },
    })
    const gz = zlib.gzipSync(raw, { level: 9 })
    writeFileSync(file + '.br', br)
    writeFileSync(file + '.gz', gz)
    parentPort.postMessage({ name, raw: raw.length, br: br.length, gz: gz.length })
  }
} else {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
