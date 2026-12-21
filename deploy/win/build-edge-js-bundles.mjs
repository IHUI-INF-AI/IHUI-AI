#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 构建 fast.aizhs.top 公开页首屏 JS 合并包：把所有页面共用的 79 个 chunk 合并成一个 core 包，
// 每页独有的少量 chunk 合并成该页的 route 包，整包 Brotli q11 比逐文件压缩再省约 140KB，
// 同时把每页约 90 个脚本请求压到 2 个，且 core 包跨页共享浏览器缓存。
// 产物写到 deploy/win/public-edge/js-bundles/，由 ihui-local-edge.mjs 的 /__edge/js/* 路由下发。

import { brotliQ11 } from './lib/edge-bundle-shared.mjs'
import http from 'node:http'
import zlib from 'node:zlib'
import vm from 'node:vm'
import crypto from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  unlinkSync,
  statSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { cpus } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = process.env.IHUI_EDGE_JS_OUT_DIR || join(HERE, 'public-edge', 'js-bundles')
const BASE = process.env.IHUI_EDGE_BUILD_BASE || 'http://127.0.0.1:8801'
const HOST = process.env.IHUI_EDGE_BUILD_HOST || 'fast.aizhs.top'
const BASE_ROUTES = [
  '/',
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
  '/models-pricing',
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
  '/student',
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
const ROUTES = Array.from(new Set([...BASE_ROUTES, ...EXTRA_ROUTES]))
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

function requestOnce(_client, path, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(BASE)
    const h = { host: HOST, ...headers }
    delete h[':method']
    delete h[':path']
    const req = http.request(
      { host: u.hostname, port: Number(u.port || 80), method: 'GET', path, headers: h },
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
    req.setTimeout(45000, () => req.destroy(new Error('timeout ' + path)))
    req.on('error', reject)
    req.end()
  })
}

// 构建器要顺序扫描数百条路由两遍，偶发单条连接重置/超时不应让整轮重建作废；GET 幂等，失败短暂退避后重试。
async function request(client, path, headers) {
  let lastErr
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await requestOnce(client, path, headers)
    } catch (err) {
      lastErr = err
      if (attempt < 2) await new Promise((r) => setTimeout(r, 500))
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

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const client = null
  const manifestPath = join(OUT_DIR, 'manifest.json')
  // 第四轮：产物名是内容哈希，同名即同内容；已压好的旧 bundle 直接复用，只压本轮新增包，
  // 否则每次扩路由都要把全部 bundle 重新 q11，构建时间从半分钟涨到近十分钟。
  const prevFiles = new Set(readdirSync(OUT_DIR))
  const htmlByRoute = new Map()
  const scriptsByRoute = new Map()
  const builtRoutes = []
  for (const route of ROUTES) {
    const res = await request(null, route, {
      cookie: 'locale=zh-CN',
      'accept-language': 'zh-CN,zh;q=0.9',
      'accept-encoding': 'br',
      accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    })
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

  const sets = builtRoutes.map((r) => new Set(scriptsByRoute.get(r)))
  const coreSet = new Set([...sets[0]].filter((url) => sets.every((s) => s.has(url))))
  if (coreSet.size < 20) throw new Error(`shared core too small: ${coreSet.size}`)
  const core = []
  for (const route of builtRoutes) {
    for (const url of scriptsByRoute.get(route)) {
      if (coreSet.has(url) && !core.includes(url)) core.push(url)
    }
  }

  // 动态模板样例不参与核心包交集计算（避免样例缺块导致全站 head/tail 重新拆分），
  // 只要求它完整包含现有 85 个核心脚本；缺少核心脚本的模板直接跳过，边缘仍回退原始 HTML。
  const patternMeta = []
  const coreUrlSet = new Set(core)
  for (const spec of PATTERN_SPECS) {
    if (
      !spec ||
      typeof spec.key !== 'string' ||
      typeof spec.regex !== 'string' ||
      typeof spec.sample !== 'string'
    )
      continue
    try {
      new RegExp(spec.regex)
      const res = await request(null, spec.sample, {
        cookie: 'locale=zh-CN',
        'accept-language': 'zh-CN,zh;q=0.9',
        'accept-encoding': 'br',
        accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      })
      if (res.status !== 200) {
        console.log(`SKIP pattern ${spec.key} (sample status ${res.status})`)
        continue
      }
      const scripts = externalChunkScripts(res.body.toString('utf8'))
      const set = new Set(scripts)
      const missing = core.filter((u) => !set.has(u))
      if (scripts.length === 0 || missing.length > 0) {
        console.log(
          `SKIP pattern ${spec.key} (scripts ${scripts.length}, missing core ${missing.length})`,
        )
        continue
      }
      scriptsByRoute.set(spec.key, scripts)
      builtRoutes.push(spec.key)
      patternMeta.push({ key: spec.key, regex: spec.regex })
      console.log(
        `PATTERN ${spec.key} sample=${spec.sample} scripts=${scripts.length} extra=${scripts.filter((u) => !coreUrlSet.has(u)).length}`,
      )
    } catch (err) {
      console.log(`SKIP pattern ${spec.key} (${err.message})`)
    }
  }

  const chunkCache = new Map()
  async function rawChunk(url) {
    if (chunkCache.has(url)) return chunkCache.get(url)
    const res = await request(client, url, { 'accept-encoding': 'identity', accept: '*/*' })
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

  for (const url of [...core, ...builtRoutes.flatMap((r) => scriptsByRoute.get(r))]) {
    if (!chunkCache.has(url)) await rawChunk(url)
  }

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
  // R26g：20 核并行做 Brotli q11 / gzip 压缩，把 21 个 app 包的构建时间从约 6 分钟压到半分钟内。
  const workerCount = Math.max(1, Math.min(queue.length, Math.min(cpus().length, 10)))
  await new Promise((resolve, reject) => {
    let active = 0,
      failed = false
    const next = () => {
      if (failed) return
      if (queue.length === 0 && active === 0) {
        resolve()
        return
      }
      while (active < workerCount && queue.length) {
        const name = queue.shift()
        active++
        const w = new Worker(new URL(import.meta.url), {
          workerData: { __ihuiCompress: true, name, file: join(OUT_DIR, name) },
        })
        w.on('message', (m) => {
          const d = outputs.get(m.name)
          if (d) {
            d.br = { length: m.br }
            d.gz = { length: m.gz }
          }
        })
        w.on('error', (err) => {
          failed = true
          reject(err)
        })
        w.on('exit', (code) => {
          active--
          if (code !== 0 && !failed) {
            failed = true
            reject(new Error('compress worker exit ' + code))
            return
          }
          next()
        })
      }
    }
    next()
  })
  // R26h：构建期间若生产 Next 被并发重建/切蓝绿，chunk 清单会漂移，manifest 会立刻过期；
  // 写 manifest 前逐路由现读一次，发现与本次扫描不一致直接放弃发布（保留旧 manifest 与 Edge 现役包）。
  for (const route of builtRoutes) {
    const chk = await request(null, route, {
      cookie: 'locale=zh-CN',
      'accept-language': 'zh-CN,zh;q=0.9',
      'accept-encoding': 'br',
      accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    })
    const nowScripts = externalChunkScripts(chk.body.toString('utf8'))
    const before = scriptsByRoute.get(route)
    if (
      chk.status !== 200 ||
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

  const keep = new Set(outputs.keys())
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
}

if (!isMainThread && workerData && workerData.__ihuiCompress) {
  const raw = readFileSync(workerData.file)
  // 首屏 head/tail/core 三个主力包继续 q11 压到最小；数量可达数百个的 route 独有包用 q9，
  // 体积只差约 1~2%，但每次部署重建从近十分钟压到一分钟内，蓝绿切流后不再长时间退回原始脚本。
  const quality = /^(?:head|tail|core)-/.test(workerData.name) ? 11 : 9
  const br = zlib.brotliCompressSync(raw, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: quality,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
    },
  })
  const gz = zlib.gzipSync(raw, { level: 9 })
  writeFileSync(workerData.file + '.br', br)
  writeFileSync(workerData.file + '.gz', gz)
  parentPort.postMessage({ name: workerData.name, raw: raw.length, br: br.length, gz: gz.length })
} else {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
