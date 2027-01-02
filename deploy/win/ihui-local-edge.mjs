#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// IHUI 本机边缘加速器：把本机对 https://www.aizhs.top 的访问收敛到 127.0.0.1:443，
// 再回源到同机生产 Web 路由 127.0.0.1:8801，绕开公网 Cloudflare 跨境链路。
//
// 只在本机 hosts 把 www.aizhs.top 指向 127.0.0.1 / ::1 时生效；外网用户不受影响。
// 证书由 deploy/win/local-edge 下的本机根证书签发，只加入本机“受信任的根证书颁发机构”。
// 上游仍是同一套生产 Next 路由，Cookie 域、登录态、Service Worker 作用域全部保持 www.aizhs.top 不变。

import http from 'node:http'
import http2 from 'node:http2'
import https from 'node:https'
import os from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { AsyncLocalStorage } from 'node:async_hooks'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import v8 from 'node:v8'
import vm from 'node:vm'
import { existsSync, readFileSync, statSync, writeFileSync, openSync, fstatSync, readSync, closeSync, promises as fsp } from 'node:fs'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  clearRemoteSessionPresence,
  writeRemoteSessionPresence,
} from './lib/remote-session-guard.mjs'
import {
  createApkBufferCache,
  isDirectDownloadPath,
  MAX_CACHED_APK_BYTES,
  MAX_CACHED_APK_ENTRIES,
  prewarmLatestMobileDownloads,
  serveEdgeApkDownload,
} from './lib/apk-download-edge.mjs'
import { buildDirectRouteBootScript } from './lib/direct-route-boot-script.mjs'
import { createSharedEdgeAssetStore } from './lib/shared-edge-assets.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
// 公网入口在部署构建/回滚备份并行吃满 CPU 时曾被挤到 10~140ms 抖动；
// 提升到 High 优先级（非实时），保证后台构建期间边缘事件循环仍稳定亚毫秒响应。
try { os.setPriority(process.pid, -10) } catch {}
const EDGE_DIR = process.env.IHUI_LOCAL_EDGE_DIR || join(HERE, 'local-edge')
const UPSTREAM_HOST = '127.0.0.1'
const UPSTREAM_PORT = Number(process.env.IHUI_LOCAL_EDGE_UPSTREAM_PORT || 8801)
// 2026-12-14 立：WebSocket 必须直接交给 API，不能走 Web。
// 桌面端原生桥要 `wss://www.aizhs.top/ws/notifications`；本机边缘原来把**所有**路径都
// 转给 8801(Next)，而 Next 的 rewrite 不处理 upgrade，握手被回 404，于是桥接在上线后
// 从未注册成功（日志只有「WS 升级被拒 HTTP 404」）。这里按前缀把 /ws/* 直连 API。
const API_PORT = Number(process.env.IHUI_LOCAL_EDGE_API_PORT || 8802)
const AI_SERVICE_PORT = Number(process.env.IHUI_LOCAL_EDGE_AI_PORT || 8803)
const LISTEN_HOST_V4 = process.env.IHUI_LOCAL_EDGE_HOST_V4 || '127.0.0.1'
const LISTEN_HOST_V6 = process.env.IHUI_LOCAL_EDGE_HOST_V6 || '::1'
const LISTEN_PORT = Number(process.env.IHUI_LOCAL_EDGE_PORT || 443)
const USE_H2 = process.env.IHUI_LOCAL_EDGE_H2 !== '0'
const HOST = process.env.IHUI_LOCAL_EDGE_HOST || 'www.aizhs.top'
const CERT_PEM = process.env.IHUI_LOCAL_EDGE_CERT_PEM || ''
const KEY_PEM = process.env.IHUI_LOCAL_EDGE_KEY_PEM || ''
// HTTP/3(QUIC) 按客户端地址族下发各自的 Alt-Svc：
// - IPv6：直达本机 Caddy 的 UDP 8444（地址:8444）；
// - IPv4：光猫把外部 UDP 8443 转发到本机 8444，因此通告同端口 8443，防火墙更友好；
// 旧的 IHUI_LOCAL_EDGE_ALT_SVC_V4=1 仍兼容（表示 IPv4 复用 IPv6 同一 Alt-Svc）。
const ALT_SVC_V6 = String(process.env.IHUI_LOCAL_EDGE_ALT_SVC || '').trim()
const ALT_SVC_V4_RAW = String(process.env.IHUI_LOCAL_EDGE_ALT_SVC_V4 || '').trim()
const ALT_SVC_V4_ENABLED = ALT_SVC_V4_RAW === '1' || ALT_SVC_V4_RAW.startsWith('h3=')
const ALT_SVC_V4 = ALT_SVC_V4_RAW.startsWith('h3=') ? ALT_SVC_V4_RAW : ALT_SVC_V6
const altSvcContext = new AsyncLocalStorage()
// 2026-12-18 R16：Caddy HTTP/3 反代只走本机明文回环，去掉 Caddy→Edge 的内层 TLS 握手与加解密。
// 0 表示不启用（默认不改变其他本机边缘部署的监听面）。
const INTERNAL_HTTP_PORT = Number(process.env.IHUI_LOCAL_EDGE_INTERNAL_PORT || 0)
// 2026-12-18 下载直出：安装包不再经 8801 Web 路由/Next 重写，直接读 server-root 并缓存到内存。
const CDN_PORT = Number(process.env.IHUI_LOCAL_EDGE_CDN_PORT || 80)
const SERVER_ROOT = process.env.IHUI_LOCAL_EDGE_SERVER_ROOT || join(HERE, '..', 'server-root')
const apkDownloadCache = createApkBufferCache({
  maxEntries: MAX_CACHED_APK_ENTRIES,
  maxTotalBytes: MAX_CACHED_APK_BYTES,
})
// 启动即预载当前 latest APK/IPA 到内存：首个访客的 HEAD/Range 直接命中内存，不再等 68MB 磁盘整读。
function warmEdgeDownloadCache(reason = 'startup') {
  prewarmLatestMobileDownloads({ rootDir: SERVER_ROOT, cache: apkDownloadCache })
    .then((loaded) => {
      if (loaded.length) {
        console.log(`${new Date().toISOString()} prewarmed mobile downloads ${loaded.map((x) => `${x.name}(${x.size})`).join(', ')} (${reason})`)
      }
    })
    .catch(() => {})
}

// 2026-12-17 第五轮：公开页首屏 JS 合并包。79 个全页共用 chunk 合为 core 包、每页少量独有
// chunk 合为 route 包，整包 Brotli q11 比逐文件压缩再省约 140KB/页，脚本请求 90→2 个；
// 产物由 deploy/win/build-edge-js-bundles.mjs 生成到 public-edge/js-bundles/。
const JS_BUNDLE_DIR = process.env.IHUI_LOCAL_EDGE_JS_BUNDLE_DIR || join(HERE, 'public-edge', 'js-bundles')
const JS_BUNDLE_PREFIX = '/__edge/js/'
const JS_BUNDLE_RE = /^(?:app|core|route|idle|head|tail)-[0-9a-f]{12}\.js$/
const jsBundleCache = new Map()
let jsBundleManifest = null
let jsBundleCoreChunks = null
// R46：蓝绿切换后到哨兵重建合并包前的空窗期内，旧清单仍保留路由键与动态模板，
// 只用于给应用页做不依赖合并包的 HTML 瘦身（词库裁剪 + flight 外置），不再退回 933KB 原始页。
let staleBundleRouteIndex = null
// 第十轮：公开页关键 CSS 合并 + 剔除公开页字体覆盖后永远不会命中的纯 HarmonyOS 切片 @font-face 文件。
const CSS_BUNDLE_DIR = process.env.IHUI_LOCAL_EDGE_CSS_BUNDLE_DIR || join(HERE, 'public-edge', 'css-bundles')
const CSS_BUNDLE_PREFIX = '/__edge/css/'
const CSS_BUNDLE_RE = /^css-[0-9a-f]{12}\.css$/
const cssBundleCache = new Map()
let cssBundleManifest = null
// R25：公开页 RSC flight 负载外置。每页约 64-87KB 的内联 self.__next_f 脚本占 HTML
// Brotli 后体积近一半；原样搬到同源可缓存的独立脚本（执行位置/顺序不变，并提前 preload），
// HTML 主文档可少传约 10-13KB（约 40%-67%），浏览器仍拿到完全相同的负载。
const FLIGHT_PREFIX = '/__edge/flight/'
const FLIGHT_RE = /^flight-[0-9a-f]{12}\.js$/
const FLIGHT_LIVE_PREFIX = '/__edge/flight-live/'
const FLIGHT_LIVE_RE = /^flight-[0-9a-f]{24}\.js$/
const flightCache = new Map()
const flightLiveCache = new Map()
// R60：RSC flight 内嵌的 initialMessages 词库（每页约 270~300KB 原文、Br 后 115~127KB）拆成
// 按语言跨页共享的核心词库脚本 + 页面增量脚本；浏览器执行 flight 前由拦截器无损拼回，
// 页面 HTML/flight 改为只传数 KB 的业务数据，动态页回源与刷新不再重复下载整本词库。
const FLIGHT_I18N_PREFIX = '/__edge/i18n/'
const FLIGHT_I18N_RE = /^i18n-[0-9a-f]{12}\.js$/
const flightI18nAssetCache = new Map()
// 443 主源与 8443 备源共用同一份内容寻址资产盘缓存：入口转发器竞速/故障切换或进程重启后，
// 浏览器已拿到的 HTML 所引用的 flight-live / i18n 脚本仍能从另一实例取回，不再 404。
const SHARED_EDGE_ASSET_DIR = process.env.IHUI_LOCAL_EDGE_SHARED_ASSET_DIR ||
  resolve(HERE, '..', 'run', 'edge-shared-assets')
const sharedEdgeAssets = createSharedEdgeAssetStore({
  dir: SHARED_EDGE_ASSET_DIR,
  ttlMs: Number(process.env.IHUI_LOCAL_EDGE_SHARED_ASSET_TTL_MS || 7 * 24 * 60 * 60 * 1000),
  maxBytes: Number(process.env.IHUI_LOCAL_EDGE_SHARED_ASSET_MAX_BYTES || 2 * 1024 * 1024 * 1024),
  log: (msg) => console.log(`${new Date().toISOString()} [shared-assets] ${msg}`),
})
if (isMainThread) {
  const runSharedAssetPrune = () => {
    sharedEdgeAssets.prune().then((summary) => {
      if (summary && summary.removed && process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} [shared-assets] pruned ${summary.removed} files, freed ${summary.bytesFreed} bytes, kept ${summary.kept} (${summary.bytes} bytes)`)
      }
    }).catch(() => {})
  }
  const pruneTimer = setTimeout(runSharedAssetPrune, 60 * 1000)
  pruneTimer.unref?.()
  const configuredPruneInterval = Number(process.env.IHUI_LOCAL_EDGE_SHARED_ASSET_PRUNE_INTERVAL_MS || 10 * 60 * 1000)
  const pruneIntervalMs = Number.isFinite(configuredPruneInterval) && configuredPruneInterval > 0
    ? configuredPruneInterval
    : 10 * 60 * 1000
  const pruneInterval = setInterval(runSharedAssetPrune, pruneIntervalMs)
  pruneInterval.unref?.()
}
const FLIGHT_I18N_CACHE_MAX_ENTRIES = Number(process.env.IHUI_LOCAL_EDGE_I18N_CACHE_MAX_ENTRIES || 12000)
const FLIGHT_I18N_BROTLI_QUALITY = Number(process.env.IHUI_LOCAL_EDGE_I18N_BR_QUALITY || 6)
const FLIGHT_I18N_MIN_SPLIT_OVERLAP = 30
let flightI18nCoreKeys = null
const flightI18nCoreByLocale = new Map()
// R47/R48：应用页动态 HTML 外壳缓存。R48 实测确认 SSR 外壳只依赖 URL、语言、展示币种与汇率快照，
// 不读取登录态（用户资料由浏览器端拉取），因此登录与未登录访客可安全共享同一份页面壳；
// 缓存键只保留这几个匿名偏好，不再把无关 cookie 与登录 cookie 算进去。缓存键已含活跃构建签名，切流/重建自动换桶，
// 因此匿名外壳可安全常驻 1 小时（另留 30 分钟陈旧兜底）；4 分钟预热命中新鲜壳直接返回内存体，
// 不再每轮重渲染 200+ 页面把边缘和上游拖慢。
const DYNAMIC_HTML_CACHE_TTL_MS = Number(process.env.IHUI_LOCAL_EDGE_DYNAMIC_HTML_CACHE_MS || 3600000)
// R50：过期后再保留 24 小时陈旧窗口：期间访客先立刻拿到旧匿名外壳（不排队冷回源），后台单请求刷新。
// 30 分钟旧窗口不够覆盖低流量页面的定时刷新周期，过期后首个访客会被迫现场等 SSR 秒级冷回源。
const DYNAMIC_HTML_STALE_MS = Number(process.env.IHUI_LOCAL_EDGE_DYNAMIC_HTML_STALE_MS || 86400000)
const DYNAMIC_HTML_REFRESH_RETRY_MS = 5000
// 外壳经 flight 外置后原始体仅 ~100KB，按全部应用壳路由 × 全部语言/币种桶留足槽位，
// 避免任何路由的多语言/币种外壳互相挤掉或被真实访客条目淘汰。
const DYNAMIC_HTML_CACHE_MAX_ENTRIES = Number(process.env.IHUI_LOCAL_EDGE_DYNAMIC_HTML_CACHE_MAX || 8000)
const dynamicHtmlCache = new Map()
const dynamicHtmlRefreshing = new Set()
const dynamicHtmlInflight = new Map()
let dynamicHtmlBackgroundActive = 0
const dynamicHtmlBackgroundQueue = []
const DYNAMIC_HTML_BACKGROUND_CONCURRENCY = 2
const DYNAMIC_HTML_CACHE_COOKIE_NAMES = ['locale', 'ihui-display-currency', 'sidebar-collapsed']
// 汇率快照 ihui-fx-snapshot 不参与缓存键：客户端每次拉汇率都会写入不同时间戳的新快照，
// 各用户值都不同；若进键会让每个活跃浏览器各自占用一份缓存、几乎每次都 MISS 回源 SSR。
// 汇率不属于身份/展示币种，首帧用缓存里最近一份快照，水合后 useExchangeRates 立即拉最新值覆盖。
// R49：应用内链接预取（Next 路由 RSC 预取）短缓存。侧栏几十个链接会在首屏后各发一次预取，
// 原来每次都要回源 300~900ms 且互相排队；同页面壳按 URL + 路由状态树 + 匿名偏好共享缓存后 1ms 返回，
// 降低后台请求排队与源站压力，用户点侧栏时不再等预取队列。只缓存 prefetch 请求，正式导航仍实时回源。
// R50：预取缓存从 60 秒放宽到 3 分钟。侧栏几十个链接的预取在多数会话里不会重复请求同一路由，
// 60 秒过期后换一位访客或再过一分钟就全部重新回源、再次排队；3 分钟内共享同一份匿名路由数据，
// 构建切换时仍由 syncActiveWebBuild 立即清空，不会跨构建串包。
const RSC_PREFETCH_CACHE_TTL_MS = Number(process.env.IHUI_LOCAL_EDGE_RSC_CACHE_MS || 180000)
const RSC_PREFETCH_CACHE_MAX_ENTRIES = 64
const RSC_PREFETCH_CACHE_MAX_BODY = 1024 * 1024
const rscPrefetchCache = new Map()

// 2026-12-17 第六轮：公开页字体子集（2027-01-01 起默认关闭）。
// 禁用原因：IHUI Public Sans 路线子集覆盖率不足，路由子集外字符大量回落到系统微软雅黑，
// 导致同页字体混杂、全站不统一。现在默认使用设计令牌指定的 HarmonyOS Sans SC /
// HarmonyOS Sans SC（core/rest + 全量 slices），仅显式设置 IHUI_LOCAL_EDGE_PUBLIC_FONTS=1 才启用旧方案。
const PUBLIC_FONT_DIR = process.env.IHUI_LOCAL_EDGE_PUBLIC_FONT_DIR || join(HERE, 'public-edge', 'fonts')
const PUBLIC_FONT_PREFIX = '/__edge/fonts/'
const PUBLIC_FONT_RE = /^\/__edge\/fonts\/[A-Za-z0-9._-]+\.woff2$/
const PUBLIC_FONT_WEIGHTS = ['400', '500', '700']
const publicFontCache = new Map()
let publicFontManifest = null

function publicFontSubsetEnabled() {
  return process.env.IHUI_LOCAL_EDGE_PUBLIC_FONTS === '1'
}

function loadPublicFontManifest() {
  if (!publicFontSubsetEnabled()) return null
  try {
    const manifest = JSON.parse(readFileSync(join(PUBLIC_FONT_DIR, 'manifest.json'), 'utf8'))
    if (!manifest || manifest.version !== 1 || typeof manifest.style !== 'string' || !manifest.faces || !Array.isArray(manifest.routes)) return null
    if (manifest.family !== 'IHUI Public Sans' || /<\/style/i.test(manifest.style)) throw new Error('bad manifest family/style')
    for (const weight of PUBLIC_FONT_WEIGHTS) {
      const face = manifest.faces[weight]
      if (!face || typeof face.url !== 'string' || !PUBLIC_FONT_RE.test(face.url)) throw new Error(`bad face ${weight}`)
      const raw = readFileSync(join(PUBLIC_FONT_DIR, face.url.slice(PUBLIC_FONT_PREFIX.length)))
      publicFontCache.set(face.url, raw)
    }
    // 第七轮：按字重精确子集 + 补集 fallback（动态文本出现子集外字符时按需下载，不预加载）
    for (const face of Array.isArray(manifest.fallbackFaces) ? manifest.fallbackFaces : []) {
      if (!face || typeof face.url !== 'string' || !PUBLIC_FONT_RE.test(face.url)) throw new Error('bad fallback face')
      const raw = readFileSync(join(PUBLIC_FONT_DIR, face.url.slice(PUBLIC_FONT_PREFIX.length)))
      publicFontCache.set(face.url, raw)
    }
    manifest.routeSet = new Set(manifest.routes)
    // 第八轮：按「公开路由 + 实际页面语言」选择精确字体子集（HTML <html lang> 优先），
    // 样式在 HTML 末尾按路由注入；全局联合子集降级为独立 family "IHUI Public Sans Full"，
    // 只在客户端切页等出现路由子集外字符时按需加载，首屏不下载。
    const routeFaces = {}
    if (manifest.routeFaces && typeof manifest.routeFaces === 'object' && !Array.isArray(manifest.routeFaces)) {
      for (const [route, locales] of Object.entries(manifest.routeFaces)) {
        if (!manifest.routeSet.has(route) || !locales || typeof locales !== 'object') continue
        const cleanLocales = {}
        for (const [locale, faces] of Object.entries(locales)) {
          if (!faces || typeof faces !== 'object') continue
          const cleanFaces = {}
          for (const weight of PUBLIC_FONT_WEIGHTS) {
            const face = faces[weight]
            if (!face || typeof face.url !== 'string' || !PUBLIC_FONT_RE.test(face.url)) {
              if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} route font skipped (bad face ${route} ${locale} ${weight})`)
              continue
            }
            try {
              if (!publicFontCache.has(face.url)) {
                const raw = readFileSync(join(PUBLIC_FONT_DIR, face.url.slice(PUBLIC_FONT_PREFIX.length)))
                publicFontCache.set(face.url, raw)
              }
            } catch (err) {
              // 单个路由字体文件被清理/缺失时只跳过该字重，回退全局基础字体，不能拖垮整份公开字体与 CSS 合并包。
              if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} route font skipped (${route} ${locale} ${weight}: ${err.message})`)
              continue
            }
            const cleanFace = { ...face }
            if (face.supp) {
              try {
                if (typeof face.supp.url !== 'string' || !PUBLIC_FONT_RE.test(face.supp.url)) throw new Error('bad supp url')
                if (typeof face.supp.unicodeRange !== 'string' || !/^(?:U\+[0-9A-F]+(?:-[0-9A-F]+)?)(?:,U\+[0-9A-F]+(?:-[0-9A-F]+)?)*$/i.test(face.supp.unicodeRange)) throw new Error('bad supp range')
                if (!publicFontCache.has(face.supp.url)) {
                  const raw = readFileSync(join(PUBLIC_FONT_DIR, face.supp.url.slice(PUBLIC_FONT_PREFIX.length)))
                  publicFontCache.set(face.supp.url, raw)
                }
                cleanFace.supp = { url: face.supp.url, unicodeRange: face.supp.unicodeRange }
              } catch (err) {
                delete cleanFace.supp
                if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} route font supp skipped (${route} ${locale} ${weight}: ${err.message})`)
              }
            } else {
              delete cleanFace.supp
            }
            cleanFaces[weight] = cleanFace
          }
          if (Object.keys(cleanFaces).length) cleanLocales[locale] = cleanFaces
        }
        if (Object.keys(cleanLocales).length) routeFaces[route] = cleanLocales
      }
    }
    if (routeFaces['/'] && routeFaces['/'].en && !routeFaces['/en']) {
      // 英文首页 /en 与 / 共享同一套英文字体子集，避免落到 212KB 的 PublicFull 全量字体。
      routeFaces['/en'] = { en: routeFaces['/'].en }
      manifest.routeSet.add('/en')
    }
    manifest.routeFaces = routeFaces
    return manifest
  } catch (err) {
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} public fonts disabled: ${err.message}`)
    return null
  }
}

function publicFontPreloadTag(face) {
  return `<link rel="preload" href="${face.url}" as="font" type="font/woff2" crossorigin="anonymous"/>`
}

function publicRouteFontFacesFor(route, html, localeHint) {
  if (!publicFontManifest || !html) return null
  const routeLocales = publicFontManifest.routeFaces && publicFontManifest.routeFaces[route]
  const langMatch = /<html\b[^>]*\blang=["']([^"']+)["']/i.exec(html)
  const htmlLang = langMatch ? String(langMatch[1]).trim() : ''
  if (!routeLocales) {
    // 未单独生成子集的中文公开页，英文界面复用首页英文字体子集，避免首屏落到 212KB 全量字体。
    const rootEn = publicFontManifest.routeFaces && publicFontManifest.routeFaces['/'] && publicFontManifest.routeFaces['/'].en
    if (rootEn && (/^en(?:-|$)/i.test(htmlLang) || /^en(?:-|$)/i.test(String(localeHint || '')))) return rootEn
    // 其余无独立子集的中文应用壳/动态页复用已生成的应用壳通用子集（3 字重合计约 120KB，原先是 212KB PublicFull）；
    // 繁体与日韩仍回退 PublicFull，避免拿简体子集冒充其他语言字形。
    const appShell = publicFontManifest.routeFaces && publicFontManifest.routeFaces['/dashboard'] && publicFontManifest.routeFaces['/dashboard']['zh-CN']
    const langHint = htmlLang || String(localeHint || '') || 'zh-CN'
    const langBase = langHint.split('-')[0].toLowerCase()
    if (appShell && langBase === 'zh' && !/^zh-(?:tw|hk|mo)$/i.test(langHint)) return appShell
    return null
  }
  const candidates = [htmlLang, localeHint, 'zh-CN'].filter(Boolean)
  for (const candidate of candidates) {
    if (routeLocales[candidate]) return routeLocales[candidate]
  }
  if (htmlLang) {
    const base = htmlLang.split('-')[0].toLowerCase()
    for (const [locale, faces] of Object.entries(routeLocales)) {
      if (locale === 'zh-TW') continue
      if (locale.split('-')[0].toLowerCase() === base) return faces
    }
  }
  return null
}

// 公开页与登录后应用页统一启用字体子集：应用页原先首屏会下 3 个字重 core+rest 共约 1.1MB，
// 命中单包清单且没有独立路由子集的中文页复用应用壳通用子集（3 字重合计约 120KB，
// 不再退到约 212KB 的 PublicFull），其余路由仍用 PublicFull；子集外字符按字体栈回落系统字体，
// 样式覆盖规则由主 CSS 末尾已追加的 publicFontManifest.style 提供。
function publicFontRouteAllowed(route) {
  if (!publicFontManifest) return false
  if (publicFontManifest.routeSet.has(route)) return true
  return !!(jsBundleManifest && jsBundleManifest.routes && Object.prototype.hasOwnProperty.call(jsBundleManifest.routes, route))
}

function rewritePublicFontsHtml(raw, routePath, localeHint) {
  if (!publicFontManifest) return raw
  const route = routePath === '/' ? '/' : String(routePath || '').split('?')[0]
  if (!publicFontRouteAllowed(route)) return raw
  const html = raw.toString('utf8')
  const routeLocaleFaces = publicRouteFontFacesFor(route, html, localeHint)
  const faceOf = (weight) => (
    routeLocaleFaces && routeLocaleFaces[weight] && routeLocaleFaces[weight].url
      ? routeLocaleFaces[weight]
      : publicFontManifest.faces[weight]
  )
  const weightByFile = { regular: '400', medium: '500', bold: '700' }
  const emitted = new Set()
  let replaced = 0
  let out = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/\brel=["']?preload/i.test(tag) || !/\bas=["']?font/i.test(tag)) return tag
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1] || ''
    const m = /\/fonts\/HarmonyOS_SansSC_(Regular|Medium|Bold)\.(?:core|rest)\.woff2(?:\?[^"']*)?$/i.exec(href)
    if (!m) return tag
    const weight = weightByFile[String(m[1]).toLowerCase()]
    const face = weight && faceOf(weight)
    if (!face) return tag
    replaced++
    if (emitted.has(weight)) return ''
    emitted.add(weight)
    return publicFontPreloadTag(face)
  })
  if (replaced === 0) return raw
  // 自定义字体族只在带了该属性的公开页生效；/login 等未改写页面继续走原 core/rest 字体，
  // 不会因为全局 CSS 新增了 @font-face 就多下载公开子集。
  out = out.replace(/<html\b([^>]*)>/i, (tag, attrs) => (
    /\bdata-ihui-public-font\b/i.test(attrs) ? tag : `<html${attrs} data-ihui-public-font="1">`
  ))
  let result = out
  // 第七轮补漏：RSC flight（:HL 资源提示 + 树里的 <link> 节点）仍带旧 core 字体 URL，
  // 水合后 React 会把旧预加载补回 <head>，额外下载约 234KB；公开页统一改写到当前路由子集 URL。
  result = result.replace(/\/fonts\/HarmonyOS_SansSC_(Regular|Medium|Bold)\.core\.woff2/g, (m, name) => {
    const weight = weightByFile[String(name).toLowerCase()]
    const face = weight && faceOf(weight)
    return face ? face.url : m
  })
  const missing = PUBLIC_FONT_WEIGHTS.filter((weight) => !emitted.has(weight) && faceOf(weight))
  if (missing.length) {
    const close = result.indexOf('</head>')
    if (close >= 0) {
      result = result.slice(0, close) + missing.map((weight) => publicFontPreloadTag(faceOf(weight))).join('') + result.slice(close)
    }
  }
  if (routeLocaleFaces) {
    const marker = '/* IHUI_PUBLIC_ROUTE_FONT_R8 */'
    if (!result.includes(marker)) {
      const routeCss = PUBLIC_FONT_WEIGHTS
        .filter((weight) => routeLocaleFaces[weight] && routeLocaleFaces[weight].url)
        .map((weight) => {
          const face = routeLocaleFaces[weight]
          let css = `@font-face{font-family:"IHUI Public Sans";font-style:normal;font-weight:${weight};font-display:swap;src:url("${face.url}") format("woff2");}`
          if (face.supp && face.supp.url && face.supp.unicodeRange) {
            css += `@font-face{font-family:"IHUI Public Sans";font-style:normal;font-weight:${weight};font-display:swap;src:url("${face.supp.url}") format("woff2");unicode-range:${face.supp.unicodeRange};}`
          }
          return css
        })
        .join('')
      const close = result.indexOf('</head>')
      if (routeCss && close >= 0) {
        result = result.slice(0, close) + `<style id="ihui-public-route-font">${marker}${routeCss}</style>` + result.slice(close)
      }
    }
  }
  return Buffer.from(result, 'utf8')
}

function rewritePublicFontLinkHeader(linkHeader, routePath, html, localeHint) {
  if (!linkHeader || !publicFontManifest) return linkHeader
  const route = routePath === '/' ? '/' : String(routePath || '').split('?')[0]
  if (!publicFontRouteAllowed(route)) return linkHeader
  const faces = publicRouteFontFacesFor(route, html, localeHint) || publicFontManifest.faces
  const weightByFile = { regular: '400', medium: '500', bold: '700' }
  return String(linkHeader).replace(/\/fonts\/HarmonyOS_SansSC_(Regular|Medium|Bold)\.(core|rest)\.woff2/g, (m, name) => {
    const weight = weightByFile[String(name).toLowerCase()]
    const face = weight && faces[weight]
    return face && face.url ? face.url : m
  })
}

function appendPublicFontCss(raw, contentType, url) {
  if (!publicFontManifest) return raw
  if (!/^text\/css\b/i.test(String(contentType || '')) && !/\.css(?:\?|$)/.test(String(url || ''))) return raw
  if (!raw.includes('HarmonyOS_SansSC_Regular.')) return raw
  const css = raw.toString('utf8')
  if (css.includes('IHUI_PUBLIC_FONT_FACE_V1')) return raw
  return Buffer.from(css + '\n/* IHUI_PUBLIC_FONT_FACE_V1 */\n' + publicFontManifest.style + '\n', 'utf8')
}

// fast.aizhs.top 直连入口的 REST/SSE/WS 已全部强制同源，上游模板自带的 api.aizhs.top
// preconnect/dns-prefetch 只会白开一条 TLS 连接并抢首屏带宽，边缘在返回前摘掉。
function isFastDirectHeaders(headers) {
  return requestHost({ headers }) === 'fast.aizhs.top'
}

function stripApiOriginHintsHtml(raw) {
  if (!raw) return raw
  const isBuf = Buffer.isBuffer(raw)
  const html = isBuf ? raw.toString('utf8') : String(raw)
  if (!html.includes('api.aizhs.top')) return raw
  const out = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const rel = /\brel=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag)
    const href = /\bhref=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag)
    const relVal = String(rel?.[1] ?? rel?.[2] ?? rel?.[3] ?? '').trim().toLowerCase()
    const hrefVal = String(href?.[1] ?? href?.[2] ?? href?.[3] ?? '').trim()
    if ((relVal === 'preconnect' || relVal === 'dns-prefetch') && /^https:\/\/api\.aizhs\.top\/?$/i.test(hrefVal)) return ''
    return tag
  })
  if (out === html) return raw
  return isBuf ? Buffer.from(out, 'utf8') : out
}

function stripApiOriginHintsLinkHeader(link) {
  if (!link) return link
  const parts = String(link).split(/,\s*(?=<)/)
  const kept = parts.filter((part) => !/^<https:\/\/api\.aizhs\.top\/?>;\s*rel=(?:preconnect|dns-prefetch)\b/i.test(part.trim()))
  return kept.length === parts.length ? link : kept.join(', ')
}

function servePublicFont(req, res, started) {
  const pathname = String(req.url || '').split('?')[0]
  const raw = publicFontCache.get(pathname)
  if (!raw) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  const headers = {
    'content-type': 'font/woff2',
    'content-length': String(raw.length),
    'cache-control': 'public, max-age=31536000, immutable',
    'access-control-allow-origin': '*',
    'cross-origin-resource-policy': 'cross-origin',
    'x-content-type-options': 'nosniff',
    'x-ihui-edge-cache': 'FONT',
  }
  applyAltSvc(headers)
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : raw)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms font ${raw.length}`)
  }
}

function loadJsBundleManifest(manifestName = 'manifest.json') {
  if (process.env.IHUI_LOCAL_EDGE_JS_BUNDLES === '0') return null
  try {
    const manifest = JSON.parse(readFileSync(join(JS_BUNDLE_DIR, manifestName), 'utf8'))
    if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.coreChunks) || !manifest.routes) return null
    const names = new Set([manifest.core, manifest.idle, ...Object.values(manifest.routes).flatMap((r) => (r ? [r.head, r.tail, r.extra, r.app] : []))].filter(Boolean))
    for (const name of names) {
      if (typeof name !== 'string' || !JS_BUNDLE_RE.test(name)) throw new Error(`bad bundle name ${name}`)
      const raw = readFileSync(join(JS_BUNDLE_DIR, name))
      const br = readFileSync(join(JS_BUNDLE_DIR, name + '.br'))
      const gz = readFileSync(join(JS_BUNDLE_DIR, name + '.gz'))
      jsBundleCache.set(name, { raw, br, gz })
    }
    // 2026-12-19(webpack 兼容)：核心 chunk 注册桩只对 Turbopack 运行时成立（它按原 chunk URL 重新拉脚本去 resolve Promise）。
    // webpack 构建的 chunk 是 JSONP 注册表，若把核心 chunk URL 改发 Turbopack 桩，任何动态 import 到这些 chunk 的页面
    // 都会拿到无效脚本。只有 manifest 核心块里存在 turbopack 运行时才启用桩；webpack 构建一律原样走静态缓存/上游。
    const hasTurbopackRuntime = manifest.coreChunks.some((u) => typeof u === 'string' && /\/turbopack-[^/]+\.js$/.test(u))
    jsBundleCoreChunks = hasTurbopackRuntime ? new Set(manifest.coreChunks.filter((u) => typeof u === 'string')) : null
    // 第八轮：动态详情模板正则（/news/[id]、/tags/[slug] 等）启动时编译一次；
    // manifest.routes 里仍保存模板键对应的合并包，精确路由优先，不会抢静态页。
    manifest.patternResolvers = Array.isArray(manifest.patterns)
      ? manifest.patterns
          .map((p) => {
            if (!p || typeof p.key !== 'string' || typeof p.regex !== 'string' || !manifest.routes[p.key]) return null
            try { return { key: p.key, regex: new RegExp(p.regex) } } catch { return null }
          })
          .filter(Boolean)
      : []
    return manifest
  } catch (err) {
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} js bundles disabled: ${err.message}`)
    return null
  }
}

function publicChunkScripts(html) {
  const urls = []
  const re = /<script\b([^>]*)><\/script>/gi
  let m
  while ((m = re.exec(html))) {
    const attrs = m[1] || ''
    if (/\bnoModule\b/i.test(attrs)) continue
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1]
    if (src && /^\/_next\/static\/chunks\/.+\.js$/.test(src)) urls.push(src)
  }
  return urls
}

// R51：流式渲染首屏依赖 requestAnimationFrame 启动第一帧；当窗口被遮挡/最小化/无合成器（肉眼可见窗口但 Chrome 判定不可见）时
// rAF 回调会被无限期挂起，页面永远停在“加载中”骨架（实测内置浏览器偶发 rAF 不触发，手动执行 $RV 才出页面）。
// 在 HTML 头部注入极轻兜底：rAF 120ms 未触发就用定时器补一帧并取消原生回调；正常浏览器 16ms 内触发会清掉定时器，无额外开销。
const RAF_FALLBACK_MARK = 'data-ihui-raf-fallback="1"'
const RAF_FALLBACK_SCRIPT = `<script ${RAF_FALLBACK_MARK}>(function(){if(self.__ihuiRafFallback)return;self.__ihuiRafFallback=1;var raf=self.requestAnimationFrame,caf=self.cancelAnimationFrame;if(typeof raf!=="function")return;var seq=0,entries={};function wrapped(cb){var done=false,timer=null,id=null,key;function cleanup(){if(timer!==null){clearTimeout(timer);timer=null}if(id!==null){delete entries[id];id=null}if(key!==undefined){delete entries[key];key=undefined}}function fire(ts){if(done)return;done=true;cleanup();cb(ts)}var entry={stop:function(){if(done)return;done=true;var nid=id;cleanup();if(nid!==null&&typeof caf==="function"){try{caf.call(self,nid)}catch(e){}}}};try{id=raf.call(self,function(ts){fire(ts)})}catch(e){id=null}if(id!==null){entries[id]=entry;key=id}else{key=1000000000+(++seq);entries[key]=entry}timer=setTimeout(function(){timer=null;if(done)return;var nid=id;id=null;if(nid!==null){delete entries[nid];if(typeof caf==="function"){try{caf.call(self,nid)}catch(e){}}}fire(performance.now())},120);return key}self.requestAnimationFrame=wrapped;self.cancelAnimationFrame=function(k){var e=entries[k];if(e){e.stop();return}if(typeof caf==="function"){try{caf.call(self,k)}catch(e){}}}})();</script>`
function injectRafFallbackHtml(raw) {
  if (!raw) return raw
  const html = raw.toString('utf8')
  if (html.includes(RAF_FALLBACK_MARK)) return raw
  const m = /<head\b[^>]*>/i.exec(html)
  if (!m) return raw
  const idx = m.index + m[0].length
  return Buffer.from(html.slice(0, idx) + RAF_FALLBACK_SCRIPT + html.slice(idx), 'utf8')
}

// 2026-12-21（李总定规：新联通网络经 Cloudflare 跨境持续丢包，www 入口必须稳定）：
// 全端直连/代理自动决策启动脚本，与 apps/web/src/lib/direct-route.ts 的 buildDirectRouteBootScript() 同源等值
// （那份源码已写好、CSP 已放行 https://fast.aizhs.top:8443 的 connect-src，但 layout.tsx 尚未内联 ⇒ 生产 HTML 里没有，
// 属「造好没装车」；在边缘 HTML 管线统一注入，公开页/登录页/登录后应用页一次覆盖，无需整包重建 Web）。
// 行为：www 页面异步探测直连入口 fast.aizhs.top:8443 的 /api/health（2s 超时），可达即整页 replace 到直连同路径
// （保留 query/hash）；fast 页面每 30s 探活，连续 2 次失败写 .aizhs.top 共享冷却 Cookie（ihui_direct_route=proxy，300s）
// 并整页回退 www；爬虫/iframe/旧版桌面壳跳过；仅 https://www.aizhs.top 与 https://fast.aizhs.top:8443 两个入口生效。
// CSP 依据：生产 CSP script-src 为 'self' 'unsafe-inline'（无 nonce，见 apps/web/src/config/csp.ts），内联脚本可执行。
const DIRECT_ROUTE_MARK = 'data-ihui-direct-route="1"'
const DIRECT_ROUTE_BOOT_SCRIPT = `<script ${DIRECT_ROUTE_MARK}>${buildDirectRouteBootScript()}</script>`
const DIRECT_ROUTE_SCRIPT_RE = /<script\s+data-ihui-direct-route="1"[^>]*>[\s\S]*?<\/script>/i
const DIRECT_ROUTE_BOOT_VERSION = 'ihui-dock-tab-'
function staleDirectRouteBootHtml(raw) {
  if (!raw) return false
  return raw.includes(DIRECT_ROUTE_MARK) && !raw.includes(DIRECT_ROUTE_BOOT_VERSION)
}
function injectDirectRouteBootHtml(raw) {
  if (!raw) return raw
  const html = raw.toString('utf8')
  const existing = DIRECT_ROUTE_SCRIPT_RE.exec(html)
  if (existing) {
    if (existing[0] === DIRECT_ROUTE_BOOT_SCRIPT) return raw
    return Buffer.from(html.slice(0, existing.index) + DIRECT_ROUTE_BOOT_SCRIPT + html.slice(existing.index + existing[0].length), 'utf8')
  }
  const m = /<head\b[^>]*>/i.exec(html)
  if (!m) return raw
  const idx = m.index + m[0].length
  return Buffer.from(html.slice(0, idx) + DIRECT_ROUTE_BOOT_SCRIPT + html.slice(idx), 'utf8')
}

function rewriteBundleScriptsHtml(raw, routePath) {
  const jsManifest = activeJsBundleManifest()
  if (!jsManifest) return raw
  const route = jsManifest.routes[routePath]
  if (!route) return raw
  const html = raw.toString('utf8')
  const found = publicChunkScripts(html)
  const idleChunks = Array.isArray(jsManifest.idleChunks) ? jsManifest.idleChunks : []
  const expected = [...jsManifest.coreChunks, ...idleChunks, ...(route.extraChunks || [])]
  // 同一模板的不同 slug/语言可能按内容条件省略某个路由可选分片（实测 /en|ja|ko/use-cases/ai-edu 比样例少 1 个
  // extraChunks 分片）：只要页面实际加载的分片都包含在本页合并包集合里就是安全子集，照常替换；
  // 出现合并包里没有的未知分片才回退上游原始 HTML，避免漏模块导致水合异常。
  if (!found.length) return raw
  const allowed = new Set(expected)
  for (const src of found) {
    if (!allowed.has(src)) return raw
  }
  let inserted = false
  let replaced = 0
  let out = html.replace(/<script\b([^>]*)><\/script>/gi, (tag, attrs) => {
    if (/\bnoModule\b/i.test(attrs)) return tag
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1]
    if (!src || !allowed.has(src)) return tag
    replaced++
    if (!inserted) {
      inserted = true
      // R26f：每页首屏用 app 合并包（core + 该页 route 独有 chunk），所有模块在首次水合前同步就位，
      // 不再有异步 chunk 等待造成的 React #412，也无需再发路由级 chunk 请求。
      // R39：head/tail 是跨路由共享缓存包，按 head → 本页 route 独有包 → tail 顺序同步执行；
// 首次访问字节数与旧 app 合并包相同，后续切页只下 15-40KB 独有包；旧 manifest 仍回退 app 单包。
      if (route.head && route.tail) {
        let split = `<script src="${JS_BUNDLE_PREFIX}${route.head}" defer="" fetchpriority="high"></script>`
        if (route.extra) split += `<script src="${JS_BUNDLE_PREFIX}${route.extra}" defer="" fetchpriority="high"></script>`
        split += `<script src="${JS_BUNDLE_PREFIX}${route.tail}" defer="" fetchpriority="high"></script>`
        return split
      }
      const appName = route.app || null
      let ins = `<script src="${JS_BUNDLE_PREFIX}${appName || jsManifest.core}" defer="" fetchpriority="high"></script>`
      if (!appName && route.extra) ins += `<script src="${JS_BUNDLE_PREFIX}${route.extra}" defer="" fetchpriority="high"></script>`
      return ins
    }
    return ''
  })
  if (replaced !== found.length) return raw
  // R17：现代浏览器不执行 noModule 兜底脚本，直接移除可少传一段无用 HTML；
  // 该旧浏览器兜底路径与合并后的 core 脚本不兼容，保留也没有意义。
  out = out.replace(/<script\b[^>]*\bnoModule\b[^>]*><\/script>/gi, '')
  // 第七轮：原 HTML 里 Next 为 webpack runtime 预加载的脚本已在 core 合并包内，
  // 不去掉会让浏览器白下一个 13KB 的重复 chunk 并占用预加载带宽。
  out = out.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/\brel=["']?preload/i.test(tag) || !/\bas=["']?script/i.test(tag)) return tag
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1] || ''
    return allowed.has(href) ? '' : tag
  })
  // 第十八轮：Turbopack 的运行时清单脚本会等待 otherChunks 各自的脚本先注册并 resolve；
  // 这些脚本已合并进 core/route，原标签被移除后 Promise 永不 resolve 会导致客户端一直不水合。
  // 合并包里所有模块工厂都已就位，清空 otherChunks 即可立即执行 runtimeModuleIds。
  out = out.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (tag, body) => {
    if (!/"runtimeModuleIds"/.test(body) || !/"otherChunks"/.test(body)) return tag
    return tag.replace(/"otherChunks":\[[^\]]*\]/, '"otherChunks":[]')
  })
  return injectRafFallbackHtml(Buffer.from(out, 'utf8'))
}

// 2026-12-19：登录后应用页（/chat、/master、/agent-workbench、/apps、/automations、各域首页等）也吃 JS 单包。
// 这些页按登录态/访客动态 SSR，不能像公开页那样按路由分桶缓存，所以逐请求缓冲回源 HTML，
// 只把首屏 <script src=/_next/static/chunks/*.js> 换成 head → 本页 extra → tail 三个合并包
// （HTML 其余字节原样保留，不动词库/flight/字体），再由边缘按客户端 Accept-Encoding 压缩下发。
// 脚本集合与 manifest 清单对不上（例如登录态额外注入 chunk）时原样回退上游内容，不会把页面改坏。
// Next afterFiles 重写把多个资讯子视图都映射到 /news/ai-news?desk=…，URL 保持独立但复用同一页面组件与分片；
// 这些地址不会出现在页面构建清单里，边缘必须按别名借用 /news/ai-news 的分片与 HTML 瘦身/缓存能力。
const BUNDLE_ROUTE_ALIAS_TARGET = '/news/ai-news'
const BUNDLE_ROUTE_ALIASES = new Map([
  ['/news/hot', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/stories', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/topics', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/daily', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/free-tokens', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/weekly', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/monthly', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/subscriptions', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/sources', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/leaderboard', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/reset', BUNDLE_ROUTE_ALIAS_TARGET],
  ['/news/agent', BUNDLE_ROUTE_ALIAS_TARGET],
])
const BUNDLE_ROUTE_ALIAS_PATTERNS = [
  /^\/news\/(?:daily|weekly|monthly)\/[A-Za-z0-9_-]+$/,
  /^\/news\/models\/[A-Za-z0-9_-]+$/,
]
function resolveBundleRouteKey(pathname, jsManifestOverride = null) {
  const jsManifest = jsManifestOverride || activeJsBundleManifest()
  if (!jsManifest || !jsManifest.routes) return null
  if (Object.prototype.hasOwnProperty.call(jsManifest.routes, pathname)) return pathname
  const alias = BUNDLE_ROUTE_ALIASES.get(pathname)
  if (alias && Object.prototype.hasOwnProperty.call(jsManifest.routes, alias)) return alias
  if (BUNDLE_ROUTE_ALIAS_PATTERNS.some((re) => re.test(pathname)) && Object.prototype.hasOwnProperty.call(jsManifest.routes, BUNDLE_ROUTE_ALIAS_TARGET)) return BUNDLE_ROUTE_ALIAS_TARGET
  const resolvers = jsManifest.patternResolvers
  if (Array.isArray(resolvers)) {
    for (const item of resolvers) {
      if (item && item.regex && item.regex.test(pathname)) return item.key
    }
  }
  return null
}

function captureStaleBundleRouteIndex(manifest) {
  if (!manifest || !manifest.routes || typeof manifest.routes !== 'object') return
  staleBundleRouteIndex = {
    keys: new Set(Object.keys(manifest.routes)),
    patterns: Array.isArray(manifest.patternResolvers) ? manifest.patternResolvers : [],
  }
}

// 合并包清单因活跃构建刚切换而被判过期时，按旧清单的已知应用路由继续走 HTML 瘦身；
// 单包改写函数本身在 jsBundleManifest 为空时都是原样返回，所以不会把脚本改坏。
function staleAppBundleRoutePath(req) {
  if (jsBundleManifest || !staleBundleRouteIndex) return null
  if (req.method !== 'GET') return null
  if (req.headers.authorization || req.headers.rsc || req.headers['next-router-state-tree'] ||
      req.headers['next-router-prefetch'] || req.headers.purpose) return null
  const pathname = String(req.url || '').split('?')[0]
  if (isAuthShellPathname(pathname)) return null
  if (staleBundleRouteIndex.keys.has(pathname)) return { pathname, key: pathname }
  for (const item of staleBundleRouteIndex.patterns) {
    if (item && item.regex && item.regex.test(pathname)) return { pathname, key: item.key }
  }
  return null
}

// 2026-12-24：这些静态应用外壳页匿名 200、匿名/登录态 HTML 完全一致，但不在 JS 合并包清单里，
// 带登录 Cookie 访问会绕过 Next 静态缓存落回逐请求 SSR（/edu 实测 0.37s，并发时放大到秒级）。
// 纳入同一套动态外壳缓存与预热，复用既有无个人数据缓存键（登录 Cookie 不进桶）。
const APP_SHELL_UNBUNDLED_ROUTES = new Set(['/edu', '/hr', '/member', '/publish'])

// 2026-12-24：登录后才可访问的后台/教务外壳页（/admin/**、/edu/edu-management/**，226 条）也合并首屏脚本并缓存，
// 但缓存路由必须先通过访问令牌签名校验，且缓存键绑定登录主体；匿名/过期/伪造令牌一律回源交给站点既有守卫处理。
// 这样既不会把管理页外壳暴露给未登录访客，也避免多用户之间串页。
function isAuthShellPathname(pathname) {
  const p = String(pathname || '')
  if (p === '/admin/unauthorized') return false
  return p === '/admin' || p.startsWith('/admin/') || p === '/edu/edu-management' || p.startsWith('/edu/edu-management/')
}
let authShellJwtSecretCache
let authShellJwtSecretLoaded = false
function authShellJwtSecret() {
  if (authShellJwtSecretLoaded) return authShellJwtSecretCache || ''
  authShellJwtSecretLoaded = true
  let secret = String(process.env.JWT_SECRET || '').trim()
  if (!secret) {
    try {
      const envText = readFileSync(resolve(HERE, '..', '..', 'apps', 'api', '.env'), 'utf8')
      for (const rawLine of envText.split(/\r?\n/)) {
        const line = rawLine.trim().replace(/^export\s+/, '')
        if (!line.startsWith('JWT_SECRET=')) continue
        let value = line.slice('JWT_SECRET='.length).trim()
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        if (value) { secret = value; break }
      }
    } catch {}
  }
  authShellJwtSecretCache = secret
  if (!secret) console.warn(`${new Date().toISOString()} auth shell cache disabled: JWT_SECRET unavailable`)
  return secret
}
function authShellPrincipalKey(roleId) {
  return crypto.createHash('sha256').update(`auth-shell-role:${Number(roleId) || 0}`).digest('hex').slice(0, 16)
}
let authShellPrewarmTokenCache = null
function authShellPrewarmToken() {
  const secret = authShellJwtSecret()
  if (!secret) return ''
  const now = Math.floor(Date.now() / 1000)
  if (authShellPrewarmTokenCache && authShellPrewarmTokenCache.expiresAt > now + 120) return authShellPrewarmTokenCache.token
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(JSON.stringify({
    sub: 'ihui-edge-prewarm',
    roleId: 1,
    type: 'access',
    iss: 'ihui-ai',
    aud: 'ihui-ai-users',
    iat: now,
    exp: now + 3600,
  })).toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url')
  authShellPrewarmTokenCache = { token: `${header}.${payload}.${sig}`, expiresAt: now + 3600 }
  return authShellPrewarmTokenCache.token
}
function verifyAuthShellAccessToken(token) {
  const secret = authShellJwtSecret()
  if (!secret || !token) return null
  const parts = String(token).split('.')
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'))
    if (!header || header.alg !== 'HS256') return null
    const expected = crypto.createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest()
    const actual = Buffer.from(parts[2], 'base64url')
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    if (!payload || typeof payload !== 'object') return null
    if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return null
    if (payload.iss !== 'ihui-ai' || payload.aud !== 'ihui-ai-users') return null
    if (payload.type === 'refresh') return null
    if (typeof payload.sub !== 'string' || !payload.sub) return null
    return { principalKey: authShellPrincipalKey(payload.roleId ?? 0) }
  } catch {
    return null
  }
}
function authShellRouteFor(req) {
  if (!jsBundleManifest || !jsBundleManifest.routes) return null
  if (req.method !== 'GET' || req.headers.authorization) return null
  if (req.headers.rsc || req.headers['next-router-state-tree'] || req.headers['next-router-prefetch'] || req.headers.purpose) return null
  const rawUrl = String(req.url || '')
  if (!rawUrl.startsWith('/') || rawUrl.length > 2048) return null
  const pathname = rawUrl.split('?')[0]
  if (!isAuthShellPathname(pathname)) return null
  const route = jsBundleManifest.routes[pathname]
  if (!route || !route.head || !route.tail) return null
  const token = parseCookieMap(req.headers.cookie).auth_token
  const principal = token ? verifyAuthShellAccessToken(token) : null
  if (!principal) return null
  return { pathname, key: pathname, principalKey: principal.principalKey }
}
function dynamicBundleRoutePath(req) {
  if (!jsBundleManifest || !jsBundleManifest.routes) return null
  if (req.method !== 'GET') return null
  if (req.headers.authorization || req.headers.rsc || req.headers['next-router-state-tree'] ||
      req.headers['next-router-prefetch'] || req.headers.purpose) return null
  const pathname = String(req.url || '').split('?')[0]
  if (isAuthShellPathname(pathname)) return null
  const key = resolveBundleRouteKey(pathname)
  if (!key) {
    if (APP_SHELL_UNBUNDLED_ROUTES.has(pathname)) return { pathname, key: pathname }
    return null
  }
  const route = jsBundleManifest.routes[key]
  if (!route || !route.head || !route.tail) return null
  return { pathname, key }
}

// 103 的字体预加载必须与实际 HTML 一致：公开路由按 locale 取精确子集，应用路由才回落到 Full 常用字子集。
// 此前一律预加载 PublicFull（212KB），浏览器随后又按 HTML 里的路由子集再下一次（如 /community 仅 21KB），白耗 10 倍字体流量。
function earlyHintFontFacesFor(req, bundleKey) {
  if (!publicFontManifest) return null
  const routeLocales = publicFontManifest.routeFaces && publicFontManifest.routeFaces[bundleKey]
  const localeRaw = req && req.headers ? parseCookieMap(req.headers.cookie).locale : ''
  const locale = bundleKey === '/en' ? 'en' : (HOME_LOCALES.has(localeRaw) ? localeRaw : 'zh-CN')
  if (routeLocales) {
    const faces = routeLocales[locale] || routeLocales['zh-CN']
    if (faces) return faces
  } else if (locale === 'en') {
    const rootEn = publicFontManifest.routeFaces && publicFontManifest.routeFaces['/'] && publicFontManifest.routeFaces['/'].en
    if (rootEn) return rootEn
  }
  return publicFontManifest.faces
}

function writeEarlyHintsLinks(res, links) {
  if (!res || !Array.isArray(links) || !links.length || typeof res.writeEarlyHints !== 'function' || res.headersSent || res.writableEnded || res.destroyed) return false
  const sent = res._ihuiEarlyHintHrefs || (res._ihuiEarlyHintHrefs = new Set())
  const fresh = []
  for (const line of links) {
    if (!line) continue
    const m = /^<([^>]+)>/.exec(line)
    const key = m ? m[1] : line
    if (sent.has(key)) continue
    sent.add(key)
    fresh.push(line)
  }
  if (!fresh.length) return false
  res._ihuiEarlyHintsSent = true
  try { res.writeEarlyHints({ link: fresh }); return true } catch { return false }
}

function routeEarlyHintLinks(req, bundleKey) {
  const links = []
  if (!bundleKey) return links
  const route = jsBundleManifest && jsBundleManifest.routes && jsBundleManifest.routes[bundleKey]
  if (!route || !route.head || !route.tail) return links
  const css = cssBundleManifest && cssBundleManifest.routes && cssBundleManifest.routes[bundleKey]
  if (css && css.bundle && CSS_BUNDLE_RE.test(css.bundle)) {
    links.push(`<${CSS_BUNDLE_PREFIX}${css.bundle}>; rel=preload; as=style`)
  }
  for (const name of [route.head, route.extra, route.tail].filter(Boolean)) {
    links.push(`<${JS_BUNDLE_PREFIX}${name}>; rel=preload; as=script`)
  }
  const fontFaces = earlyHintFontFacesFor(req, bundleKey)
  if (fontFaces) {
    for (const weight of PUBLIC_FONT_WEIGHTS) {
      const face = fontFaces[weight]
      if (face && face.url) links.push(`<${face.url}>; rel=preload; as="font"; crossorigin="anonymous"; type="font/woff2"`)
    }
  }
  return links
}

function sendBundleEarlyHints(req, res, bundleKey) {
  try {
    writeEarlyHintsLinks(res, routeEarlyHintLinks(req, bundleKey))
  } catch {}
}

// 只提取真正影响 SSR 输出的匿名偏好 cookie（locale / 展示币种 / 汇率快照）；
// 登录态、主题、埋点等 cookie 一律不进缓存键，既不串个人数据也能让登录用户共享页面壳。
function dynamicHtmlCacheCookieKey(cookieHeader) {
  const picked = Object.create(null)
  for (const part of String(cookieHeader || '').split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    const name = part.slice(0, idx).trim()
    if (!DYNAMIC_HTML_CACHE_COOKIE_NAMES.includes(name)) continue
    let value = part.slice(idx + 1).trim()
    // 币种 auto 与未设置同义（都跟随语言），归一后同一份页面壳可复用。
    if (name === 'ihui-display-currency' && value.toLowerCase() === 'auto') value = ''
    // sidebar-collapsed 决定 RootLayout 的 SSR 侧栏初始态：true 单独成桶，false/缺失都按展开态归一为空桶。
    if (name === 'sidebar-collapsed' && value !== 'true') value = ''
    // locale=zh-CN 与未设置 locale 都走默认语言，实测 /dashboard/workspace/settings/agent-canvas
    // 逐字节一致；归一到同一桶后显式中文 Cookie 也能直接命中默认预热壳。
    if (name === 'locale' && value === 'zh-CN') value = ''
    picked[name] = value
  }
  return DYNAMIC_HTML_CACHE_COOKIE_NAMES.map((name) => `${name}=${picked[name] || ''}`).join('&')
}

// 服务端只在展示币种为 auto 时读 Accept-Language，且只区分「是否 en 开头」（en → USD，其余 → CNY）。
// 原始语言头在不同浏览器写法各异（zh-CN、zh-CN,zh;q=0.9…），直接进键会把同一份页面拆成很多桶；
// 归一到 en / other 两档后，不同浏览器与系统语言写法命中同一份页面壳。
function dynamicHtmlLanguageBucket(acceptLanguage) {
  return String(acceptLanguage || '').trim().toLowerCase().startsWith('en') ? 'en' : 'other'
}

function dynamicHtmlCacheKey(req) {
  if (!(DYNAMIC_HTML_CACHE_TTL_MS > 0)) return ''
  if (req.method !== 'GET') return ''
  // 带 Bearer 令牌的多为接口/程序调用，不参与页面壳缓存；浏览器页面请求不带该头。
  if (req.headers.authorization) return ''
  const url = String(req.url || '')
  if (!url.startsWith('/') || url.length > 2048) return ''
  // R59：合并包清单在蓝绿切流后要等 watcher 重建，旧判据要求 jsBundleManifest 非空，
  // 导致这 1~5 分钟空窗期动态页壳缓存整段失效、每次刷新都回源 550KB HTML 现裁。
  // 改用活跃构建签名（配色+构建 SHA）做构建键：切流即换桶，清单过期也照常缓存命中。
  const buildKey = activeWebBuildSignature
    ? (webBuildRevision(activeWebBuildSignature) || activeWebBuildSignature)
    : String(jsBundleManifest?.builtAt || jsBundleManifest?.head || '')
  if (!buildKey) return ''
  // R50：服务端组件不按 User-Agent 分支（已实测桌面/手机 UA 返回的归一化 HTML 完全一致），
  // 去掉 UA 维度后手机、平板与不同浏览器版本共享同一份页面壳，跨设备命中率显著提高。
  return `${buildKey}\n${requestHost(req)}\n${url}\n${dynamicHtmlLanguageBucket(req.headers['accept-language'])}\n${dynamicHtmlCacheCookieKey(req.headers.cookie)}`
}

// 备色暂存的动态应用外壳以「主机+路径+语言桶+匿名偏好」为键（不含构建前缀），切流后新构建
// 生成的 dynamicHtmlCache 键只多最前面的构建身份，可直接对应命中。
function dynamicStagedDescriptor(host, url, acceptLanguage, cookie) {
  const normalizedHost = String(host || '').trim().toLowerCase().split(':')[0]
  return `${normalizedHost}\n${String(url || '')}\n${dynamicHtmlLanguageBucket(acceptLanguage)}\n${dynamicHtmlCacheCookieKey(cookie)}`
}

function dynamicStagedDescriptorForReq(req) {
  return dynamicStagedDescriptor(requestHost(req), req.url, req.headers['accept-language'], req.headers.cookie)
}

function takeAdoptedStagedDynamicHtml(req) {
  if (!adoptedStagedHtml || !adoptedStagedHtml.dynamicEntries) return null
  const revision = webBuildRevision(activeWebBuildSignature)
  if (adoptedStagedHtml.revision !== revision) return null
  return adoptedStagedHtml.dynamicEntries.get(dynamicStagedDescriptorForReq(req)) || null
}

function dynamicHtmlFlightOf(entry) {
  if (!entry.flightAsset || !entry.flightName) return
  if (!flightLiveCache.has(entry.flightName)) {
    flightLiveCache.set(entry.flightName, entry.flightAsset)
    pruneFlightCache(flightLiveCache, FLIGHT_LIVE_CACHE_MAX_ENTRIES, FLIGHT_LIVE_CACHE_PROTECT_MS)
  }
}

function readDynamicHtmlCache(key) {
  const entry = dynamicHtmlCache.get(key)
  if (!entry) return null
  const now = Date.now()
  if (entry.expiresAt <= now) {
    // 新鲜期过了：陈旧窗口内仍可先返回旧匿名外壳，由调用方同时触发一次后台刷新。
    if ((entry.staleUntil || 0) <= now) {
      dynamicHtmlCache.delete(key)
      return null
    }
  }
  // LRU：命中后挪到队尾，避免常访问的路由被新页面挤出。
  dynamicHtmlCache.delete(key)
  dynamicHtmlCache.set(key, entry)
  // flight 资产可能因缓存上限被淘汰，命中 HTML 前先补回同一份字节，防止页面 404 卡骨架屏。
  dynamicHtmlFlightOf(entry)
  return entry
}

function finalizeDynamicHtmlCacheEntry(status, outHeaders, body, compressible, rewrote) {
  if (status !== 200 || !compressible || !Buffer.isBuffer(body)) return null
  // 带 Set-Cookie 的响应、超长页面或启用了逐请求 nonce 的页面不缓存；
  // 当前生产 CSP 走 unsafe-inline 无 nonce，若未来切回 nonce 分支则自动退回实时回源。
  if (outHeaders['set-cookie'] || body.length > 2 * 1024 * 1024) return null
  const htmlText = body.toString('utf8')
  const csp = String(outHeaders['content-security-policy'] || '')
  if (/'nonce-/.test(csp) || /\snonce="/i.test(htmlText)) return null
  const flightPath = flightAssetPathOfHtml(htmlText)
  const flightName = flightPath.startsWith(FLIGHT_LIVE_PREFIX) ? flightPath.slice(FLIGHT_LIVE_PREFIX.length) : ''
  const headers = { ...outHeaders }
  delete headers.etag
  delete headers['content-length']
  // 动态页外壳是匿名共享缓存（键已剥离登录态与个人 cookie）：允许浏览器保存副本并在每次
  // 导航时带 ETag 回来校验，命中 304 零正文；仍为 no-cache，切流/重建后 ETag 变化会立刻拿新页。
  headers['cache-control'] = 'private, no-cache'
  appendVary(headers, 'Accept-Encoding')
  const now = Date.now()
  return {
    status,
    headers,
    body,
    compressible,
    rewrote,
    etag: `W/"${body.length.toString(16)}-${crypto.createHash('sha1').update(body).digest('hex').slice(0, 16)}"`,
    flightName,
    flightAsset: flightName ? flightLiveCache.get(flightName) || null : null,
    encoded: Object.create(null),
    expiresAt: now + DYNAMIC_HTML_CACHE_TTL_MS,
    staleUntil: now + DYNAMIC_HTML_CACHE_TTL_MS + DYNAMIC_HTML_STALE_MS,
    lastRefreshAt: 0,
  }
}

function storeDynamicHtmlCache(key, status, outHeaders, body, compressible, rewrote) {
  if (!key) return
  const entry = finalizeDynamicHtmlCacheEntry(status, outHeaders, body, compressible, rewrote)
  if (!entry) return
  const existed = dynamicHtmlCache.has(key)
  dynamicHtmlCache.delete(key)
  dynamicHtmlCache.set(key, entry)
  if (!existed) notePreparedCacheMutation()
  while (dynamicHtmlCache.size > DYNAMIC_HTML_CACHE_MAX_ENTRIES) {
    const oldest = dynamicHtmlCache.keys().next().value
    if (oldest === undefined) break
    dynamicHtmlCache.delete(oldest)
  }
  dynamicHtmlFlightOf(entry)
}

function etagMatchesIfNoneMatch(inm, etag) {
  if (!inm || !etag) return false
  const normalize = (tag) => tag.trim().replace(/^W\//i, '')
  const target = normalize(etag)
  return String(inm).split(',').some((part) => {
    const tag = part.trim()
    if (!tag) return false
    if (tag === '*') return true
    return normalize(tag) === target
  })
}

function finishDynamicHtml(req, res, started, status, outHeaders, body, compressible, rewrote, cacheEncoded, etag) {
  const enc = compressible ? pickEncoding(req.headers['accept-encoding']) : null
  const finish = (finalBody, usedEnc) => {
    if (res.headersSent || res.writableEnded || res.destroyed) return
    const headers = { ...outHeaders }
    const outBuf = Buffer.isBuffer(finalBody) ? finalBody : Buffer.from(String(finalBody), 'utf8')
    if (usedEnc) Object.assign(headers, compressionHeaders(headers, usedEnc))
    if (etag) headers.etag = etag
    if (rewrote) headers['x-ihui-edge-jsbundle'] = '1'
    headers['content-length'] = String(outBuf.length)
    res.writeHead(status, headers)
    res.end(req.method === 'HEAD' ? undefined : outBuf)
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${status} ${Date.now() - started}ms dynamic-html${rewrote ? ' bundle' : ''}${usedEnc ? ' ' + usedEnc : ''} ${outBuf.length}`)
    }
  }
  if (!enc) { finish(body, null); return }
  const cached = cacheEncoded ? cacheEncoded[enc] : null
  const pending = cached || compressBuffer(body, enc, 6)
  if (cacheEncoded && !cached) cacheEncoded[enc] = pending
  pending.then((compressed) => finish(compressed, enc), () => finish(body, null))
}

// R63（2026-12-22）：RSC 导航/预取负载的 chunk 地址改写。
// 合并包生效的页面里核心 chunk 已打进 head/tail 合并包并注册为 resolved，但 Next 导航返回的
// Flight 仍写原始 /_next/static/chunks/*.js —— Turbopack 运行时的短路表只认 /__edge/chunks/
// 前缀，导致导航时把 40+ 个核心 chunk 重新下载执行一遍（实测 2MB+ 脚本、1.7s 长任务）。
// 这里与首屏 Flight（externalizeFlightHtml）同口径：只改 .js，CSS 保持原路径。
const RSC_CHUNK_REF_RE = /\/_next\/static\/chunks\/([A-Za-z0-9_.-]+\.js)/g

function rewriteRscChunkRefs(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) return buf
  if (buf.indexOf('/_next/static/chunks/') < 0) return buf
  const text = buf.toString('utf8')
  const next = text.replace(RSC_CHUNK_REF_RE, '/__edge/chunks/static/chunks/$1')
  return next === text ? buf : Buffer.from(next, 'utf8')
}

function rscChunkRewriteEnabled(req) {
  if (!jsBundleManifest || !jsBundleCoreChunks || jsBundleCoreChunks.size === 0) return false
  if (req.method !== 'GET') return false
  if (String(req.headers.rsc || '') !== '1') return false
  // 只有当前页本身走合并包（已装好核心包）时才改写，避免未套用合并包的页面拿到核心桩。
  const ref = String(req.headers.referer || '')
  if (!ref) return false
  try {
    const refUrl = new URL(ref)
    const key = resolveBundleRouteKey(refUrl.pathname)
    if (!key) return false
    const route = jsBundleManifest.routes && jsBundleManifest.routes[key]
    return Boolean(route && ((route.head && route.tail) || route.app))
  } catch {
    return false
  }
}

function rscPrefetchCacheKey(req) {
  if (!(RSC_PREFETCH_CACHE_TTL_MS > 0)) return ''
  if (req.method !== 'GET' || req.headers.authorization || req.headers.range) return ''
  if (String(req.headers.rsc || '') !== '1') return ''
  if (String(req.headers['next-router-prefetch'] || '') !== '1') return ''
  const url = String(req.url || '')
  if (!url.startsWith('/') || url.length > 2048) return ''
  const pathname = url.split('?')[0]
  // 不依赖单包清单新鲜度：蓝绿切流后的单包重建空窗期也要继续给预取加速。
  if (pathname === '/api' || pathname.startsWith('/api/') || pathname === '/ws' || pathname.startsWith('/ws/')) return ''
  if (pathname.startsWith('/_next/') || pathname.startsWith('/__edge/')) return ''
  // 受保护页面外壳的 RSC 预取必须验签并按角色分桶；匿名/伪造令牌直接绕过缓存回到原鉴权链路。
  let authBucket = ''
  if (isAuthShellPathname(pathname)) {
    const token = parseCookieMap(req.headers.cookie).auth_token
    const principal = token ? verifyAuthShellAccessToken(token) : null
    if (!principal) return ''
    authBucket = `\nAUTH:${principal.principalKey}`
  }
  const stateTree = String(req.headers['next-router-state-tree'] || '')
  const segment = String(req.headers['next-router-segment-prefetch'] || '')
  const nextUrl = String(req.headers['next-url'] || '')
  if (stateTree.length + segment.length + nextUrl.length > 32768) return ''
  const buildKey = activeWebBuildSignature
    ? (webBuildRevision(activeWebBuildSignature) || activeWebBuildSignature)
    : String(jsBundleManifest?.builtAt || jsBundleManifest?.head || '')
  const rewriteFlag = rscChunkRewriteEnabled(req) ? 'rsc-rewrite' : 'rsc-raw'
  return `${buildKey}\n${requestHost(req)}\n${url}\n${dynamicHtmlCacheCookieKey(req.headers.cookie)}\n${dynamicHtmlLanguageBucket(req.headers['accept-language'])}\n${segment}\n${nextUrl}\n${stateTree}\n${rewriteFlag}${authBucket}`
}

function readRscPrefetchCache(key) {
  const entry = rscPrefetchCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    rscPrefetchCache.delete(key)
    return null
  }
  rscPrefetchCache.delete(key)
  rscPrefetchCache.set(key, entry)
  return entry
}

function storeRscPrefetchCache(key, status, outHeaders, body) {
  if (!key || status !== 200 || !Buffer.isBuffer(body)) return
  if (body.length > RSC_PREFETCH_CACHE_MAX_BODY) return
  if (outHeaders['set-cookie'] || outHeaders['content-encoding']) return
  if (/'nonce-/.test(String(outHeaders['content-security-policy'] || ''))) return
  if (!/^text\/x-component/i.test(String(outHeaders['content-type'] || ''))) return
  const headers = { ...outHeaders }
  delete headers.etag
  delete headers['content-length']
  const entry = {
    status,
    headers,
    body,
    encoded: Object.create(null),
    expiresAt: Date.now() + RSC_PREFETCH_CACHE_TTL_MS,
  }
  rscPrefetchCache.delete(key)
  rscPrefetchCache.set(key, entry)
  while (rscPrefetchCache.size > RSC_PREFETCH_CACHE_MAX_ENTRIES) {
    const oldest = rscPrefetchCache.keys().next().value
    if (oldest === undefined) break
    rscPrefetchCache.delete(oldest)
  }
}

function finishRscPrefetch(req, res, started, status, outHeaders, body, encodedCache, hit) {
  const ct = String(outHeaders['content-type'] || '')
  const compressible = status === 200 && body.length >= 512 && COMPRESSIBLE_TYPE.test(ct) && !outHeaders['content-encoding']
  const enc = compressible ? pickEncoding(req.headers['accept-encoding']) : null
  const finish = (finalBody, usedEnc) => {
    if (res.headersSent || res.writableEnded || res.destroyed) return
    const headers = { ...outHeaders }
    const outBuf = Buffer.isBuffer(finalBody) ? finalBody : Buffer.from(String(finalBody), 'utf8')
    if (usedEnc) Object.assign(headers, compressionHeaders(headers, usedEnc))
    if (hit) headers['x-ihui-edge-cache'] = 'RSC-PREFETCH-HIT'
    headers['content-length'] = String(outBuf.length)
    res.writeHead(status, headers)
    res.end(req.method === 'HEAD' ? undefined : outBuf)
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${status} ${Date.now() - started}ms rsc-prefetch${hit ? ' hit' : ''}${usedEnc ? ' ' + usedEnc : ''} ${outBuf.length}`)
    }
  }
  if (!enc) { finish(body, null); return }
  const cached = encodedCache ? encodedCache[enc] : null
  const pending = cached || compressBuffer(body, enc, 6)
  if (encodedCache && !cached) encodedCache[enc] = pending
  pending.then((compressed) => finish(compressed, enc), () => finish(body, null))
}

function serveRscPrefetch(req, res, started, cacheKey) {
  const hit = readRscPrefetchCache(cacheKey)
  if (hit) {
    finishRscPrefetch(req, res, started, hit.status, hit.headers, hit.body, hit.encoded, true)
    return
  }
  const rewriteRefs = rscChunkRewriteEnabled(req)
  const candidates = webUpstreamCandidates()
  const attempt = (idx) => {
    if (res.headersSent || res.writableEnded || res.destroyed) return
    const port = candidates[idx]
    const isLast = idx >= candidates.length - 1
    let moved = false
    const retryNext = () => {
      if (moved || isLast || res.headersSent || res.writableEnded || res.destroyed) return false
      moved = true
      attempt(idx + 1)
      return true
    }
    const headers = { ...upstreamHeaders(req), 'accept-encoding': 'identity' }
    const upstream = http.request(
      { host: UPSTREAM_HOST, port, method: 'GET', path: req.url, headers, timeout: WEB_DIRECT_TIMEOUT_MS },
      (up) => {
        const chunks = []
        let total = 0
        let overflow = false
        up.on('data', (chunk) => {
          total += chunk.length
          if (!overflow && total <= 16 * 1024 * 1024) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
        up.on('error', (err) => { if (!res.headersSent) { if (!retryNext()) sendBadGateway(res, err) } })
        up.on('end', () => {
          if (res.headersSent || res.writableEnded || res.destroyed) return
          const status = up.statusCode || 502
          if (retryableWebStatus(status) && retryNext()) return
          if (overflow) {
            res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
            res.end('upstream rsc too large')
            return
          }
          const outHeaders = applyAltSvc(responseHeaders(up))
          delete outHeaders.etag
          delete outHeaders['content-length']
          const rawBody = Buffer.concat(chunks)
          const body = rewriteRefs && status === 200 ? rewriteRscChunkRefs(rawBody) : rawBody
          if (body !== rawBody) outHeaders['x-ihui-edge-rsc-rewrite'] = '1'
          let encodedCache = null
          if (cacheKey && status === 200) {
            storeRscPrefetchCache(cacheKey, status, outHeaders, body)
            const stored = rscPrefetchCache.get(cacheKey)
            if (stored) encodedCache = stored.encoded
          }
          finishRscPrefetch(req, res, started, status, outHeaders, body, encodedCache, false)
        })
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
    upstream.on('error', (err) => { if (!res.headersSent) { if (!retryNext()) sendBadGateway(res, err) } })
    upstream.end()
  }
  attempt(0)
}

// R50：把「回源 → 改写单包/字体/flight → 写缓存」收敛成一个公共函数，
// 前台冷回源与陈旧缓存后台刷新共用同一条路径，避免两份改写逻辑漂移。
const WEB_DIRECT_TIMEOUT_MS = Number(process.env.IHUI_LOCAL_EDGE_WEB_TIMEOUT_MS || 8000)

function retryableWebStatus(status) {
  return status === 502 || status === 503 || status === 504
}

async function transformDynamicHtmlResponse(req, bundleKey, status, outHeaders, rawBody, opts = {}) {
  const lowPriority = opts.lowPriority !== undefined
    ? Boolean(opts.lowPriority)
    : Boolean(req.headers['x-ihui-edge-prewarm'])
  const manifestOverride = opts.manifestOverride || null
  let body = rawBody
  const ct = String(outHeaders['content-type'] || '')
  const compressible = /^text\/html/i.test(ct) && !outHeaders['content-encoding']
  let rewrote = false
  if (compressible && status === 200) {
    body = await runTransformStage(() => shrinkAppPageMessagesHtml(injectDirectRouteBootHtml(body), bundleKey), lowPriority, manifestOverride)
    const next = await runTransformStage(() => rewriteBundleScriptsHtml(body, bundleKey), lowPriority, manifestOverride)
    if (next !== body) { body = next; rewrote = true }
    const fonted = await runTransformStage(() => rewritePublicFontsHtml(body, bundleKey, ''), lowPriority, manifestOverride)
    if (Buffer.isBuffer(fonted) && !fonted.equals(body)) body = fonted
    const cssRewritten = await runTransformStage(() => rewriteCssBundleHtml(body, String(req.url || '').split('?')[0] || '/'), lowPriority, manifestOverride)
    if (Buffer.isBuffer(cssRewritten) && !cssRewritten.equals(body)) body = cssRewritten
    const flighted = await runTransformStage(() => externalizeFlightHtml(body, true, bundleKey, opts.allowSharedAsset === true), lowPriority, manifestOverride)
    if (flighted !== body) { body = flighted; rewrote = true }
    await runTransformStage(() => {
      if (outHeaders.link) outHeaders.link = rewritePublicFontLinkHeader(outHeaders.link, bundleKey, body.toString('utf8'), '')
      appendBundleLinkHeader(outHeaders, bundleKey, body.toString('utf8'))
      retargetFlightLinkHeader(outHeaders, body.toString('utf8'))
      if (isFastDirectHeaders(req.headers)) {
        body = stripApiOriginHintsHtml(body)
        if (outHeaders.link) outHeaders.link = stripApiOriginHintsLinkHeader(outHeaders.link)
      }
      return body
    }, lowPriority, manifestOverride)
  }
  delete outHeaders.etag
  delete outHeaders['content-length']
  return { status, outHeaders, body, compressible, rewrote }
}

function fetchDynamicHtmlTransformed(req, bundleKey, cacheKey, cb, opts = {}) {
  const headers = { ...upstreamHeaders(req), 'accept-encoding': 'identity' }
  const candidates = webUpstreamCandidates()
  let done = false
  const finish = (result) => {
    if (done) return
    done = true
    cb(result)
  }
  const attempt = (idx) => {
    if (done) return
    const port = candidates[idx]
    const isLast = idx >= candidates.length - 1
    let moved = false
    const retryNext = () => {
      if (moved || done || isLast) return false
      moved = true
      attempt(idx + 1)
      return true
    }
    const upstream = http.request(
      { host: UPSTREAM_HOST, port, method: 'GET', path: req.url, headers, timeout: WEB_DIRECT_TIMEOUT_MS },
      (up) => {
        const chunks = []
        let total = 0
        let overflow = false
        up.on('data', (chunk) => {
          total += chunk.length
          if (!overflow && total <= 16 * 1024 * 1024) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
        up.on('error', (err) => { if (!retryNext()) finish({ error: err }) })
        up.on('end', async () => {
          if (done) return
          const status = up.statusCode || 502
          if (retryableWebStatus(status) && retryNext()) return
          const outHeaders = applyAltSvc(responseHeaders(up))
          if (overflow) {
            finish({ error: new Error('upstream html too large'), tooLarge: true })
            return
          }
          let built
          try {
            built = await transformDynamicHtmlResponse(req, bundleKey, status, outHeaders, Buffer.concat(chunks), opts)
          } catch (err) {
            finish({ error: err })
            return
          }
          if (done) return
          let stored = null
          if (cacheKey && status === 200 && built.compressible) {
            storeDynamicHtmlCache(cacheKey, status, built.outHeaders, built.body, built.compressible, built.rewrote)
            stored = dynamicHtmlCache.get(cacheKey) || null
          }
          finish({ ...built, stored })
        })
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
    upstream.on('error', (err) => { if (!retryNext()) finish({ error: err }) })
    upstream.end()
  }
  attempt(0)
}

function hydrateDynamicHtmlTransformed(req, bundleKey, cacheKey, staged, cb, opts = {}) {
  const adopted = adoptedStagedHtml
  const revision = adopted && adopted.revision
  const lowPriority = Boolean(req.headers['x-ihui-edge-prewarm'])
  let settled = false
  const finishOnce = (result) => {
    if (settled) return
    settled = true
    cb(result)
  }
  const dropStaged = () => {
    if (adopted && adoptedStagedHtml === adopted && adopted.dynamicEntries && staged.key) {
      adopted.dynamicEntries.delete(staged.key)
    }
  }
  ;(async () => {
    try {
      const raw = await new Promise((resolve, reject) => {
        zlib.brotliDecompress(staged.body, (err, buf) => (err ? reject(err) : resolve(buf)))
      })
      const status = Number(staged.status) || 200
      const outHeaders = applyAltSvc({ ...(staged.headers || {}) })
      const built = await transformDynamicHtmlResponse(req, bundleKey, status, outHeaders, raw, { lowPriority, allowSharedAsset: opts.allowSharedAsset === true })
      if (webBuildRevision(activeWebBuildSignature) !== revision) {
        dropStaged()
        fetchDynamicHtmlTransformed(req, bundleKey, cacheKey, finishOnce, opts)
        return
      }
      let stored = null
      if (cacheKey && built.status === 200 && built.compressible) {
        storeDynamicHtmlCache(cacheKey, built.status, built.outHeaders, built.body, built.compressible, built.rewrote)
        stored = dynamicHtmlCache.get(cacheKey) || null
      }
      dropStaged()
      finishOnce({ ...built, stored })
    } catch (err) {
      dropStaged()
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} staged dynamic hydrate failed ${req.url}: ${err && err.message}`)
      }
      fetchDynamicHtmlTransformed(req, bundleKey, cacheKey, finishOnce, opts)
    }
  })()
}

function registerWorkerPrehydratedAssets(msg) {
  if (!msg) return
  const sharedSafe = msg.sharedSafe === true
  if (msg.flightName && msg.flightRaw) {
    const name = String(msg.flightName)
    if (name && !flightLiveCache.has(name)) {
      const raw = Buffer.from(msg.flightRaw.buffer, msg.flightRaw.byteOffset, msg.flightRaw.byteLength)
      flightLiveCache.set(name, { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() })
      pruneFlightCache(flightLiveCache, FLIGHT_LIVE_CACHE_MAX_ENTRIES, FLIGHT_LIVE_CACHE_PROTECT_MS)
    }
    if (sharedSafe && FLIGHT_LIVE_RE.test(name) && msg.flightRaw) {
      const raw = Buffer.from(msg.flightRaw.buffer, msg.flightRaw.byteOffset, msg.flightRaw.byteLength)
      sharedEdgeAssets.persist('flight-live', name, raw)
    }
  }
  for (const item of Array.isArray(msg.i18nAssets) ? msg.i18nAssets : []) {
    if (!item || !item.name || !item.raw) continue
    const name = String(item.name)
    if (!FLIGHT_I18N_RE.test(name)) continue
    const raw = Buffer.from(item.raw.buffer, item.raw.byteOffset, item.raw.byteLength)
    if (sharedSafe) sharedEdgeAssets.persist('i18n', name, raw)
    if (flightI18nAssetCache.has(name)) continue
    const entry = { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() }
    flightI18nAssetCache.set(name, entry)
    ensureFlightI18nEncoding(entry, 'br').catch(() => {})
  }
}

function deriveAutoCnyHtmlFromExplicitCny(htmlText) {
  return String(htmlText || '')
    .replaceAll('data-currency="CNY"', 'data-currency="auto"')
    .replaceAll('\\"data-currency\\":\\"CNY\\"', '\\"data-currency\\":\\"auto\\"')
    .replaceAll('\\"initialCurrency\\":\\"CNY\\"', '\\"initialCurrency\\":\\"auto\\"')
}

function fetchPrehydrateDynamicHtmlRaw(route, lang, cookie) {
  return new Promise((resolve, reject) => {
    const headers = {
      host: HOST,
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': lang || 'zh-CN',
      'accept-encoding': 'identity',
      'user-agent': 'ihui-edge-prewarm/1',
      'x-ihui-edge-prewarm': '1',
      'x-forwarded-host': HOST,
      'x-forwarded-proto': 'https',
    }
    if (cookie) headers.cookie = cookie
    const candidates = webUpstreamCandidates()
    let done = false
    const finish = (err, value) => {
      if (done) return
      done = true
      if (err) reject(err)
      else resolve(value)
    }
    const attempt = (idx) => {
      if (done) return
      if (idx >= candidates.length) { finish(new Error('no dynamic prehydrate upstream')); return }
      const port = candidates[idx]
      let moved = false
      const retryNext = () => {
        if (moved || done) return false
        moved = true
        attempt(idx + 1)
        return true
      }
      let upstream
      try {
        upstream = http.request({
          host: UPSTREAM_HOST,
          port,
          method: 'GET',
          path: route,
          headers,
          timeout: WEB_DIRECT_TIMEOUT_MS,
        }, (up) => {
          const chunks = []
          let total = 0
          let overflow = false
          up.on('data', (chunk) => {
            total += chunk.length
            if (total <= 16 * 1024 * 1024) chunks.push(chunk)
            else { overflow = true; chunks.length = 0 }
          })
          up.on('error', (err) => { if (!retryNext()) finish(err) })
          up.on('end', () => {
            if (done) return
            const status = up.statusCode || 502
            if (retryableWebStatus(status) && retryNext()) return
            if (status !== 200 || overflow) {
              finish(new Error(`dynamic prehydrate upstream status=${status}${overflow ? ' too-large' : ''}`))
              return
            }
            finish(null, { status, headers: responseHeaders(up), body: Buffer.concat(chunks) })
          })
        })
      } catch (err) {
        if (!retryNext()) finish(err)
        return
      }
      upstream.on('timeout', () => upstream.destroy(new Error('dynamic prehydrate upstream timeout')))
      upstream.on('error', (err) => { if (!retryNext()) finish(err) })
      upstream.end()
    }
    attempt(0)
  })
}

function hydrateStagedDynamicHtmlEntries() {
  if (stagedDynamicHydratePromise) return stagedDynamicHydratePromise
  const adopted = adoptedStagedHtml
  if (!adopted) return Promise.resolve()
  const stagedDynamicEntries = adopted.dynamicEntries || new Map()
  const knownRoutes = adopted.dynamicRoutes instanceof Set ? adopted.dynamicRoutes : new Set()
  if (stagedDynamicEntries.size === 0 && knownRoutes.size === 0) return Promise.resolve()
  const revision = adopted.revision
  const coreRoutes = new Set(APP_SHELL_CORE_ROUTES)
  const appShellRoutes = new Set(APP_SHELL_PREWARM_ROUTES)
  const tasks = []
  const seenDescriptors = new Set()
  const routeSet = new Set(knownRoutes)
  for (const [descriptor, staged] of stagedDynamicEntries) {
    const route = String(staged && staged.url || '')
    if (!route.startsWith('/')) continue
    routeSet.add(route)
    const bucket = APP_SHELL_PREWARM_BUCKETS.find((b) =>
      dynamicStagedDescriptor(HOST, route, b.lang, b.cookie || '') === descriptor)
    if (!bucket) continue
    seenDescriptors.add(descriptor)
    const isDefault = !bucket.cookie && String(bucket.lang || '').startsWith('zh-CN')
    const isCore = coreRoutes.has(route.split('?')[0])
    tasks.push({
      descriptor, staged, route, lang: bucket.lang, cookie: bucket.cookie || '',
      cacheKey: `${revision}\n${descriptor}`,
      priority: (isDefault ? 0 : 2) + (isCore ? 0 : 1),
    })
  }
  // 旧暂存快照可能只含部分语言/币种桶。按当前桶表补齐缺桶：只回源一次「英文显式 CNY」，
  // 英文界面+中文浏览器头的自动 CNY 桶由同一份原文精确派生（仅 data-currency/initialCurrency 由显式改 auto）。
  const missingFetchCache = new Map()
  for (const route of routeSet) {
    // 准备快照的 dynamic 区同时保存了访客命中过的普通动态页；缺桶补齐只处理应用外壳白名单路由，
    // 否则重启后会把数百条普通动态页按 11 个应用外壳桶重拉数千次，白耗 CPU/上游并在日志刷满失败。
    if (!appShellRoutes.has(route.split('?')[0])) continue
    const isCore = coreRoutes.has(route.split('?')[0])
    for (const bucket of APP_SHELL_PREWARM_BUCKETS) {
      const descriptor = dynamicStagedDescriptor(HOST, route, bucket.lang, bucket.cookie || '')
      if (seenDescriptors.has(descriptor)) continue
      const cacheKey = `${revision}\n${descriptor}`
      const cached = dynamicHtmlCache.get(cacheKey)
      if (cached && Number.isFinite(cached.expiresAt) && cached.expiresAt > Date.now() + 1000) continue
      const isDefault = !bucket.cookie && String(bucket.lang || '').startsWith('zh-CN')
      const deriveAutoCny = bucket.cookie === 'locale=en' && !String(bucket.lang || '').startsWith('en')
      const fetchBucket = deriveAutoCny
        ? { cookie: 'locale=en; ihui-display-currency=CNY', lang: 'en-US,en;q=0.9' }
        : bucket
      const fetchDescriptor = dynamicStagedDescriptor(HOST, route, fetchBucket.lang, fetchBucket.cookie || '')
      tasks.push({
        descriptor, staged: null, route, lang: bucket.lang, cookie: bucket.cookie || '',
        cacheKey, priority: (isDefault ? 0 : 2) + (isCore ? 0 : 1),
        missing: true,
        fetchDescriptor,
        fetchLang: fetchBucket.lang,
        fetchCookie: fetchBucket.cookie || '',
        deriveAutoCny,
      })
    }
  }
  if (!tasks.length) return Promise.resolve()
  tasks.sort((a, b) => a.priority - b.priority)
  const defaultWorkers = Math.max(2, Math.min(12, (typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length) - 4))
  const workerRaw = Number(process.env.IHUI_LOCAL_EDGE_HYDRATE_WORKERS || 0)
  const workerCount = workerRaw > 0 ? Math.floor(workerRaw) : defaultWorkers
  const startedAt = Date.now()
  const p = (async () => {
    if (workerCount <= 0) return
    const poolSize = Math.min(workerCount, tasks.length)
    await new Promise((resolve) => {
      const workers = []
      const pending = new Map()
      let next = 0
      let completed = 0
      let ok = 0
      let fail = 0
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        for (const w of workers) {
          try { w.postMessage({ type: 'shutdown' }) } catch {}
          try { w.terminate().catch(() => {}) } catch {}
        }
        resolve()
      }
      const stale = () => adoptedStagedHtml !== adopted || webBuildRevision(activeWebBuildSignature) !== revision
      const missingFetchActive = { count: 0 }
      const missingFetchWaiters = []
      const withFetchSlot = async (fn) => {
        if (missingFetchActive.count >= 4) {
          await new Promise((resolve) => missingFetchWaiters.push(resolve))
        }
        missingFetchActive.count += 1
        try { return await fn() } finally {
          missingFetchActive.count -= 1
          const nextWaiter = missingFetchWaiters.shift()
          if (nextWaiter) nextWaiter()
        }
      }
      const fetchMissingRawOnce = (task) => {
        let p = missingFetchCache.get(task.fetchDescriptor)
        if (!p) {
          p = withFetchSlot(() => fetchPrehydrateDynamicHtmlRaw(task.route, task.fetchLang, task.fetchCookie))
            .catch((err) => {
              missingFetchCache.delete(task.fetchDescriptor)
              throw err
            })
          missingFetchCache.set(task.fetchDescriptor, p)
        }
        return p
      }
      const feed = async (w) => {
        if (settled) return
        if (stale() || next >= tasks.length) {
          if (next >= tasks.length && pending.size === 0) finish()
          return
        }
        const task = tasks[next]
        const id = next++
        pending.set(id, task)
        try {
          let status = 200
          let headers = {}
          let bodyBuf = null
          let plain = false
          let deriveAutoCny = false
          if (task.staged) {
            bodyBuf = task.staged.body
            status = task.staged.status || 200
            headers = task.staged.headers || {}
          } else {
            const fetched = await fetchMissingRawOnce(task)
            if (settled) return
            if (stale()) { pending.delete(id); finish(); return }
            bodyBuf = fetched.body
            status = fetched.status
            headers = fetched.headers
            plain = true
            deriveAutoCny = Boolean(task.deriveAutoCny)
          }
          const bodyCopy = new Uint8Array(bodyBuf)
          w.postMessage({
            type: 'task', id, route: task.route, lang: task.lang, cookie: task.cookie,
            sharedSafe: !isAuthShellPathname(String(task.route || '').split('?')[0]),
            status, headers, body: bodyCopy, plain, deriveAutoCny,
          }, [bodyCopy.buffer])
        } catch (err) {
          if (settled) return
          pending.delete(id)
          fail += 1
          completed += 1
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} staged dynamic hydrate prepare failed ${task && task.route}: ${err && err.message}`)
          }
          if (completed >= tasks.length) finish()
          else feed(w)
          if (completed % 100 === 0) {
            console.log(`${new Date().toISOString()} hydrated staged dynamic progress ${completed}/${tasks.length} ok=${ok} fail=${fail} ${Date.now() - startedAt}ms`)
          }
        }
      }
      const manifestOverrideData = {
        jsBundleManifest: activeJsBundleManifest(),
        cssBundleManifest: cssBundleManifest,
        jsBundleCoreChunks: activeJsBundleCoreChunks(),
      }
      for (let i = 0; i < poolSize; i += 1) {
        let w
        try {
          w = new Worker(new URL(import.meta.url), {
            workerData: { ihuiPrehydrateWorker: true, host: HOST, manifestOverrideData },
          })
        } catch (err) {
          fail += Math.max(0, tasks.length - completed)
          break
        }
        workers.push(w)
        w.on('message', (msg) => {
          if (settled || !msg) return
          if (msg.type === 'ready') { feed(w); return }
          if (msg.type !== 'result') return
          const task = pending.get(msg.id)
          pending.delete(msg.id)
          completed += 1
          if (msg.error) {
            fail += 1
            if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
              console.log(`${new Date().toISOString()} staged dynamic hydrate failed ${task && task.route}: ${msg.error}`)
            }
          } else if (msg.skip || !msg.body) {
            fail += 1
          } else if (task) {
            try {
              registerWorkerPrehydratedAssets(msg)
              const body = Buffer.from(msg.body.buffer, msg.body.byteOffset, msg.body.byteLength)
              storeDynamicHtmlCache(task.cacheKey, msg.status, msg.headers, body, msg.compressible, msg.rewrote)
              adopted.dynamicEntries.delete(task.descriptor)
              ok += 1
            } catch (err) {
              fail += 1
            }
          }
          if (stale()) { finish(); return }
          if (completed >= tasks.length) finish()
          else feed(w)
          if (completed % 100 === 0) {
            console.log(`${new Date().toISOString()} hydrated staged dynamic progress ${completed}/${tasks.length} ok=${ok} fail=${fail} ${Date.now() - startedAt}ms`)
          }
        })
        w.on('error', (err) => {
          if (settled) return
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} staged dynamic hydrate worker error: ${err && err.message}`)
          }
          fail += 1
          finish()
        })
      }
      if (!workers.length) finish()
    })
    const remaining = adoptedStagedHtml === adopted ? adopted.dynamicEntries.size : 0
    console.log(`${new Date().toISOString()} hydrated staged dynamic app-shell ok=${ok}/${tasks.length} remaining=${remaining} ${Date.now() - startedAt}ms workers=${poolSize}`)
  })().catch(() => {}).finally(() => {
    if (stagedDynamicHydratePromise === p) stagedDynamicHydratePromise = null
  })
  stagedDynamicHydratePromise = p
  return p
}

function refreshDynamicHtmlInBackground(req, bundleKey, cacheKey, entry, allowSharedAsset = false) {
  if (!cacheKey || dynamicHtmlRefreshing.has(cacheKey) || dynamicHtmlInflight.has(cacheKey)) return
  const now = Date.now()
  // 同一份陈旧页面刷新失败时不连续打源站：间隔 5 秒再允许下一次尝试。
  if (entry && entry.lastRefreshAt && now - entry.lastRefreshAt < DYNAMIC_HTML_REFRESH_RETRY_MS) return
  if (entry) entry.lastRefreshAt = now
  dynamicHtmlRefreshing.add(cacheKey)
  dynamicHtmlBackgroundQueue.push({ req, bundleKey, cacheKey, entry, allowSharedAsset })
  drainDynamicHtmlBackgroundQueue()
}

function drainDynamicHtmlBackgroundQueue() {
  while (dynamicHtmlBackgroundActive < DYNAMIC_HTML_BACKGROUND_CONCURRENCY && dynamicHtmlBackgroundQueue.length) {
    const task = dynamicHtmlBackgroundQueue.shift()
    const { req, bundleKey, cacheKey, entry, allowSharedAsset } = task
    const live = readDynamicHtmlCache(cacheKey)
    if (dynamicHtmlInflight.has(cacheKey) || (live && live.expiresAt > Date.now())) {
      dynamicHtmlRefreshing.delete(cacheKey)
      continue
    }
    dynamicHtmlBackgroundActive++
    const started = Date.now()
    let settled = false
    const done = (result) => {
      if (settled) return
      settled = true
      dynamicHtmlBackgroundActive--
      dynamicHtmlRefreshing.delete(cacheKey)
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} background dynamic-html refresh ${result && result.error ? 'failed ' + result.error.message : 'ok'} ${Date.now() - started}ms ${req.url}`)
      }
      if (result && result.error && entry) entry.lastRefreshAt = Date.now()
      drainDynamicHtmlBackgroundQueue()
    }
    try {
      fetchDynamicHtmlTransformed(req, bundleKey, cacheKey, (result) => done(result), { allowSharedAsset })
    } catch (err) {
      done({ error: err })
    }
  }
}

function isInternalPrewarmRequest(req) {
  if (req.headers['x-ihui-edge-prewarm'] !== '1') return false
  const sock = req.socket
  if (!sock || sock.localPort !== INTERNAL_HTTP_PORT) return false
  const addr = String(sock.remoteAddress || '')
  return addr === '127.0.0.1' || addr === '::ffff:127.0.0.1' || addr === '::1'
}

function serveDynamicBundleHtml(req, res, started, match, cacheKeySuffix = '') {
  const bundleKey = match.key
  const baseCacheKey = dynamicHtmlCacheKey(req)
  const cacheKey = baseCacheKey ? baseCacheKey + (cacheKeySuffix || '') : ''
  const prewarmRefresh = isInternalPrewarmRequest(req)
  // 登录后管理/教务外壳含登录态数据，只允许留在进程内存，不写共享盘供另一实例回读。
  const allowSharedAsset = !String(cacheKeySuffix || '').startsWith('\nAUTH:')
  if (cacheKey) {
    const hit = readDynamicHtmlCache(cacheKey)
    if (hit) {
      const fresh = hit.expiresAt > Date.now()
      // 内部预热遇陈旧缓存时不回旧页，继续走一次回源刷新：真正串行等待新壳落缓存，
      // 避免旧写法里每个内部请求瞬间拿到 STALE 而把十几个 SSR 刷新同时并发打向上游。
      // 后台已有同键刷新（含排队）时直接复用其成果，预热不重复回源。
      // 内部预热请求是主动刷新：只要当前没有同键后台刷新，就绕过内存旧壳回源一次并替换。
      // 旧判断只放行已过期条目，导致 15 分钟临近过期窗口里的预热被当成普通 HIT 直接返回，
      // 等到整点过期时才刷新；改成临近过期主动换新，访客始终拿到新鲜壳。
      const backgroundBusy = !fresh && dynamicHtmlRefreshing.has(cacheKey)
      if (!(prewarmRefresh && !backgroundBusy)) {
        const cacheState = fresh ? 'DYNAMIC-HTML-HIT' : 'DYNAMIC-HTML-STALE'
        if (etagMatchesIfNoneMatch(req.headers['if-none-match'], hit.etag)) {
          const notModified = {
            'cache-control': hit.headers['cache-control'] || 'private, no-cache',
            etag: hit.etag,
            'x-ihui-edge-cache': cacheState,
          }
          if (hit.headers.vary) notModified.vary = hit.headers.vary
          res.writeHead(304, applyAltSvc(notModified))
          res.end()
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} ${req.method} ${req.url} 304 ${Date.now() - started}ms ${cacheState}`)
          }
          if (!fresh && !prewarmRefresh) refreshDynamicHtmlInBackground(req, bundleKey, cacheKey, hit, allowSharedAsset)
          return
        }
        const hitHeaders = { ...hit.headers, 'x-ihui-edge-cache': cacheState }
        finishDynamicHtml(req, res, started, hit.status, hitHeaders, hit.body, hit.compressible, hit.rewrote, hit.encoded, hit.etag)
        if (!fresh && !prewarmRefresh) refreshDynamicHtmlInBackground(req, bundleKey, cacheKey, hit, allowSharedAsset)
        return
      }
    }
  }
  // 冷回源才发 103 让浏览器并行预加载；HIT/STALE 时 HTML 已在内存，直接发最终响应可少一轮头开销。
  // 第十轮：动态页在回源 HTML 到达前就能确定路由 JS 与字体子集，先发 103 让浏览器并行预加载。
  if (!prewarmRefresh) sendBundleEarlyHints(req, res, bundleKey)
  const sendResult = (targetReq, targetRes, targetStarted, result) => {
    if (targetRes.headersSent || targetRes.writableEnded || targetRes.destroyed) return
    if (result.error) {
      if (result.tooLarge) {
        targetRes.writeHead(502, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
        targetRes.end('upstream html too large')
        return
      }
      sendBadGateway(targetRes, result.error)
      return
    }
    const stored = result.stored
    finishDynamicHtml(
      targetReq,
      targetRes,
      targetStarted,
      result.status,
      result.outHeaders,
      result.body,
      result.compressible,
      result.rewrote,
      stored ? stored.encoded : null,
      stored ? stored.etag : null,
    )
  }
  // 同页同匿名单的并发冷回源合并为一次 SSR：多用户同时首次打开或切流预热期间不会一起打爆上游。
  if (cacheKey) {
    const inflight = dynamicHtmlInflight.get(cacheKey)
    if (inflight) {
      inflight.push({ req, res, started })
      return
    }
    const waiters = []
    dynamicHtmlInflight.set(cacheKey, waiters)
    const finishInflight = (result) => {
      if (dynamicHtmlInflight.get(cacheKey) === waiters) dynamicHtmlInflight.delete(cacheKey)
      sendResult(req, res, started, result)
      for (const waiter of waiters) sendResult(waiter.req, waiter.res, waiter.started, result)
    }
    // 切流前备色实例已渲染好应用外壳：切流后首个请求直接水合暂存原始 HTML 入内存缓存，
    // 不必让真实访客或应用壳预热再吃一次 0.3~1.8 秒的新进程 SSR。
    const staged = cacheKeySuffix ? null : takeAdoptedStagedDynamicHtml(req)
    if (staged) hydrateDynamicHtmlTransformed(req, bundleKey, cacheKey, staged, finishInflight, { allowSharedAsset })
    else fetchDynamicHtmlTransformed(req, bundleKey, cacheKey, finishInflight, { allowSharedAsset })
    return
  }
  fetchDynamicHtmlTransformed(req, bundleKey, cacheKey, (result) => sendResult(req, res, started, result), { allowSharedAsset })
}


// R26：core 合并包已含全部核心 chunk 的模块工厂，但 Turbopack 运行时按原始 chunk URL
// 查不到对应 <script> 时会再次动态拉取 70+ 个原始 chunk（约 450KB br）并重复执行 React/Flight
// 客户端（触发 React #412）。对已合并进 core 的 chunk 请求返回极小的注册桩：只把该 chunk
// URL 的加载 Promise resolve，不重复注册模块工厂，模块直接复用 core 里已就绪的工厂。
let coreChunkStubBody = null
function serveCoreChunkStub(req, res, started) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  if (!coreChunkStubBody) {
    coreChunkStubBody = Buffer.from('(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push([document.currentScript,{otherChunks:[],runtimeModuleIds:[]}]);\n', 'utf8')
  }
  // R36：注册桩只对「按合并包改写过 HTML」的请求有意义；绝不能给桩打上一年 immutable 缓存，
  // 否则一旦在切流瞬间误发，浏览器会把空桩缓存一整年、后续新构建即使修好也永远缺模块不水合。
  const headers = {
    'content-type': 'application/javascript; charset=utf-8',
    'content-length': String(coreChunkStubBody.length),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-ihui-edge-cache': 'CHUNK-STUB',
  }
  applyAltSvc(headers)
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : coreChunkStubBody)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms chunk-stub ${coreChunkStubBody.length}`)
  }
}

// R53：重建会清理旧内容哈希文件，而 Cloudflare/浏览器可能还持有一份引用旧哈希的 HTML；
// 直接 404 会让旧 HTML 取不到脚本/样式/flight，页面停在骨架屏。未知哈希按同类型当前产物兜底，
// 只回当前构建内容（短缓存），旧 HTML 仍能完成首屏水合。
function refererPathname(req) {
  const raw = String((req && req.headers && req.headers.referer) || '')
  if (!raw) return ''
  try { return new URL(raw).pathname || '/' } catch { return '' }
}

function legacyJsBundleCandidate(req, name) {
  if (!jsBundleManifest || !JS_BUNDLE_RE.test(name)) return ''
  const kind = name.slice(0, name.indexOf('-'))
  const routes = jsBundleManifest.routes || {}
  const home = routes['/'] || {}
  let candidate = ''
  if (kind === 'head') candidate = home.head || ''
  else if (kind === 'tail') candidate = home.tail || ''
  else if (kind === 'core' || kind === 'app') candidate = jsBundleManifest.core || ''
  else if (kind === 'idle') candidate = jsBundleManifest.idle || ''
  else if (kind === 'route') {
    const refPath = refererPathname(req)
    const key = refPath ? resolveBundleRouteKey(refPath) : null
    const route = key && routes[key] ? routes[key] : null
    candidate = (route && (route.extra || route.app)) || home.extra || home.app || ''
  }
  if (!candidate || candidate === name) return ''
  return jsBundleCache.has(candidate) ? candidate : ''
}

function legacyCssBundleCandidate(req, name) {
  if (!cssBundleManifest || !CSS_BUNDLE_RE.test(name)) return ''
  const refPath = refererPathname(req) || '/'
  const routes = cssBundleManifest.routes || {}
  const key = resolveBundleRouteKey(refPath) || refPath
  const route = routes[key] || routes[refPath] || routes['/']
  const candidate = route && route.bundle ? route.bundle : ''
  if (!candidate || candidate === name) return ''
  return cssBundleCache.has(candidate) ? candidate : ''
}

function legacyFlightAssetEntry(req) {
  const prefer = refererPathname(req) || '/'
  let fallback = null
  for (const [key, entry] of loginCache) {
    const ref = entry && entry.flightRef
    if (!ref || ref.live || !ref.asset) continue
    let path = ''
    if (isHomeCacheKey(key)) path = '/'
    else if (isLoginCacheKey(key)) path = '/login'
    else {
      const route = publicPageRouteOfKey(key)
      if (route) path = route.path
    }
    if (path && path === prefer) return ref
    if (!fallback || path === '/') fallback = ref
  }
  if (fallback) return fallback
  let newest = null
  for (const asset of flightCache.values()) {
    if (asset && asset.raw && (!newest || (asset.createdAt || 0) > (newest.createdAt || 0))) newest = asset
  }
  return newest ? { asset: newest } : null
}

function serveJsBundle(req, res, started) {
  const name = String(req.url || '').split('?')[0].slice(JS_BUNDLE_PREFIX.length)
  let entry = JS_BUNDLE_RE.test(name) ? jsBundleCache.get(name) : null
  let legacy = false
  if (!entry) {
    const candidate = legacyJsBundleCandidate(req, name)
    if (candidate) { entry = jsBundleCache.get(candidate) || null; legacy = Boolean(entry) }
  }
  if (!entry) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  const enc = pickEncoding(req.headers['accept-encoding'])
  const body = enc === 'br' ? entry.br : enc === 'gzip' ? entry.gz : entry.raw
  const headers = {
    'content-type': 'application/javascript; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': legacy ? 'public, max-age=300' : 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    'vary': 'Accept-Encoding',
    'x-ihui-edge-cache': 'BUNDLE',
  }
  if (legacy) headers['x-ihui-edge-legacy'] = '1'
  if (enc) {
    headers['content-encoding'] = enc
    headers['x-ihui-edge-encoding'] = enc
  }
  applyAltSvc(headers)
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms bundle ${enc || 'identity'} ${body.length}${legacy ? ' legacy' : ''}`)
  }
}

function pruneFlightCache(cache, maxEntries, protectMs) {
  if (cache.size <= maxEntries) return
  const cutoff = Date.now() - protectMs
  for (const [key, value] of cache) {
    if (cache.size <= maxEntries) break
    if ((value.createdAt || 0) <= cutoff) cache.delete(key)
  }
  // R45：动态 app 页 flight 可能含登录态数据，不对外共享；浏览器已用 private immutable 缓存，
  // 边缘只作失效兜底，超出上限按插入顺序淘汰最旧一份，避免常驻内存无限增长。
  while (cache.size > maxEntries) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

// R40：Flight 载荷约 150KB，同步 Brotli q11 单份要 ~190ms；启动预热 100+ 页面时会连续阻塞事件循环数秒，
// 造成缓存 HIT 也要等 2~3 秒。改为 q6（实测 ~4ms，体积只多 ~4KB）并把 gzip 降到 6 档。
const FLIGHT_BROTLI_QUALITY = Number(process.env.IHUI_LOCAL_EDGE_FLIGHT_BR_QUALITY || 6)
function registerFlightAsset(scriptBody, live = false, sharedSafe = false) {
  const raw = Buffer.from(scriptBody, 'utf8')
  const hash = crypto.createHash(live ? 'sha256' : 'sha1').update(raw).digest('hex').slice(0, live ? 24 : 12)
  const name = `flight-${hash}.js`
  const cache = live ? flightLiveCache : flightCache
  if (!cache.has(name)) {
    // 注册只存原文，Brotli 改在真正请求该 flight 时异步压缩：避免预热/货币派生时同步 brotliCompressSync 阻塞事件循环。
    cache.set(name, { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() })
    if (live) pruneFlightCache(flightLiveCache, FLIGHT_LIVE_CACHE_MAX_ENTRIES, FLIGHT_LIVE_CACHE_PROTECT_MS)
    else pruneFlightCache(flightCache, FLIGHT_CACHE_MAX_ENTRIES, FLIGHT_CACHE_PROTECT_MS)
  }
  if (sharedSafe) sharedEdgeAssets.persist(live ? 'flight-live' : 'flight', name, raw)
  return { name, prefix: live ? FLIGHT_LIVE_PREFIX : FLIGHT_PREFIX }
}

function pruneFlightI18nAssetCache() {
  if (flightI18nAssetCache.size <= FLIGHT_I18N_CACHE_MAX_ENTRIES) return
  const isReferenced = (name) => {
    const needle = `${FLIGHT_I18N_PREFIX}${name}`
    for (const cache of [loginCache, dynamicHtmlCache]) {
      for (const entry of cache.values()) {
        try {
          if ((entry.raw && entry.raw.includes(needle)) || (entry.body && entry.body.includes(needle))) return true
        } catch {}
      }
    }
    return false
  }
  for (const name of [...flightI18nAssetCache.keys()]) {
    if (flightI18nAssetCache.size <= FLIGHT_I18N_CACHE_MAX_ENTRIES) break
    if (!isReferenced(name)) flightI18nAssetCache.delete(name)
  }
}

function registerFlightI18nAsset(body, brQuality = FLIGHT_I18N_BROTLI_QUALITY, sharedSafe = false) {
  const raw = Buffer.from(body, 'utf8')
  const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12)
  const name = `i18n-${hash}.js`
  if (!flightI18nAssetCache.has(name)) {
    const entry = { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() }
    flightI18nAssetCache.set(name, entry)
    // 先在后台线程压一份 q6 兜底（约 11ms），首个请求不用等；
    // 高压缩的 q11（约 474ms，再省约 12KB）完成后静默替换，后续访客直接拿更小体积。
    if (brQuality >= 10) {
      const quick = compressBuffer(raw, 'br', FLIGHT_I18N_BROTLI_QUALITY)
        .then((buf) => { if (!entry.br) entry.br = buf; return buf })
        .catch(() => null)
        .finally(() => { if (entry.brTask === quick) entry.brTask = null })
      entry.brTask = quick
      compressBuffer(raw, 'br', brQuality)
        .then((buf) => { if (!entry.br || buf.length < entry.br.length) entry.br = buf })
        .catch(() => {})
    } else {
      ensureFlightI18nEncoding(entry, 'br').catch(() => {})
    }
    pruneFlightI18nAssetCache()
  }
  if (sharedSafe) sharedEdgeAssets.persist('i18n', name, raw)
  return `${FLIGHT_I18N_PREFIX}${name}`
}

function ensureFlightI18nEncoding(entry, enc) {
  if (enc === 'br') {
    if (entry.br) return Promise.resolve(entry.br)
    if (!entry.brTask) {
      entry.brTask = compressBuffer(entry.raw, 'br', FLIGHT_I18N_BROTLI_QUALITY).then((buf) => { if (!entry.br) entry.br = buf; entry.brTask = null; return buf }).catch((err) => { entry.brTask = null; throw err })
    }
    return entry.brTask
  }
  if (enc === 'gzip') {
    if (entry.gz) return Promise.resolve(entry.gz)
    if (!entry.gzTask) {
      entry.gzTask = compressBuffer(entry.raw, 'gzip', 6).then((buf) => { entry.gz = buf; entry.gzTask = null; return buf }).catch((err) => { entry.gzTask = null; throw err })
    }
    return entry.gzTask
  }
  return Promise.resolve(entry.raw)
}

async function serveFlightI18nAsset(req, res, started) {
  const name = String(req.url || '').split('?')[0].slice(FLIGHT_I18N_PREFIX.length)
  let entry = FLIGHT_I18N_RE.test(name) ? flightI18nAssetCache.get(name) : null
  if (!entry && FLIGHT_I18N_RE.test(name)) {
    const raw = sharedEdgeAssets.load('i18n', name)
    if (raw) {
      entry = { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() }
      flightI18nAssetCache.set(name, entry)
      ensureFlightI18nEncoding(entry, 'br').catch(() => {})
      pruneFlightI18nAssetCache()
    }
  }
  if (!entry) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  let enc = pickEncoding(req.headers['accept-encoding'])
  let body = entry.raw
  if (enc) {
    try {
      body = await ensureFlightI18nEncoding(entry, enc)
      if (!Buffer.isBuffer(body)) { enc = ''; body = entry.raw }
    } catch {
      enc = ''
      body = entry.raw
    }
  }
  const headers = {
    'content-type': 'application/javascript; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    'vary': 'Accept-Encoding',
    'x-ihui-edge-cache': 'FLIGHT-I18N',
  }
  if (enc) {
    headers['content-encoding'] = enc
    headers['x-ihui-edge-encoding'] = enc
  }
  applyAltSvc(headers)
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms flight-i18n ${enc || 'identity'} ${body.length}`)
  }
}

function flightAssetPathOfHtml(html) {
  const m = /<script\b[^>]*\bsrc="(\/__edge\/(?:flight|flight-live)\/flight-[0-9a-f]{12,24}\.js)"[^>]*\bdata-ihui-flight="1"/i.exec(html)
  return m ? m[1] : ''
}

// 公开页货币变体派生只处理公开 /__edge/flight/ 资产（登录页/派生的动态 flight 不参与货币改写）。
function flightNameOfHtml(html) {
  const m = /<script\b[^>]*\bsrc="\/__edge\/flight\/(flight-[0-9a-f]{12}\.js)"[^>]*\bdata-ihui-flight="1"/i.exec(html)
  return m ? m[1] : ''
}

function flightAssetRefOfHtml(html) {
  const path = flightAssetPathOfHtml(html)
  if (!path) return null
  const live = path.startsWith(FLIGHT_LIVE_PREFIX)
  const prefix = live ? FLIGHT_LIVE_PREFIX : FLIGHT_PREFIX
  if (!path.startsWith(prefix)) return null
  const name = path.slice(prefix.length)
  if (!name) return null
  const asset = (live ? flightLiveCache : flightCache).get(name) || null
  return asset ? { live, name, asset } : null
}

// Keep flight bytes for cached public HTML so flightCache eviction never returns 404 / React #412.
function restoreFlightAssetRef(entry) {
  const ref = entry && entry.flightRef
  if (!ref || !ref.name || !ref.asset) return
  const cache = ref.live ? flightLiveCache : flightCache
  if (!cache.has(ref.name)) cache.set(ref.name, ref.asset)
}

function bundleCoveredChunkNames(routePath) {
  const jsManifest = activeJsBundleManifest()
  if (!jsManifest || !routePath) return null
  const route = jsManifest.routes && jsManifest.routes[routePath]
  if (!route) return null
  const chunks = [...(jsBundleManifest.coreChunks || []), ...(Array.isArray(jsBundleManifest.idleChunks) ? jsBundleManifest.idleChunks : [])]
  if (route.head && route.tail) chunks.push(...(route.extraChunks || []))
  else if (route.app) chunks.push(...(route.extraChunks || []))
  else return null
  const names = new Set()
  for (const u of chunks) {
    if (typeof u !== 'string') continue
    const base = u.slice(u.lastIndexOf('/') + 1)
    if (base) names.add(base)
  }
  return names.size ? names : null
}

function mergeI18nMessages(base, override) {
  const out = { ...base }
  for (const key of Object.keys(override)) {
    const val = override[key]
    const prev = out[key]
    if (val && typeof val === 'object' && !Array.isArray(val) && prev && typeof prev === 'object' && !Array.isArray(prev)) {
      out[key] = mergeI18nMessages(prev, val)
    } else if (val !== undefined) {
      out[key] = val
    }
  }
  return out
}

// 活跃蓝绿槽的构建目录里由部署脚本随包生成 ihui-i18n-source 快照：
// 边缘首屏词库必须跟当前活跃构建逐字节一致，不能读主仓共享工作树（旁路提交只推进 HEAD，
// 工作树可能长期停在旧基线，词片更新后边缘会一直吐旧译文/缺新键）。旧构建没有快照时回落主仓。
function edgeI18nSourceDirs() {
  try {
    if (activeWebColor === 'blue' || activeWebColor === 'green') {
      const snap = join(ACTIVE_WEB_DIR, `.next-${activeWebColor}`, 'ihui-i18n-source')
      if (existsSync(join(snap, 'messages', 'web', 'en.json'))) {
        return {
          messages: join(snap, 'messages'),
          webI18n: join(snap, 'web-i18n'),
        }
      }
    }
  } catch {}
  return {
    messages: join(HERE, '..', '..', 'packages', 'i18n', 'messages'),
    webI18n: join(HERE, '..', '..', 'apps', 'web', 'src', 'i18n'),
  }
}

function loadFlightI18nCoreKeys() {
  if (flightI18nCoreKeys) return flightI18nCoreKeys
  try {
    const i18nDir = edgeI18nSourceDirs().webI18n
    const shellNs = JSON.parse(readFileSync(join(i18nDir, 'shell-ns.json'), 'utf8'))
    const source = readFileSync(join(i18nDir, 'route-messages.ts'), 'utf8')
    const block = /const WEB_SHELL_KEYS\s*=\s*\[([\s\S]*?)\]\s*as const/.exec(source)
    if (!Array.isArray(shellNs) || !block) return null
    const webShellKeys = [...block[1].matchAll(/'([^']+)'/g)]
      .map((m) => m[1])
      .filter((k) => k !== 'marketing' && k !== 'enterprise' && k !== 'home')
    flightI18nCoreKeys = [...new Set([...shellNs, ...webShellKeys])].sort()
    return flightI18nCoreKeys
  } catch {
    return null
  }
}

function flightI18nCoreOfLocale(locale) {
  if (!locale) return null
  if (flightI18nCoreByLocale.has(locale)) return flightI18nCoreByLocale.get(locale)
  const keys = loadFlightI18nCoreKeys()
  if (!keys || !/^[A-Za-z-]+$/.test(locale)) return null
  try {
    const root = edgeI18nSourceDirs().messages
    const shared = JSON.parse(readFileSync(join(root, 'shared', `${locale}.json`), 'utf8'))
    const web = JSON.parse(readFileSync(join(root, 'web', `${locale}.json`), 'utf8'))
    // 标签栏标题独立成片（web/tagsview-titles/）：整本 web 词库被并发编辑覆盖后，
    // 边缘首屏核心词库仍必须带上标签标题，否则 /status 等页面标签会退回英文 slug。
    try {
      const tagsviewTitles = JSON.parse(readFileSync(join(root, 'web', 'tagsview-titles', `${locale}.json`), 'utf8'))
      web.tagsview = { ...(web.tagsview || {}), titles: tagsviewTitles }
    } catch {}
    const full = mergeI18nMessages(shared, web)
    const core = {}
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(full, key) && full[key] !== undefined) core[key] = full[key]
    }
    const coreJson = JSON.stringify(core)
    const keySet = new Set(Object.keys(core))
    const body = `(function(){var F=self.__next_f=self.__next_f||[];var P=F.push;var parts=[];F.push=function(E){try{if(E&&E[0]===1&&typeof E[1]==='string'){var k='"initialMessages":null',j=E[1].indexOf(k);if(j!==-1)E[1]=E[1].slice(0,j)+'"initialMessages":{'+parts.join(',')+'}'+E[1].slice(j+k.length)}}catch(_){}return P.apply(this,arguments)};self.__IHUI_I18N_ADD__=function(s){if(s&&s!=='{}')parts.push(s.slice(1,-1))};self.__IHUI_I18N_ADD__(${JSON.stringify(coreJson)})})();\n`
    const asset = registerFlightI18nAsset(body, 11, true)
    const entry = { keySet, assetPath: asset }
    flightI18nCoreByLocale.set(locale, entry)
    return entry
  } catch {
    return null
  }
}

function flightHtmlLocale(html) {
  const m = /<html\b[^>]*\blang=["']([^"']+)["']/i.exec(html)
  const lang = String(m ? m[1] : '').trim()
  if (/^zh-CN$/i.test(lang)) return 'zh-CN'
  if (/^zh-TW$/i.test(lang)) return 'zh-TW'
  if (/^ja$/i.test(lang)) return 'ja'
  if (/^ko$/i.test(lang)) return 'ko'
  if (/^en$/i.test(lang)) return 'en'
  return ''
}

function extractInitialMessagesSpan(decoded) {
  const marker = '"initialMessages":'
  if (decoded.indexOf(marker) === -1 || decoded.indexOf(marker) !== decoded.lastIndexOf(marker)) return null
  const start = decoded.indexOf(marker) + marker.length
  if (decoded[start] !== '{') return null
  let depth = 0
  let end = -1
  let inString = false
  let escaped = false
  for (let i = start; i < decoded.length; i++) {
    const ch = decoded[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') { inString = true; continue }
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) { end = i + 1; break }
    }
  }
  if (end < 0) return null
  return { start, end }
}

function splitFlightI18nPayload(scriptBody, html, sharedSafe = false) {
  const matches = [...scriptBody.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/gs)]
  if (matches.length !== 1) return null
  let decoded
  try { decoded = JSON.parse(matches[0][1]) } catch { return null }
  const span = extractInitialMessagesSpan(decoded)
  if (!span) return null
  let messages
  try { messages = JSON.parse(decoded.slice(span.start, span.end)) } catch { return null }
  if (!messages || typeof messages !== 'object' || Array.isArray(messages)) return null
  const locale = flightHtmlLocale(html)
  const core = flightI18nCoreOfLocale(locale)
  if (!core) return null
  let overlap = 0
  for (const key of Object.keys(messages)) if (core.keySet.has(key)) overlap++
  if (overlap < FLIGHT_I18N_MIN_SPLIT_OVERLAP) return null
  const extra = {}
  for (const [key, value] of Object.entries(messages)) {
    if (!core.keySet.has(key) && value !== undefined) extra[key] = value
  }
  const extraJson = JSON.stringify(extra)
  const assets = [core.assetPath]
  if (extraJson !== '{}') assets.push(registerFlightI18nAsset(`self.__IHUI_I18N_ADD__(${JSON.stringify(extraJson)});\n`, FLIGHT_I18N_BROTLI_QUALITY, sharedSafe))
  const replaced = `${decoded.slice(0, span.start)}null${decoded.slice(span.end)}`
  const pushExpr = `self.__next_f.push([1,${JSON.stringify(replaced)}])`
  const flightScript = scriptBody.slice(0, matches[0].index) + pushExpr + scriptBody.slice(matches[0].index + matches[0][0].length)
  return { flightScript, assets }
}

// R26m：Next 16 / React 19 会把 next/dynamic 的 SSR 预载模块序列化成 Flight 里的
// <script src="/__edge/chunks/..." async> 主机节点。这些 chunk 若已合并进当前路由的
// head/tail/extra 包，客户端水合时 React 仍会逐个创建 async script 发起冗余请求
// （核心块命中 stub 也要等网络）。只在确认该 chunk 已被本路由合并包覆盖时把宿主节点
// 置为 null（保留行结构，并覆盖独立成行的脚本节点；未覆盖的动态块保持原样），避免影响真正按需加载的模块。
function stripBundledFlightChunkScripts(scriptBody, routePath) {
  const covered = bundleCoveredChunkNames(routePath)
  if (!covered) return scriptBody
  return scriptBody.replace(
    /\[\\"\$\\",\\"script\\",\\"script-\d+\\",\{\\"src\\":\\"\/__edge\/chunks\/static\/chunks\/([^\\"]+)\\"[^}]*\}\]/g,
    (whole, file) => (covered.has(file) ? 'null' : whole),
  )
}

function externalizeFlightHtml(raw, live = false, routePath = '', sharedSafe = false) {
  if (!raw) return raw
  const html = raw.toString('utf8')
  if (flightAssetPathOfHtml(html)) return raw
  // 必须把 [0] 初始化与 [1, 负载] 两个紧邻脚本一起搬到同一个外部文件：
  // 只搬后者时，核心包可能趁两次内联脚本之间的网络空档先执行并把空流关闭（React #412）。
  const pair = /<script\b([^>]*)>((?:\(self\.__next_f=self\.__next_f\|\|\[\]\)\.push\(\[0\]\)|self\.__next_f\.push\(\[0\]\)))<\/script>\s*<script\b([^>]*)>([\s\S]*?)<\/script>/i.exec(html)
  if (!pair) return raw
  const firstBody = pair[2]
  const secondBody = pair[4]
  if (secondBody.length < 5000 || !/^\s*self\.__next_f\.push\(\[1,/.test(secondBody)) return raw
  // 合并包是否真正套用：只有套用后才把 flight 里的 chunk URL 改走 /__edge/chunks/ 并裁掉已合并记录。
  // 未套用的页面（例如 chunk 集合与 manifest 不一致的回退页）仍走原始 /_next/static/chunks，原始分片由边缘按真实上游 JS 返回；
  // 若这时仍改写 flight URL 或裁掉记录，Turbopack 运行时会去取 /__edge/chunks 核心桩，页面停在骨架屏或触发全局错误。
  let bundleShell = false
  try {
    const jsManifest = activeJsBundleManifest()
    const routeKey = routePath && jsManifest ? resolveBundleRouteKey(routePath) : null
    bundleShell = Boolean(routeKey && jsManifest.routes[routeKey] && /<script\b[^>]*src="\/__edge\/js\/(?:head|tail)-[0-9a-f]{12}\.js"[^>]*>/i.test(html) && !/<script\b[^>]*src="\/_next\/static\/chunks\/[^"]+\.js"[^>]*>/i.test(html))
  } catch {}
  // R26b：flight 里记录的客户端 chunk URL 同步改走 /__edge/chunks/，与 Turbopack 运行时同前缀，
  // 避免 React/Next 预载逻辑仍按旧的 /_next/static/chunks 路径请求（会被 Service Worker 的旧缓存命中并重复执行）。
  // R26k：只改写 .js chunk 地址，CSS chunk 地址保持原样：flight 预载逻辑会等待 CSS 链接，改写后形成重复 CSS 请求并拖到流关闭之后（React #412）。
  let scriptBody = `${firstBody}\n${secondBody}`
  if (bundleShell) {
    scriptBody = scriptBody.replace(/\/_next\/static\/chunks\/([A-Za-z0-9_.-]+\.js)/g, '/__edge/chunks/static/chunks/$1')
    scriptBody = stripBundledFlightChunkScripts(scriptBody, routePath)
  }
  // 只有合并包已生效（所有脚本均为 defer，可按文档顺序执行）时才拆词库；
  // 未套用合并包的回退页仍走原单脚本阻塞加载，避免多脚本串行拉长首屏。
  const i18nSplit = bundleShell ? splitFlightI18nPayload(scriptBody, html, sharedSafe) : null
  if (i18nSplit) scriptBody = i18nSplit.flightScript
  const { name, prefix } = registerFlightAsset(scriptBody, live, sharedSafe)
  const assetPath = `${prefix}${name}`
  // R43：flight 外置脚本必须早于其余 Next/Turbopack 分片执行。
  // 原先 tag 留在 body 原位置，85 个 async 分片会抢在 100KB+ 外置 flight 之前执行，
  // React 客户端把空流提前关闭（#412），页面永远停在骨架屏。把 preload 与阻塞脚本
  // 一起提升到 <head> 最前面，并从 body 原位置移除，兼顾外置体积优化与确定性水合。
  // 当合并包已生效（HTML 只剩 flight + head/route/tail 三个 defer 包，无任何上游 async 分片）时，
  // flight 也改为 defer：浏览器先解析并绘制服务端直出的 HTML/CSS，再按文档顺序执行
  // flight → head → route → tail，首屏可见时间不再被 100KB+ 的外置流式数据阻塞。
  // 单包未生效或回退原始 Next async 分片时仍保持同步阻塞，避免 React #412。
  const tag = `<script src="${assetPath}" data-ihui-flight="1"${bundleShell ? ' defer' : ''}></script>`
  const i18nAssets = i18nSplit ? i18nSplit.assets : []
  const i18nPreloads = i18nAssets.map((p) => `<link rel="preload" href="${p}" as="script"/>`).join('')
  const i18nTags = i18nAssets.map((p) => `<script src="${p}" defer></script>`).join('')
  let next = html.slice(0, pair.index) + html.slice(pair.index + pair[0].length)
  const preload = `${i18nPreloads}<link rel="preload" href="${assetPath}" as="script"/>`
  const tags = `${i18nTags}${tag}`
  if (/<head[^>]*>/i.test(next)) next = next.replace(/<head[^>]*>/i, (head) => head + preload + tags)
  else if (/<html[^>]*>/i.test(next)) next = next.replace(/<html[^>]*>/i, (h) => h + preload + tags)
  else next = preload + tags + next
  return Buffer.from(next, 'utf8')
}

function ensureFlightEncoding(entry, enc) {
  if (enc === 'br') {
    if (entry.br) return Promise.resolve(entry.br)
    if (!entry.brTask) {
      entry.brTask = compressBuffer(entry.raw, 'br', FLIGHT_BROTLI_QUALITY).then((buf) => { entry.br = buf; entry.brTask = null; return buf }).catch((err) => { entry.brTask = null; throw err })
    }
    return entry.brTask
  }
  if (enc === 'gzip') {
    if (entry.gz) return Promise.resolve(entry.gz)
    if (!entry.gzTask) {
      entry.gzTask = compressBuffer(entry.raw, 'gzip', 6).then((buf) => { entry.gz = buf; entry.gzTask = null; return buf }).catch((err) => { entry.gzTask = null; throw err })
    }
    return entry.gzTask
  }
  return Promise.resolve(entry.raw)
}

// 预热页面时顺手把对应 RSC flight 的 br/gzip 变体在后台线程压好，避免切流后的第一位访客
// 为了 100KB+ flight 资产等 20ms 级临场压缩。同资产重复调用会直接复用已完成结果。
function prewarmEntryFlightEncodings(entry) {
  const asset = entry && entry.flightRef && entry.flightRef.asset
  if (!asset || !asset.raw) return
  if (!asset.br) ensureFlightEncoding(asset, 'br').catch(() => {})
  if (!asset.gz) ensureFlightEncoding(asset, 'gzip').catch(() => {})
}

async function serveFlightAsset(req, res, started) {
  const rawUrl = String(req.url || '').split('?')[0]
  const live = rawUrl.startsWith(FLIGHT_LIVE_PREFIX)
  const prefix = live ? FLIGHT_LIVE_PREFIX : FLIGHT_PREFIX
  const re = live ? FLIGHT_LIVE_RE : FLIGHT_RE
  const cache = live ? flightLiveCache : flightCache
  const name = rawUrl.startsWith(prefix) ? rawUrl.slice(prefix.length) : ''
  let entry = re.test(name) ? cache.get(name) : null
  let legacy = false
  if (!entry && re.test(name)) {
    const raw = sharedEdgeAssets.load(live ? 'flight-live' : 'flight', name)
    if (raw) {
      entry = { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() }
      cache.set(name, entry)
      if (live) pruneFlightCache(flightLiveCache, FLIGHT_LIVE_CACHE_MAX_ENTRIES, FLIGHT_LIVE_CACHE_PROTECT_MS)
      else pruneFlightCache(flightCache, FLIGHT_CACHE_MAX_ENTRIES, FLIGHT_CACHE_PROTECT_MS)
    }
  }
  // 旧构建兼容兜底：只有进程内存和共享盘都没有同名内容寻址资产时，才按 Referer 回退到当前页的等价 flight；
  // 必须先查共享盘精确命中，否则主备切换时会错误返回最新一份无关 flight。
  if (!entry && !live) {
    const ref = legacyFlightAssetEntry(req)
    if (ref && ref.asset) { entry = ref.asset; legacy = true }
  }
  if (!entry) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  let enc = pickEncoding(req.headers['accept-encoding'])
  let body = entry.raw
  if (enc) {
    try {
      body = await ensureFlightEncoding(entry, enc)
    } catch {
      enc = ''
      body = entry.raw
    }
  }
  const headers = {
    'content-type': 'application/javascript; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': legacy ? 'public, max-age=300' : live ? 'private, max-age=31536000, immutable' : 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    'vary': 'Accept-Encoding',
    'x-ihui-edge-cache': live ? 'FLIGHT-LIVE' : 'FLIGHT',
  }
  if (legacy) headers['x-ihui-edge-legacy'] = '1'
  if (enc) {
    headers['content-encoding'] = enc
    headers['x-ihui-edge-encoding'] = enc
  }
  applyAltSvc(headers)
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms ${live ? 'flight-live' : 'flight'} ${enc || 'identity'} ${body.length}`)
  }
}

function retargetFlightLinkHeader(headers, raw) {
  if (!headers || !headers.link) return
  let html = ''
  try { html = raw ? raw.toString('utf8') : '' } catch {}
  const flightPath = flightAssetPathOfHtml(html)
  if (!flightPath) return
  const parts = String(headers.link).split(/,\s*(?=<)/)
  let found = false
  const kept = []
  for (const part of parts) {
    if (/^<(?:\/__edge\/(?:flight|flight-live)\/flight-[0-9a-f]{12,24}\.js)>;\s*rel=preload;\s*as=script/i.test(part.trim())) {
      if (part.includes(`<${flightPath}>`)) found = true
      continue
    }
    kept.push(part)
  }
  if (!found) {
    const idx = kept.findIndex((part) => /rel=preload;\s*as=script/i.test(part) && !part.includes(`<${flightPath}>`))
    const item = `<${flightPath}>; rel=preload; as=script`
    if (idx >= 0) kept.splice(idx + 1, 0, item)
    else kept.unshift(item)
  }
  headers.link = kept.filter(Boolean).join(', ')
}

function isIpv6Address(value) {
  let s = String(value || '').trim()
  if (!s) return false
  if (s.startsWith('[')) {
    const end = s.indexOf(']')
    s = end > 0 ? s.slice(1, end) : s.slice(1)
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(s)) {
    s = s.slice(0, s.lastIndexOf(':'))
  }
  if (/^::ffff:/i.test(s)) return false
  return s.includes(':')
}

function altSvcForRequest(req, internal) {
  let addr = ''
  if (internal) {
    // Caddy 在 X-Forwarded-For 末尾追加真实客户端地址；多层代理或客户端自带 XFF 时以最后一段为准，
    // 防止首段是 IPv4 就误给 IPv6 客户端发 h3=":8443"（IPv6 只监听 8444）。
    const xff = req.headers?.['x-forwarded-for']
    const raw = Array.isArray(xff) ? xff.join(',') : String(xff || '')
    const parts = raw.split(',').map((part) => part.trim()).filter(Boolean)
    addr = parts[parts.length - 1] || ''
  }
  const first = String(addr || req.socket?.remoteAddress || '').trim()
  if (isIpv6Address(first)) return ALT_SVC_V6
  return ALT_SVC_V4_ENABLED ? ALT_SVC_V4 : ''
}

function applyAltSvc(headers) {
  const store = altSvcContext.getStore()
  if (store && 'altSvc' in store) {
    if (store.altSvc) headers['alt-svc'] = store.altSvc
    else delete headers['alt-svc']
  } else if (ALT_SVC_V6) {
    headers['alt-svc'] = ALT_SVC_V6
  }
  return headers
}

function loadCssBundleManifest(manifestName = 'manifest.json') {
  if (process.env.IHUI_LOCAL_EDGE_CSS_BUNDLES === '0') return null
  try {
    const manifest = JSON.parse(readFileSync(join(CSS_BUNDLE_DIR, manifestName), 'utf8'))
    if (!manifest || manifest.version !== 1 || !manifest.routes) return null
    const names = new Set(Object.values(manifest.routes).map((r) => r && r.bundle).filter(Boolean))
    const unavailable = new Set()
    for (const name of names) {
      if (typeof name !== 'string' || !CSS_BUNDLE_RE.test(name)) throw new Error(`bad css bundle name ${name}`)
      try {
        const raw = readFileSync(join(CSS_BUNDLE_DIR, name))
        const br = readFileSync(join(CSS_BUNDLE_DIR, name + '.br'))
        const gz = readFileSync(join(CSS_BUNDLE_DIR, name + '.gz'))
        cssBundleCache.set(name, { raw, br, gz })
      } catch (err) {
        // 单个合并包文件缺失时只停用引用它的路由（回退上游原始 CSS），其余路由继续享受单请求合并包。
        unavailable.add(name)
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} css bundle unavailable (${name}: ${err.message})`)
      }
    }
    if (unavailable.size) {
      const routes = {}
      for (const [route, meta] of Object.entries(manifest.routes)) {
        if (meta && !unavailable.has(meta.bundle)) routes[route] = meta
      }
      manifest.routes = routes
    }
    return manifest
  } catch (err) {
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} css bundles disabled: ${err.message}`)
    return null
  }
}

function rewriteCssBundleHtml(raw, routePath) {
  const cssManifest = activeCssBundleManifest()
  // CSS 单请求合并与字体方案解耦：公开字体子集默认关闭后，仍要继续把多条 CSS 合并成一条。
  if (!cssManifest) return raw
  const route = routePath === '/' ? '/' : String(routePath || '').split('?')[0]
  const resolved = resolveBundleRouteKey(route)
  const meta = cssManifest.routes[route] || (resolved ? cssManifest.routes[resolved] : null)
  if (!meta || !meta.bundle || !Array.isArray(meta.links) || !meta.links.length) return raw
  const html = raw.toString('utf8')
  const found = []
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]
    if (!/\brel=["']?stylesheet/i.test(tag)) continue
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1]
    if (href && !found.includes(href)) found.push(href)
  }
  if (found.length !== meta.links.length) return raw
  const wanted = new Set(meta.links)
  if (found.some((href) => !wanted.has(href))) return raw
  const allowed = new Set(meta.links)
  const bundleHref = `${CSS_BUNDLE_PREFIX}${meta.bundle}`
  let inserted = false
  let replaced = 0
  let out = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const rel = (/\brel=["']?([^"'\s>]+)/i.exec(tag) || [])[1] || ''
    const href = (/\bhref=["']([^"']+)["']/i.exec(tag) || [])[1] || ''
    if (/^stylesheet$/i.test(rel)) {
      if (!allowed.has(href)) return tag
      replaced++
      if (!inserted) {
        inserted = true
        return `<link rel="stylesheet" href="${bundleHref}" data-precedence="next"/>`
      }
      return ''
    }
    if (/^preload$/i.test(rel) && /\bas=["']?style\b/i.test(tag) && allowed.has(href)) return ''
    return tag
  })
  if (replaced !== meta.links.length) return raw
  // 头部的 <link> 改写完还不够：Next RSC flight 内联脚本里仍嵌着原 CSS 链接
  // （:HL[...] 与 stylesheet 资源描述），浏览器水合时 React 会再插入旧链接并等待它们加载。
  // 把正文内联负载中的旧 CSS URL 一并映射到合并包，配合 data-precedence="next" 才能让水合直接复用已加载的合并包。
  for (const href of meta.links) out = out.split(href).join(bundleHref)
  return Buffer.from(out, 'utf8')
}

// R19/R20：边缘已为展示图生成 1x/2x 变体（manifest.sizes + baseWidth）。
// 给对应 <img> 补 srcset/sizes，桌面/2x 屏不再被迫拿 3 倍图。页头 logo 保持 lazy：
// 首屏可见的 lazy 图浏览器会立即取，隐藏的暗色 logo（display:none）则不会白白多下一次请求。
const XIAOFANG_RESPONSIVE_WIDTHS = [120, 240, 360]
const XIAOFANG_IMG_SIZES = '120px'

function xiaofangUrlWithWidth(url, width) {
  return `${url}${url.includes('?') ? '&' : '?'}w=${width}`
}

// R21：响应式变体 URL 自带内容版本号，配合 optimizeStaticHeaders 的 v= 分支拿到 30 天 immutable，
// 部署换图后新 HTML 会带新版本号，旧缓存不会串图。
function imgOptVersionFor(pathname) {
  if (!imgOptIndex) return ''
  const item = imgOptIndex[pathname]
  if (!item) return ''
  const file = String(item.avif || item.webp || '')
  const hash = file.split('.')[0]
  return /^[0-9a-f]{8,}$/i.test(hash) ? hash.slice(0, 12) : ''
}

function responsiveImgWidthsFor(pathname) {
  if (!imgOptIndex) return null
  const item = imgOptIndex[pathname]
  if (!item || !item.sizes || !item.baseWidth) return null
  const widths = Object.keys(item.sizes)
    .map(Number)
    .filter((w) => Number.isFinite(w) && w > 0 && w < item.baseWidth)
    .sort((a, b) => a - b)
  if (!widths.length) return null
  return { widths, baseWidth: item.baseWidth }
}

function rewriteXiaofangResponsiveHtml(raw) {
  if (!raw) return raw
  try {
    let html = raw.toString('utf8')
    let touched = false
    html = html.replace(/<img\b[^>]*>/gi, (tag) => {
      if (/\bsrcset=/i.test(tag)) return tag
      const m = /\bsrc="([^"]+)"/i.exec(tag)
      if (!m) return tag
      const base = m[1].replace(/&amp;/g, '&')
      const pathname = base.split('?')[0]
      const info = responsiveImgWidthsFor(pathname)
      if (!info) return tag
      const disp = /\bwidth="(\d+)"/i.exec(tag)
      const dispW = disp ? Number(disp[1]) : 0
      if (!dispW) return tag
      // R23：同一个 manifest 路径会被桌面 36px 和移动 14px 两个 <img> 引用，
      // 每个标签只保留本标签 1x–3x 真正可能用到的候选 + 基线，避免桌面标签塞进 14/28w、
      // 移动标签塞进 72w 等无用候选，把 HTML 压回去也更省手机流量。
      const widths = [...new Set([
        ...info.widths.filter((w) => w >= dispW && w % dispW === 0),
        info.baseWidth,
      ])].sort((a, b) => a - b)
      if (widths.length <= 1 && widths[0] === info.baseWidth) return tag
      let baseForSrcset = base
      if (!/[?&]v=/.test(baseForSrcset)) {
        const version = imgOptVersionFor(pathname)
        if (version) baseForSrcset += `${baseForSrcset.includes('?') ? '&' : '?'}v=${version}`
      }
      const srcset = widths
        .map((w) => `${xiaofangUrlWithWidth(baseForSrcset, w).replace(/&/g, '&amp;')} ${w}w`)
        .join(', ')
      const next = tag.replace(m[0], `${m[0]} srcset="${srcset}" sizes="${dispW}px"`)
      touched = true
      return next
    })
    let removedHint = 0
    html = html.replace(/:HL\[[^\]]*\](?:\\n|\n)?/g, (hint) => {
      if (hint.includes('/images/xiaofang-assets/xiaofang.png') && hint.includes('image')) {
        removedHint++
        return ''
      }
      return hint
    })
    if (!touched && !removedHint) return raw
    return Buffer.from(html, 'utf8')
  } catch {
    return raw
  }
}

function rewriteXiaofangPreloadLinkHeader(headers) {
  if (!headers || !headers.link) return
  const parts = String(headers.link).split(/,\s*(?=<)/)
  let changed = false
  const next = parts.map((part) => {
    if (/imagesrcset=/i.test(part)) return part
    if (!(/rel=preload/i.test(part) && /as="?image/i.test(part) && part.includes('/images/xiaofang-assets/xiaofang.png') && !/[?&]w=/.test(part))) return part
    const m = /<([^>]*\/images\/xiaofang-assets\/xiaofang\.png[^>]*)>/i.exec(part)
    if (!m) return part
    const base = m[1]
    const srcset = XIAOFANG_RESPONSIVE_WIDTHS.map((w) => `${xiaofangUrlWithWidth(base, w)} ${w}w`).join(', ')
    const fallback = xiaofangUrlWithWidth(base, 120)
    changed = true
    return `<${fallback}>; rel=preload; as=image; imagesrcset="${srcset}"; imagesizes="${XIAOFANG_IMG_SIZES}"; fetchpriority="high"`
  })
  if (changed) headers.link = next.join(', ')
}

function serveCssBundle(req, res, started) {
  const name = String(req.url || '').split('?')[0].slice(CSS_BUNDLE_PREFIX.length)
  let entry = CSS_BUNDLE_RE.test(name) ? cssBundleCache.get(name) : null
  let legacy = false
  if (!entry) {
    const candidate = legacyCssBundleCandidate(req, name)
    if (candidate) { entry = cssBundleCache.get(candidate) || null; legacy = Boolean(entry) }
  }
  if (!entry) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' })
    res.end()
    return
  }
  const enc = pickEncoding(req.headers['accept-encoding'])
  const body = enc === 'br' ? entry.br : enc === 'gzip' ? entry.gz : entry.raw
  const headers = {
    'content-type': 'text/css; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': legacy ? 'public, max-age=300' : 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    'vary': 'Accept-Encoding',
    'x-ihui-edge-cache': 'CSSBUNDLE',
  }
  if (legacy) headers['x-ihui-edge-legacy'] = '1'
  if (enc) {
    headers['content-encoding'] = enc
    headers['x-ihui-edge-encoding'] = enc
  }
  applyAltSvc(headers)
  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms cssbundle ${enc || 'identity'} ${body.length}`)
  }
}

function appendBundleLinkHeader(headers, routePath, html) {
  const hrefs = []
  const jsManifest = activeJsBundleManifest()
  const cssManifest = activeCssBundleManifest()
  const routeRaw = routePath === '/' ? '/' : String(routePath || '').split('?')[0]
  const route = resolveBundleRouteKey(routeRaw) || routeRaw
  if (jsManifest && jsManifest.routes[route]) {
    const r = jsManifest.routes[route]
    if (r.head && r.tail) {
      for (const name of [r.head, r.extra, r.tail].filter(Boolean)) {
        if (html.includes(`src="${JS_BUNDLE_PREFIX}${name}"`)) hrefs.push([`${JS_BUNDLE_PREFIX}${name}`, 'script'])
      }
    } else {
      const appName = r.app || jsManifest.core
      if (html.includes(`src="${JS_BUNDLE_PREFIX}${appName}"`)) hrefs.push([`${JS_BUNDLE_PREFIX}${appName}`, 'script'])
      if (!r.app && r.extra && html.includes(`src="${JS_BUNDLE_PREFIX}${r.extra}"`)) hrefs.push([`${JS_BUNDLE_PREFIX}${r.extra}`, 'script'])
    }
  }
  if (cssManifest && cssManifest.routes[route] && html.includes(`href="${CSS_BUNDLE_PREFIX}${cssManifest.routes[route].bundle}"`)) {
    hrefs.push([`${CSS_BUNDLE_PREFIX}${cssManifest.routes[route].bundle}`, 'style'])
  }
  if (!hrefs.length) return
  const link = String(headers.link || '')
  const additions = []
  for (const [href, as] of hrefs) {
    if (link.includes(`<${href}>`) || additions.some((a) => a.startsWith(`<${href}>`))) continue
    additions.push(`<${href}>; rel=preload; as=${as}`)
  }
  if (!additions.length) return
  // R17：CSS 阻塞首帧优先，其次 1MB 级核心脚本，最后才是字体/图片，尽早让主线程拿到水合所需代码。
  const styleAdditions = additions.filter((a) => a.endsWith('; as=style'))
  const scriptAdditions = additions.filter((a) => a.endsWith('; as=script'))
  const otherAdditions = additions.filter((a) => !a.endsWith('; as=style') && !a.endsWith('; as=script'))
  headers.link = [...styleAdditions, ...scriptAdditions, link, ...otherAdditions].filter(Boolean).join(', ')
}

function loadTls() {
  if (CERT_PEM && KEY_PEM) {
    return { cert: readFileSync(CERT_PEM), key: readFileSync(KEY_PEM) }
  }
  const pfx = readFileSync(join(EDGE_DIR, 'local-edge.pfx'))
  const passphrase = readFileSync(join(EDGE_DIR, 'local-edge.pfx.pass'), 'utf8').trim()
  return { pfx, passphrase }
}

function requestHost(req) {
  const raw = String(req.headers[':authority'] || req.headers.host || '').trim().toLowerCase()
  const host = raw.startsWith('[') ? raw : raw.split(':')[0]
  return host === 'www.aizhs.top' || host === 'fast.aizhs.top' || host === 'api.aizhs.top' ? host : HOST
}

function normalizeIp(ip) {
  return String(ip || '').replace(/^::ffff:/, '')
}

/** 本机 Caddy 反代过来的 HTTP/3 请求要还原真实客户端 IP，避免全站把它们误认成 192.168.1.252。 */
function clientIpFor(req) {
  const remote = String(req.socket.remoteAddress || '127.0.0.1')
  const plain = normalizeIp(remote)
  const trustedProxy =
    plain === '127.0.0.1' || plain === '::1' ||
    plain === normalizeIp(LISTEN_HOST_V4) || plain === normalizeIp(LISTEN_HOST_V6)
  if (trustedProxy) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    if (xff) return xff
    const real = String(req.headers['x-real-ip'] || '').trim()
    if (real) return real
  }
  return remote
}

// R58：公开分享页 `/s/<shareId>` 及分享页实时 WebSocket 由 API 自己承载（访问控制、子资源、事件流都在 8802）；
// 边缘不缓存、不经 Next 路由。`/a/` 仍是仅回环的店主视图，不在这里公开，避免绕过分享 ACL。
function artifactShareApiPortFor(url) {
  const pathname = String(url || '').split('?')[0]
  if (pathname === '/s' || pathname.startsWith('/s/')) return API_PORT
  if (/^\/api\/shares\/[^/]+\/rt\/_api\/live$/.test(pathname)) return API_PORT
  return null
}

/** 按路径挑上游端口：`/ws/*`、公开分享页与分享页实时 WS 直连 API；`/downloads/*` 直连静态 cdn-server；其余仍走 Web。 */
function upstreamPortFor(url) {
  const path = String(url || '')
  if (path.startsWith('/ws/') || path === '/ws') return API_PORT
  const sharePort = artifactShareApiPortFor(path)
  if (sharePort) return sharePort
  if (isDirectDownloadPath(path)) return CDN_PORT
  return UPSTREAM_PORT
}

// R55：同源 /api/* 默认直连 API(8802)，省掉 8801 Web 路由 → Next 重写两层转发（实测每次多 40~90ms）。
// 少数在 apps/web/next.config.ts 里被更具体规则改写到 ai-service(8803) 的前缀仍走原链路。
// 与 next.config.ts rewrites().beforeFiles 中所有 /api/* 特例保持同表；新增特例时两边同步。
const NEXT_ONLY_API_PREFIXES = [
  '/api/ai-skills', '/api/voice', '/api/llm', '/api/master', '/api/lsp', '/api/self-healing',
  '/api/mcp', '/api/mcp-official', '/api/patch', '/api/sandbox-exec', '/api/connectors',
  '/api/agent', '/api/agent-recorder', '/api/agent-plan', '/api/agents', '/api/a2a', '/api/ai',
  '/api/browser', '/api/admin/meta-learner', '/api/v1', '/api/prompts',
  '/api/artifacts/token', '/api/artifacts/f', '/api/research', '/api/checkin', '/api/checkpoints',
  '/api/cloud-runs', '/api/context-compaction', '/api/computer-use', '/api/timeline',
  '/api/model-pricing', '/api/best-of-n', '/api/cost-ledger', '/api/longterm-memory',
  '/api/media', '/api/web-tools', '/api/figma', '/api/forge', '/api/chat/cost-estimate',
]

function isDirectApiRequest(req) {
  const method = String(req.method || 'GET')
  if (method === 'CONNECT' || method === 'OPTIONS') return false
  const pathname = String(req.url || '').split('?')[0]
  if (pathname !== '/api' && !pathname.startsWith('/api/')) return false
  if (pathname === '/api' || pathname === '/api/') return false
  for (const prefix of NEXT_ONLY_API_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) return false
  }
  return true
}

// R56：Next 规则 `/api/llm/:path*` 原样转发到 ai-service(8803)，本机加速器直接连 8803，省掉 8801→Next 一跳。
function isDirectLlmRequest(req) {
  const method = String(req.method || 'GET')
  if (method === 'CONNECT' || method === 'OPTIONS') return false
  const pathname = String(req.url || '').split('?')[0]
  return pathname.startsWith('/api/llm/')
}

function proxyToUpstream(req, res, started, port, opts = {}) {
  markUserHtmlRequest(req)
  const upstream = http.request(
    {
      host: UPSTREAM_HOST,
      port: port ?? upstreamPortFor(req.url),
      method: req.method,
      path: req.url,
      headers: upstreamHeaders(req),
      timeout: 120000,
    },
    (up) => proxyResponse(req, res, up, started),
  )
  upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
  upstream.on('error', (err) => sendBadGateway(res, err))
  if (opts.endOnly) {
    upstream.end()
  } else {
    req.pipe(upstream)
    req.on('aborted', () => upstream.destroy())
  }
  return upstream
}

// R55：幂等 GET/HEAD 页面回源按 [活跃色, 另一色, 8801] 依次尝试：直连省一跳，
// 某色在蓝绿切换/重启窗口无响应或 502/503/504 时自动换下一个，避免把 504 JSON 直接甩给浏览器。
function proxyToUpstreamCandidates(req, res, started, candidates, opts = {}) {
  markUserHtmlRequest(req)
  const list = (candidates || []).filter((p, i, arr) => Number(p) > 0 && arr.indexOf(p) === i)
  if (!list.length) {
    proxyToUpstream(req, res, started)
    return
  }
  const attempt = (idx) => {
    if (res.headersSent || res.writableEnded || res.destroyed) return
    const port = list[idx]
    const isLast = idx >= list.length - 1
    let moved = false
    const retryNext = () => {
      if (moved || isLast || res.headersSent || res.writableEnded || res.destroyed) return false
      moved = true
      attempt(idx + 1)
      return true
    }
    const upstream = http.request(
      {
        host: UPSTREAM_HOST,
        port,
        method: req.method,
        path: req.url,
        headers: upstreamHeaders(req),
        timeout: opts.timeoutMs || WEB_DIRECT_TIMEOUT_MS,
      },
      (up) => {
        if (res.headersSent || res.writableEnded || res.destroyed) { up.resume(); return }
        const status = up.statusCode || 502
        if (retryableWebStatus(status) && (req.method === 'GET' || req.method === 'HEAD') && retryNext()) {
          up.resume()
          return
        }
        proxyResponse(req, res, up, started)
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
    upstream.on('error', (err) => {
      if (retryNext()) return
      if (!res.headersSent) sendBadGateway(res, err)
      else if (!res.writableEnded) res.destroy()
    })
    if (opts.endOnly || req.method === 'GET' || req.method === 'HEAD') upstream.end()
    else {
      req.pipe(upstream)
      req.on('aborted', () => upstream.destroy())
    }
  }
  attempt(0)
}

function upstreamHeaders(req, opts = {}) {
  const headers = { ...req.headers }
  for (const key of Object.keys(headers)) { if (key.startsWith(':')) delete headers[key] }
  const host = requestHost(req)
  headers.host = host
  headers['x-forwarded-host'] = host
  headers['x-forwarded-proto'] = 'https'
  // 本机边缘标记:上游 Web 路由器据此跳过「www -> fast:8443」的 301。
  // 家宽 NAT 无 hairpin,本机若被 301 到 fast:8443 会直接打不开;公网访问不带此头,照常提速。
  if (HOST === 'www.aizhs.top') headers['x-ihui-local-edge'] = '1'
  const clientIp = clientIpFor(req)
  headers['x-real-ip'] = clientIp
  headers['x-forwarded-for'] = clientIp
  // 2026-12-14：upgrade 请求**必须**保留 Connection/Upgrade，否则上游只当普通 GET，
  // WS 路由匹配不到，直接 404（这也是桥接握手一直失败的第二处原因）。
  for (const key of HOP_BY_HOP) {
    if (opts.forUpgrade && (key === 'connection' || key === 'upgrade')) continue
    delete headers[key]
  }
  return headers
}

const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]

/**
 * 上游路由可能同时带 content-length 与 transfer-encoding（Next 的压缩分支实测会这样），
 * 浏览器按 RFC 7230 会直接判协议错误。两者只能留一个；有 chunked 时必须丢掉 length。
 */
function responseHeaders(up) {
  const headers = { ...up.headers }
  for (const key of HOP_BY_HOP) delete headers[key]
  if (headers['transfer-encoding']) delete headers['content-length']
  return headers
}

const COMPRESSIBLE_TYPE = /^(?:text\/(?!event-stream\b)|application\/(?:javascript|json|manifest\+json|xml|x-javascript)|image\/svg\+xml)/i
const LOGIN_CACHE_TTL_MS = Number(process.env.IHUI_LOCAL_EDGE_LOGIN_CACHE_MS || 60000)
// 过期后仍可临时回退旧缓存（同时后台刷新），避免上游偶发 3-5 秒时把首访用户卡住。
const LOGIN_CACHE_STALE_MS = Number(process.env.IHUI_LOCAL_EDGE_LOGIN_STALE_MS || 600000)
// 后台预热的周期：默认半个 TTL；60s 缓存每 30s 主动刷一次，用户永远命中新鲜缓存。
const LOGIN_CACHE_REFRESH_MS = Number(process.env.IHUI_LOCAL_EDGE_LOGIN_REFRESH_MS || Math.max(10000, Math.floor(LOGIN_CACHE_TTL_MS / 2)))
const loginCache = new Map()
// 公开动态详情页键集合：预热/派生/水合每次写入都要做动态页数量上限检查；旧实现每次线性扫全表，
// 恢复 5000+ 条快照时退化成 O(n²) 并反复解析路由模板。改为随写入/淘汰同步维护的键集合，O(1) 取候选。
const dynamicPublicCacheKeys = new Set()
const loginInflight = new Map()
// 切流前备色实例已渲染过的原始 HTML，按构建 SHA 暂存；切流后边缘直接复用，避免重新冷 SSR。
// entries 存公开页/首页/登录页，dynamicEntries 存登录后应用外壳（dynamicHtmlCache）。
const stagedInactiveHtmlByRevision = new Map()
let adoptedStagedHtml = null
let stagedDynamicHydratePromise = null
// 公开页与首页/登录全量多语言桶约 5000 条，上限按完整工作集留余量，防止 LRU 把已预热的多语言页挤掉。
const LOGIN_CACHE_MAX_ENTRIES = Number(process.env.IHUI_LOCAL_EDGE_LOGIN_CACHE_MAX || 20000)

// R36（2026-12-19）：蓝绿切流后旧构建的边缘内存缓存必须立即失效。
// 之前边缘进程启动时读一次 HTML 缓存与 bundle manifest，切到新构建后仍把旧 HTML/旧 flight
// 发给浏览器，导致新构建静态分片对不上、前端水合失败、页面永远停在骨架屏。
// 这里每秒最多检查一次「当前活跃蓝绿槽 + 该槽构建目录里的 IHUI_BUILD_SHA」，一旦变化就：
// ① 清空公开 HTML 缓存与在途回源（旧回源结果不写回）；② 重新加载 JS/CSS/字体 manifest；
// ③ 配合 storeLoginEntry 把 HTML 缓存头改为 no-cache（浏览器每次先向边缘校验 ETag，命中 304 或切流后拿新 200）。
const ACTIVE_WEB_BG_FILE = process.env.IHUI_LOCAL_EDGE_WEB_BG_FILE || resolve(HERE, '..', '..', 'deploy', 'run', 'web-bluegreen.json')
const ACTIVE_WEB_DIR = process.env.IHUI_LOCAL_EDGE_WEB_DIR || resolve(HERE, '..', '..', 'apps', 'web')
const BUILD_SIGNATURE_CHECK_MS = Number(process.env.IHUI_LOCAL_EDGE_BUILD_CHECK_MS || 1000)
let activeWebBuildSignature = ''
let activeWebBuildMtimeMs = 0
let activeWebBuildCheckedAt = 0
// R55：记下当前活跃配色与端口，供边缘直连静态目录 / 页面直连兜底使用。
let activeWebColor = ''
let activeWebPorts = { blue: 8851, green: 8852 }
let loginCacheEpoch = 0
// 预热世代号：每次切构建/清 HTML 缓存都递增；旧世代的后台预热工人处理完手头这一发就立即退出，
// 绝不和新世代并发抢同一个 Next 单进程 SSR（否则叠两三轮会把每条路由拖到数秒）。
let prewarmEpoch = 0
// 最近一次真实访客「冷页面回源」时间（仅缓存未命中时记录；命中页、静态资源与健康探针不算）：
// 预热工人看到访客正在等冷回源就让出并发，避免把十几发 SSR 排在前面把首访拖成秒级；
// 平时全速预热，不再被健康探针/正常浏览的命中请求长期压成单路。
let lastUserRequestAt = 0
// 远程控制 WS（/ws/remote）活跃视频流连接数：视频/输入对尾延迟极敏感，活跃期间让后台预热
// 全部让路（原先只认 HTTP 冷页面回源，远控页面加载 800ms 后预热又全速开跑，压垮事件循环）。
// 2026-12-29：不能把“页面开着但没在看”的 viewer 也算活跃——手机忘关远控页会让部署切流
// 无限等待。只有最近 2 秒内服务端→viewer 方向收到过真实视频数据才算正在观看：
// 空闲 viewer 只收 15 秒一条文本保活（约 50 字节）和少量控制/心跳文本帧，2 秒合计不足 1KB；
// 真实 60 帧视频即使最低码率也在数百 KB/2s 量级，阈值取 8KB/2s（4KB/s）可彻底避开文本噪声。
let activeRemoteWsSockets = 0
const remoteViewerStreams = new Set()
const REMOTE_VIEWER_STREAM_MIN_BYTES = 8192
function recomputeActiveRemoteViewers() {
  let active = 0
  for (const st of remoteViewerStreams) {
    if (st.streaming) active += 1
  }
  activeRemoteWsSockets = active
  return active
}
// 把本边缘实例的真实活跃 viewer 数写进 deploy/run/remote-sessions/<key>.json，
// 供部署切流/边缘重启前守卫让路（远程控制房间在 API 进程内存里，切 API 必断流）。
const remoteSessionPresenceKey = isMainThread ? `edge-${process.pid}-${process.env.IHUI_EDGE_ROLE || 'local'}` : ''
function syncRemoteSessionPresence() {
  if (!remoteSessionPresenceKey) return
  writeRemoteSessionPresence(remoteSessionPresenceKey, activeRemoteWsSockets)
}
function tickRemoteSessionPresence() {
  for (const st of remoteViewerStreams) {
    const bytes = st.prevBytes + st.curBytes
    st.prevBytes = st.curBytes
    st.curBytes = 0
    st.streaming = bytes >= REMOTE_VIEWER_STREAM_MIN_BYTES
  }
  recomputeActiveRemoteViewers()
  syncRemoteSessionPresence()
}
let remoteSessionPresenceTimer = null
if (remoteSessionPresenceKey) {
  syncRemoteSessionPresence()
  remoteSessionPresenceTimer = setInterval(tickRemoteSessionPresence, 1000)
  remoteSessionPresenceTimer.unref?.()
  process.once('exit', () => {
    try { clearInterval(remoteSessionPresenceTimer) } catch { /* 已清理 */ }
    clearRemoteSessionPresence(remoteSessionPresenceKey)
  })
}
// 快照恢复后的首访静默窗：先让真实首访以毫秒级命中，再启动后台补热缺失桶，避免刚恢复就被预热任务抢占。
let prewarmQuietUntil = 0
// 公开页与匿名应用壳的后台预热共享同一张上游并发闸（默认 2 路）：
// Next 是单进程渲染，之前公开 4 路 + 应用壳 4 路同时打进去，队列里常年排着 8 发冷 SSR，
// 真实访客点进尚未预热的页面要排在 8 发后面，实测被拖到 1.6~3.7 秒；限到 2 路后
// 访客最多只需等 1~2 发，同时 4 路工人仍在闸外排队，空闲吞吐不靠单进程硬堆并发。
const PREWARM_PAGE_MAX_INFLIGHT = Math.max(1, Number(process.env.IHUI_LOCAL_EDGE_PREWARM_PAGE_CONCURRENCY || 8) || 8)
let prewarmPageActive = 0
const prewarmPageWaiters = []
function acquirePrewarmPageSlot() {
  if (prewarmPageActive < PREWARM_PAGE_MAX_INFLIGHT) {
    prewarmPageActive++
    return Promise.resolve()
  }
  return new Promise((resolve) => { prewarmPageWaiters.push(resolve) })
}
function releasePrewarmPageSlot() {
  const next = prewarmPageWaiters.shift()
  if (next && prewarmPageActive <= PREWARM_PAGE_MAX_INFLIGHT) next()
  else prewarmPageActive = Math.max(0, prewarmPageActive - 1)
}
function runPrewarmPageJob(fn, epoch) {
  return acquirePrewarmPageSlot().then(async () => {
    try {
      // 排队等槽位的工人也要在拿到槽位后重新看访客空闲闸，不能在真实请求期间把队列继续打出去。
      // 真实访客刚发起 HTML 请求后的 800ms 内继续暂停后台同步改写/压缩，避免占用事件循环把命中页拖出秒级尾延迟。
      if (epoch !== undefined) {
        while (epoch === prewarmEpoch && (Date.now() < prewarmQuietUntil || Date.now() - lastUserRequestAt < 800 || activeRemoteWsSockets > 0)) {
          await new Promise((r) => setTimeout(r, 80))
        }
        if (epoch !== prewarmEpoch) return null
      }
      return await fn()
    } finally { releasePrewarmPageSlot() }
  })
}
function markUserHtmlRequest(req) {
  if (!req || (req.method !== 'GET' && req.method !== 'HEAD')) return
  if (req.headers['x-ihui-edge-prewarm']) return
  if (!/text\/html/i.test(String(req.headers.accept || ''))) return
  const url = String(req.url || '')
  if (!url || /^\/(?:api|_next|__edge|ws|health)(?:\/|$)/.test(url)) return
  if (STATIC_PATH_RE.test(url)) return
  lastUserRequestAt = Date.now()
}
// 最近一次活跃色切换时间：换槽后旧色标记的 mtime 必然早于它，避免把刚下线的旧构建当新目标再预热 50 秒。
let lastActiveWebColorChangeAt = 0
let lastActiveWebColorSeen = ''
function webBuildRevision(sig) {
  const s = String(sig || '')
  const i = s.indexOf(':')
  return i >= 0 ? s.slice(i + 1) : s
}

function readActiveWebBuildInfo() {
  try {
    const state = JSON.parse(readFileSync(ACTIVE_WEB_BG_FILE, 'utf8'))
    const color = state && (state.active === 'green' || state.active === 'blue') ? state.active : ''
    if (!color) return { signature: '', mtimeMs: 0, color: '', ports: activeWebPorts }
    const ports = {
      blue: Number(state.blue) > 0 ? Number(state.blue) : 8851,
      green: Number(state.green) > 0 ? Number(state.green) : 8852,
    }
    const shaFile = join(ACTIVE_WEB_DIR, `.next-${color}`, 'IHUI_BUILD_SHA')
    let sha = ''
    let mtimeMs = 0
    try { sha = readFileSync(shaFile, 'utf8').trim() } catch {}
    try { mtimeMs = statSync(shaFile).mtimeMs || 0 } catch {}
    if (!sha && mtimeMs) sha = `${Math.round(mtimeMs)}:0`
    return { signature: `${color}:${sha || 'nosha'}`, mtimeMs, color, ports }
  } catch {
    return { signature: '', mtimeMs: 0, color: '', ports: activeWebPorts }
  }
}

function noteActiveWebInfo(info) {
  if (!info || !info.color) return
  if (lastActiveWebColorSeen && lastActiveWebColorSeen !== info.color) lastActiveWebColorChangeAt = Date.now()
  lastActiveWebColorSeen = info.color
  activeWebColor = info.color
  if (info.ports) activeWebPorts = info.ports
}

// 直连候选：当前活跃色 → 另一色 → 8801 Web 路由（兜底）。仅用于幂等 GET/HEAD 页面回源。
function webColorCandidates() {
  const active = activeWebColor
  if (active !== 'blue' && active !== 'green') return []
  const primary = activeWebPorts[active]
  const secondary = activeWebPorts[active === 'blue' ? 'green' : 'blue']
  const out = []
  for (const p of [primary, secondary]) {
    const port = Number(p)
    if (port > 0 && !out.includes(port)) out.push(port)
  }
  return out
}

function webUpstreamCandidates() {
  const out = [...webColorCandidates(), UPSTREAM_PORT]
  return out.filter((p, i) => out.indexOf(p) === i)
}

function edgeManifestIsFresh(manifest, stampField) {
  if (!manifest) return false
  // 优先按构建身份（配色:构建 SHA）比对：部署收尾/健康检查重写 IHUI_BUILD_SHA 只会刷新 mtime，
  // 构建本身没变，不能让刚生成的新鲜清单被 mtime 判据误判过期而退回原始分片。
  if (activeWebBuildSignature && typeof manifest.build === 'string' && manifest.build) {
    return manifest.build === activeWebBuildSignature
  }
  if (!activeWebBuildMtimeMs) return true
  const stamp = Date.parse(String(manifest[stampField] || ''))
  if (!Number.isFinite(stamp)) return false
  // 旧清单无 build 字段时沿用时间戳判据：早于/缺失时间戳的一律视为旧构建产物，先禁用优化回退原始资源。
  return stamp >= activeWebBuildMtimeMs - 2000
}

function reloadEdgeManifestsForBuild() {
  try {
    jsBundleCache.clear()
    jsBundleCoreChunks = null
    const stale = loadJsBundleManifest()
    let next = stale
    if (next && !edgeManifestIsFresh(next, 'builtAt')) {
      let prebuilt = null
      if (activeWebColor === 'blue' || activeWebColor === 'green') {
        try {
          jsBundleCache.clear()
          jsBundleCoreChunks = null
          prebuilt = loadJsBundleManifest(`manifest.prebuild-${activeWebColor}.json`)
          if (prebuilt && !edgeManifestIsFresh(prebuilt, 'builtAt')) prebuilt = null
        } catch {
          prebuilt = null
        }
      }
      if (prebuilt) {
        next = prebuilt
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} js bundle prebuild manifest adopted for ${activeWebBuildSignature} (no rebuild wait)`)
        }
      } else {
        // 切流与 promote（rename 标准清单并删除预构建清单）只差几十毫秒；若此处正好卡在两者之间，
        // 预构建清单已被删而标准清单刚落地，必须回头再读一次标准清单，避免本轮被误判成无清单。
        let standardNow = null
        try {
          jsBundleCache.clear()
          jsBundleCoreChunks = null
          standardNow = loadJsBundleManifest()
          if (standardNow && !edgeManifestIsFresh(standardNow, 'builtAt')) standardNow = null
        } catch { standardNow = null }
        if (standardNow) {
          next = standardNow
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} js bundle standard manifest recovered after promote race for ${activeWebBuildSignature}`)
          }
        } else {
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} js bundle manifest stale (builtAt=${stale.builtAt}) -> raw chunks until watcher rebuilds`)
          }
          captureStaleBundleRouteIndex(stale)
          jsBundleCache.clear()
          jsBundleCoreChunks = null
          next = null
        }
      }
    }
    jsBundleManifest = next
  } catch {}
  try {
    cssBundleCache.clear()
    const stale = loadCssBundleManifest()
    let next = stale
    if (next && !edgeManifestIsFresh(next, 'builtAt')) {
      let prebuilt = null
      if (activeWebColor === 'blue' || activeWebColor === 'green') {
        try {
          cssBundleCache.clear()
          prebuilt = loadCssBundleManifest(`manifest.prebuild-${activeWebColor}.json`)
          if (prebuilt && !edgeManifestIsFresh(prebuilt, 'builtAt')) prebuilt = null
        } catch {
          prebuilt = null
        }
      }
      if (prebuilt) {
        next = prebuilt
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} css bundle prebuild manifest adopted for ${activeWebBuildSignature} (no rebuild wait)`)
        }
      } else {
        cssBundleCache.clear()
        next = null
      }
    }
    cssBundleManifest = next
  } catch {}
  try {
    publicFontCache.clear()
    publicFontManifest = loadPublicFontManifest()
  } catch {}
  try {
    // R37：构建切换时公开页词库裁剪配置（键路径掩码 / 白名单）也按新构建重新判定新鲜度。
    publicKeyMasks = null
    publicKeyMasksLoaded = false
    publicI18nKeys = null
    publicI18nKeysLoaded = false
    publicI18nMasks.clear()
    publicSelfMediaCache.clear()
    flightI18nCoreKeys = null
    flightI18nCoreByLocale.clear()
  } catch {}
}

// 2026-12-21（李总“优化到极致”）：合并包重建后不再重启边缘服务（原流程重启两个服务约 9 秒中断）。
// 边缘进程内热切换：检测到 JS/CSS 合并包 manifest 落盘更新后，立即重载新包并清空所有引用旧包哈希的 HTML/飞行脚本缓存，
// 再立刻重新预热首页/登录页；watcher 侧检测到 EDGE_HOT_BUNDLE_RELOAD_V1 标记后只重建不重启，首访全程不断流。
let edgeManifestFileStamp = ''
let edgeManifestReloadPendingSince = 0
let edgeManifestContentKey = ''
const EDGE_MANIFEST_RELOAD_FALLBACK_MS = 45000
function edgeManifestStampNow() {
  try {
    return `${statSync(join(JS_BUNDLE_DIR, 'manifest.json')).mtimeMs}|${statSync(join(CSS_BUNDLE_DIR, 'manifest.json')).mtimeMs}`
  } catch { return '' }
}
function edgeManifestsContentKeyNow() {
  // 只按内容哈希判断是否清缓存：同代码重构建/蓝绿切流仅 build/builtAt 变化时保留已预热 HTML，
  // 避免每次部署都清空几百个公开页缓存再重新冷预热。
  try {
    const stable = JSON.stringify([
      jsBundleManifest ? { ...jsBundleManifest, build: '', builtAt: '' } : null,
      cssBundleManifest ? { ...cssBundleManifest, build: '', builtAt: '' } : null,
    ])
    return crypto.createHash('sha1').update(stable).digest('hex')
  } catch {
    return `${jsBundleManifest?.core || ''}|${cssBundleManifest?.routes ? Object.keys(cssBundleManifest.routes).length : ''}|${jsBundleManifest?.coreChunks?.length || 0}`
  }
}
function edgeBundledManifestsReady() {
  return Boolean(
    jsBundleManifest && cssBundleManifest &&
    edgeManifestIsFresh(jsBundleManifest, 'builtAt') &&
    edgeManifestIsFresh(cssBundleManifest, 'builtAt'),
  )
}
function flushHtmlCachesForManifestReload(reason) {
  try { prewarmEpoch += 1 } catch {}
  try { loginCacheEpoch += 1 } catch {}
  try { loginCache.clear(); dynamicPublicCacheKeys.clear() } catch {}
  try { contentTemplateSeeds.clear(); contentTemplatePrimePromise = null } catch {}
  try { loginInflight.clear() } catch {}
  try { rscPrefetchCache.clear() } catch {}
  try { dynamicHtmlCache.clear() } catch {}
  try { clearNotFoundCache() } catch {}
  try { flightCache.clear() } catch {}
  try { flightLiveCache.clear() } catch {}
  // flight/i18n 脚本与图片优化缓存也随构建切换清理：旧快照的 flight/i18n 字节若一直留在这些 Map 里，
  // 热重载恢复新快照后会与新字节同时常驻，实测把边缘私有内存从 ~2.4GB 抬到 4.3GB，逼近 V8 堆上限。
  try { flightI18nAssetCache.clear(); flightI18nCoreByLocale.clear(); flightI18nCoreKeys = null } catch {}
  try { imgOptCache.clear() } catch {}
  try { i18nCache.clear() } catch {}
  try { i18nInflight.clear() } catch {}
  try { publicPrewarmPromise = null; lastPublicPrewarmAt = 0 } catch {}
  try { i18nPrewarmPromise = null } catch {}
  try { heavyWarmPromise = null; lastHeavyWarmKickAt = 0 } catch {}
  try { appShellPrewarmPromise = null; appShellPrewarmSignature = ''; lastAppShellPrewarmAt = 0 } catch {}
  // 合并包清单刷新也会清空 HTML 缓存：同构建的预水合快照优先直接接管回来，
  // 只有预水合快照不可用时才退回较旧的暂存原始快照，避免重新全量冷回源。
  try {
    let restoredPrepared = 0
    try { restoredPrepared = restorePreparedSnapshotForActiveBuild() } catch {}
    if (!restoredPrepared && restoreStagedSnapshotForActiveBuild()) {
      setTimeout(() => { hydrateRestoredPublicEntries().catch(() => {}) }, 1000).unref?.()
    }
    // 同签名清单热重载同样会换掉整套快照字节，恢复后立刻异步整堆回收，别把旧快照留给真实首访时才触发停顿/OOM。
    if (restoredPrepared) scheduleEdgeAsyncMajorGc('manifest-reload')
  } catch {}
  console.log(`${new Date().toISOString()} edge hot reload: manifest changed (${reason}), HTML caches flushed -> rewarm`)
  try {
    const kick = () => { warmAll().catch(() => {}) }
    if (warmAllPromise) warmAllPromise.then(kick, kick)
    else setImmediate(kick)
  } catch {}
}
function syncEdgeManifestFiles() {
  const stamp = edgeManifestStampNow()
  if (!stamp) return false
  const changed = stamp !== edgeManifestFileStamp
  if (changed) {
    if (!edgeManifestFileStamp) {
      edgeManifestFileStamp = stamp
      edgeManifestContentKey = edgeManifestsContentKeyNow()
      return false
    }
    edgeManifestFileStamp = stamp
    reloadEdgeManifestsForBuild()
    const contentKey = edgeManifestsContentKeyNow()
    // 预构建清单被切流当场采用后，promote 只是把同一份清单挪到标准文件名、刷新 mtime；
    // 内容与构建身份都没变就不重复清缓存/预热。
    if (contentKey && contentKey === edgeManifestContentKey && edgeBundledManifestsReady()) {
      edgeManifestReloadPendingSince = 0
      return false
    }
    edgeManifestContentKey = contentKey
    if (!edgeManifestReloadPendingSince) edgeManifestReloadPendingSince = Date.now()
  }
  if (!edgeManifestReloadPendingSince) return false
  const ready = edgeBundledManifestsReady()
  if (!ready) {
    if (changed) {
      console.log(`${new Date().toISOString()} edge hot reload: manifest partial (${stamp}), waiting for JS+CSS bundles both fresh`)
    }
    // 清单与当前活跃构建不匹配时保持现有内存缓存继续服务，绝不在等待守望重建期间清缓存造成冷窗口。
    return false
  }
  edgeManifestReloadPendingSince = 0
  flushHtmlCachesForManifestReload(ready ? stamp : `${stamp}|fallback-${waited}ms`)
  return true
}

let edgeAsyncMajorGc = null
let edgeAsyncMajorGcInFlight = false
// 切流/重启后旧缓存刚清空、新缓存刚接管时，V8 往往把预热高峰留下的大堆页保留到下一次分配才做整堆回收：
// 实测首个内容模板克隆因此偶发 630~676ms 停顿。这里在切流接管完成的同一刻主动发起异步整堆回收，
// 让回收与后续空闲并发执行，避免拖到真实访客首访时才触发 Stop-The-World。
function scheduleEdgeAsyncMajorGc(reason) {
  // 远控会话期间禁止主动发起整堆 GC：即使标成 async，大堆回收仍会抢占主线程产生百毫秒~秒级停顿，
  // 直接卡住 /ws/remote 的视频转发与 ping/pong。等远控空闲后的下一次触发再回收。
  if (activeRemoteWsSockets > 0) return
  if (edgeAsyncMajorGcInFlight) return
  try {
    if (!edgeAsyncMajorGc) {
      v8.setFlagsFromString('--expose_gc')
      edgeAsyncMajorGc = vm.runInNewContext('gc')
    }
    const startedAt = Date.now()
    const pending = edgeAsyncMajorGc({ type: 'major', execution: 'async' })
    edgeAsyncMajorGcInFlight = true
    Promise.resolve(pending).then(() => {
      console.log(`${new Date().toISOString()} edge async major gc done ${reason} ${Date.now() - startedAt}ms`)
    }).catch(() => {}).finally(() => {
      edgeAsyncMajorGcInFlight = false
    })
  } catch {
    edgeAsyncMajorGcInFlight = false
  }
}

function runEdgeMajorGcSync(reason) {
  // 同步整堆 GC 会整段冻结事件循环（生产大堆实测可达数秒），远控会话期间一律跳过，绝不让视频/心跳被 GC 卡住。
  if (activeRemoteWsSockets > 0) return
  if (edgeAsyncMajorGcInFlight) return
  try {
    if (!edgeAsyncMajorGc) {
      v8.setFlagsFromString('--expose_gc')
      edgeAsyncMajorGc = vm.runInNewContext('gc')
    }
    edgeAsyncMajorGcInFlight = true
    const startedAt = Date.now()
    edgeAsyncMajorGc({ type: 'major' })
    const elapsed = Date.now() - startedAt
    if (elapsed >= 20) console.log(`${new Date().toISOString()} edge major gc sync done ${reason} ${elapsed}ms`)
  } catch {
  } finally {
    edgeAsyncMajorGcInFlight = false
  }
}

function syncActiveWebBuild(force = false) {
  const now = Date.now()
  if (!force && now - activeWebBuildCheckedAt < BUILD_SIGNATURE_CHECK_MS) return false
  activeWebBuildCheckedAt = now
  const info = readActiveWebBuildInfo()
  noteActiveWebInfo(info)
  const next = info.signature
  if (!next) return false
  if (!activeWebBuildSignature) {
    activeWebBuildSignature = next
    activeWebBuildMtimeMs = info.mtimeMs
    return false
  }
  if (next === activeWebBuildSignature) {
    activeWebBuildMtimeMs = info.mtimeMs
    // 同签名构建下清单热重载已由 flushHtmlCachesForManifestReload 清空并恢复预水合快照（含动态应用外壳与公开页），
    // 这里绝不能再次清 dynamicHtmlCache：否则 2695 个应用外壳被整批重拉重跑，既制造数百秒冷窗又把边缘堆到 OOM。
    if (syncEdgeManifestFiles()) return true
    return false
  }
  const prev = activeWebBuildSignature
  // 同一份构建 SHA 只是蓝绿换槽（部署重跑/失败重试常见）：前端分片与页面内容逐字节相同，
  // 公开页/应用外壳/静态缓存全部保留，只换清单身份，用户完全感知不到切流；真正新提交才清缓存。
  if (webBuildRevision(prev) && webBuildRevision(prev) === webBuildRevision(next)) {
    activeWebBuildSignature = next
    activeWebBuildMtimeMs = info.mtimeMs
    edgeManifestFileStamp = edgeManifestStampNow()
    edgeManifestReloadPendingSince = 0
    reloadEdgeManifestsForBuild()
    edgeManifestContentKey = edgeManifestsContentKeyNow()
    try { setTimeout(() => { prewarmNotFoundRoute().catch(() => {}) }, 10).unref?.() } catch {}
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} web build color swapped ${prev} -> ${next}; same source revision, kept HTML/static caches`)
    }
    return false
  }
  prewarmEpoch += 1
  activeWebBuildSignature = next
  activeWebBuildMtimeMs = info.mtimeMs
  loginCacheEpoch += 1
  loginCache.clear()
  dynamicPublicCacheKeys.clear()
  contentTemplateSeeds.clear()
  contentTemplatePrimePromise = null
  loginInflight.clear()
  rscPrefetchCache.clear()
  dynamicHtmlCache.clear()
  clearNotFoundCache()
  staticCache.clear()
  staticInflight.clear()
  staticCacheBytes = 0
  // 新构建切流时把旧构建快照派生的 flight/i18n/图片缓存一并释放，避免多代快照字节叠加常驻。
  try { flightCache.clear(); flightLiveCache.clear(); flightI18nAssetCache.clear(); flightI18nCoreByLocale.clear(); flightI18nCoreKeys = null } catch {}
  try { imgOptCache.clear() } catch {}
  try { i18nCache.clear() } catch {}
  edgeManifestFileStamp = edgeManifestStampNow()
  edgeManifestContentKey = edgeManifestsContentKeyNow()
  edgeManifestReloadPendingSince = 0
  reloadEdgeManifestsForBuild()
  edgeManifestContentKey = edgeManifestsContentKeyNow()
  // 切流前备色实例预热出来的新构建原始 HTML：接管为当前构建的待水合缓存，先到先水合，
  // 把原本 50 秒的切流冷窗压到接近 0；备色预热没跑到/失败的页面仍走常规回源。
  const nextRevision = webBuildRevision(next)
  let stagedForNext = stagedInactiveHtmlByRevision.get(nextRevision)
  let preparedRestoredFromDisk = 0
  if (!stagedForNext && nextRevision) {
    // 备色预热完成后内存副本已释放（或边缘刚重启）：优先按同构建预水合快照恢复完整缓存，
    // 没有预水合快照时退回暂存原始 HTML 交给后台水合，绝不让上一版内存副本与新构建叠加常驻。
    try { preparedRestoredFromDisk = restorePreparedSnapshotForActiveBuild() } catch {}
    if (!preparedRestoredFromDisk) {
      try { restoreStagedSnapshotForActiveBuild() } catch {}
    }
    const diskStaged = !preparedRestoredFromDisk && adoptedStagedHtml && adoptedStagedHtml.revision === nextRevision
      ? adoptedStagedHtml : null
    if (diskStaged) {
      stagedForNext = {
        revision: nextRevision,
        entries: diskStaged.entries,
        dynamicEntries: diskStaged.dynamicEntries || new Map(),
        dynamicRoutes: diskStaged.dynamicRoutes || new Set(),
      }
    }
  }
  const dynamicRoutesForNext = new Set()
  if (stagedForNext) {
    for (const d of (stagedForNext.dynamicEntries || new Map()).keys()) {
      const route = String(d).split('\n')[1] || ''
      if (route.startsWith('/')) dynamicRoutesForNext.add(route)
    }
    for (const d of (stagedForNext.preparedDynamic || new Map()).keys()) {
      const route = String(d).split('\n')[1] || ''
      if (route.startsWith('/')) dynamicRoutesForNext.add(route)
    }
  }
  adoptedStagedHtml = stagedForNext
    ? { revision: nextRevision, entries: stagedForNext.entries, dynamicEntries: stagedForNext.dynamicEntries || new Map(), dynamicRoutes: dynamicRoutesForNext }
    : (preparedRestoredFromDisk > 0 ? adoptedStagedHtml : null)
  stagedDynamicHydratePromise = null
  let adoptedPreparedPublic = 0
  let adoptedPreparedDynamic = 0
  if (stagedForNext && stagedForNext.preparedPublic) {
    for (const [key, entry] of stagedForNext.preparedPublic) {
      stagedForNext.entries.delete(key)
      activateLoginEntry(key, entry)
      adoptedPreparedPublic++
    }
  }
  if (stagedForNext && stagedForNext.preparedDynamic && stagedForNext.preparedDynamic.size) {
    const now = Date.now()
    for (const [descriptor, entry] of stagedForNext.preparedDynamic) {
      const cacheKey = `${nextRevision}\n${descriptor}`
      entry.expiresAt = now + DYNAMIC_HTML_CACHE_TTL_MS
      entry.staleUntil = entry.expiresAt + DYNAMIC_HTML_STALE_MS
      entry.lastRefreshAt = 0
      dynamicHtmlCache.delete(cacheKey)
      dynamicHtmlCache.set(cacheKey, entry)
      dynamicHtmlFlightOf(entry)
      if (stagedForNext.dynamicEntries) stagedForNext.dynamicEntries.delete(descriptor)
      adoptedPreparedDynamic++
    }
    while (dynamicHtmlCache.size > DYNAMIC_HTML_CACHE_MAX_ENTRIES) {
      const oldest = dynamicHtmlCache.keys().next().value
      if (oldest === undefined) break
      dynamicHtmlCache.delete(oldest)
    }
  }
  for (const rev of [...stagedInactiveHtmlByRevision.keys()]) stagedInactiveHtmlByRevision.delete(rev)
  if (adoptedStagedHtml) {
    console.log(`${new Date().toISOString()} adopted staged inactive HTML ${adoptedStagedHtml.entries.size} public + ${adoptedStagedHtml.dynamicEntries.size} app-shell routes for ${next} (prehydrated ${adoptedPreparedPublic} public + ${adoptedPreparedDynamic} app-shell)`)
    if (adoptedStagedHtml.dynamicEntries.size || (adoptedStagedHtml.dynamicRoutes && adoptedStagedHtml.dynamicRoutes.size)) {
      setTimeout(() => { hydrateStagedDynamicHtmlEntries().catch(() => {}) }, 5).unref?.()
    }
  }
  // 切流刚清掉旧构建全部缓存：立刻发起异步整堆回收，回收旧构建占用的堆页，避免首个模板克隆才触发长时间停顿。
  scheduleEdgeAsyncMajorGc(`cutover:${next}`)
  // 切流后的新构建缓存已由预水合就绪；给真实首访让出 2.5 秒纯命中窗口，避免后台补齐任务一启动就与首访抢主线程。
  prewarmQuietUntil = Math.max(prewarmQuietUntil, Date.now() + 2500)
  // 切流后立即用新构建清单重新预热核心页与公开页缓存，避免清空后等下一次清单变化才回温。
  restoredPreparedForActiveBuild = false
  try {
    publicPrewarmPromise = null
    lastPublicPrewarmAt = 0
    i18nPrewarmPromise = null
    heavyWarmPromise = null
    lastHeavyWarmKickAt = 0
    const kick = () => { warmAll().catch(() => {}) }
    if (warmAllPromise) warmAllPromise.then(kick, kick)
    else setImmediate(kick)
  } catch {}
  // 切流后立即在后台预热新活跃色的 404 渲染路径，赶在首个真实未知路径请求之前把它从 2~3 秒冷态拉热。
  try { setTimeout(() => { prewarmNotFoundRoute().catch(() => {}) }, 10).unref?.() } catch {}
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} web build changed ${prev} -> ${next}; cleared public HTML cache and reloaded edge manifests`)
  }
  return true
}

// 静态资源（Next 分片 JS、CSS、字体、图片）体积大、入口多：缓存在边缘并预压缩，
// 避免每个访客都让 Node 重新回源+逐块 Brotli 压缩。登录页单次整页约 97 个资源。
const STATIC_PATH_RE = /^\/(?:_next\/static\/|fonts\/|images\/|brands\/|footer\/|favicon\.ico|apple-touch-icon\.png|manifest\.json|manifest\.webmanifest)/
const STATIC_MAX_ENTRY_BYTES = 8 * 1024 * 1024
const STATIC_MAX_CACHE_BYTES = 48 * 1024 * 1024
const STATIC_MAX_ENTRIES = 500
const STATIC_BROTLI_QUALITY = Number(process.env.IHUI_LOCAL_EDGE_STATIC_BR_QUALITY || 11)
const staticCache = new Map()
const staticInflight = new Map()
let staticCacheBytes = 0

function pickEncoding(acceptEncoding) {
  let br = 0
  let gzip = 0
  for (const part of String(acceptEncoding || '').split(',')) {
    const [name, ...params] = part.trim().toLowerCase().split(';')
    if (!name) continue
    let q = 1
    for (const param of params) {
      const m = /^\s*q\s*=\s*([0-9.]+)\s*$/.exec(param)
      if (m) q = Number(m[1])
    }
    if (name === 'br') br = Math.max(br, q)
    else if (name === 'gzip' || name === 'x-gzip') gzip = Math.max(gzip, q)
  }
  if (br > 0) return 'br'
  if (gzip > 0) return 'gzip'
  return null
}

function appendVary(headers, value) {
  const current = String(headers.vary || '')
  if (!current) {
    headers.vary = value
    return
  }
  const items = current.split(',').map((item) => item.trim().toLowerCase())
  if (!items.includes(value.toLowerCase())) headers.vary = `${current}, ${value}`
}

function compressionHeaders(baseHeaders, enc) {
  const headers = { ...baseHeaders }
  headers['content-encoding'] = enc
  delete headers['content-length']
  delete headers['etag']
  appendVary(headers, 'Accept-Encoding')
  headers['x-ihui-edge-encoding'] = enc
  return headers
}

function compressionStream(enc) {
  if (enc === 'br') {
    return zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
  }
  return zlib.createGzip({ level: 4 })
}

function compressSync(body, enc) {
  if (enc === 'br') {
    return zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
  }
  return zlib.gzipSync(body, { level: 6 })
}

function compressBuffer(body, enc, quality) {
  return new Promise((resolve, reject) => {
    if (enc === 'br') {
      zlib.brotliCompress(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quality } }, (err, buf) => err ? reject(err) : resolve(buf))
    } else {
      zlib.gzip(body, { level: quality }, (err, buf) => err ? reject(err) : resolve(buf))
    }
  })
}

// HTML 改写/大页面裁词每段是同步正则扫描（实测单段 10~60ms）；段间让出事件循环，
// 避免 3 路后台预热同时到达时把 HIT 请求堵在主线程队列里 300~800ms。
function yieldEventLoop() {
  return new Promise((resolve) => setImmediate(resolve))
}
// 真实访客刚发起过 HTML 页面请求时，所有后台预热/扫描/压缩任务统一让路，等静默 800ms 再继续。
async function waitForVisitorIdleWindow() {
  while (Date.now() < prewarmQuietUntil || Date.now() - lastUserRequestAt < 800 || activeRemoteWsSockets > 0) {
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

// 全局 HTML 改写调度：同一时刻只跑一个同步改写段（每段实测 10~60ms），
// 后台公开页预热走低优先级队列，前台冷启动请求插队；段间必然回到 poll 阶段，缓存 HIT 不再被 4 路预热叠加堵住 200~800ms。
const transformHighQueue = []
const transformLowQueue = []
let transformStageBusy = false
let transformManifestOverride = null
function activeJsBundleManifest() {
  return transformManifestOverride?.jsBundleManifest || jsBundleManifest
}
function activeJsBundleCoreChunks() {
  return transformManifestOverride && 'jsBundleCoreChunks' in transformManifestOverride
    ? transformManifestOverride.jsBundleCoreChunks
    : jsBundleCoreChunks
}
function activeCssBundleManifest() {
  return transformManifestOverride?.cssBundleManifest || cssBundleManifest
}
function pumpTransformStages() {
  if (transformStageBusy) return
  const task = transformHighQueue.shift() || transformLowQueue.shift()
  if (!task) return
  transformStageBusy = true
  setImmediate(() => {
    let result
    let error = null
    const prevOverride = transformManifestOverride
    if (task.manifestOverride) transformManifestOverride = task.manifestOverride
    try {
      result = task.fn()
    } catch (err) {
      error = err
    } finally {
      transformManifestOverride = prevOverride
    }
    transformStageBusy = false
    if (error) task.reject(error)
    else task.resolve(result)
    pumpTransformStages()
  })
}
function runTransformStage(fn, lowPriority = false, manifestOverride = null) {
  return new Promise((resolve, reject) => {
    const queue = lowPriority ? transformLowQueue : transformHighQueue
    queue.push({ fn, resolve, reject, manifestOverride })
    pumpTransformStages()
  })
}

const API_JSON_COMPRESS_MIN_BYTES = Number(process.env.IHUI_LOCAL_EDGE_API_JSON_MIN_BYTES || 512)

/**
 * Next 的生产配置关掉了 compress 以免 SSE 被攒包；但 HTML/JS/CSS 因此全部裸传
 * （/login 单页 854KB 未压缩）。边缘只压缩普通文本响应，SSE/WS 与流式响应一律不碰，
 * 保留 AI 流式输出逐块到达的行为。
 * R57：/api/* 里带明确 content-length 的 JSON 响应（如 /api/chat/models 66KB、
 * /api/agent-registry/runs 37KB）原先也裸传；只对 >=512B 的定长 JSON 压缩，
 * 不碰 SSE（text/event-stream 不在 COMPRESSIBLE_TYPE）、二进制或分块流。
 */
function canCompress(req, headers) {
  if (req.method === 'HEAD' || req.headers.range) return null
  if (headers['content-encoding']) return null
  const url = String(req.url || '')
  if (url === '/ws' || url.startsWith('/ws/')) return null
  const contentType = String(headers['content-type'] || '')
  if (url === '/api' || url.startsWith('/api/')) {
    if (!/^application\/json\b/i.test(contentType)) return null
    const len = Number(headers['content-length'])
    if (!Number.isFinite(len) || len < API_JSON_COMPRESS_MIN_BYTES) return null
  } else if (!COMPRESSIBLE_TYPE.test(contentType)) {
    return null
  }
  return pickEncoding(req.headers['accept-encoding'])
}

// 未知路径 404 边缘短缓存：Next 的 404 页面由整站布局渲染（未压缩约 554KB），
// 旧链接/爬虫反复扫同一未知路径时，若每次都回源渲染+现压 Brotli 会持续占 CPU 并让 TTFB 停在 50ms 级。
// 只缓存匿名 GET、无任何登录态/RSC 头的 HTML 404；按活跃构建代次清空，条目/总字节均设上限防止被随机路径打爆内存。
const NOT_FOUND_CACHE_MAX_ENTRIES = 96
const NOT_FOUND_CACHE_MAX_BYTES = 32 * 1024 * 1024
const NOT_FOUND_CACHE_TTL_MS = 180000
const NOT_FOUND_CACHE_MAX_BODY_BYTES = 4 * 1024 * 1024
const notFoundCache = new Map()
let notFoundCacheBytes = 0
let notFoundCacheEpoch = 0
function clearNotFoundCache() {
  notFoundCacheEpoch += 1
  notFoundCache.clear()
  notFoundCacheBytes = 0
}
function notFoundCacheKey(req) {
  if (String(req.method || '') !== 'GET') return ''
  const url = String(req.url || '')
  if (!url || url.length > 2048) return ''
  if (req.headers.cookie || req.headers.authorization) return ''
  if (req.headers.rsc || req.headers['next-router-prefetch'] || req.headers['next-router-state-tree'] || req.headers['next-url']) return ''
  return `${requestHost(req)}|${url}`
}
function readNotFoundCache(key) {
  const entry = notFoundCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    notFoundCache.delete(key)
    notFoundCacheBytes -= entry.bytes
    return null
  }
  notFoundCache.delete(key)
  notFoundCache.set(key, entry)
  return entry
}
function storeNotFoundCache(key, status, headers, body, epoch, firstVariant) {
  if (epoch !== notFoundCacheEpoch) return
  const existing = notFoundCache.get(key)
  if (existing) {
    notFoundCache.delete(key)
    notFoundCacheBytes -= existing.bytes
  }
  const now = Date.now()
  const entry = {
    status,
    headers,
    body,
    bytes: body.length,
    createdAt: now,
    expiresAt: now + NOT_FOUND_CACHE_TTL_MS,
    variants: new Map(),
  }
  if (firstVariant) for (const [k, v] of Object.entries(firstVariant)) entry.variants.set(k, v)
  notFoundCache.set(key, entry)
  notFoundCacheBytes += entry.bytes
  while (notFoundCache.size > NOT_FOUND_CACHE_MAX_ENTRIES || notFoundCacheBytes > NOT_FOUND_CACHE_MAX_BYTES) {
    const oldest = notFoundCache.entries().next().value
    if (!oldest) break
    notFoundCache.delete(oldest[0])
    notFoundCacheBytes -= oldest[1].bytes
  }
  warmNotFoundVariants(entry)
}
function warmNotFoundVariants(entry) {
  for (const kind of ['br', 'gzip']) {
    if (entry.variants.has(kind)) continue
    compressBuffer(entry.body, kind, 4)
      .then((buf) => { if (entry.expiresAt > Date.now()) entry.variants.set(kind, buf) })
      .catch(() => {})
  }
}
function serveNotFoundCacheHit(req, res, entry, started) {
  const enc = pickEncoding(req.headers['accept-encoding'])
  const variantKey = enc || 'identity'
  const send = (body, encoding) => {
    if (res.headersSent || res.writableEnded || res.destroyed) return
    const out = { ...entry.headers }
    delete out['content-length']
    delete out.etag
    if (encoding) {
      out['content-encoding'] = encoding
      out['x-ihui-edge-encoding'] = encoding
      appendVary(out, 'Accept-Encoding')
    }
    out['content-length'] = String(body.length)
    out['x-ihui-edge-cache'] = 'NOTFOUND-HIT'
    applyAltSvc(out)
    res.writeHead(entry.status, out)
    res.end(body)
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms${encoding ? ` ${encoding}` : ''} notfound-hit ${body.length}`)
    }
  }
  const cached = entry.variants.get(variantKey)
  if (cached) {
    send(cached, enc)
    return
  }
  if (!enc) {
    entry.variants.set('identity', entry.body)
    send(entry.body, null)
    return
  }
  compressBuffer(entry.body, enc, 4)
    .then((buf) => {
      entry.variants.set(variantKey, buf)
      send(buf, enc)
    })
    .catch(() => send(entry.body, null))
}

function proxyResponse(req, res, up, started) {
  const headers = applyAltSvc(responseHeaders(up))
  const enc = canCompress(req, headers)
  const status = up.statusCode || 502
  const nfKey = status === 404 ? notFoundCacheKey(req) : ''
  if (nfKey) {
    const hit = readNotFoundCache(nfKey)
    if (hit) {
      up.resume()
      serveNotFoundCacheHit(req, res, hit, started)
      return
    }
  }
  if (
    nfKey &&
    /^text\/html\b/i.test(String(headers['content-type'] || '')) &&
    !headers['content-encoding'] &&
    !headers['set-cookie']
  ) {
    // 首访边回源边压缩边下发（不把整页攒完再压，避免把 404 首次 TTFB 拖慢），
    // 同时旁路收集原始体与压缩体写入短缓存，后续复访零回源直出。
    const epoch = notFoundCacheEpoch
    const rawChunks = []
    let rawTotal = 0
    let rawOverflow = false
    up.on('data', (chunk) => {
      if (rawOverflow) return
      rawTotal += chunk.length
      if (rawTotal <= NOT_FOUND_CACHE_MAX_BODY_BYTES) rawChunks.push(chunk)
      else { rawOverflow = true; rawChunks.length = 0 }
    })
    const outHeaders = { ...headers }
    delete outHeaders['content-length']
    delete outHeaders.etag
    outHeaders['x-ihui-edge-cache'] = 'NOTFOUND-MISS'
    const stored = { ...headers }
    delete stored['content-length']
    delete stored.etag
    delete stored.date
    delete stored['x-ihui-edge-encoding']
    delete stored['x-ihui-edge-cache']
    const storeCaptured = (compressedBody, encoding) => {
      if (rawOverflow || !rawTotal) return
      const raw = Buffer.concat(rawChunks)
      const firstVariant = encoding && compressedBody ? { [encoding]: compressedBody } : null
      storeNotFoundCache(nfKey, status, stored, raw, epoch, firstVariant)
    }
    if (!enc) {
      up.on('error', () => { if (!res.headersSent) sendBadGateway(res, new Error('upstream 404 error')); else if (!res.writableEnded) res.destroy() })
      res.writeHead(status, outHeaders)
      up.pipe(res)
      up.on('end', () => {
        storeCaptured(null, null)
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${status} ${Date.now() - started}ms notfound-miss ${rawTotal}`)
        }
      })
      return
    }
    const compChunks = []
    let compTotal = 0
    let compOverflow = false
    const z = compressionStream(enc)
    z.on('data', (chunk) => {
      if (compOverflow) return
      compTotal += chunk.length
      if (compTotal <= NOT_FOUND_CACHE_MAX_BODY_BYTES) compChunks.push(chunk)
      else { compOverflow = true; compChunks.length = 0 }
    })
    up.on('error', () => { if (!res.headersSent) sendBadGateway(res, new Error('upstream 404 error')); else if (!z.destroyed) z.destroy() })
    z.on('error', () => { if (!res.writableEnded) res.destroy() })
    res.on('close', () => {
      if (!up.destroyed) up.destroy()
      if (!z.destroyed) z.destroy()
    })
    z.on('end', () => {
      const compressed = !compOverflow && compTotal > 0 ? Buffer.concat(compChunks) : null
      storeCaptured(compressed, enc)
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${status} ${Date.now() - started}ms ${enc} notfound-miss ${compTotal}`)
      }
    })
    res.writeHead(status, compressionHeaders(outHeaders, enc))
    up.pipe(z).pipe(res)
    return
  }
  // R63：RSC 导航（非预取路径）同样改写 chunk 地址，否则核心 chunk 会被重新拉一遍。
  if (
    status === 200 &&
    rscChunkRewriteEnabled(req) &&
    /\btext\/x-component\b/i.test(String(headers['content-type'] || '')) &&
    !headers['content-encoding']
  ) {
    const chunks = []
    let total = 0
    let overflow = false
    up.on('data', (chunk) => {
      total += chunk.length
      if (!overflow && total <= 64 * 1024 * 1024) chunks.push(chunk)
      else { overflow = true; chunks.length = 0 }
    })
    up.on('error', () => { if (!res.headersSent) sendBadGateway(res, new Error('upstream rsc error')); else if (!res.writableEnded) res.destroy() })
    up.on('end', () => {
      if (res.headersSent || res.writableEnded || res.destroyed) return
      if (overflow) {
        res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
        res.end('upstream rsc too large')
        return
      }
      const raw = Buffer.concat(chunks)
      const body = rewriteRscChunkRefs(raw)
      if (body !== raw) headers['x-ihui-edge-rsc-rewrite'] = '1'
      delete headers['content-length']
      if (!enc) {
        headers['content-length'] = String(body.length)
        res.writeHead(status, headers)
        res.end(body)
      } else {
        res.writeHead(status, compressionHeaders(headers, enc))
        const z = compressionStream(enc)
        z.on('error', () => res.destroy())
        res.on('close', () => z.destroy())
        z.end(body)
        z.pipe(res)
      }
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${status} ${Date.now() - started}ms${enc ? ` ${enc}` : ''} rsc-rewrite${body !== raw ? ' hit' : ' noop'}`)
      }
    })
    return
  }
  if (!enc) {
    res.writeHead(status, headers)
    up.pipe(res)
  } else {
    res.writeHead(status, compressionHeaders(headers, enc))
    const z = compressionStream(enc)
    up.pipe(z).pipe(res)
    up.on('error', () => z.destroy())
    z.on('error', () => res.destroy())
    res.on('close', () => { up.destroy(); z.destroy() })
  }
  up.on('end', () => {
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${up.statusCode} ${Date.now() - started}ms${enc ? ` ${enc}` : ''}`)
    }
  })
}

function sendBadGateway(res, err) {
  if (!res.headersSent) {
    res.writeHead(502, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
  }
  if (!res.writableEnded) {
    res.end(`<!doctype html><meta charset="utf-8"><title>本机加速器暂不可用</title><style>@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Light.woff2) format('woff2');font-display:swap;font-weight:300}@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2) format('woff2');font-display:swap;font-weight:500}@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2) format('woff2');font-display:swap;font-weight:600 800}@font-face{font-family:'HarmonyOS Sans SC';src:url(https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2) format('woff2');font-display:swap;font-weight:400}body{font:15px/1.7 'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;padding:32px}</style><body>本机加速器暂不可用：${String(err?.message || err)}</body>`)
  }
}

const HOME_CACHE_PREFIX = '/__ihui_home__'
const LOGIN_CACHE_PREFIX = '/__ihui_login__'
const PUBLIC_PAGE_CACHE_PREFIX = '/__ihui_public__'
// 预热只针对本机监听的主机名；缓存键第四段必须与入站请求 requestHost(req) 一致。
const PREWARM_HOST_TAG = String(HOST || 'fast.aizhs.top').split(':')[0].toLowerCase()
const PUBLIC_CACHE_TTL_MS = Number(process.env.IHUI_LOCAL_EDGE_PUBLIC_CACHE_MS || 600000)
const PUBLIC_CACHE_STALE_MS = Number(process.env.IHUI_LOCAL_EDGE_PUBLIC_STALE_MS || 86400000)
const HOME_LOCALES = new Set(['zh-CN', 'zh-TW', 'en', 'ja', 'ko'])
// 首页导航直达以及页脚/套餐入口链接到的公开页：匿名 GET 可按 locale/币种/语言分桶缓存，避免每次点进去吃 100~600ms SSR。
// /login?* 动态形态与 /settings/model-record 等可能读取登录态的页面不在名单内。
// sitemap 收录及官网公开入口页：这些页面只读匿名内容，全部进边缘公共缓存，
// 否则每次访问都直连 Next SSR（实测 /products /developers 等首字节 0.3~1.5 秒）。
const PUBLIC_EXTRA_STATIC_ROUTES = [
  // 高频直达与官网导航内容页前置：热点页 -> 文档 -> 对比 -> 用例 -> 社区/资讯/功能 -> 多语言用例 -> 长尾。
  // 部署切流前备色预热只有约 20 秒（实测覆盖约 200 条），文档/对比/用例此前排在其后，
  // 新进程未编译这些路由，切流后首访实测要 2~5 秒；前置后切流前即可全部拉热。
  '/community/circles/create',
  '/forgot-password',
  '/gen-ui-audit-verify',
  '/company/departments/gm',
  '/company/departments/edu',
  '/company/departments/content',
  '/company/departments/marketing',
  '/company/departments/sales',
  '/company/departments/finance',
  '/company/departments/hr',
  '/company/departments/tech',
  '/company/departments/ops',
  '/company/departments/cs',
  '/m/master',
  '/master-float',
  '/company-float',
  '/news/blog/176-models-unified-dispatch',
  '/news/blog/8-ends-same-source-architecture',
  '/news/blog/ai-agent-marketplace-design',
  '/news/blog/langgraph-agent-orchestration-patterns',
  '/news/blog/litellm-adapter-176-llms-unified',
  '/news/blog/mcp-protocol-deep-dive',
  '/news/blog/mcp-protocol-implementation-guide',
  '/news/blog/mcp-protocol-integration',
  '/news/blog/monorepo-8-platforms-turborepo-pnpm',
  '/news/blog/multi-end-architecture-design',
  '/news/blog/multi-tenant-rls-postgresql-drizzle',
  '/news/blog/open-source-monetization',
  '/news/blog/open-source-saas-monetization',
  '/news/blog/rag-knowledge-base-implementation',
  '/news/blog/rag-knowledge-base-pgvector',
  '/docs/quickstart',
  '/docs/self-host',
  '/docs/rag',
  '/docs/mcp',
  '/docs/api',
  '/docs/agent',
  '/docs/models',
  '/docs/workflow',
  '/docs/team',
  '/docs/manual',
  '/docs/manual/getting-started',
  '/docs/manual/account',
  '/docs/manual/billing',
  '/docs/manual/knowledge-base',
  '/docs/manual/agent',
  '/docs/manual/ai-chat',
  '/docs/manual/faq',
  '/docs/manual/developer-access',
  '/compare/ihui-vs-dify',
  '/compare/ihui-vs-fastgpt',
  '/compare/ihui-vs-openai-agent',
  '/compare/ihui-vs-langchain',
  '/compare/ihui-vs-copilot-studio',
  '/compare/ihui-vs-manus',
  '/compare/ihui-vs-devin',
  '/compare/ihui-vs-autogen',
  '/compare/ihui-vs-crewai',
  '/compare/ihui-vs-llamaindex',
  '/compare/ihui-vs-flowise',
  '/compare/ihui-vs-typebot',
  '/compare/ihui-vs-ernie',
  '/compare/ihui-vs-qwen-platform',
  '/compare/ihui-vs-kimi-platform',
  '/compare/ihui-vs-doubao',
  '/compare/ihui-vs-deepseek-platform',
  '/compare/ihui-vs-zhipu',
  '/compare/ihui-vs-spark',
  '/compare/ihui-vs-minimax',
  '/compare/ihui-vs-zapier-ai',
  '/compare/ihui-vs-make',
  '/compare/ihui-vs-relevance-ai',
  '/compare/ihui-vs-stack-ai',
  '/compare/ihui-vs-wordware',
  '/compare/ihui-vs-voiceflow',
  '/compare/ihui-vs-claude-code',
  '/compare/ihui-vs-cursor',
  '/compare/ihui-vs-github-copilot',
  '/compare/ihui-vs-windsurf',
  '/compare/ihui-vs-bolt-new',
  '/compare/ihui-vs-replit-agent',
  '/compare/ihui-vs-lovable',
  '/compare/ihui-vs-v0-dev',
  '/use-cases/customer-support',
  '/use-cases/knowledge-base',
  '/use-cases/code-assistant',
  '/use-cases/content-generation',
  '/use-cases/sales',
  '/use-cases/hr-recruiting',
  '/use-cases/market-analysis',
  '/use-cases/product-analysis',
  '/use-cases/it-ops',
  '/use-cases/data-analysis',
  '/use-cases/ai-translation',
  '/use-cases/ai-research',
  '/use-cases/ai-marketing',
  '/use-cases/ai-edu',
  '/use-cases/ai-design',
  '/channel-status',
  '/knowledge-base',
  '/knowledge-rag',
  '/workflows',
  '/mcp-projects',
  '/ai-skills',
  '/news/articles',
  '/news/ai-world',
  '/news/announcements',
  '/community/plaza',
  '/community/asks',
  '/community/circles',
  '/ranking',
  '/products',
  '/developers',
  '/developer/api-docs',
  '/deep-research',
  '/computer-use',
  '/feature-center',
  '/web-tools',
  '/skills/market',
  '/capability-market',
  '/available-channels',
  '/free-ai',
  '/agents/create',
  '/apps',
  '/news/articles/hot',
  '/ai-generation',
  '/agent-runtime',
  '/agent-workbench',
  '/news/ai-news',
  '/ai-career',
  '/subagents',
  '/hooks',
  '/registry',
  '/spec',
  '/context',
  '/memory',
  '/playground',
  '/services',
  '/sponsor',
  '/distribution',
  '/recruitment',
  '/feedback',
  '/developer',
  '/support',
  '/rules',
  '/refund',
  '/agent-plan',
  '/cloud-run',
  '/design',
  '/carte',
  '/live',
  '/forge',
  '/openclaw',
  '/agents/categories',
  '/agents/featured',
  '/agents/stats',
  '/company/capabilities',
  '/activities',
  '/a2a',
  '/app-square',
  '/personas',
  '/mcp-store',
  '/resources',
  '/tools/exchange-rates',
  '/tools/pdf',
  '/tools/pdf/merge',
  '/tools/pdf/split',
  '/tools/pdf/watermark',
  '/tools/voice-stt',
  '/lecturers',
  '/traders',
  '/hospital',
  '/en/use-cases/ai-design',
  '/en/use-cases/ai-edu',
  '/en/use-cases/ai-marketing',
  '/en/use-cases/ai-research',
  '/en/use-cases/ai-translation',
  '/ja/use-cases/ai-design',
  '/ja/use-cases/ai-edu',
  '/ja/use-cases/ai-marketing',
  '/ja/use-cases/ai-research',
  '/ja/use-cases/ai-translation',
  '/ko/use-cases/ai-design',
  '/ko/use-cases/ai-edu',
  '/ko/use-cases/ai-marketing',
  '/ko/use-cases/ai-research',
  '/ko/use-cases/ai-translation',
  '/zh-TW/use-cases/ai-design',
  '/zh-TW/use-cases/ai-edu',
  '/zh-TW/use-cases/ai-marketing',
  '/zh-TW/use-cases/ai-research',
  '/zh-TW/use-cases/ai-translation',
]
const PUBLIC_PAGE_ROUTES = new Map([
  ['/en', '/en'],
  // 顶栏/页脚直达的英文官网独立页与公开状态页不在 (main) 应用清单里，此前每次访问都直连 Next SSR 30~70ms 且 600~700KB 未瘦身。
  ['/en/agents', '/en/agents'],
  ['/en/docs', '/en/docs'],
  ['/en/models', '/en/models'],
  ['/en/pricing', '/en/pricing'],
  ['/status', '/status'],
  ['/plugins', '/plugins'],
  ['/artifacts', '/artifacts'],
  ['/company', '/company'],
  ['/agents', '/agents'],
  ['/community', '/community'],
  ['/news', '/news'],
  ['/all', '/all'],
  ['/pricing', '/pricing'],
  ['/vip/enterprise?intent=content', '/vip/enterprise?intent=content'],
  ['/vip/enterprise', '/vip/enterprise'],
  ['/vip', '/vip'],
  ['/vip/details', '/vip/details'],
  ['/vip/license', '/vip/license'],
  ['/vip/referral', '/vip/referral'],
  ['/vip/refund', '/vip/refund'],
  ['/agreement/user-agreement', '/agreement/user-agreement'],
  ['/agreement/privacy-policy', '/agreement/privacy-policy'],
  ['/about', '/about'],
  ['/tags', '/tags'],
  ['/help', '/help'],
  ['/faq', '/faq'],
  ['/docs', '/docs'],
  ['/tools', '/tools'],
  ['/models', '/models'],
  ['/use-cases', '/use-cases'],
  ['/compare', '/compare'],
  ['/enterprise', '/enterprise'],
  ['/contact', '/contact'],
  ...PUBLIC_EXTRA_STATIC_ROUTES.map((route) => [route, route]),
])
// 公开内容家族只缓存无 query 的纯静态路径（文档/用例/对比页），逐段校验 slug，避免把个人页或异常路径纳入缓存。
const PUBLIC_PAGE_PREFIX_FAMILIES = [
  { prefix: '/docs', maxDepth: 2 },
  { prefix: '/use-cases', maxDepth: 1 },
  { prefix: '/compare', maxDepth: 1 },
  // 博客详情页（/news/blog/:slug）：实测每次 67~209ms，负载下 1.8~3.8 秒、约 490KB 未瘦身 HTML。
  { prefix: '/news/blog', maxDepth: 1 },
  { prefix: '/en/use-cases', maxDepth: 1 },
  { prefix: '/ja/use-cases', maxDepth: 1 },
  { prefix: '/ko/use-cases', maxDepth: 1 },
  { prefix: '/zh-TW/use-cases', maxDepth: 1 },
]
function matchPublicPagePath(path) {
  const exact = PUBLIC_PAGE_ROUTES.get(path)
  if (exact) return exact
  if (!path || !path.startsWith('/') || path.includes('//') || path.includes('..') || /[\\%?#]/.test(path)) return null
  for (const family of PUBLIC_PAGE_PREFIX_FAMILIES) {
    const head = family.prefix + '/'
    if (!path.startsWith(head)) continue
    const segs = path.slice(head.length).split('/')
    if (segs.length < 1 || segs.length > family.maxDepth) continue
    if (segs.every((seg) => /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(seg))) return path
  }
  return null
}
// 第九轮：公开内容详情模板也按「匿名 + locale/币种/语言桶」缓存，避免每次点进资讯/标签/帮助详情都吃 SSR。
// 只缓存纯公开内容页；登录后应用页、分享页、OAuth、直播等仍逐请求回源，防止串登录态。
const PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS = new Set([
  '/news/[id]',
  '/news/story/[id]',
  '/news/articles/[id]',
  '/news/ai-world/[id]',
  '/news/announcements/[id]',
  '/news/category/[id]',
  '/tags/[slug]',
  '/help/[slug]',
  '/download/[platform]',
  '/news/blog/[slug]',
  '/company/departments/[slug]',
  '/en/use-cases/[slug]',
  '/ja/use-cases/[slug]',
  '/ko/use-cases/[slug]',
  '/zh-TW/use-cases/[slug]',
])
const PUBLIC_DYNAMIC_CACHE_MAX_ENTRIES = Number(process.env.IHUI_LOCAL_EDGE_PUBLIC_DYNAMIC_CACHE_MAX || 12000)
// 只剥离明确的投放/分享追踪参数；其余 query 参数原样参与匹配，命中不了名单就绕过缓存，避免串页。
const PUBLIC_TRACKING_PARAMS = new Set([
  'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'dclid', 'ttclid', 'twclid', 'yclid',
  'igshid', 'mc_cid', 'mc_eid', '_ga', '_gl', 'spm', 'scm', 'share_from', 'share_token',
])
// R41：预热 4 个 worker 的第一波必须覆盖最热页面，/news 原来排在第 14 位，重启后首访要等 3 秒才被预热到。
const PUBLIC_PREWARM_ROUTES = [
  ['/en', false],
  ['/pricing', true],
  ['/news', true],
  // 下载详情页此前预热的是不存在的 /download/windows(实际平台段是 desktop),
  // 真正的 /download/desktop 冷回源要等 GitHub 解析 3.5 秒。把已上线的 8 端放到热区，
  // 并让桌面端紧跟最常用页面，边缘重启/缓存空闲过期后首访也能直接命中内存壳。
  ['/download/desktop', true],
  ['/download/android-apk', true],
  ['/download/ios', true],
  ['/plugins', true],
  ['/agents', true],
  ['/artifacts', true],
  ['/community', true],
  ['/about', true],
  // 公开状态页与英文官网独立页：冷启动后优先铺壳，避免 30~70ms 重复 SSR。
  ['/status', true],
  ['/en/agents', false],
  ['/en/models', false],
  ['/en/pricing', false],
  ['/en/docs', false],
  // 手机总管直达入口与桌面悬浮窗优先铺壳，不让移动端首屏等整轮长尾预热。
  ['/m/master', false],
  ['/master-float', false],
  ['/company-float', false],
  ['/vip', true],
  ['/tags', true],
  ['/help', true],
  ['/docs', true],
  ['/faq', true],
  ['/use-cases', false],
  ['/compare', false],
  ['/tools', false],
  ['/models', false],
  ['/enterprise', false],
  ['/contact', false],
  ['/agreement/user-agreement', true],
  ['/agreement/privacy-policy', true],
  ['/company', false],
  ['/all', false],
  ['/vip/enterprise?intent=content', false],
  ['/vip/enterprise', false],
  ['/vip/details', false],
  ['/vip/license', false],
  ['/vip/referral', false],
  ['/vip/refund', false],
  // 动态公共详情模板最热代表页：启动及周期预热，边缘重启/蓝绿切流后首访不再冷等 SSR。
  ['/tags/ai', false],
  ['/help/how-to-register', false],
  ['/download/extension', false],
  ['/download/cli', false],
  ['/download/mobile', false],
  ['/download/wechat-miniapp', false],
  ['/download/web', false],
  // 其余 sitemap 公开页同样预热 zh/en 两桶，不再让长尾公开页首次访问冷等 SSR。
  ...PUBLIC_EXTRA_STATIC_ROUTES.map((route) => [route, false]),
]

function parseCookieMap(cookieHeader) {
  const map = {}
  for (const part of String(cookieHeader || '').split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const name = part.slice(0, eq).trim()
    if (name) map[name] = part.slice(eq + 1).trim()
  }
  return map
}

/** 语言 / 展示货币 / auto 币种所需的主语言 / 请求主机 / 侧栏折叠态五段拼成缓存桶后缀；不同 Host 的规范链接与预连接提示不同、折叠与展开 SSR 外壳不同，不能混用。 */
function htmlVariantSuffix(req) {
  const cookies = parseCookieMap(req.headers.cookie)
  const localeRaw = cookies.locale
  const locale = HOME_LOCALES.has(localeRaw) ? localeRaw : 'zh-CN'
  const currencyRaw = cookies['ihui-display-currency']
  const currency = currencyRaw === 'CNY' || currencyRaw === 'USD' || currencyRaw === 'USDT' ? currencyRaw : 'auto'
  let lang = 'zh'
  if (currency === 'auto') {
    const first = String(req.headers['accept-language'] || '').split(',')[0].trim().toLowerCase()
    lang = first.startsWith('en') ? 'en' : 'zh'
  }
  const sidebar = cookies['sidebar-collapsed'] === 'true' ? 'c' : ''
  return `${locale}|${currency}|${lang}|${requestHost(req)}|${sidebar}`
}

/**
 * 剥掉 utm_* 与明确的投放/分享追踪参数；未剥到追踪参数时返回 null。
 * 返回保留其它 query 的规范地址；只剩路径时直接返回 pathname，供公开页与动态详情页共用。
 */
function stripTrackingQuery(url) {
  if (!url.includes('?')) return url
  try {
    const parsed = new URL(url, 'https://edge.invalid')
    let stripped = false
    for (const key of [...parsed.searchParams.keys()]) {
      const lower = key.toLowerCase()
      if (lower.startsWith('utm_') || PUBLIC_TRACKING_PARAMS.has(lower)) {
        parsed.searchParams.delete(key)
        stripped = true
      }
    }
    if (!stripped) return null
    const qs = parsed.searchParams.toString()
    return qs ? `${parsed.pathname}?${qs}` : parsed.pathname
  } catch {
    return null
  }
}

/**
 * 公开页路由归一化：先精确匹配名单；未命中时只剥掉 utm_* 与明确投放/分享追踪参数后重试，
 * 让外部带追踪参数分享出去的链接也能吃到同一份边缘缓存。剩余 query 必须精确命中名单，否则返回 null 绕过缓存。
 */
function publicPageRouteForUrl(url) {
  const exact = PUBLIC_PAGE_ROUTES.get(url)
  if (exact) return exact
  if (!url.includes('?')) return matchPublicPagePath(url)
  const canonical = stripTrackingQuery(url)
  if (!canonical) return null
  const qs = canonical.includes('?') ? canonical.slice(canonical.indexOf('?') + 1) : ''
  return PUBLIC_PAGE_ROUTES.get(canonical) || (qs ? null : matchPublicPagePath(canonical))
}

function publicDynamicCachePath(url) {
  if (!url || url.includes('|')) return null
  const canonical = url.includes('?') ? stripTrackingQuery(url) : url
  // 动态详情只接受只剩路径的规范地址；带非追踪 query 的页面仍绕过缓存，避免串页。
  if (!canonical || canonical.includes('?')) return null
  const resolved = resolveBundleRouteKey(canonical)
  let dynamicKey = resolved && resolved !== canonical && PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS.has(resolved) ? resolved : ''
  // 清单里若同时存在具体静态路由（如 /download/desktop）和同族动态模板（/download/[platform]），
  // 精确路由命中会让 publicDynamicCachePath 误判成静态页，绕过 loginCache 预热并落到另一套动态缓存，
  // 切流后首访重新现场回源 0.8~1 秒。这里以动态模板优先归类，确保与预热/登录态缓存共用同一键。
  if (!dynamicKey) {
    const manifest = activeJsBundleManifest()
    const resolvers = manifest && Array.isArray(manifest.patternResolvers) ? manifest.patternResolvers : null
    if (resolvers) {
      for (const item of resolvers) {
        if (item && PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS.has(item.key) && item.regex && item.regex.test(canonical)) {
          dynamicKey = item.key
          break
        }
      }
    }
  }
  return dynamicKey ? { path: canonical, key: dynamicKey } : null
}

/**
 * 匿名 GET /login 与首页 `/` 进边缘短缓存。
 * 两个页面只读 locale / 展示货币两个 cookie：按归一后的值分桶缓存，其余 cookie（含汇率快照、登录态）不进桶；
 * 回源时只带归一后的两个 cookie，避免登录用户或带汇率 cookie 的老访客被踢出缓存又吃 0.4~8 秒回源。
 * RSC 预取、带 Authorization 的请求继续直连上游。
 */
function loginCacheKey(req) {
  if (req.method !== 'GET') return null
  const url = String(req.url || '')
  if (req.headers.authorization || req.headers.rsc ||
      req.headers['next-router-state-tree'] || req.headers['next-router-prefetch'] ||
      req.headers.purpose) return null
  const suffix = htmlVariantSuffix(req)
  if (url === '/' || url.startsWith('/?')) return `${HOME_CACHE_PREFIX}${suffix}`
  if (url === '/login' || url === '/login?') return `${LOGIN_CACHE_PREFIX}${suffix}`
  if (url.startsWith('/login?')) {
    if (req.headers.cookie) return null
    return url
  }
  const publicRoute = publicPageRouteForUrl(url)
  if (publicRoute) return `${PUBLIC_PAGE_CACHE_PREFIX}${publicRoute}|${suffix}`
  const dynamicPublic = publicDynamicCachePath(url)
  if (dynamicPublic) return `${PUBLIC_PAGE_CACHE_PREFIX}${dynamicPublic.path}|${suffix}`
  return null
}

function isHomeCacheKey(key) {
  return String(key || '').startsWith(HOME_CACHE_PREFIX)
}

function isLoginCacheKey(key) {
  return String(key || '').startsWith(LOGIN_CACHE_PREFIX)
}

function publicPageRouteOfKey(key) {
  const value = String(key || '')
  if (!value.startsWith(PUBLIC_PAGE_CACHE_PREFIX)) return null
  const rest = value.slice(PUBLIC_PAGE_CACHE_PREFIX.length)
  const parts = rest.split('|')
  if (parts.length < 6) return null
  return { path: parts.slice(0, -5).join('|'), suffix: parts.slice(-5).join('|') }
}

function isPublicPageCacheKey(key) {
  return String(key || '').startsWith(PUBLIC_PAGE_CACHE_PREFIX)
}

function isDynamicPublicCacheKey(key) {
  if (!isPublicPageCacheKey(key)) return false
  const entry = publicPageRouteOfKey(key)
  if (!entry) return false
  const matched = resolveBundleRouteKey(entry.path)
  return Boolean(matched && matched !== entry.path && PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS.has(matched))
}

function requestPathForKey(key) {
  if (isHomeCacheKey(key)) return '/'
  if (isLoginCacheKey(key)) return '/login'
  const publicEntry = publicPageRouteOfKey(key)
  if (publicEntry) return publicEntry.path
  return key
}

function variantSuffixOfKey(key) {
  if (isHomeCacheKey(key)) return key.slice(HOME_CACHE_PREFIX.length)
  if (isLoginCacheKey(key)) return key.slice(LOGIN_CACHE_PREFIX.length)
  const publicEntry = publicPageRouteOfKey(key)
  if (publicEntry) return publicEntry.suffix
  return String(key || '').slice(LOGIN_CACHE_PREFIX.length)
}

/** 缓存桶请求只把归一后的 locale、货币 cookie 带给上游，与桶后缀保持一致。 */
function fetchHeadersForKey(req, key) {
  const headers = loginFetchHeaders(req)
  if (!isHomeCacheKey(key) && !isLoginCacheKey(key) && !isPublicPageCacheKey(key)) return headers
  const [locale, currency, , , sidebar] = variantSuffixOfKey(key).split('|')
  const parts = [`locale=${locale}`]
  if (currency && currency !== 'auto') parts.push(`ihui-display-currency=${currency}`)
  if (sidebar === 'c') parts.push('sidebar-collapsed=true')
  headers.cookie = parts.join('; ')
  return headers
}

function buildLoginVariant(req, entry) {
  const enc = pickEncoding(req.headers['accept-encoding'])
  const variantKey = enc || 'identity'
  let variant = entry.variants.get(variantKey)
  if (!variant) {
    let headers = { ...entry.headers }
    let body = entry.raw
    if (enc) {
      body = compressSync(entry.raw, enc)
      headers = compressionHeaders(headers, enc)
    }
    for (const key of HOP_BY_HOP) delete headers[key]
    delete headers['content-length']
    delete headers['etag']
    headers['content-length'] = String(body.length)
    variant = { headers, body }
    entry.variants.set(variantKey, variant)
  }
  return variant
}

// 第十二轮：公开页首屏不再预加载登录弹窗动态分包。
// 旧实现读取 deploy 外的 apps/web/.next 旧构建清单，在 / 与 /login 注入了 6-7 个
// preload（其中 5 个已 404，剩余 1-2 个约 10-16KB 与首屏无关），既浪费首屏带宽又制造 404。
// 登录弹窗仍由 Next 在点击时按需加载；需要预热时由浏览器自身缓存承接。
function buildLoginEarlyHints(html) {
  const hints = []
  const seen = new Set()
  const lines = new Set()
  const pushLine = (line) => {
    if (!line || lines.has(line) || hints.length >= 128) return
    lines.add(line)
    hints.push(line)
  }
  const add = (href, as, extra = '') => {
    if (!href || !href.startsWith('/') || href.startsWith('//') || seen.has(href) || hints.length >= 128) return
    seen.add(href)
    pushLine(`<${href}>; rel=preload; as=${as}${extra}`)
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1]
    if (!href) continue
    if (/\brel=["']?dns-prefetch/i.test(tag)) {
      if (/^https?:\/\//i.test(href)) pushLine(`<${href}>; rel=dns-prefetch`)
      continue
    }
    if (/\brel=["']?preconnect/i.test(tag)) {
      if (/^https?:\/\//i.test(href)) pushLine(`<${href}>; rel=preconnect; crossorigin=anonymous`)
      continue
    }
    if (/\brel=["']?stylesheet/i.test(tag)) {
      add(href, 'style')
      continue
    }
    if (/\brel=["']?preload/i.test(tag)) {
      const as = /\bas=["']([^"']+)["']/i.exec(tag)?.[1]
      if (as === 'script' || as === 'style' || as === 'font' || as === 'image') {
        add(href, as, as === 'font' ? '; crossorigin=anonymous' : '')
      }
    }
  }
  for (const m of html.matchAll(/<script\b[^>]*>/gi)) {
    const src = /\bsrc=["']([^"']+)["']/i.exec(m[0])?.[1]
    add(src, 'script')
  }
  return hints
}

/** 显式 CNY + 中文 / USD + 英文 与 auto 桶只在货币属性上不同，可直接派生，无需再等 SSR。 */
function deriveCurrencyTargetForBase(key) {
  let prefix
  if (isHomeCacheKey(key)) prefix = HOME_CACHE_PREFIX
  else if (isLoginCacheKey(key)) prefix = LOGIN_CACHE_PREFIX
  else {
    const publicEntry = publicPageRouteOfKey(key)
    if (!publicEntry) return null
    prefix = `${PUBLIC_PAGE_CACHE_PREFIX}${publicEntry.path}|`
  }
  const [locale, currency, lang, hostTag, sidebar] = variantSuffixOfKey(key).split('|')
  if (currency !== 'auto' || (lang !== 'zh' && lang !== 'en')) return null
  const target = lang === 'en' ? 'USD' : 'CNY'
  // 显式币种桶不按 Accept-Language 分语言（htmlVariantSuffix 固定落 zh），
  // 所以 USD 显式桶的键是 locale|USD|zh|host|sidebar，对应 auto+英文 的 base。
  return { key: `${prefix}${locale}|${target}|zh|${hostTag || HOST.toLowerCase()}|${sidebar || ''}`, target }
}

// 显式币种桶按需派生：从同一路径/locale 的 auto 基桶出发，回落映射与 deriveCurrencyTargetForBase 严格互逆。
function explicitCurrencyBaseKey(key) {
  let prefix
  if (isHomeCacheKey(key)) prefix = HOME_CACHE_PREFIX
  else if (isLoginCacheKey(key)) prefix = LOGIN_CACHE_PREFIX
  else {
    const publicEntry = publicPageRouteOfKey(key)
    if (!publicEntry) return null
    prefix = `${PUBLIC_PAGE_CACHE_PREFIX}${publicEntry.path}|`
  }
  const [locale, currency, lang, hostTag, sidebar] = variantSuffixOfKey(key).split('|')
  if (currency !== 'CNY' && currency !== 'USD') return null
  // 显式币种桶不按 Accept-Language 分语言（固定 lang=zh），只能从同币种对应的 auto 浏览器语言基桶派生。
  const baseLang = currency === 'USD' ? 'en' : 'zh'
  return { key: `${prefix}${locale}|auto|${baseLang}|${hostTag || HOST.toLowerCase()}|${sidebar || ''}`, target: currency }
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0
  let count = 0
  let pos = 0
  for (;;) {
    const idx = haystack.indexOf(needle, pos)
    if (idx === -1) return count
    count++
    pos = idx + needle.length
  }
}

// 资讯故事/文章详情页在 Next 端是同一份通用页面壳：两条不同 ID 的 770KB 原始 HTML
// 经逐字节比对，唯一差异就是 URL 里的内容 ID（页面正文由客户端水合拉取）。
// 因此边缘只需为每个语言桶保存一份模板，其余数千条长尾页现场把模板里的旧 ID 替换成目标 ID
// （HTML 1 处 + 外置 flight 5 处），并重新登记 flight 资产哈希，即可 10~50ms 内生成同字节缓存，
// 不必为每条内容×8 个语言桶回源预热数万次、占几十 GB 磁盘。
const contentTemplateSeeds = new Map()
function contentTemplateInfoOfKey(key) {
  if (!isPublicPageCacheKey(key)) return null
  const publicEntry = publicPageRouteOfKey(key)
  if (!publicEntry) return null
  const matched = /^\/(news\/(?:story|articles))\/([A-Za-z0-9_-]{8,64})$/.exec(publicEntry.path)
  if (!matched) return null
  const parts = publicEntry.suffix.split('|')
  if (parts.length !== 5 || parts[1] !== 'auto') return null
  return {
    kind: matched[1],
    id: matched[2],
    mapKey: `${matched[1]}|${publicEntry.suffix}`,
  }
}
function isContentTemplateRoutePath(route) {
  return /^\/news\/(?:story|articles)\/[A-Za-z0-9_-]{8,64}$/.test(String(route || ''))
}
function rememberContentTemplateEntry(key, entry) {
  if (!entry || !Buffer.isBuffer(entry.raw)) return
  if (!key || (!key.includes('/news/story/') && !key.includes('/news/articles/'))) return
  const info = contentTemplateInfoOfKey(key)
  if (!info || contentTemplateSeeds.has(info.mapKey)) return
  contentTemplateSeeds.set(info.mapKey, { key, info, entry })
}
function cloneContentTemplateEntry(seed, targetInfo) {
  try {
    if (!seed || !seed.entry || !seed.info || seed.info.id === targetInfo.id) return null
    const templateEntry = seed.entry
    if (!Buffer.isBuffer(templateEntry.raw)) return null
    restoreFlightAssetRef(templateEntry)
    const flightRef = templateEntry.flightRef
    if (!flightRef || !flightRef.name || !flightRef.asset || !Buffer.isBuffer(flightRef.asset.raw)) return null
    const rawStr = templateEntry.raw.toString('utf8')
    const flightStr = flightRef.asset.raw.toString('utf8')
    if (!rawStr.includes(seed.info.id) || !flightStr.includes(seed.info.id)) return null
    const newFlightRaw = Buffer.from(flightStr.replaceAll(seed.info.id, targetInfo.id), 'utf8')
    const registered = registerFlightAsset(newFlightRaw.toString('utf8'), Boolean(flightRef.live), true)
    const newName = registered.name
    const newHtml = Buffer.from(
      rawStr.replaceAll(seed.info.id, targetInfo.id).replaceAll(flightRef.name, newName),
      'utf8',
    )
    const headers = { ...templateEntry.headers }
    retargetFlightLinkHeader(headers, newHtml)
    delete headers['content-length']
    delete headers['date']
    delete headers['etag']
    const flightCacheStore = flightRef.live ? flightLiveCache : flightCache
    const asset = flightCacheStore.get(newName) || null
    return {
      status: templateEntry.status || 200,
      headers,
      raw: newHtml,
      variants: new Map(),
      flightRef: { live: Boolean(flightRef.live), name: newName, asset },
    }
  } catch {
    return null
  }
}
async function deriveContentTemplateEntry(key) {
  const targetInfo = contentTemplateInfoOfKey(key)
  if (!targetInfo) return null
  let seed = contentTemplateSeeds.get(targetInfo.mapKey)
  if (!seed || seed.info.id === targetInfo.id) {
    for (const [candidateKey, candidateEntry] of loginCache) {
      if (!candidateKey.includes('/news/story/') && !candidateKey.includes('/news/articles/')) continue
      const info = contentTemplateInfoOfKey(candidateKey)
      if (!info || info.mapKey !== targetInfo.mapKey || info.id === targetInfo.id) continue
      seed = { key: candidateKey, info, entry: candidateEntry }
      contentTemplateSeeds.set(targetInfo.mapKey, seed)
      break
    }
  }
  if (!seed || seed.info.id === targetInfo.id) return null
  return cloneContentTemplateEntry(seed, targetInfo)
}
let contentTemplatePrimePromise = null
// 蓝绿切流/首次启动后缓存是空的：热门动辄上千个页面预热要一两分钟，但内容页模板只需
// 「故事 1 条 + 文章 1 条」×10 个语言桶共 20 发就能让全站数千条长尾立即具备毫秒克隆能力。
// 已有模板种子的桶直接跳过，避免重复压上游。
function primeContentTemplateSeeds() {
  if (contentTemplatePrimePromise) return contentTemplatePrimePromise
  const epoch = prewarmEpoch
  const p = (async () => {
    const variants = []
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      for (const lang of ['zh', 'en']) variants.push(`${locale}|auto|${lang}`)
    }
    const needed = new Set()
    for (const kind of ['news/story', 'news/articles']) {
      for (const variantSuffix of variants) {
        const mapKey = `${kind}|${variantSuffix}|${PREWARM_HOST_TAG}|`
        if (!contentTemplateSeeds.has(mapKey)) needed.add(mapKey)
      }
    }
    if (!needed.size) return
    const fetchSeedJson = async (path) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const payload = await fetchLocalJsonForPrewarm(path)
          if (payload && payload.data) return payload
        } catch {}
        await new Promise((r) => setTimeout(r, 150 + attempt * 200))
      }
      return null
    }
    const [stories, articles] = await Promise.all([
      fetchSeedJson('/api/news/stories?limit=5'),
      fetchSeedJson('/api/news/articles?pageSize=5'),
    ])
    const routes = []
    const storyEntries = stories && stories.data && Array.isArray(stories.data.entries) ? stories.data.entries : []
    const storyId = storyEntries
      .map((entry) => entry && typeof entry.publicId === 'string' ? entry.publicId.trim() : '')
      .find((id) => /^[A-Za-z0-9_-]{8,64}$/.test(id)) || ''
    if (storyId) routes.push(['news/story', `/news/story/${encodeURIComponent(storyId)}`])
    const articleList = articles && articles.data && Array.isArray(articles.data.list) ? articles.data.list : []
    const articleId = articleList
      .map((article) => article && typeof article.id === 'string' ? article.id.trim() : '')
      .find((id) => /^[A-Za-z0-9_-]{8,64}$/.test(id)) || ''
    if (articleId) routes.push(['news/articles', `/news/articles/${encodeURIComponent(articleId)}`])
    if (!storyId || !articleId) {
      console.log(`${new Date().toISOString()} prime content page templates missing seed route story=${storyId ? 'ok' : 'missing'} article=${articleId ? 'ok' : 'missing'}`)
    }
    const tasks = []
    for (const [kind, route] of routes) {
      for (const variantSuffix of variants) {
        const mapKey = `${kind}|${variantSuffix}|${PREWARM_HOST_TAG}|`
        if (!needed.has(mapKey)) continue
        const key = `${PUBLIC_PAGE_CACHE_PREFIX}${route}|${variantSuffix}|${PREWARM_HOST_TAG}|`
        const existing = loginCache.get(key)
        if (existing && Buffer.isBuffer(existing.raw)) {
          rememberContentTemplateEntry(key, existing)
          continue
        }
        tasks.push(key)
      }
    }
    if (!tasks.length) return
    const startedAt = Date.now()
    let ok = 0
    const runSeedTasks = async (list) => {
      let cursor = 0
      const failed = []
      const worker = async () => {
        while (cursor < list.length && epoch === prewarmEpoch) {
          const key = list[cursor++]
          try {
            const result = await runPrewarmPageJob(() => refreshLogin(key, prewarmHeadersForKey(key), { lowPriority: true, deriveCurrency: false }), epoch)
            if (result && result.entry) {
              ok++
              rememberContentTemplateEntry(key, loginCache.get(key) || result.entry)
            } else {
              failed.push(key)
            }
          } catch {
            failed.push(key)
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(8, list.length) }, () => worker()))
      return failed
    }
    const failed = await runSeedTasks(tasks)
    if (failed.length && epoch === prewarmEpoch) await runSeedTasks(failed)
    console.log(`${new Date().toISOString()} primed content page templates ${ok}/${tasks.length} ${Date.now() - startedAt}ms`)
  })().catch(() => {}).finally(() => {
    if (contentTemplatePrimePromise === p) contentTemplatePrimePromise = null
  })
  contentTemplatePrimePromise = p
  return p
}

function deriveCurrencyHtml(raw, target) {
  try {
    const replacements = [
      ['data-currency="auto"', `data-currency="${target}"`],
      ['\\"data-currency\\":\\"auto\\"', `\\"data-currency\\":\\"${target}\\"`],
      ['\\"initialCurrency\\":\\"auto\\"', `\\"initialCurrency\\":\\"${target}\\"`],
    ]
    let html = raw.toString('utf8')
    const flightName = flightNameOfHtml(html)
    if (flightName) {
      if (countOccurrences(html, replacements[0][0]) !== 1) return null
      const asset = flightCache.get(flightName)
      if (!asset) return null
      let js = asset.raw.toString('utf8')
      let jsCount = 0
      for (const [from, to] of replacements.slice(1)) {
        const n = countOccurrences(js, from)
        jsCount += n
        if (n) js = js.replaceAll(from, to)
      }
      if (jsCount !== 2) return null
      const newName = registerFlightAsset(js, false, true).name
      html = html.replace(replacements[0][0], replacements[0][1])
      html = html.replaceAll(`${FLIGHT_PREFIX}${flightName}`, `${FLIGHT_PREFIX}${newName}`)
      return Buffer.from(html, 'utf8')
    }
    let count = 0
    for (const [from, to] of replacements) {
      const n = countOccurrences(html, from)
      count += n
      if (n) html = html.replaceAll(from, to)
    }
    return count === 3 ? Buffer.from(html, 'utf8') : null
  } catch {
    return null
  }
}

function loginEntryLifetime(key) {
  const publicPage = isPublicPageCacheKey(key)
  return {
    ttl: publicPage ? PUBLIC_CACHE_TTL_MS : LOGIN_CACHE_TTL_MS,
    stale: publicPage ? PUBLIC_CACHE_STALE_MS : LOGIN_CACHE_STALE_MS,
  }
}
// 预热前先看内存里是否已有同一构建的新鲜缓存（尤其是刚恢复的预水合快照）：仍新鲜就不重复回源，
// 避免重启后前 20 秒把 500+ 页面重新 SSR/改写/压缩，与首访抢主线程和上游。
function loginEntryFreshEnough(key, now = Date.now()) {
  const entry = loginCache.get(key)
  if (!entry || !Number.isFinite(entry.expiresAt)) return false
  const { ttl } = loginEntryLifetime(key)
  const keepRatio = isPublicPageCacheKey(key) ? 0.25 : 0.5
  return entry.expiresAt > now + Math.max(1000, Math.floor(ttl * keepRatio))
}

async function finalizeLoginEntry(key, entry, opts = {}) {
  if (!entry.flightRef) entry.flightRef = flightAssetRefOfHtml(entry.raw.toString('utf8'))
  const { ttl, stale } = loginEntryLifetime(key)
  entry.expiresAt = Date.now() + ttl
  entry.staleUntil = entry.expiresAt + stale
  // 首页、登录页与公开营销页的 SSR 内容只随 locale/展示货币/Accept-Language 变化（其余登录态由客户端水合）：
  // 加 Vary 让同浏览器重复访问/来回切页直接向边缘校验 ETag（命中 304 零正文；切流清缓存后立刻拿到新构建 200）。
  // R36：禁止浏览器凭 max-age 跳过校验继续用旧构建 HTML —— 旧 HTML 引用已不存在的分片会让水合失败。
  entry.headers['cache-control'] = 'private, no-cache'
  appendVary(entry.headers, 'Cookie')
  appendVary(entry.headers, 'Accept-Language')
  appendVary(entry.headers, 'Accept-Encoding')
  entry.variants = new Map()
  entry.etag = `W/"${entry.raw.length.toString(16)}-${crypto.createHash('sha1').update(entry.raw).digest('hex').slice(0, 16)}"`
  entry.earlyHints = buildLoginEarlyHints(entry.raw.toString('utf8'))
  const makeVariant = (enc, body) => {
    const headers = enc ? compressionHeaders(entry.headers, enc) : { ...entry.headers }
    for (const hop of HOP_BY_HOP) delete headers[hop]
    delete headers['content-length']
    delete headers['etag']
    delete headers['date']
    headers['content-length'] = String(body.length)
    return { headers, body }
  }
  entry.variants.set('identity', makeVariant(null, entry.raw))
  const prevEntry = loginCache.get(key)
  const reusable = prevEntry && prevEntry.raw && prevEntry.raw.length === entry.raw.length && prevEntry.raw.equals(entry.raw) ? prevEntry.variants : null
  const reusedBr = reusable?.get('br')?.body
  const reusedGzip = reusable?.get('gzip')?.body
  if (reusedBr && reusedGzip) {
    entry.variants.set('br', makeVariant('br', reusedBr))
    entry.variants.set('gzip', makeVariant('gzip', reusedGzip))
  } else try {
    // 统一用 Brotli q9：q11 压缩 700KB 公开页要 ~770ms、426 个公开页全程预热被拖到 40 秒以上，
    // 缓存清空后的冷窗口和首访都会被拖成秒级；q9 仅 ~33ms、体积只多约 12KB，预热降到十分之一。
    const brQuality = 9
    const [br, gzip] = await Promise.all([
      compressBuffer(entry.raw, 'br', brQuality),
      compressBuffer(entry.raw, 'gzip', 6),
    ])
    entry.variants.set('br', makeVariant('br', br))
    entry.variants.set('gzip', makeVariant('gzip', gzip))
  } catch {
    for (const enc of ['br', 'gzip']) buildLoginVariant({ headers: { 'accept-encoding': enc } }, entry)
  }
  return entry
}

function activateLoginEntry(key, entry) {
  const { ttl, stale } = loginEntryLifetime(key)
  entry.expiresAt = Date.now() + ttl
  entry.staleUntil = entry.expiresAt + stale
  const existed = loginCache.has(key)
  loginCache.delete(key)
  loginCache.set(key, entry)
  rememberContentTemplateEntry(key, entry)
  if (!dynamicPublicCacheKeys.has(key) && isDynamicPublicCacheKey(key)) dynamicPublicCacheKeys.add(key)
  if (!existed) notePreparedCacheMutation()
  // 动态详情页数量不可控：单独限量并优先淘汰旧的动态页，绝不把首页/定价页等核心公开页挤出去。
  // 候选直接从键集合头部取，避免每次写入扫描上千个缓存键。
  while (dynamicPublicCacheKeys.size > PUBLIC_DYNAMIC_CACHE_MAX_ENTRIES) {
    let victim = null
    for (const candidate of dynamicPublicCacheKeys) {
      if (candidate !== key) { victim = candidate; break }
    }
    if (!victim) break
    loginCache.delete(victim)
    dynamicPublicCacheKeys.delete(victim)
  }
  while (loginCache.size > LOGIN_CACHE_MAX_ENTRIES) {
    let victim = null
    for (const candidate of dynamicPublicCacheKeys) {
      if (candidate !== key) { victim = candidate; break }
    }
    if (!victim) victim = loginCache.keys().next().value
    if (victim === key) victim = [...loginCache.keys()].find((candidate) => candidate !== key)
    if (!victim) break
    loginCache.delete(victim)
    dynamicPublicCacheKeys.delete(victim)
  }
}

async function storeLoginEntry(key, entry, entryEpoch = loginCacheEpoch, opts = {}) {
  entry = await finalizeLoginEntry(key, entry, opts)
  // 压缩让出事件循环期间可能已经切流并清空缓存：旧构建结果绝不写回。
  if (entryEpoch !== loginCacheEpoch) return
  if (opts.diskOnly) {
    await writeDiskHtmlCacheEntry(key, entry)
    return
  }
  activateLoginEntry(key, entry)
  const derived = opts.lowPriority && !opts.deriveCurrency ? null : deriveCurrencyTargetForBase(key)
  if (derived) {
    restoreFlightAssetRef(entry)
    const derivedRaw = await runTransformStage(() => deriveCurrencyHtml(entry.raw, derived.target), Boolean(opts.lowPriority))
    if (derivedRaw) {
      const derivedHeaders = { ...entry.headers }
      retargetFlightLinkHeader(derivedHeaders, derivedRaw)
      delete derivedHeaders['content-length']
      delete derivedHeaders['date']
      delete derivedHeaders['etag']
      storeLoginEntry(derived.key, { status: entry.status, headers: derivedHeaders, raw: derivedRaw, variants: new Map() }, entryEpoch)
        .catch(() => {})
    }
  }
}

let derivedCurrencyBackfillPromise = null
// 快照恢复的 auto 币种条目不会经过 storeLoginEntry，需主动用同一套 deriveCurrencyHtml 补齐显式币种桶；
// 核心工作页与顶部页优先，全部走既有预热并发闸，真实访客访问时自动让路。
function backfillDerivedCurrencyEntriesFromCache() {
  if (derivedCurrencyBackfillPromise) return derivedCurrencyBackfillPromise
  const epoch = prewarmEpoch
  const priorityRoutes = new Set([...APP_SHELL_CORE_ROUTES, ...PREWARM_TOP_ROUTES, '/', '/login'])
  const plans = []
  const plannedTargets = new Set()
  for (const [key, entry] of loginCache) {
    if (!entry || !Buffer.isBuffer(entry.raw)) continue
    const derived = deriveCurrencyTargetForBase(key)
    if (!derived || loginCache.has(derived.key) || plannedTargets.has(derived.key)) continue
    plannedTargets.add(derived.key)
    const publicEntry = publicPageRouteOfKey(key)
    const route = publicEntry ? publicEntry.path : key.startsWith(HOME_CACHE_PREFIX) ? '/' : '/login'
    plans.push({ key, entry, derived, priority: route === '/apps' ? 0 : priorityRoutes.has(route) ? 1 : 2 })
  }
  // 不再给语言/币种桶设上限：所有公开页的显式币种桶都在后台全量预铺，避免长尾首访现场整页派生占主线程。
  plans.sort((a, b) => a.priority - b.priority)
  if (!plans.length) return Promise.resolve()
  const startedAt = Date.now()
  let cursor = 0
  let derivedCount = 0
  const worker = async () => {
    while (cursor < plans.length && epoch === prewarmEpoch) {
      const plan = plans[cursor++]
      if (loginCache.has(plan.derived.key)) continue
      await runPrewarmPageJob(async () => {
        if (loginCache.has(plan.derived.key)) return
        restoreFlightAssetRef(plan.entry)
        const derivedRaw = await runTransformStage(() => deriveCurrencyHtml(plan.entry.raw, plan.derived.target), true)
        if (!derivedRaw) return
        const derivedHeaders = { ...plan.entry.headers }
        retargetFlightLinkHeader(derivedHeaders, derivedRaw)
        delete derivedHeaders['content-length']
        delete derivedHeaders['date']
        delete derivedHeaders['etag']
        await storeLoginEntry(plan.derived.key, { status: plan.entry.status, headers: derivedHeaders, raw: derivedRaw, variants: new Map() }, loginCacheEpoch, { lowPriority: true })
        derivedCount += 1
      }, epoch).catch(() => {})
    }
  }
  const p = Promise.all([worker(), worker()]).then(() => {
    if (epoch === prewarmEpoch) console.log(`${new Date().toISOString()} backfilled derived currency entries ${derivedCount}/${plans.length} ${Date.now() - startedAt}ms`)
  }).catch(() => {}).finally(() => {
    if (derivedCurrencyBackfillPromise === p) derivedCurrencyBackfillPromise = null
  })
  derivedCurrencyBackfillPromise = p
  return p
}

function loginFetchHeaders(req) {
  const headers = upstreamHeaders(req)
  headers['accept-encoding'] = 'identity'
  delete headers['if-none-match']
  delete headers['if-modified-since']
  return headers
}

function prewarmHeaders(_key) {
  const headers = {
    host: HOST,
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'accept-language': 'zh-CN,zh;q=0.9',
    'accept-encoding': 'identity',
    'user-agent': 'ihui-edge-prewarm/1',
    'x-forwarded-host': HOST,
    'x-forwarded-proto': 'https',
    'x-real-ip': '127.0.0.1',
    'x-forwarded-for': '127.0.0.1',
  }
  if (HOST === 'www.aizhs.top') headers['x-ihui-local-edge'] = '1'
  return headers
}

// 2026-12-17 登录页首包瘦身：Next 根 layout 对 /login 走 CORE 切片，仍把 shared 全量
// （187 个命名空间）+ web 全局壳塞进 RSC 的 initialMessages（原始 HTML 854KB / Brotli 201KB），
// 而登录页/全局宿主真正用到的只有 5 个命名空间（登录目录静态扫描 + 全局宿主逐个核对）。
// 在边缘回源结果进入缓存前做无损裁剪：解析 self.__next_f.push 的初始词库对象，只保留这 5 项，
// 其余 RSC 结构原样不动；解析失败直接返回原文，绝不把登录页改坏。
const LOGIN_KEEP_NAMESPACES = {
  auth: null,
  a11y: ['showPassword', 'hidePassword', 'menu'],
  common: { drop: ['update', 'aiWorld', 'tools', 'mcp'] },
  settings: [
    'desktopAskTitle', 'desktopAskBody', 'desktopAskRemember',
    'desktopAskCancel', 'desktopAskQuit', 'desktopAskHide',
  ],
  commandPalette: null,
  eduAi: { paths: ['security.passkeyTitle'] },
}

const PASSKEY_TITLE_FALLBACK = {
  'zh-CN': 'Passkey 免密登录',
  'zh-TW': 'Passkey 免密登錄',
  en: 'Passkey sign-in',
  ja: 'Passkey ログイン',
  ko: 'Passkey 로그인',
}

function pickLoginMessages(orig, locale) {
  const picked = {}
  for (const [ns, rule] of Object.entries(LOGIN_KEEP_NAMESPACES)) {
    if (!Object.prototype.hasOwnProperty.call(orig, ns)) continue
    const src = orig[ns]
    if (!rule || !src || typeof src !== 'object' || Array.isArray(src)) {
      picked[ns] = src
      continue
    }
    const dst = {}
    if (Array.isArray(rule)) {
      for (const key of rule) {
        if (Object.prototype.hasOwnProperty.call(src, key)) dst[key] = src[key]
      }
    } else if (Array.isArray(rule.drop)) {
      for (const key of Object.keys(src)) {
        if (!rule.drop.includes(key)) dst[key] = src[key]
      }
    } else if (Array.isArray(rule.paths)) {
      for (const path of rule.paths) {
        const parts = path.split('.')
        let curSrc = src
        let curDst = dst
        for (let i = 0; i < parts.length; i++) {
          const key = parts[i]
          if (!curSrc || typeof curSrc !== 'object' || !Object.prototype.hasOwnProperty.call(curSrc, key)) {
            curDst = null
            break
          }
          if (i === parts.length - 1) {
            curDst[key] = curSrc[key]
          } else {
            if (!curDst[key] || typeof curDst[key] !== 'object' || Array.isArray(curDst[key])) curDst[key] = {}
            curSrc = curSrc[key]
            curDst = curDst[key]
          }
        }
      }
    }
    picked[ns] = dst
  }
  // 新构建 (/login) 上游 initialMessages 不再包含 eduAi 命名空间，但登录页 passkey 按钮
  // 会用 eduAi.security.passkeyTitle；缺词时 Hydration 只能显示“文案暂不可用”。这里只补这 1 个词条。
  const passkeyTitle = picked.eduAi && picked.eduAi.security && picked.eduAi.security.passkeyTitle
  const fallbackTitle = PASSKEY_TITLE_FALLBACK[locale] || PASSKEY_TITLE_FALLBACK.en
  if (typeof passkeyTitle !== 'string' && fallbackTitle) {
    picked.eduAi = {
      ...(picked.eduAi || {}),
      security: { ...((picked.eduAi && picked.eduAi.security) || {}), passkeyTitle: fallbackTitle },
    }
  }
  return picked
}

function findJsonObjectEnd(text, start) {
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return i + 1
    }
  }
  return -1
}

function rewriteInitialMessagesHtml(raw, picker) {
  try {
    const html = raw.toString('utf8')
    if (!html.includes('initialMessages')) return raw
    let out = ''
    let pos = 0
    let changed = false
    const OPEN = 'self.__next_f.push('
    while (true) {
      const start = html.indexOf(OPEN, pos)
      if (start < 0) break
      const close = html.indexOf(')</script>', start)
      if (close < 0) break
      out += html.slice(pos, start)
      const expr = html.slice(start + OPEN.length, close)
      let arr
      try {
        arr = JSON.parse(expr)
      } catch {
        out += html.slice(start, close)
        pos = close
        continue
      }
      if (Array.isArray(arr) && arr.length >= 2 && typeof arr[1] === 'string' &&
          arr[1].includes('"initialMessages":')) {
        const flight = arr[1]
        const mi = flight.indexOf('"initialMessages":')
        const objStart = flight.indexOf('{', mi)
        const objEnd = objStart >= 0 ? findJsonObjectEnd(flight, objStart) : -1
        if (objEnd > objStart) {
          const orig = JSON.parse(flight.slice(objStart, objEnd))
          const picked = picker(orig)
          if (picked && Object.keys(picked).length > 0) {
            arr[1] = flight.slice(0, objStart) + JSON.stringify(picked) + flight.slice(objEnd)
            out += OPEN + JSON.stringify(arr).replace(/</g, '\\u003c') + ')'
            changed = true
            // close 指向原 `)</script>` 里的 `)`，它已由上面新拼的 `)` 取代，必须跳过，否则会多出一个右括号导致整段脚本语法错误。
            pos = close + 1
            continue
          }
        }
      }
      out += html.slice(start, close)
      pos = close
    }
    if (!changed) return raw
    out += html.slice(pos)
    const next = Buffer.from(out, 'utf8')
    return next.length < raw.length ? next : raw
  } catch {
    return raw
  }
}

function shrinkLoginMessagesHtml(raw, locale) {
  return rewriteInitialMessagesHtml(raw, (orig) => pickLoginMessages(orig, locale))
}

// 公开营销页首帧词库裁剪：线上构建仍把共享词库全量（/artifacts 甚至 663 个命名空间）塞进 RSC。
// 只保留「全局壳词条 + 本页命名空间 + 共享词库遮罩内的键」，所有译文值仍取线上页面自己的对象，不改文案。
const PUBLIC_I18N_TRIM_ROOT = resolve(HERE, 'public-edge', 'i18n-trim')
let publicI18nKeys = null
let publicI18nKeysLoaded = false
let publicI18nKeysMtimeMs = -1
const publicI18nMasks = new Map()

function loadPublicI18nKeys() {
  try {
    const keysPath = resolve(PUBLIC_I18N_TRIM_ROOT, 'keys.json')
    const mtimeMs = statSync(keysPath).mtimeMs || 0
    if (publicI18nKeysLoaded && mtimeMs === publicI18nKeysMtimeMs) return publicI18nKeys
    publicI18nKeysLoaded = true
    publicI18nKeysMtimeMs = mtimeMs
    const parsed = JSON.parse(readFileSync(keysPath, 'utf8'))
    publicI18nKeys = parsed && Array.isArray(parsed.fullBase) && parsed.routeExtras && typeof parsed.routeExtras === 'object'
      ? parsed
      : null
  } catch {}
  return publicI18nKeys
}

function loadPublicI18nMask(locale) {
  if (publicI18nMasks.has(locale)) return publicI18nMasks.get(locale)
  let mask = null
  try {
    mask = JSON.parse(readFileSync(resolve(PUBLIC_I18N_TRIM_ROOT, `mask-${locale}.json`), 'utf8'))
  } catch {
    try {
      mask = JSON.parse(readFileSync(resolve(PUBLIC_I18N_TRIM_ROOT, 'mask-zh-CN.json'), 'utf8'))
    } catch {}
  }
  publicI18nMasks.set(locale, mask)
  return mask
}

const PUBLIC_KEY_MASKS_FILE = 'key-masks.json'
let publicKeyMasks = null
let publicKeyMasksLoaded = false
const publicSelfMediaCache = new Map()

// 第九轮补丁：/self-media/automation 的 selfMedia 命名空间来自 web 词库，但上游
// RSC initialMessages 不带它（routeExtras 里写了也挑不出来），此前只能靠浏览器
// 首屏后额外请求 /i18n-messages?ns=selfMedia 自愈，期间 6 处文案显示缺词占位。
// 这里按语言预置该命名空间（仅 ~4.7KB/语言），命中该路由时直接并进首屏词库。
function loadPublicSelfMedia(locale) {
  if (publicSelfMediaCache.has(locale)) return publicSelfMediaCache.get(locale)
  let ns = null
  try {
    const parsed = JSON.parse(readFileSync(resolve(PUBLIC_I18N_TRIM_ROOT, 'self-media', `${locale}.json`), 'utf8'))
    if (parsed && parsed.selfMedia && typeof parsed.selfMedia === 'object') ns = parsed.selfMedia
  } catch {}
  publicSelfMediaCache.set(locale, ns)
  return ns
}

const publicShellExtrasCache = new Map()
// 公共壳组件（ConnectivityBanner / CurrencySwitcher / SidebarUserRow）会用到
// connectivity 与 fxStatus 两个命名空间，但公开页上游 initialMessages 不一定下发；
// 首屏缺词会在顶部弹出「文案暂不可用」。按语言预置这两个小命名空间（各 <1KB）。
function loadPublicShellExtras(locale) {
  if (publicShellExtrasCache.has(locale)) return publicShellExtrasCache.get(locale)
  let extras = null
  try {
    const parsed = JSON.parse(readFileSync(resolve(PUBLIC_I18N_TRIM_ROOT, 'public-shell', `${locale}.json`), 'utf8'))
    if (parsed && typeof parsed === 'object') extras = parsed
  } catch {}
  publicShellExtrasCache.set(locale, extras)
  return extras
}

function injectPublicSelfMedia(picked, routePath, locale) {
  if (picked) {
    const extras = loadPublicShellExtras(locale)
    if (extras) {
      for (const [ns, value] of Object.entries(extras)) {
        if (!picked[ns]) picked[ns] = value
      }
    }
  }
  if (routePath !== '/self-media/automation' || !picked || picked.selfMedia) return picked
  const ns = loadPublicSelfMedia(locale)
  if (ns) picked.selfMedia = ns
  return picked
}

// 空工作区快捷模板键在 chat.permission 下，但 EmptyState / WorkbenchWelcome 用
// chat 命名空间直接取 tpl*/ctx*，原构建首屏会显示「文案暂不可用」。边缘按原始
// 词库补齐同名顶层别名，零重建即可修复首屏；源码头已同步改为 permission.*。
function injectChatTemplateAliases(picked, orig) {
  if (!picked || !orig || !orig.chat || !orig.chat.permission) return picked
  if (!picked.chat || typeof picked.chat !== 'object') return picked
  for (const [key, value] of Object.entries(orig.chat.permission)) {
    if (/^(?:ctx|tpl)/.test(key) && !Object.prototype.hasOwnProperty.call(picked.chat, key)) {
      picked.chat[key] = value
    }
  }
  return picked
}

// 第九轮：公开页词库由「整命名空间白名单」细化为「按路由只留首屏实际取用的键路径」。
// 空词库水合并补齐缺失键后，19 个公开路由首屏零缺词；未保留的键若后续交互取到，
// 仍由客户端 /i18n-messages?ns= 定向补丁自愈，不破坏功能。
function compileKeyMaskTree(paths) {
  const root = {}
  for (const p of paths) {
    const parts = String(p).split('.')
    let node = root
    let skip = false
    for (const part of parts) {
      if (node.$) { skip = true; break }
      if (!node[part] || typeof node[part] !== 'object') node[part] = {}
      node = node[part]
    }
    if (!skip) node.$ = true
  }
  return root
}

function loadPublicKeyMasks() {
  if (publicKeyMasksLoaded) return publicKeyMasks
  publicKeyMasksLoaded = true
  try {
    const masksPath = resolve(PUBLIC_I18N_TRIM_ROOT, PUBLIC_KEY_MASKS_FILE)
    // R37：键路径掩码和 JS/CSS 合并包一样是「按构建源码静态提取」的派生产物。
    // 蓝绿切流后若还拿旧掩码裁剪新构建词库，首屏会缺一批新本地化的词条并触发
    // React #418（水合文本不一致）。掩码早于当前构建落盘就整份停用，回退到
    // keys.json 的整命名空间白名单（publicShell + routeExtras），绝不拿旧掩码硬裁。
    if (activeWebBuildMtimeMs > 0) {
      const mtimeMs = statSync(masksPath).mtimeMs || 0
      if (mtimeMs < activeWebBuildMtimeMs - 2000) {
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} public i18n key masks stale (mtime=${new Date(mtimeMs).toISOString()}) -> namespace whitelist fallback`)
        }
        return null
      }
    }
    const parsed = JSON.parse(readFileSync(masksPath, 'utf8'))
    const routes = parsed && parsed.routes && typeof parsed.routes === 'object' ? parsed.routes : null
    if (routes) {
      const compiled = {}
      for (const [route, nsMap] of Object.entries(routes)) {
        const out = {}
        for (const [ns, rule] of Object.entries(nsMap || {})) {
          out[ns] = rule === '*' ? { $: true } : compileKeyMaskTree(Array.isArray(rule) ? rule : [])
        }
        compiled[route] = out
      }
      publicKeyMasks = compiled
    }
  } catch {}
  return publicKeyMasks
}

function pickMessageByKeyTree(src, tree) {
  if (!tree) return undefined
  if (tree.$) return src
  if (!src || typeof src !== 'object' || Array.isArray(src)) return undefined
  const out = {}
  for (const key of Object.keys(tree)) {
    if (key === '$' || !Object.prototype.hasOwnProperty.call(src, key)) continue
    const picked = pickMessageByKeyTree(src[key], tree[key])
    if (picked !== undefined) out[key] = picked
  }
  return out
}

function pickPublicKeyMaskedMessages(orig, routePath) {
  const masks = loadPublicKeyMasks()
  if (!masks) return null
  const routeMask = masks[routePath]
  if (!routeMask) return null
  const picked = {}
  for (const [ns, tree] of Object.entries(routeMask)) {
    if (!Object.prototype.hasOwnProperty.call(orig, ns)) continue
    const value = pickMessageByKeyTree(orig[ns], tree)
    if (value === undefined || value === null) continue
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue
    picked[ns] = value
  }
  return Object.keys(picked).length > 0 ? picked : null
}

function pickMaskedMessage(value, mask) {
  if (mask === true || mask === null || typeof mask !== 'object') return value
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const out = {}
  for (const key of Object.keys(mask)) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) continue
    const picked = pickMaskedMessage(value[key], mask[key])
    if (picked !== undefined) out[key] = picked
  }
  return out
}

function publicPagePickedMessages(orig, routePath, locale) {
  const config = loadPublicI18nKeys()
  if (!config) return null
  // 第九轮：按路由键路径掩码裁剪（首屏水合实际取用的键 + 其完整父对象），
  // HTML Brotli 再降 56%~78%；缺键仍由客户端 /i18n-messages?ns= 定向补丁自愈。
  const keyMasked = pickPublicKeyMaskedMessages(orig, routePath)
  if (keyMasked) return injectChatTemplateAliases(keyMasked, orig)
  // 未列入 routeExtras 的公开路由不得按 globalShell 硬裁：页面自身命名空间（如 /models 的 models）
  // 会被裁掉，SSR 文案完整而客户端缺词触发 React #418 +「文案暂不可用」。交回上游路由切片原样下发。
  const routeExtras = Array.isArray(config.routeExtras?.[routePath]) ? config.routeExtras[routePath] : []
  if (routeExtras.length === 0) return null
  // 2026-12-17 第四轮：线上 CORE 切片把 shared 全量 187 个命名空间都塞进公开页 RSC
  // （/pricing 原始 initialMessages 212 个命名空间、Brotli 112.8KB，占整页 HTML 85%）。
  // 按「全局壳实测命名空间 + 本页 route-ns-map + WEB_SHELL_KEYS」整命名空间白名单裁剪；
  // 未列入的命名空间若后续交互真的取词，客户端仍由 /i18n-messages?ns= 定向补丁自愈。
  // 第八轮：公开页走 publicShell（全局壳实测 36 个命名空间）+ 本页 routeExtras；
  // 实测 20 路由水合缺词 0，较 fullBase+globalShell 再省约 31.5% HTML Brotli。
  if (Array.isArray(config.publicShell)) {
    const allowed = new Set([...config.publicShell, ...routeExtras])
    const picked = {}
    for (const ns of Object.keys(orig)) {
      if (allowed.has(ns)) picked[ns] = orig[ns]
    }
    return injectChatTemplateAliases(picked, orig)
  }
  if (Array.isArray(config.globalShell)) {
    const allowed = new Set([...config.fullBase, ...routeExtras, ...config.globalShell])
    const picked = {}
    for (const ns of Object.keys(orig)) {
      if (allowed.has(ns)) picked[ns] = orig[ns]
    }
    return injectChatTemplateAliases(picked, orig)
  }
  const mask = loadPublicI18nMask(locale)
  if (!mask) return null
  const fullKeys = new Set([...config.fullBase, ...routeExtras])
  const picked = {}
  for (const ns of Object.keys(orig)) {
    if (fullKeys.has(ns)) {
      picked[ns] = orig[ns]
      continue
    }
    if (!Object.prototype.hasOwnProperty.call(mask, ns)) continue
    const value = mask[ns] === true ? orig[ns] : pickMaskedMessage(orig[ns], mask[ns])
    if (value === undefined || value === null) continue
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue
    picked[ns] = value
  }
  return injectChatTemplateAliases(picked, orig)
}

// /self-media/automation 首屏 SSR 在上游拿不到 selfMedia 命名空间，会把 5 处文案渲染成
// 通用缺词占位（如「文案暂不可用」）；词库注入后客户端水合会立刻换成真文案，导致 React #418。
// 这里用同一份 selfMedia 词库把首屏这 5 处占位同步替换为真文案，SSR 与客户端首帧一致。
function escapePublicHtmlText(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderPublicSelfMediaShellHtml(raw, routePath, locale) {
  if (routePath !== '/self-media/automation') return raw
  const ns = loadPublicSelfMedia(locale)
  if (!ns || typeof ns.title !== 'string' || !ns.title) return raw
  try {
    let html = raw.toString('utf8')
    const head = /<h1 class="page-title">([\s\S]*?)<\/h1>/.exec(html)
    if (!head) return raw
    const fallback = head[1]
    if (fallback === escapePublicHtmlText(ns.title)) return raw
    html = html.replace(head[0], `<h1 class="page-title">${escapePublicHtmlText(ns.title)}</h1>`)
    const sub = /<p class="text-label text-muted-foreground">([\s\S]*?)<\/p>/.exec(html)
    if (sub && sub[1] === fallback && typeof ns.subtitle === 'string' && ns.subtitle) {
      html = html.replace(sub[0], `<p class="text-label text-muted-foreground">${escapePublicHtmlText(ns.subtitle)}</p>`)
    }
    const tabs = [ns.wechat, ns.koubo, ns.automation]
    let tabIndex = 0
    html = html.replace(/<span>([\s\S]*?)<\/span>/g, (whole, text) => {
      if (tabIndex < tabs.length && text === fallback && typeof tabs[tabIndex] === 'string' && tabs[tabIndex]) {
        return `<span>${escapePublicHtmlText(tabs[tabIndex++])}</span>`
      }
      return whole
    })
    return Buffer.from(html, 'utf8')
  } catch {
    return raw
  }
}

function shrinkPublicPageMessagesHtml(raw, routePath, locale) {
  const trimmed = rewriteInitialMessagesHtml(raw, (orig) => injectPublicSelfMedia(publicPagePickedMessages(orig, routePath, locale), routePath, locale))
  return renderPublicSelfMediaShellHtml(trimmed, routePath, locale)
}

// 登录后应用页首帧词库裁剪：CORE 切片把 shared 全量 187 个命名空间塞进 RSC
// （/chat 原始 initialMessages 约 490KB），其中 admin/publish/developer 等与当前页首屏无关。
// 命名空间白名单由 build-app-i18n-keys.mjs 按公开页实测全局壳 + 路由命名空间表 + 页面静态 import 闭包生成；
// 未列入的命名空间若后续交互取到，客户端 /i18n-messages?ns= 缺词定向补丁仍会自愈。
const APP_I18N_KEYS_FILE = 'app-keys.json'
let appI18nKeys = null
let appI18nKeysLoaded = false
let appI18nKeysMtimeMs = 0

function loadAppI18nKeys() {
  // 2026-12-20：白名单按文件 mtime 热重载 —— 重新生成 app-keys.json 后无需重启边缘进程即可生效。
  try {
    const file = resolve(PUBLIC_I18N_TRIM_ROOT, APP_I18N_KEYS_FILE)
    const mtimeMs = statSync(file).mtimeMs
    if (appI18nKeysLoaded && mtimeMs === appI18nKeysMtimeMs) return appI18nKeys
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    appI18nKeys = parsed && parsed.routes && typeof parsed.routes === 'object' ? parsed : null
    appI18nKeysMtimeMs = mtimeMs
    appI18nKeysLoaded = true
  } catch {}
  return appI18nKeys
}

function appPagePickedMessages(orig, routePath) {
  const config = loadAppI18nKeys()
  if (!config) return null
  const allowedList = config.routes[routePath]
  if (!Array.isArray(allowedList) || allowedList.length === 0) return null
  const allowed = new Set(allowedList)
  const picked = {}
  for (const ns of Object.keys(orig)) {
    if (allowed.has(ns)) picked[ns] = orig[ns]
  }
  if (Object.keys(picked).length === 0) return null
  return injectChatTemplateAliases(picked, orig)
}

function shrinkAppPageMessagesHtml(raw, routePath) {
  const trimmed = rewriteInitialMessagesHtml(raw, (orig) => appPagePickedMessages(orig, routePath) || orig)
  return trimmed.length < raw.length ? trimmed : raw
}

async function buildLoginEntryFromRaw(url, headers, statusCode, rawUpHeaders, raw, opts = {}) {
  const lowPriority = Boolean(opts.lowPriority)
  const manifestOverride = opts.manifestOverride || null
  const stage = (fn) => runTransformStage(fn, lowPriority, manifestOverride)
  // 第八轮：请求头里的 locale 要提前取出；下方响应头局部变量不能遮蔽请求头。
  const requestLocaleRaw = parseCookieMap(headers && headers.cookie).locale
  const requestLocale = HOME_LOCALES.has(requestLocaleRaw) ? requestLocaleRaw : 'zh-CN'
  const outHeaders = { ...(rawUpHeaders || {}) }
  const routePath = url === '/' ? '/' : url.split('?')[0]
  const bundleKey = resolveBundleRouteKey(routePath, manifestOverride?.jsBundleManifest || null) || routePath
  const isLoginPath = url === '/login' || url.startsWith('/login?')
  raw = await stage(() => {
    if (isLoginPath) return shrinkLoginMessagesHtml(raw, requestLocale)
    if (url === '/' || PUBLIC_PAGE_ROUTES.has(url)) {
      // /en 是独立英文营销页，没有中文公开页的命名空间/键级白名单；保留完整词库交给
      // externalizeFlightHtml 按英文核心 + 页面增量无损拆分，避免误裁缺词。
      if (routePath === '/en') return raw
      return shrinkPublicPageMessagesHtml(raw, url === '/' ? '/' : routePath, requestLocale)
    }
    // 动态公共详情缓存复用模板白名单裁剪，避免只套公开壳命名空间导致缺词。
    if (bundleKey !== routePath) return shrinkAppPageMessagesHtml(raw, bundleKey)
    return raw
  })
  raw = await stage(() => rewriteBundleScriptsHtml(raw, bundleKey))
  raw = await stage(() => rewritePublicFontsHtml(raw, bundleKey, requestLocale))
  raw = await stage(() => rewriteXiaofangResponsiveHtml(rewriteCssBundleHtml(raw, routePath)))
  raw = await stage(() => {
    let next = injectDirectRouteBootHtml(raw)
    // 精确公开页与公开动态详情页统一外置 flight：HTML 仅 ~14KB，词库核心跨页共享
    // 且 flight/i18n 资产 immutable 缓存，后续进入其它动态详情页可复用，避免每页重复 130KB。
    if (bundleKey === routePath || PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS.has(bundleKey)) {
      next = externalizeFlightHtml(next, false, bundleKey, true)
    }
    return next
  })
  raw = await stage(() => {
    if (outHeaders.link && raw) {
      outHeaders.link = rewritePublicFontLinkHeader(outHeaders.link, bundleKey, raw.toString('utf8'), requestLocale)
    }
    if (raw) appendBundleLinkHeader(outHeaders, bundleKey, raw.toString('utf8'))
    if (raw) retargetFlightLinkHeader(outHeaders, raw)
    if (bundleKey !== routePath) outHeaders['x-ihui-edge-jsbundle'] = '1'
    // /login 页面没有 xiaofang 图片元素，上游却在 Link 头里预加载 23.7KB AVIF，
    // 对登录首屏是无用下载；仅登录路由去掉这条图片预加载。
    if (routePath === '/login' && outHeaders.link) {
      outHeaders.link = String(outHeaders.link)
        .split(/,\s*(?=<)/)
        .filter((part) => !(/rel=preload/i.test(part) && /as="?image/i.test(part) && part.includes('xiaofang')))
        .join(', ')
    }
    if (raw) rewriteXiaofangPreloadLinkHeader(outHeaders)
    if (isFastDirectHeaders(headers)) {
      raw = stripApiOriginHintsHtml(raw)
      if (outHeaders.link) outHeaders.link = stripApiOriginHintsLinkHeader(outHeaders.link)
    }
    return raw
  })
  delete outHeaders['date']
  delete outHeaders['etag']
  delete outHeaders['transfer-encoding']
  delete outHeaders['content-length']
  const entry = { status: statusCode, headers: outHeaders, raw, variants: new Map() }
  entry.flightRef = flightAssetRefOfHtml(raw.toString('utf8'))
  return entry
}

async function buildLoginEntryFromStagedRaw(key, headers, staged, opts = {}) {
  const raw = await new Promise((resolve, reject) => {
    zlib.brotliDecompress(staged.body, (err, buf) => (err ? reject(err) : resolve(buf)))
  })
  return buildLoginEntryFromRaw(requestPathForKey(key), headers, staged.status || 200, { ...staged.headers }, raw, opts)
}

function requestLoginEntry(url, headers, opts = {}) {
  return new Promise((resolve, reject) => {
    const upstream = http.request(
      { host: UPSTREAM_HOST, port: UPSTREAM_PORT, method: 'GET', path: url, headers, timeout: 120000 },
      (up) => {
        const chunks = []
        let total = 0
        let overflow = false
        up.on('data', (chunk) => {
          total += chunk.length
          if (!overflow && total <= 4 * 1024 * 1024) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
        up.on('error', reject)
        up.on('end', async () => {
          try {
            const outHeaders = responseHeaders(up)
            const raw = overflow ? null : Buffer.concat(chunks)
            const cacheable = Boolean(
              raw && up.statusCode === 200 && !up.headers['set-cookie'] &&
              !up.headers['content-encoding'] && /^text\/html/i.test(String(up.headers['content-type'] || '')),
            )
            if (!cacheable) {
              resolve({ cacheable: false, status: up.statusCode || 502, headers: outHeaders, raw })
              return
            }
            const entry = await buildLoginEntryFromRaw(url, headers, up.statusCode, outHeaders, raw, opts)
            resolve({ cacheable: true, entry })
          } catch (err) {
            reject(err)
          }
        })
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
    upstream.on('error', reject)
    upstream.end()
  })
}

/** 同一个 key 同时只回源一次：并发冷启动/刷新请求合并，避免把 Next 打爆。 */
function refreshLogin(key, headers, opts = {}) {
  // 每次回源前先探测构建签名：公开页预热/后台刷新在切流瞬间也能立刻改用新构建，不把旧构建结果写回缓存。
  syncActiveWebBuild()
  const lowPriority = Boolean(opts.lowPriority)
  const existing = loginInflight.get(key)
  if (existing) {
    // 只允许同优先级或前台优先合并；前台请求绝不等低优先级预热在慢队列里排队（会放大成秒级首访）。
    if (!existing.lowPriority || lowPriority) return existing.promise
  }
  const promise = (async () => {
    for (let attempt = 0; ; attempt++) {
      const epoch = loginCacheEpoch
      const staged = adoptedStagedHtml && adoptedStagedHtml.revision === webBuildRevision(activeWebBuildSignature)
        ? adoptedStagedHtml.entries.get(key) : null
      let result
      if (staged) {
        try {
          const entry = await buildLoginEntryFromStagedRaw(key, headers, staged, opts)
          adoptedStagedHtml.entries.delete(key)
          result = { cacheable: true, entry }
        } catch (err) {
          adoptedStagedHtml.entries.delete(key)
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} staged login hydrate failed ${key}: ${err.message}`)
          }
          result = await requestLoginEntry(requestPathForKey(key), headers, opts)
        }
      } else {
        result = await requestLoginEntry(requestPathForKey(key), headers, opts)
      }
      // 回源期间切了蓝绿槽：旧构建 HTML 不允许写入缓存，并为等待中的请求重取新构建。
      if (epoch === loginCacheEpoch) {
        if (result.cacheable) await storeLoginEntry(key, result.entry, epoch, opts)
        return result
      }
      if (attempt >= 2) return result
    }
  })().finally(() => {
    if (loginInflight.get(key) === inflight) loginInflight.delete(key)
  })
  const inflight = { promise, lowPriority }
  loginInflight.set(key, inflight)
  return promise
}

function sendLoginEntry(req, res, entry, cacheState, started) {
  restoreFlightAssetRef(entry)
  const variant = buildLoginVariant(req, entry)
  const headersOut = entry.etag ? { ...variant.headers, etag: entry.etag } : variant.headers
  if (entry.etag && cacheState !== 'MISS') {
    const inm = String(req.headers['if-none-match'] || '')
    if (inm && inm.split(',').map((s) => s.trim()).includes(entry.etag)) {
      const notModified = {
        'cache-control': headersOut['cache-control'],
        'etag': entry.etag,
        'x-ihui-edge-cache': cacheState,
      }
      if (headersOut.vary) notModified.vary = headersOut.vary
      res.writeHead(304, applyAltSvc(notModified))
      res.end()
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} ${req.method} ${req.url} 304 ${Date.now() - started}ms login-${cacheState}`)
      }
      return
    }
  }
  // 103 只为冷启动回源争取并行下载时间；HIT/STALE 时 HTML 已在内存，直接发最终响应可少一轮头开销。
  // MISS 时若回源前已发过路由静态资源 103，这里只补发与 HTML 精确匹配的增量项（flight/未登记 CSS 等）。
  if (cacheState === 'MISS' && entry.earlyHints && entry.earlyHints.length) {
    writeEarlyHintsLinks(res, entry.earlyHints)
  }
  res.writeHead(entry.status, applyAltSvc({ ...headersOut, 'x-ihui-edge-cache': cacheState }))
  res.end(variant.body)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms login-${cacheState}${variant.headers['x-ihui-edge-encoding'] ? ` ${variant.headers['x-ihui-edge-encoding']}` : ''}`)
  }
}

function earlyHintsBundleKeyForCacheKey(key) {
  if (isHomeCacheKey(key)) return '/'
  if (isLoginCacheKey(key)) return '/login'
  const publicEntry = publicPageRouteOfKey(key)
  if (!publicEntry) return null
  const pathname = publicEntry.path.split('?')[0]
  return resolveBundleRouteKey(pathname) || pathname
}

function serveLogin(req, res, key, started) {
  syncActiveWebBuild()
  const now = Date.now()
  const hit = loginCache.get(key)
  if (hit && hit.expiresAt > now) {
    loginCache.delete(key)
    loginCache.set(key, hit)
    sendLoginEntry(req, res, hit, 'HIT', started)
    return
  }
  if (hit && hit.staleUntil > now) {
    loginCache.delete(key)
    loginCache.set(key, hit)
    // 先回旧缓存保住首访速度，后台异步刷新；刷新失败也不影响这次访问。
    sendLoginEntry(req, res, hit, 'STALE', started)
    refreshLogin(key, prewarmHeadersForKey(key)).catch(() => {})
    return
  }
  // 显式币种桶缺失但同路径的 auto 基桶在内存中：直接按现有 deriveCurrencyHtml 派生并压缩落缓存，
  // 首访不再回源 SSR（实测冷回源 1.3 秒），其余长尾显式币种页也走这条按需路径。
  const derivedBase = explicitCurrencyBaseKey(key)
  const derivedBaseEntry = derivedBase ? loginCache.get(derivedBase.key) : null
  if (derivedBase && derivedBaseEntry && Buffer.isBuffer(derivedBaseEntry.raw) && (derivedBaseEntry.staleUntil || 0) > now) {
    ;(async () => {
      try {
        restoreFlightAssetRef(derivedBaseEntry)
        const derivedRaw = deriveCurrencyHtml(derivedBaseEntry.raw, derivedBase.target)
        if (derivedRaw) {
          const derivedHeaders = { ...derivedBaseEntry.headers }
          retargetFlightLinkHeader(derivedHeaders, derivedRaw)
          delete derivedHeaders['content-length']
          delete derivedHeaders['date']
          delete derivedHeaders['etag']
          await storeLoginEntry(key, { status: derivedBaseEntry.status, headers: derivedHeaders, raw: derivedRaw, variants: new Map() }, loginCacheEpoch, { lowPriority: true })
          const derivedEntry = loginCache.get(key)
          if (derivedEntry) {
            sendLoginEntry(req, res, derivedEntry, 'DERIVED-HIT', started)
            return
          }
        }
      } catch {}
      serveLoginMissFromUpstream(req, res, key, started)
    })()
    return
  }
  if (isPublicPageCacheKey(key)) {
    ;(async () => {
      try {
        const diskEntry = await readDiskHtmlCacheEntry(key)
        if (diskEntry) {
          sendLoginEntry(req, res, diskEntry, 'DISK-HIT', started)
          return
        }
        // 显式币种桶磁盘缓存按需从已落盘的外语/中文 auto 基桶现场派生，首访无需回源 SSR。
        const diskBase = explicitCurrencyBaseKey(key)
        if (diskBase) {
          const baseEntry = await readDiskHtmlCacheEntry(diskBase.key)
          if (baseEntry && Buffer.isBuffer(baseEntry.raw)) {
            restoreFlightAssetRef(baseEntry)
            const derivedRaw = deriveCurrencyHtml(baseEntry.raw, diskBase.target)
            if (derivedRaw) {
              const derivedHeaders = { ...baseEntry.headers }
              retargetFlightLinkHeader(derivedHeaders, derivedRaw)
              delete derivedHeaders['content-length']
              delete derivedHeaders['date']
              delete derivedHeaders['etag']
              const derivedEntry = {
                status: baseEntry.status,
                headers: derivedHeaders,
                raw: derivedRaw,
                variants: new Map(),
                etag: '',
                earlyHints: [],
                flightRef: baseEntry.flightRef || null,
              }
              await finalizeLoginEntry(key, derivedEntry, { lowPriority: true })
              sendLoginEntry(req, res, derivedEntry, 'DISK-DERIVED-HIT', started)
              return
            }
          }
        }
        // 故事/文章详情页与同语言桶模板只差一个内容 ID：现场克隆模板比回源 SSR 快一个数量级，
        // 任意未预热过的外语长尾首访也直接毫秒级命中，不再依赖数小时后台落盘。
        const templateBase = explicitCurrencyBaseKey(key)
        const templateBaseKey = templateBase ? templateBase.key : key
        const cloned = await deriveContentTemplateEntry(templateBaseKey)
        if (cloned) {
          if (templateBase) {
            restoreFlightAssetRef(cloned)
            const derivedRaw = deriveCurrencyHtml(cloned.raw, templateBase.target)
            if (derivedRaw) {
              const derivedHeaders = { ...cloned.headers }
              retargetFlightLinkHeader(derivedHeaders, derivedRaw)
              delete derivedHeaders['content-length']
              delete derivedHeaders['date']
              delete derivedHeaders['etag']
              const derivedEntry = {
                status: cloned.status || 200,
                headers: derivedHeaders,
                raw: derivedRaw,
                variants: new Map(),
                etag: '',
                earlyHints: [],
                flightRef: cloned.flightRef || null,
              }
              await storeLoginEntry(key, derivedEntry, loginCacheEpoch, { lowPriority: true })
              const saved = loginCache.get(key)
              if (saved) {
                sendLoginEntry(req, res, saved, 'TEMPLATE-DERIVED-HIT', started)
                return
              }
            }
          } else {
            await storeLoginEntry(key, cloned, loginCacheEpoch, { lowPriority: true })
            const saved = loginCache.get(key)
            if (saved) {
              sendLoginEntry(req, res, saved, 'TEMPLATE-HIT', started)
              return
            }
          }
        }
      } catch {}
      if (!res.headersSent && !res.writableEnded) serveLoginMissFromUpstream(req, res, key, started)
    })()
    return
  }
  serveLoginMissFromUpstream(req, res, key, started)
}

function serveLoginMissFromUpstream(req, res, key, started) {
  // 冷桶（如首次访问的外语/外币）回源可能要等数秒：直接按请求路由/语言发本路由精确的 JS/CSS/字体 103，
  // 不再借用同路由其他 locale 的缓存头（它们的字体子集与 flight 哈希不同，预载错误资源会白下并发且漏掉正确资源）。
  // 内部预热请求不是访客流量，不能反过来触发访客空闲闸把预热自己卡成每轮 600ms。
  if (!req.headers['x-ihui-edge-prewarm']) lastUserRequestAt = Date.now()
  const earlyBundleKey = earlyHintsBundleKeyForCacheKey(key)
  if (earlyBundleKey) sendBundleEarlyHints(req, res, earlyBundleKey)
  refreshLogin(key, isHomeCacheKey(key) || isLoginCacheKey(key) || isPublicPageCacheKey(key) ? fetchHeadersForKey(req, key) : loginFetchHeaders(req))
    .then((result) => {
      if (result.cacheable) {
        sendLoginEntry(req, res, result.entry, 'MISS', started)
        return
      }
      if (!result.raw) {
        sendBadGateway(res, new Error('login response too large'))
        return
      }
      const baseHeaders = { ...result.headers }
      for (const hop of HOP_BY_HOP) delete baseHeaders[hop]
      delete baseHeaders['etag']
      delete baseHeaders['content-encoding']
      const fallbackStatus = result.status || 502
      const fallbackEnc = /^text\/html/i.test(String(baseHeaders['content-type'] || '')) ? pickEncoding(req.headers['accept-encoding']) : null
      const sendFallback = (payload, usedEnc) => {
        if (res.headersSent || res.writableEnded || res.destroyed) return
        const headers = usedEnc ? compressionHeaders(baseHeaders, usedEnc) : baseHeaders
        headers['content-length'] = String(payload.length)
        applyAltSvc(headers)
        res.writeHead(fallbackStatus, headers)
        res.end(req.method === 'HEAD' ? undefined : payload)
      }
      if (fallbackEnc) compressBuffer(result.raw, fallbackEnc, 6).then((buf) => sendFallback(buf, fallbackEnc), () => sendFallback(result.raw, null))
      else sendFallback(result.raw, null)
    })
    .catch((err) => sendBadGateway(res, err))
}

function prewarmKeyList(keys, label) {
  let cursor = 0
  const worker = async () => {
    while (cursor < keys.length) {
      const key = keys[cursor++]
      if (loginEntryFreshEnough(key)) continue
      while (Date.now() < prewarmQuietUntil || Date.now() - lastUserRequestAt < 800 || activeRemoteWsSockets > 0) {
        await new Promise((r) => setTimeout(r, 80))
      }
      await refreshLogin(key, prewarmHeadersForKey(key))
        .then((result) => {
          if (!result.cacheable && process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} prewarm ${label} not cacheable status=${result.status}`)
          }
          prewarmEntryFlightEncodings(result.entry)
          return result
        })
        .catch((err) => {
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} prewarm ${label} failed: ${err.message}`)
        })
    }
  }
  return Promise.all(Array.from({ length: Math.min(3, keys.length) }, worker))
}

function prewarmLogin() {
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  const keys = []
  for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
    for (const lang of ['zh', 'en']) keys.push(`${LOGIN_CACHE_PREFIX}${locale}|auto|${lang}|${PREWARM_HOST_TAG}|`)
  }
  return prewarmKeyList(keys, '/login')
}

function prewarmHeadersForKey(key) {
  if (!isHomeCacheKey(key) && !isLoginCacheKey(key) && !isPublicPageCacheKey(key)) return prewarmHeaders(key)
  const [locale, currency, lang, , sidebar] = variantSuffixOfKey(key).split('|')
  const headers = prewarmHeaders(requestPathForKey(key))
  const parts = [`locale=${locale}`]
  if (currency && currency !== 'auto') parts.push(`ihui-display-currency=${currency}`)
  if (sidebar === 'c') parts.push('sidebar-collapsed=true')
  headers.cookie = parts.join('; ')
  headers['accept-language'] = lang === 'en' ? 'en-US,en;q=0.9' : 'zh-CN,zh;q=0.9'
  return headers
}

/** 首页 `/` 回源一次常见要 0.4~8 秒（还要预取汇率），预热默认中文桶 + 英文 Accept-Language 桶。 */
function prewarmHome() {
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  const keys = []
  for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
    for (const lang of ['zh', 'en']) keys.push(`${HOME_CACHE_PREFIX}${locale}|auto|${lang}|${PREWARM_HOST_TAG}|`)
  }
  return prewarmKeyList(keys, '/')
}

// 公开营销页按 8 分钟节流预热：默认中文桶与英文 Accept-Language 桶全部预热；外语常用页再预热
// en/ja/ko/zh-TW 两个语言桶，覆盖海外访客首访。其余语言/币种首次访问时再按需缓存。
const PREWARM_TOP_ROUTES = new Set(['/en', '/pricing', '/plugins', '/vip', '/about', '/models/pricing'])
let lastPublicPrewarmAt = 0
let publicPrewarmPromise = null
// 头条/热门故事/热门标签等动态详情页无法写死在名单里：预热时从本机公开 API 取最新热门内容，
// 让这些最可能被点击的详情页在边缘重启/缓存到期前就已有可命中壳，首访不再冷等 SSR。
const PUBLIC_HOT_DYNAMIC_PREWARM_MAX_NEWS = 100
const PUBLIC_HOT_DYNAMIC_PREWARM_MAX_STORIES = 100
const PUBLIC_HOT_DYNAMIC_PREWARM_MAX_TAGS = 100
const PUBLIC_HOT_DYNAMIC_PREWARM_MAX_CATEGORIES = 64
const PUBLIC_HOT_DYNAMIC_PREWARM_MAX_ARTICLES = 100
function fetchLocalJsonForPrewarm(pathname) {
  return new Promise((resolve) => {
    let settled = false
    const done = (value) => { if (!settled) { settled = true; resolve(value) } }
    try {
      const req = http.request(
        {
          host: UPSTREAM_HOST,
          port: UPSTREAM_PORT,
          method: 'GET',
          path: pathname,
          headers: { host: HOST, accept: 'application/json', 'accept-encoding': 'identity', 'user-agent': 'ihui-edge-prewarm/1' },
          timeout: 4000,
        },
        (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk) => { if (text.length < 262144) text += chunk })
          res.on('end', () => {
            if (res.statusCode !== 200) return done(null)
            try { done(JSON.parse(text)) } catch { done(null) }
          })
          res.on('error', () => done(null))
        },
      )
      req.on('timeout', () => { req.destroy(); done(null) })
      req.on('error', () => done(null))
      req.end()
    } catch { done(null) }
  })
}
let discoveredDynamicContentRoutes = []
let discoveredDynamicContentRoutesAt = 0
let inactiveContentDiscoveryStarted = false
async function discoverHotDynamicPrewarmRoutes() {
  const [feed, stories, tags, categories, articles] = await Promise.all([
    fetchLocalJsonForPrewarm('/api/news/feed?limit=100'),
    fetchLocalJsonForPrewarm('/api/news/stories?limit=100'),
    fetchLocalJsonForPrewarm('/api/tags?limit=100'),
    fetchLocalJsonForPrewarm('/api/news/categories'),
    fetchLocalJsonForPrewarm('/api/news/articles?pageSize=100'),
  ])
  const routes = []
  const seen = new Set(PUBLIC_PREWARM_ROUTES.map(([route]) => route))
  const maxRoutes = PUBLIC_HOT_DYNAMIC_PREWARM_MAX_NEWS + PUBLIC_HOT_DYNAMIC_PREWARM_MAX_STORIES + PUBLIC_HOT_DYNAMIC_PREWARM_MAX_TAGS +
    PUBLIC_HOT_DYNAMIC_PREWARM_MAX_CATEGORIES + PUBLIC_HOT_DYNAMIC_PREWARM_MAX_ARTICLES
  const pushRoute = (route) => {
    if (!route || seen.has(route) || routes.length >= maxRoutes) return false
    seen.add(route)
    routes.push(route)
    return true
  }
  // 资讯频道页与文章详情页是导航和列表点击的下一跳：冷回源各约 90ms，优先铺壳。
  const categoryList = categories && categories.data && Array.isArray(categories.data.list) ? categories.data.list : []
  let categoryCount = 0
  for (const category of categoryList) {
    if (categoryCount >= PUBLIC_HOT_DYNAMIC_PREWARM_MAX_CATEGORIES) break
    const id = category && typeof category.id === 'string' ? category.id.trim() : ''
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) continue
    if (pushRoute(`/news/category/${encodeURIComponent(id)}`)) categoryCount++
  }
  const articleList = articles && articles.data && Array.isArray(articles.data.list) ? articles.data.list : []
  let articleCount = 0
  for (const article of articleList) {
    if (articleCount >= PUBLIC_HOT_DYNAMIC_PREWARM_MAX_ARTICLES) break
    const id = article && typeof article.id === 'string' ? article.id.trim() : ''
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) continue
    if (pushRoute(`/news/articles/${encodeURIComponent(id)}`)) articleCount++
  }
  const items = feed && feed.data && Array.isArray(feed.data.items) ? feed.data.items : []
  let newsCount = 0
  for (const item of items) {
    if (newsCount >= PUBLIC_HOT_DYNAMIC_PREWARM_MAX_NEWS) break
    const id = item && typeof item.id === 'string' ? item.id.trim() : ''
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) continue
    if (pushRoute(`/news/${encodeURIComponent(id)}`)) newsCount++
  }
  const entries = stories && stories.data && Array.isArray(stories.data.entries) ? stories.data.entries : []
  let storyCount = 0
  for (const entry of entries) {
    if (storyCount >= PUBLIC_HOT_DYNAMIC_PREWARM_MAX_STORIES) break
    const publicId = entry && typeof entry.publicId === 'string' ? entry.publicId.trim() : ''
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(publicId)) continue
    if (pushRoute(`/news/story/${encodeURIComponent(publicId)}`)) storyCount++
  }
  const tagList = tags && tags.data && Array.isArray(tags.data.tags) ? tags.data.tags : []
  let tagCount = 0
  for (const tag of tagList) {
    if (tagCount >= PUBLIC_HOT_DYNAMIC_PREWARM_MAX_TAGS) break
    const slug = tag && typeof tag.slug === 'string' ? tag.slug.trim() : ''
    if (!slug || slug.length > 64 || /[\/?#|]/.test(slug)) continue
    if (pushRoute(`/tags/${encodeURIComponent(slug)}`)) tagCount++
  }
  discoveredDynamicContentRoutes = routes.slice()
  discoveredDynamicContentRoutesAt = Date.now()
  return routes
}
// 全部公开内容分页清单：资讯/故事/分类/文章/标签的最新页只覆盖首页附近，分页深处还有上千条历史详情。
// 单独用较长缓存周期做一次全量清单发现，供长尾中文默认桶预热与备色预热使用，避免每10秒把分页接口全打一遍。
let fullPublicContentRoutes = []
let fullPublicContentRoutesAt = 0
let fullPublicContentRouteSet = new Set()
let fullPublicContentDiscoveryPromise = null
const FULL_PUBLIC_CONTENT_DISCOVERY_TTL_MS = 300000
async function discoverFullPublicContentRoutes() {
  if (fullPublicContentRoutes.length && Date.now() - fullPublicContentRoutesAt < FULL_PUBLIC_CONTENT_DISCOVERY_TTL_MS) {
    return fullPublicContentRoutes
  }
  if (fullPublicContentDiscoveryPromise) return fullPublicContentDiscoveryPromise
  fullPublicContentDiscoveryPromise = (async () => {
    const routes = []
    const seen = new Set(PUBLIC_PREWARM_ROUTES.map(([route]) => route))
    const add = (route) => {
      if (!route || seen.has(route)) return
      seen.add(route)
      routes.push(route)
    }
    const addStories = (payload) => {
      const entries = payload && payload.data && Array.isArray(payload.data.entries) ? payload.data.entries : []
      for (const entry of entries) {
        const publicId = entry && typeof entry.publicId === 'string' ? entry.publicId.trim() : ''
        if (/^[A-Za-z0-9_-]{8,64}$/.test(publicId)) add(`/news/story/${encodeURIComponent(publicId)}`)
      }
    }
    const addArticles = (payload) => {
      const list = payload && payload.data && Array.isArray(payload.data.list) ? payload.data.list : []
      for (const article of list) {
        const id = article && typeof article.id === 'string' ? article.id.trim() : ''
        if (/^[A-Za-z0-9_-]{8,64}$/.test(id)) add(`/news/articles/${encodeURIComponent(id)}`)
      }
    }
    const [feed, storiesFirst, tags, categories, articlesFirst] = await Promise.all([
      fetchLocalJsonForPrewarm('/api/news/feed?limit=100'),
      fetchLocalJsonForPrewarm('/api/news/stories?limit=30'),
      fetchLocalJsonForPrewarm('/api/tags?limit=100'),
      fetchLocalJsonForPrewarm('/api/news/categories'),
      fetchLocalJsonForPrewarm('/api/news/articles?pageSize=100'),
    ])
    const items = feed && feed.data && Array.isArray(feed.data.items) ? feed.data.items : []
    for (const item of items) {
      const id = item && typeof item.id === 'string' ? item.id.trim() : ''
      if (/^[A-Za-z0-9_-]{8,64}$/.test(id)) add(`/news/${encodeURIComponent(id)}`)
    }
    const categoryList = categories && categories.data && Array.isArray(categories.data.list) ? categories.data.list : []
    for (const category of categoryList) {
      const id = category && typeof category.id === 'string' ? category.id.trim() : ''
      if (/^[A-Za-z0-9_-]{8,64}$/.test(id)) add(`/news/category/${encodeURIComponent(id)}`)
    }
    addArticles(articlesFirst)
    addStories(storiesFirst)
    const tagList = tags && tags.data && Array.isArray(tags.data.tags) ? tags.data.tags : []
    for (const tag of tagList) {
      const slug = tag && typeof tag.slug === 'string' ? tag.slug.trim() : ''
      if (slug && slug.length <= 64 && !/[\/?#|]/.test(slug)) add(`/tags/${encodeURIComponent(slug)}`)
    }
    const extra = []
    const storyPages = Math.max(0, Math.min(200, Number(storiesFirst && storiesFirst.data && storiesFirst.data.pageCount) || 0))
    for (let p = 2; p <= storyPages; p++) extra.push({ kind: 'stories', page: p })
    const articleTotal = Number(articlesFirst && articlesFirst.data && articlesFirst.data.total) || 0
    const articlePageSize = Math.max(1, Number(articlesFirst && articlesFirst.data && articlesFirst.data.pageSize) || 100)
    const articlePages = Math.max(0, Math.min(200, Math.ceil(articleTotal / articlePageSize)))
    for (let p = 2; p <= articlePages; p++) extra.push({ kind: 'articles', page: p })
    const results = new Array(extra.length)
    let cursor = 0
    const worker = async () => {
      while (cursor < extra.length) {
        const i = cursor++
        const item = extra[i]
        results[i] = item.kind === 'stories'
          ? await fetchLocalJsonForPrewarm(`/api/news/stories?limit=30&page=${item.page}`)
          : await fetchLocalJsonForPrewarm(`/api/news/articles?pageSize=${articlePageSize}&page=${item.page}`)
      }
    }
    await Promise.all(Array.from({ length: Math.min(8, Math.max(1, extra.length)) }, () => worker()))
    for (const payload of results) {
      if (!payload) continue
      if (payload.data && Array.isArray(payload.data.list)) addArticles(payload)
      else addStories(payload)
    }
    fullPublicContentRoutes = routes
    fullPublicContentRouteSet = new Set(routes)
    fullPublicContentRoutesAt = Date.now()
    return routes
  })().catch(() => fullPublicContentRoutes).finally(() => { fullPublicContentDiscoveryPromise = null })
  return fullPublicContentDiscoveryPromise
}
function publicCacheEntryNeedsBundleRefresh(key, entry) {
  if (!entry || !entry.raw) return false
  const publicEntry = publicPageRouteOfKey(key)
  const routePath = publicEntry ? publicEntry.path : ''
  const matched = routePath ? resolveBundleRouteKey(routePath) : null
  const route = matched && jsBundleManifest && jsBundleManifest.routes ? jsBundleManifest.routes[matched] : null
  if (!route || !route.head || !route.tail) return false
  if (!entry.raw.includes('/__edge/js/')) return true
  return matched !== routePath && PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS.has(matched) && !entry.raw.includes('/__edge/flight/')
}
function prewarmPublicPages() {
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (publicPrewarmPromise) return publicPrewarmPromise
  const now = Date.now()
  if (now - lastPublicPrewarmAt < Math.max(60000, Math.floor(PUBLIC_CACHE_TTL_MS * 0.8))) return Promise.resolve()
  lastPublicPrewarmAt = now
  const allKeys = []
  const publicVariants = []
  for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
    for (const lang of ['zh', 'en']) publicVariants.push(`${locale}|auto|${lang}`)
  }
  const downloadRoutes = PUBLIC_PREWARM_ROUTES.map(([route]) => route).filter((route) => route.startsWith('/download/'))
  const otherRoutes = PUBLIC_PREWARM_ROUTES.map(([route]) => route).filter((route) => !route.startsWith('/download/'))
  // 下载详情页最怕冷回源（desktop 要等远端解析）：先把全部平台的中英文及常用外语桶铺满。
  for (const route of downloadRoutes) {
    for (const variant of publicVariants) {
      allKeys.push(`${PUBLIC_PAGE_CACHE_PREFIX}${route}|${variant}|${PREWARM_HOST_TAG}|`)
    }
  }
  // 所有公开路由全部 5 种界面语言 × 中英文浏览器语言桶都预热：不再只覆盖顶部页，长尾对比/文档/用例页在并发外语首访时也不会集体冷回源拖到秒级。
  for (const variant of publicVariants.slice(0, 2)) {
    for (const route of otherRoutes) allKeys.push(`${PUBLIC_PAGE_CACHE_PREFIX}${route}|${variant}|${PREWARM_HOST_TAG}|`)
  }
  for (const variant of publicVariants.slice(2)) {
    for (const route of otherRoutes) allKeys.push(`${PUBLIC_PAGE_CACHE_PREFIX}${route}|${variant}|${PREWARM_HOST_TAG}|`)
  }
  // 常驻缓存内已有可用副本时不再每轮全量重渲染：清空后的首轮补齐全部缺失项，
  // 之后每轮只刷新核心入口 + 最老的 64 个陈旧项，其余过期页由访客访问时先秒回旧壳再后台刷新。
  const priorityRoutes = new Set([...PREWARM_TOP_ROUTES, '/', '/login', '/news', '/vip', '/all', '/download/desktop', ...APP_SHELL_CORE_ROUTES])
  const isPriorityKey = (key) => {
    const publicEntry = publicPageRouteOfKey(key)
    const route = publicEntry ? publicEntry.path : requestPathForKey(key)
    return priorityRoutes.has(route) || route.startsWith('/download/')
  }
  const prioritySelected = []
  const normalSelected = []
  const staleCandidates = []
  let addedKeys = 0
  for (const key of allKeys) {
    const existing = loginCache.get(key)
    const alive = existing && existing.staleUntil > now
    // 刚切流预水合/刚启动补齐的优先页仍在新鲜期时不再立刻重渲染，避免切流后几十秒白白重复压上游。
    const priorityFresh = existing && existing.expiresAt > now + Math.floor(PUBLIC_CACHE_TTL_MS * 0.5)
    const needsBundleRefresh = existing && publicCacheEntryNeedsBundleRefresh(key, existing)
    if (!alive || needsBundleRefresh || (isPriorityKey(key) && !priorityFresh)) {
      if (!alive) addedKeys += 1
      if (isPriorityKey(key)) prioritySelected.push(key)
      else normalSelected.push(key)
    } else if (existing.expiresAt <= now) staleCandidates.push({ key, expiresAt: existing.expiresAt })
  }
  // 核心工作页（含 /apps）的缺失变体排在最前，避免长尾路由把高频首访拖到队列末尾。
  const selectedKeys = [...prioritySelected, ...normalSelected]
  staleCandidates.sort((a, b) => a.expiresAt - b.expiresAt)
  const refreshSlice = Math.max(0, Number(process.env.IHUI_LOCAL_EDGE_PUBLIC_PREWARM_REFRESH_SLICE || 64) || 0)
  for (const item of staleCandidates.slice(0, refreshSlice)) selectedKeys.push(item.key)
  const prewarmStartedAt = Date.now()
  const epoch = prewarmEpoch
  const p = (async () => {
    let cursor = 0
    const failedKeys = []
    const failedReasons = new Map()
    const runOne = async (key) => {
      const outcome = await prewarmLoginKeyWithDerive(key, epoch)
      if (outcome.ok) return true
      failedReasons.set(key, outcome.reason)
      return false
    }
    // 预热工人共用 PREWARM_PAGE_MAX_INFLIGHT 路上游并发闸，且真实访客出现后 600ms 内全部暂停让路。
    const worker = async () => {
      while (cursor < selectedKeys.length && epoch === prewarmEpoch) {
        const key = selectedKeys[cursor++]
        if (!(await runOne(key)) && epoch === prewarmEpoch) failedKeys.push(key)
      }
    }
    await Promise.all(Array.from({ length: 4 }, () => worker()))
    // 冷启动并发预热时偶发单页上游抖动失败；失败页再补两轮，避免把手册等冷页留给首位访客现场 SSR。
    for (let round = 0; round < 2 && failedKeys.length && epoch === prewarmEpoch; round++) {
      const retry = failedKeys.splice(0, failedKeys.length)
      let retryCursor = 0
      const retryWorker = async () => {
        while (retryCursor < retry.length && epoch === prewarmEpoch) {
          const key = retry[retryCursor++]
          if (!(await runOne(key)) && epoch === prewarmEpoch) failedKeys.push(key)
        }
      }
      await Promise.all([retryWorker(), retryWorker()])
    }
    if (epoch !== prewarmEpoch) {
      console.log(`${new Date().toISOString()} prewarm public superseded epoch ${epoch}->${prewarmEpoch} after ${cursor}/${selectedKeys.length} keys`)
      return
    }
    console.log(`${new Date().toISOString()} prewarm public done ${selectedKeys.length}/${allKeys.length} keys ${Date.now() - prewarmStartedAt}ms fail=${failedKeys.length}`)
    if (failedKeys.length) {
      console.log(`${new Date().toISOString()} prewarm public failed sample ${failedKeys.slice(0, 8).map((key) => `${key} => ${failedReasons.get(key) || 'unknown'}`).join(' | ')}`)
      // 上游短暂抖动留下的旧原始分片条目不能等到下个 8 分钟节拍才补：20 秒后单独重跑一轮失败项，
      // 成功后立即恢复合并脚本与瘦身 HTML；上游仍不可用时继续按同样节拍重试，不设次数上限。
      // 4xx 确定性不存在/无权限的旧路由不参与重试，否则会每 20 秒空刷上游与日志（5xx/网络错误仍无限重试）。
      const retryableKeys = failedKeys.filter((key) => !/^upstream-status=(400|401|403|404|410)\b/.test(String(failedReasons.get(key) || '')))
      if (retryableKeys.length) {
        const retryTimer = setTimeout(() => {
          if (epoch !== prewarmEpoch) return
          lastPublicPrewarmAt = 0
          prewarmPublicPages().catch(() => {})
        }, 20000)
        retryTimer.unref?.()
        console.log(`${new Date().toISOString()} prewarm public retry scheduled in 20s for ${retryableKeys.length} keys`)
      } else {
        console.log(`${new Date().toISOString()} prewarm public deterministic 4xx skipped retry ${failedKeys.length} keys`)
      }
    }
    // 预热期间派生任务异步压缩落缓存，收尾后再扫一遍缺桶，确保所有显式币种桶都已就绪。
    if (epoch === prewarmEpoch) setTimeout(() => { backfillDerivedCurrencyEntriesFromCache().catch(() => {}) }, 3000).unref?.()
    // 运行期新增公开页后只走带最小间隔的节拍器，禁止绕过节流直接重建数百 MB 快照把公网请求拖到秒级。
    if (addedKeys > 0) schedulePreparedSnapshotPersist()
  })().finally(() => { if (publicPrewarmPromise === p) publicPrewarmPromise = null })
  publicPrewarmPromise = p
  return p
}
// 预热单桶的统一入口：返回明确原因，避免失败只看到 fail 数量却查不到根因。
async function prewarmLoginKeyWithDerive(key, epoch) {
  let result
  try {
    result = await runPrewarmPageJob(() => refreshLogin(key, prewarmHeadersForKey(key), { lowPriority: true, deriveCurrency: true }), epoch)
  } catch (err) {
    return { ok: false, reason: (err && err.message) || 'error' }
  }
  if (result && result.entry) {
    try { prewarmEntryFlightEncodings(result.entry) } catch {}
    return { ok: true }
  }
  if (!result) return { ok: false, reason: 'epoch-changed-or-null' }
  return { ok: false, reason: `upstream-status=${result.status || 0} cacheable=${Boolean(result.cacheable)}` }
}
let hotDynamicPrewarmPromise = null
let lastHotDynamicPrewarmAt = 0
const HOT_DYNAMIC_PREWARM_INTERVAL_MS = 10000
// 今日头条、热门故事、热门分类/标签/文章等动态详情页随内容更新，无法写死在名单里：
// 定时从本机公开 API 重新发现，只补缺失或临近过期的语言/币种桶，让刚上榜的详情页在访客点击前就有可命中壳。
// 旧实现把热门页塞进 8 分钟一次的全量公开页预热里，新上榜文章在下一轮前一直冷回源（实测首访 250~700ms），
// 失败后也没有后续补热机会；这里独立 15 秒节拍、失败自动重试，并优先铺默认中文桶。
function prewarmHotDynamicPages(opts = {}) {
  if (!(LOGIN_CACHE_TTL_MS > 0) || !(PUBLIC_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (hotDynamicPrewarmPromise) return hotDynamicPrewarmPromise
  const now = Date.now()
  if (!opts.force && now - lastHotDynamicPrewarmAt < HOT_DYNAMIC_PREWARM_INTERVAL_MS) return Promise.resolve()
  lastHotDynamicPrewarmAt = now
  const epoch = prewarmEpoch
  const p = (async () => {
    let routes = []
    try { routes = await discoverHotDynamicPrewarmRoutes() } catch {}
    if (!routes.length || epoch !== prewarmEpoch) return
    const variants = []
    for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      for (const lang of ['zh', 'en']) variants.push(`${locale}|auto|${lang}`)
    }
    variants.sort((a, b) => (a === 'zh-CN|auto|zh' ? -1 : b === 'zh-CN|auto|zh' ? 1 : 0))
    const keys = []
    const freshUntil = Date.now() + Math.max(15000, Math.floor(PUBLIC_CACHE_TTL_MS * 0.5))
    // 先给每条热门路由铺默认中文桶（访客最常用），再铺其余外语/英文桶，避免新上榜文章排在长尾桶后面。
    for (const variant of variants) {
      for (const route of routes) {
        // 故事/文章详情页走内容 ID 模板克隆，热门榜里的其余同模板路由不再逐条预热，只有模板种子由 primeContentTemplateSeeds 补齐。
        if (isContentTemplateRoutePath(route)) continue
        const key = `${PUBLIC_PAGE_CACHE_PREFIX}${route}|${variant}|${PREWARM_HOST_TAG}|`
        const existing = loginCache.get(key)
        if (existing && existing.expiresAt > freshUntil) continue
        keys.push(key)
      }
    }
    if (!keys.length) return
    const startedAt = Date.now()
    const failures = new Map()
    let cursor = 0
    const runOne = async (key) => {
      const outcome = await prewarmLoginKeyWithDerive(key, epoch)
      if (outcome.ok) failures.delete(key)
      else failures.set(key, outcome.reason)
      return outcome.ok
    }
    const worker = async () => {
      while (cursor < keys.length && epoch === prewarmEpoch) await runOne(keys[cursor++])
    }
    await Promise.all(Array.from({ length: 4 }, () => worker()))
    for (let round = 0; round < 2 && failures.size && epoch === prewarmEpoch; round++) {
      const retry = [...failures.keys()]
      failures.clear()
      let retryCursor = 0
      const retryWorker = async () => {
        while (retryCursor < retry.length && epoch === prewarmEpoch) await runOne(retry[retryCursor++])
      }
      await Promise.all(Array.from({ length: 4 }, () => retryWorker()))
    }
    if (epoch !== prewarmEpoch) return
    console.log(`${new Date().toISOString()} prewarm hot dynamic done ${routes.length} routes ${keys.length - failures.size}/${keys.length} ok fail=${failures.size} ${Date.now() - startedAt}ms`)
    if (failures.size) {
      console.log(`${new Date().toISOString()} prewarm hot dynamic failed sample ${[...failures.entries()].slice(0, 8).map(([key, reason]) => `${key} => ${reason}`).join(' | ')}`)
    }
  })().catch((err) => {
    console.log(`${new Date().toISOString()} prewarm hot dynamic error ${(err && err.message) || err}`)
  }).finally(() => {
    if (hotDynamicPrewarmPromise === p) hotDynamicPrewarmPromise = null
  })
  hotDynamicPrewarmPromise = p
  return p
}
let longTailPrewarmPromise = null
let lastLongTailPrewarmAt = 0
let longTailDiskPrewarmPromise = null
let lastLongTailDiskPrewarmAt = 0
let startupCorePrewarmDone = false
const LONG_TAIL_PREWARM_INTERVAL_MS = 30000
// 全部历史公开详情页（故事两千余条、文章一千余条）默认中文桶的轮转预热：
// 首屏热门只占全部内容的零头，长尾页经站内翻页/搜索/外链进入时同样不能冷回源；
// 每条只铺默认中文自动币种桶（不预派生显式币种桶），控制在内存余量内覆盖全量路由。
// 自然访问里外语用户常见语言/地区组合（含 USD 派生所需的 en 语言基桶）；
// 只落盘不常驻内存，覆盖全量公开详情页的外语长尾首访。
const DISK_LONGTAIL_VARIANTS = [
  // 主要实际流量桶优先：英文界面+英文浏览器、日/韩/繁中界面+默认浏览器。
  // 先按桶做全量路由铺底，再补其余语言组合，任何时刻都已覆盖完整语种的整站内容，而不是每页只有零散变体。
  ['en', 'en'], ['ja', 'zh'], ['ko', 'zh'], ['zh-TW', 'zh'],
  ['en', 'zh'], ['ja', 'en'], ['ko', 'en'], ['zh-TW', 'en'],
]
function orderLongTailContentRoutes(routes) {
  const stories = []
  const rest = []
  for (const route of routes) {
    if (String(route).startsWith('/news/story/')) stories.push(route)
    else rest.push(route)
  }
  return stories.concat(rest)
}
function prewarmLongTailPublicPages(opts = {}) {
  if (!(LOGIN_CACHE_TTL_MS > 0) || !(PUBLIC_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (longTailPrewarmPromise) return longTailPrewarmPromise
  const now = Date.now()
  if (!opts.force && now - lastLongTailPrewarmAt < LONG_TAIL_PREWARM_INTERVAL_MS) return Promise.resolve()
  lastLongTailPrewarmAt = now
  const epoch = prewarmEpoch
  const p = (async () => {
    let routes = []
    try { routes = await discoverFullPublicContentRoutes() } catch {}
    routes = orderLongTailContentRoutes(routes)
    if (!routes.length || epoch !== prewarmEpoch) return
    const tasks = []
    const freshUntil = Date.now() + Math.max(15000, Math.floor(PUBLIC_CACHE_TTL_MS * 0.5))
    for (const route of routes) {
      // 故事/文章详情页走内容 ID 模板克隆，不再逐条占内存预热。
      if (isContentTemplateRoutePath(route)) continue
      const key = `${PUBLIC_PAGE_CACHE_PREFIX}${route}|zh-CN|auto|zh|${PREWARM_HOST_TAG}|`
      const existing = loginCache.get(key)
      if (existing && existing.expiresAt > freshUntil) continue
      tasks.push(key)
    }
    if (!tasks.length) return
    const startedAt = Date.now()
    let cursor = 0
    let ok = 0
    let fail = 0
    const failedKeys = []
    const failedReasons = new Map()
    const runOne = async (key) => {
      try {
        const result = await runPrewarmPageJob(() => refreshLogin(key, prewarmHeadersForKey(key), { lowPriority: true, deriveCurrency: false }), epoch)
        if (result && result.entry) { ok++; return true }
        fail++
        failedReasons.set(key, result ? `upstream-status=${result.status || 0} cacheable=${Boolean(result.cacheable)}` : 'epoch-changed-or-null')
      } catch (err) {
        fail++
        failedReasons.set(key, (err && err.message) || 'error')
      }
      return false
    }
    const worker = async () => {
      while (cursor < tasks.length && epoch === prewarmEpoch) {
        const key = tasks[cursor++]
        if (!(await runOne(key)) && epoch === prewarmEpoch) failedKeys.push(key)
        if ((ok + fail) % 500 === 0) {
          console.log(`${new Date().toISOString()} prewarm longtail public progress ok=${ok} fail=${fail} cursor=${cursor}/${tasks.length} ${Date.now() - startedAt}ms`)
        }
      }
    }
    await Promise.all(Array.from({ length: 4 }, () => worker()))
    // 冷启动/繁忙期上游偶发 502 会把成批长尾页打成失败；同一轮内立即补两遍，
    // 避免失败页留给真实访客冷回源或拖到十几分钟后的下一轮。
    for (let round = 0; round < 2 && failedKeys.length && epoch === prewarmEpoch; round++) {
      const retry = failedKeys.splice(0, failedKeys.length)
      let retryCursor = 0
      const retryWorker = async () => {
        while (retryCursor < retry.length && epoch === prewarmEpoch) {
          const key = retry[retryCursor++]
          if (!(await runOne(key)) && epoch === prewarmEpoch) failedKeys.push(key)
        }
      }
      await Promise.all([retryWorker(), retryWorker()])
    }
    if (epoch !== prewarmEpoch) return
    console.log(`${new Date().toISOString()} prewarm longtail public done ${routes.length} routes zh ${ok}/${tasks.length} ok fail=${fail} remaining=${failedKeys.length} ${Date.now() - startedAt}ms`)
    if (failedKeys.length) {
      console.log(`${new Date().toISOString()} prewarm longtail public failed sample ${failedKeys.slice(0, 8).map((key) => `${key} => ${failedReasons.get(key) || 'unknown'}`).join(' | ')}`)
    }
  })().catch((err) => {
    console.log(`${new Date().toISOString()} prewarm longtail public error ${(err && err.message) || err}`)
  }).finally(() => {
    if (longTailPrewarmPromise === p) longTailPrewarmPromise = null
  })
  longTailPrewarmPromise = p
  return p
}
// 外语长尾落盘预铺独立运行：不等重型启动预热（它可能被真实访客空闲闸拉长数分钟），
// 只用 2 路并发与全局预热闸共享额度，访客请求始终优先；每个键落盘后 6 小时内不重复回源。
function prewarmLongTailDiskPages(opts = {}) {
  if (!(LOGIN_CACHE_TTL_MS > 0) || !(PUBLIC_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (longTailDiskPrewarmPromise) return longTailDiskPrewarmPromise
  const now = Date.now()
  if (!opts.force && now - lastLongTailDiskPrewarmAt < LONG_TAIL_PREWARM_INTERVAL_MS) return Promise.resolve()
  lastLongTailDiskPrewarmAt = now
  const epoch = prewarmEpoch
  const p = (async () => {
    let routes = []
    try { routes = await discoverFullPublicContentRoutes() } catch {}
    routes = orderLongTailContentRoutes(routes)
    if (!routes.length || epoch !== prewarmEpoch) return
    syncDiskHtmlCacheKnownRevision()
    const now = Date.now()
    const tasks = []
    // 按语言桶优先度做外层循环：先把英文/日文/韩文/繁中默认桶的整站长尾全铺完，再补其它组合。
    // 旧实现按路由外层循环，每条故事只完成 8 个变体后前进，抽样检查时大部分语言桶仍整片空白。
    for (const [locale, lang] of DISK_LONGTAIL_VARIANTS) {
      for (const route of routes) {
        // 故事/文章详情页由内容 ID 模板现场克隆覆盖全量，不再落盘数万份副本。
        if (isContentTemplateRoutePath(route)) continue
        const key = `${PUBLIC_PAGE_CACHE_PREFIX}${route}|${locale}|auto|${lang}|${PREWARM_HOST_TAG}|`
        // 已在内存且新鲜的热门页变体由内存直接服务，跳过落盘，把预热时间留给真正冷门的外语长尾。
        const mem = loginCache.get(key)
        if (mem && mem.expiresAt > now) continue
        const knownAt = diskHtmlCacheKnown.get(key) || 0
        if (knownAt && Date.now() - knownAt < DISK_HTML_CACHE_REFRESH_MS) continue
        tasks.push(key)
      }
    }
    if (!tasks.length) return
    const startedAt = Date.now()
    const workerCount = Math.max(1, Number(process.env.IHUI_LOCAL_EDGE_DISK_PREWARM_WORKERS || 4) || 4)
    let cursor = 0
    let ok = 0
    let done = 0
    let fail = 0
    let skipped = 0
    let nextProgressAt = 500
    const failedReasons = new Map()
    const worker = async () => {
      while (cursor < tasks.length && epoch === prewarmEpoch) {
        const key = tasks[cursor++]
        const savedAt = diskHtmlCacheKnown.get(key) || await diskHtmlCacheEntrySavedAt(key)
        if (savedAt) {
          diskHtmlCacheKnown.set(key, savedAt)
          if (Date.now() - savedAt < DISK_HTML_CACHE_REFRESH_MS) { skipped++; done++; continue }
        }
        try {
          const result = await runPrewarmPageJob(() => refreshLogin(key, prewarmHeadersForKey(key), { lowPriority: true, deriveCurrency: false, diskOnly: true }), epoch)
          if (result && result.entry) {
            ok++
          } else {
            fail++
            failedReasons.set(key, result ? `upstream-status=${result.status || 0} cacheable=${Boolean(result.cacheable)}` : 'epoch-changed-or-null')
          }
        } catch (err) {
          fail++
          failedReasons.set(key, (err && err.message) || 'error')
        }
        done++
        if (ok >= nextProgressAt) {
          nextProgressAt = ok + 500
          const rate = (ok / Math.max(1, Date.now() - startedAt) * 1000).toFixed(2)
          console.log(`${new Date().toISOString()} prewarm longtail disk progress ${ok} ok cursor=${cursor}/${tasks.length} fail=${fail} skipped=${skipped} ${rate}/s ${Date.now() - startedAt}ms`)
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(workerCount, tasks.length) }, () => worker()))
    if (epoch !== prewarmEpoch) return
    console.log(`${new Date().toISOString()} prewarm longtail disk done ${routes.length} routes disk ${ok}/${tasks.length - skipped} ok fail=${fail} skipped=${skipped} ${Date.now() - startedAt}ms`)
    if (fail) {
      console.log(`${new Date().toISOString()} prewarm longtail disk failed sample ${[...failedReasons.entries()].slice(0, 8).map(([key, reason]) => `${key} => ${reason}`).join(' | ')}`)
    }
  })().catch((err) => {
    console.log(`${new Date().toISOString()} prewarm longtail disk error ${(err && err.message) || err}`)
  }).finally(() => {
    if (longTailDiskPrewarmPromise === p) longTailDiskPrewarmPromise = null
  })
  longTailDiskPrewarmPromise = p
  return p
}
// 登录后核心工作页与高频应用页的匿名外壳预热：这些页面不在公开页缓存名单，首次访问（以及边缘重启/蓝绿切流后的首位访客）
// 必须回源 Next SSR，本机实测单页 0.3~1.8 秒；它们的 SSR 结果只依赖 URL/匿名偏好，和公开页一样可共享。
// 名单覆盖清单内全部顶层静态页与高频二级应用页；每 4 分钟并发预热默认中文桶，核心页另补其余 10 个语言/币种桶，
// 避免只有 9 个核心页常驻、其余页面 6 分钟后集体过期重新吃秒级冷回源。
const APP_SHELL_CORE_ROUTES = [
  '/dashboard',
  '/assets',
  '/workspace',
  '/settings',
  '/apps',
  '/knowledge-base',
  '/workflows',
  '/agent-workbench',
  // 登录前后都常被直接打开的高频应用页，也补齐多语言/币种桶。
  '/models/pricing',
  '/search',
  '/image-gen',
  '/stock',
  '/schedule',
  '/app-square',
  '/agent-timeline',
]
const APP_SHELL_PREWARM_ROUTES = Array.from(new Set([
  ...APP_SHELL_CORE_ROUTES,
  // SSO 登录入口首次回源实测 70~375ms，且登录页不读取登录态，预热匿名壳不会影响会话。
  '/sso/login', '/sso/register', '/sso/mobile-auth', '/sso/auth', '/sso/dingtalk', '/sso/wecom', '/sso/redirect',
  // 模型定价页在 PREWARM_TOP_ROUTES 里但不属于公开页缓存，切流后首访实测冷 SSR 176ms；改由应用壳预热铺底。
  '/models/pricing',
  // 全量清单补齐并前置：以下 18 页此前漏在名单外，边缘重启/切流后首位访客冷回源实测 300~535ms。
  '/assets/recharge/fail', '/assets/recharge/success',
  '/community/asks/edit', '/community/circles/post', '/community/plaza/new',
  '/developer/relay/benefits', '/developer/relay/keys', '/developer/relay/usage',
  '/docs/manual/developer-access', '/edu/parent/bind', '/learn/payment/confirm',
  '/member/exam/record', '/member/exam/sign-up',
  '/news/ai-world/create', '/news/articles/edit',
  '/skills/market/earnings', '/skills/market/purchases',
  // 资讯子视图重写别名（Next 内部重写到 /news/ai-news?desk=…）：不在页面清单里但都是真实导航链接，同样前置预热。
  '/news/free-tokens', '/news/weekly', '/news/monthly',
  '/news/subscriptions', '/news/sources', '/news/reset', '/news/agent',
  '/a2a', '/about', '/account-pool', '/activities', '/agent-plan', '/agent-runtime',
  '/agent-timeline', '/agents', '/ai-career', '/ai-generation', '/ai-skills', '/all', '/app-permissions',
  '/app-square', '/artifacts', '/automations', '/available-channels', '/business-card', '/business-license',
  '/capability-market', '/carte', '/channel-status', '/chat', '/checkin', '/cloud-run', '/comments',
  '/community', '/company', '/compare', '/computer-use', '/connectors', '/contact', '/context', '/deep-research',
  '/design', '/developer', '/developers', '/distribution', '/docs', '/drama', '/earnings', '/enterprise',
  '/exam', '/faq', '/favorites', '/feature-center', '/feedback', '/figma-import', '/finance-accounting',
  '/finance-ai', '/following', '/forge', '/free-ai', '/fund-data', '/groups', '/help', '/hooks', '/image-gen',
  '/invitations', '/knowledge-cards', '/knowledge-graph', '/knowledge-rag', '/learn', '/lecturers', '/letters',
  '/live', '/master', '/mcp-projects', '/mcp-store', '/media-tasks', '/memory', '/mobile-dashboard',
  '/models', '/news', '/newsletter', '/notifications', '/onboarding', '/openclaw', '/orchestration', '/orders',
  '/personas', '/plan', '/playground', '/plugins', '/pricing', '/products', '/purchase', '/ranking',
  '/rea-capabilities', '/recruitment', '/refund', '/registry', '/remote', '/remote-terminal', '/repo-wiki',
  '/resources', '/rules', '/sag2', '/schedule', '/search', '/services', '/spec', '/sponsor', '/stock',
  '/subagents', '/subscriptions', '/super-agent', '/support', '/tags', '/team-knowledge', '/team-memory', '/teams',
  '/tools', '/traders', '/use-cases', '/vip', '/web-tools', '/workspace',
  // 高频二级应用页与内容入口：同样先铺默认匿名外壳，避免从菜单/卡片点进去冷等 SSR。
  '/agent-plan/progress', '/agents/my', '/ai-generation/video-tasks', '/assets/bank-cards',
  '/admin/unauthorized', '/business-card/edit', '/certificate/download', '/certificate/verify',
  '/feature-center/agents', '/feature-center/apis', '/feature-center/documents', '/feature-center/sdks',
  '/oauth/authorize', '/oauth/my-authorized', '/oauth/platform',
  '/user/profile', '/user/qr-code', '/user/realname', '/user/sign-up',
  '/chat/history', '/chat/settings', '/chat/templates', '/chat/workbench', '/commission/plan',
  '/context/compression', '/context/mentions', '/context/visualization',
  '/developer/billing', '/developer/capabilities', '/developer/conversations', '/developer/enterprise',
  '/developer/error-codes', '/developer/ide', '/developer/limits', '/developer/logs', '/developer/notifications',
  '/developer/relay', '/developer/sandbox', '/developer/settings', '/developer/team', '/developer/versions',
  '/developer/webhooks', '/distribution/commission', '/distribution/company', '/distribution/orders',
  '/distribution/referrer', '/distribution/team',
  '/edu/attendance', '/edu/parent', '/edu/progress', '/edu/qa', '/edu/schedule', '/edu/shop',
  '/edu-ai/aigc-tools', '/edu-ai/certification', '/edu-ai/courses', '/edu-ai/map', '/edu-ai/marking',
  '/edu-ai/outbound', '/edu-ai/policy', '/edu-ai/tbox', '/edu-ai/video-compose', '/edu-ai/voice',
  '/enterprise/inquiry', '/exam/wrong-questions', '/hr/my-attendance', '/hr/my-expense', '/hr/my-leave',
  '/hr/my-payroll', '/hr/my-perf', '/hr/my-training',
  '/image-gen/gallery', '/image-gen/history', '/image-gen/templates',
  '/knowledge-base/edit', '/knowledge-base/search', '/knowledge-rag/manage', '/learn/buyconfirm',
  '/learn/review', '/learn/topic', '/legal/service-specific-terms', '/legal/supported-regions', '/legal/terms',
  '/legal/usage-policy', '/live/host', '/master/approvals', '/member/addresses', '/member/coupons',
  '/member/history', '/memory/new',
  '/models/channels', '/models/eval', '/models/openclaw', '/models/prompts',
  '/models/trajectory', '/models/usage',
  '/news/blog', '/news/daily', '/news/hot', '/news/leaderboard', '/news/stories', '/news/topics',
  '/plan/new', '/publish/account-pool', '/publish/accounts', '/publish/ai-draft', '/publish/analytics',
  '/publish/calendar', '/publish/history', '/publish/monitor', '/publish/new', '/publish/workspace',
  '/resources/affiliates', '/resources/edit', '/search/history', '/publish/koubo', '/publish/wechat',
  '/settings/account-deletion', '/settings/agent-security', '/settings/api-keys', '/settings/authorizations',
  '/settings/billing', '/settings/connected-accounts', '/settings/data-export', '/settings/data-rights',
  '/settings/devices', '/settings/gateway', '/settings/icp-record', '/settings/import', '/settings/llm',
  '/settings/login-security', '/settings/model-record', '/settings/notifications', '/settings/preferences',
  '/settings/privacy', '/settings/security-log', '/settings/tenant-apps',
  '/spec/generate', '/spec/templates', '/subagents/detail', '/subagents/dispatch',
  '/subagents/topology', '/workspace/permissions',
  // 2026-12-24：匿名 200、匿名/登录态 HTML 一致但未进 JS 合并包清单的静态外壳页（/edu 曾 0.37s 冷回源）。
  '/edu', '/hr', '/member', '/publish',
]))
const APP_SHELL_PREWARM_INTERVAL_MS = Number(process.env.IHUI_LOCAL_EDGE_APP_SHELL_PREWARM_MS || 240000)
// 应用壳预热的语言/币种桶：备色暂存与重启预热共用同一张表，避免两处桶口径漂移导致首访 MISS。
const APP_SHELL_PREWARM_BUCKETS = [
  { cookie: '', lang: 'zh-CN,zh;q=0.9' }, // 中文默认（auto→CNY）
  { cookie: '', lang: 'en-US,en;q=0.9' }, // 无 locale Cookie 但浏览器英文头（壳仍中文、默认 USD）
  { cookie: 'ihui-display-currency=CNY', lang: 'zh-CN,zh;q=0.9' }, // 中文显式选过 CNY
  { cookie: 'ihui-display-currency=USD', lang: 'zh-CN,zh;q=0.9' }, // 中文显式选过 USD
  { cookie: 'locale=en', lang: 'en-US,en;q=0.9' }, // 英文界面 + 英文浏览器头
  { cookie: 'locale=en', lang: 'zh-CN,zh;q=0.9' }, // 英文界面 + 中文浏览器头
  { cookie: 'locale=en; ihui-display-currency=USD', lang: 'en-US,en;q=0.9' }, // 英文显式 USD
  { cookie: 'locale=en; ihui-display-currency=CNY', lang: 'en-US,en;q=0.9' }, // 英文显式 CNY
  { cookie: 'locale=ja', lang: 'ja-JP,ja;q=0.9' }, // 日文界面
  { cookie: 'locale=ko', lang: 'ko-KR,ko;q=0.9' }, // 韩文界面
  { cookie: 'locale=zh-TW', lang: 'zh-TW,zh;q=0.9' }, // 繁体中文界面
]
let appShellPrewarmPromise = null
let appShellPrewarmSignature = ''
let lastAppShellPrewarmAt = 0
let appShellCorePrimePromise = null
let appShellCorePrimeSignature = ''
function requestInternalAppShellPrewarm(route, bucket) {
  return new Promise((resolve) => {
    const headers = {
      host: HOST,
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': bucket.lang,
      'accept-encoding': 'br',
      'user-agent': 'ihui-edge-prewarm/1',
      'x-ihui-edge-prewarm': '1',
    }
    if (bucket.auth) {
      const token = authShellPrewarmToken()
      if (!token) { resolve(null); return }
      headers.cookie = `auth_token=${token}`
    } else if (bucket.cookie) headers.cookie = bucket.cookie
    const req = http.request(
      { host: '127.0.0.1', port: INTERNAL_HTTP_PORT, method: 'GET', path: route, headers, timeout: 20000 },
      (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode || 0 })); res.on('error', () => resolve(null)) },
    )
    req.on('timeout', () => req.destroy())
    req.on('error', () => resolve(null))
    req.end()
  })
}
function dynamicShellFreshEnough(route, bucket, now = Date.now()) {
  const buildKey = activeWebBuildSignature
    ? (webBuildRevision(activeWebBuildSignature) || activeWebBuildSignature)
    : String(jsBundleManifest?.builtAt || jsBundleManifest?.head || '')
  if (!buildKey) return false
  let key = `${buildKey}\n${dynamicStagedDescriptor(HOST, route, bucket.lang, bucket.cookie || '')}`
  if (bucket && bucket.auth) key += `\nAUTH:${authShellPrincipalKey(1)}`
  const entry = dynamicHtmlCache.get(key)
  if (!entry || !Number.isFinite(entry.expiresAt)) return false
  return entry.expiresAt > now + Math.max(1000, Math.floor(DYNAMIC_HTML_CACHE_TTL_MS * 0.25))
}
// 登录后管理/教务外壳（226 条）默认中文桶预热：只在验签通过的缓存桶里铺底，
// 边缘重启/切流/清单热加载后第一位管理员打开任意后台页不再吃逐请求 SSR 与并发排队。
let authShellPrewarmPromise = null
let authShellPrewarmSignature = ''
let lastAuthShellPrewarmAt = 0
function prewarmAuthShells() {
  if (!(DYNAMIC_HTML_CACHE_TTL_MS > 0) || !(INTERNAL_HTTP_PORT > 0)) return Promise.resolve()
  if (authShellPrewarmPromise) return authShellPrewarmPromise
  const manifest = activeJsBundleManifest()
  if (!manifest || !manifest.routes) return Promise.resolve()
  const sig = `${activeWebBuildSignature}|${String(manifest.builtAt || manifest.build || '')}`
  const now = Date.now()
  if (authShellPrewarmSignature === sig && now - lastAuthShellPrewarmAt < 60000) return Promise.resolve()
  const routes = Object.keys(manifest.routes).filter((route) => {
    if (!isAuthShellPathname(route)) return false
    const item = manifest.routes[route]
    return Boolean(item && item.head && item.tail)
  })
  if (!routes.length || !authShellJwtSecret()) return Promise.resolve()
  authShellPrewarmSignature = sig
  lastAuthShellPrewarmAt = now
  const bucket = { auth: true, cookie: '', lang: 'zh-CN,zh;q=0.9' }
  const epoch = prewarmEpoch
  const startedAt = Date.now()
  let cursor = 0
  let skipped = 0
  let fail = 0
  const worker = async () => {
    while (cursor < routes.length && epoch === prewarmEpoch) {
      const route = routes[cursor++]
      if (dynamicShellFreshEnough(route, bucket)) { skipped += 1; continue }
      const result = await runPrewarmPageJob(() => requestInternalAppShellPrewarm(route, bucket), epoch).catch(() => null)
      if (!result || result.status !== 200) fail += 1
      if (epoch !== prewarmEpoch) break
    }
  }
  const p = Promise.all(Array.from({ length: 4 }, worker)).then(() => {
    if (epoch === prewarmEpoch) {
      console.log(`${new Date().toISOString()} prewarm auth shells done ${routes.length - skipped - fail}/${routes.length} ok skipped=${skipped} fail=${fail} ${Date.now() - startedAt}ms`)
    }
  }).catch(() => {}).finally(() => {
    if (authShellPrewarmPromise === p) authShellPrewarmPromise = null
  })
  authShellPrewarmPromise = p
  return p
}
// 边缘重启后应用壳全量预热排在公开页长队列后面（约 60 秒）；先把登录后最常去的核心工作页铺进缓存，
// 避免重启后第一分钟内访客打开 /dashboard 等页面还要现场 SSR。
function prewarmAppShellCoreFirst() {
  if (!(DYNAMIC_HTML_CACHE_TTL_MS > 0) || !(INTERNAL_HTTP_PORT > 0)) return Promise.resolve()
  if (appShellCorePrimePromise) return appShellCorePrimePromise
  if (appShellCorePrimeSignature === activeWebBuildSignature) return Promise.resolve()
  appShellCorePrimeSignature = activeWebBuildSignature
  const routes = APP_SHELL_CORE_ROUTES.filter((route) => {
    if (route === '/' || route === '/login' || route === '/chat') return false
    if (publicPageRouteForUrl(route) || publicDynamicCachePath(route)) return false
    if (jsBundleManifest && !resolveBundleRouteKey(route)) return false
    return true
  })
  const bucket = { cookie: '', lang: 'zh-CN,zh;q=0.9' }
  const startedAt = Date.now()
  const epoch = prewarmEpoch
  let cursor = 0
  const worker = async () => {
    while (cursor < routes.length && epoch === prewarmEpoch) {
      const route = routes[cursor++]
      if (dynamicShellFreshEnough(route, bucket)) continue
      await runPrewarmPageJob(() => requestInternalAppShellPrewarm(route, bucket), epoch).catch(() => {})
      if (epoch !== prewarmEpoch) break
    }
  }
  const p = Promise.all(Array.from({ length: 4 }, worker)).then(() => {
    if (epoch === prewarmEpoch) {
      console.log(`${new Date().toISOString()} prewarm app shell core done ${routes.length} routes ${Date.now() - startedAt}ms`)
    }
  }).catch(() => {}).finally(() => {
    if (appShellCorePrimePromise === p) appShellCorePrimePromise = null
  })
  appShellCorePrimePromise = p
  return p
}
function prewarmAppShells() {
  if (!(DYNAMIC_HTML_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (appShellPrewarmPromise) return appShellPrewarmPromise
  if (!(INTERNAL_HTTP_PORT > 0)) return Promise.resolve()
  const now = Date.now()
  if (
    appShellPrewarmSignature === activeWebBuildSignature &&
    now - lastAppShellPrewarmAt < APP_SHELL_PREWARM_INTERVAL_MS
  ) return Promise.resolve()
  appShellPrewarmSignature = activeWebBuildSignature
  lastAppShellPrewarmAt = now
  const buckets = APP_SHELL_PREWARM_BUCKETS
  const coreSet = new Set(APP_SHELL_CORE_ROUTES)
  const routes = APP_SHELL_PREWARM_ROUTES.filter((route) => {
    if (route === '/' || route === '/login' || route === '/chat') return false
    if (publicPageRouteForUrl(route) || publicDynamicCachePath(route)) return false
    if (jsBundleManifest && !resolveBundleRouteKey(route) && !APP_SHELL_UNBUNDLED_ROUTES.has(route)) return false
    return true
  })
  const queue = []
  // 第一优先：所有页面先铺默认中文桶，保证任何顶层/二级应用页首访立刻有壳。
  for (const route of routes) queue.push({ route, bucket: buckets[0] })
  // 第二优先：核心工作页补齐其余语言/币种桶，覆盖登录后常见偏好。
  for (const route of routes) {
    if (!coreSet.has(route)) continue
    for (let i = 1; i < buckets.length; i++) queue.push({ route, bucket: buckets[i] })
  }
  // 全部路由补齐其余语言/币种桶，避免并发外语访客落到未预热的二级应用页时集体冷回源到秒级。
  for (const route of routes) {
    if (coreSet.has(route)) continue
    for (let i = 1; i < buckets.length; i++) queue.push({ route, bucket: buckets[i] })
  }
  // 应用外壳缓存上限8000条，全量 241 路由 × 11 语言/币种桶约2651条都在容量内；
  // 旧代码误按公开动态页上限800裁剪成720条队列，后1900多条外壳永远轮不到定时刷新，
  // 1小时后新鲜期一过先变 STALE，再半小时陈旧窗口结束后真实访客就吃秒级冷回源。
  const appShellWarmQueueMax = Math.max(1, DYNAMIC_HTML_CACHE_MAX_ENTRIES - 80)
  if (queue.length > appShellWarmQueueMax) queue.length = appShellWarmQueueMax
  const startedAt = Date.now()
  const epoch = prewarmEpoch
  let cursor = 0
  let skipped = 0
  const worker = async () => {
    while (cursor < queue.length && epoch === prewarmEpoch) {
      // 部署等待备色全量预热期间让路：活跃色公开页已铺满，登录后应用壳预热暂停，
      // 把边缘 CPU 和上游单核留给备色，避免切流前长时间把活跃请求拖出秒级尾延迟。
      if (inactiveTargetWarmPromise) {
        await new Promise((r) => setTimeout(r, 200))
        continue
      }
      const item = queue[cursor++]
      if (dynamicShellFreshEnough(item.route, item.bucket)) { skipped += 1; continue }
      await runPrewarmPageJob(() => requestInternalAppShellPrewarm(item.route, item.bucket), epoch)
      if (epoch !== prewarmEpoch) break
    }
  }
  const p = (async () => {
    await Promise.all(Array.from({ length: 4 }, worker))
    if (epoch !== prewarmEpoch) {
      console.log(`${new Date().toISOString()} prewarm app shells superseded epoch ${epoch}->${prewarmEpoch} after ${cursor}/${queue.length} requests`)
      return
    }
    console.log(`${new Date().toISOString()} prewarm app shells done ${queue.length - skipped}/${queue.length} requests (${skipped} fresh skipped) ${routes.length} routes ${Date.now() - startedAt}ms`)
  })().catch(() => {}).finally(() => {
    if (appShellPrewarmPromise === p) appShellPrewarmPromise = null
  })
  appShellPrewarmPromise = p
  return p
}
// 切页补词接口 `/i18n-messages?locale=&path=` 与缺键补丁 `?ns=` 的内容只随语言/路由/命名空间变化，
// 与登录态无关；在边缘缓存成 br/gzip 变体后，公开页之间切页、弹窗缺词自愈都不再每次回源 Next。
const I18N_CACHE_TTL_MS = 600000
const I18N_CACHE_STALE_MS = 86400000
const I18N_CACHE_MAX_ENTRIES = 360
const i18nCache = new Map()
const i18nInflight = new Map()

function i18nCacheUrl(req) {
  if (req.method !== 'GET') return null
  if (req.headers.authorization || req.headers.rsc ||
      req.headers['next-router-state-tree'] || req.headers['next-router-prefetch'] ||
      req.headers.purpose) return null
  const url = String(req.url || '')
  if (!url.startsWith('/i18n-messages?') || url.length > 4096) return null
  return url
}

function requestI18nEntry(url) {
  return new Promise((resolve, reject) => {
    const headers = {
      host: HOST,
      accept: 'application/json',
      'accept-encoding': 'identity',
      'accept-language': 'zh-CN,zh;q=0.9',
      'user-agent': 'ihui-edge-i18n/1',
      'x-forwarded-host': HOST,
      'x-forwarded-proto': 'https',
      'x-real-ip': '127.0.0.1',
      'x-forwarded-for': '127.0.0.1',
    }
    if (HOST === 'www.aizhs.top') headers['x-ihui-local-edge'] = '1'
    const upstream = http.request(
      { host: UPSTREAM_HOST, port: UPSTREAM_PORT, method: 'GET', path: url, headers, timeout: 30000 },
      (up) => {
        const chunks = []
        let total = 0
        let overflow = false
        up.on('data', (chunk) => {
          total += chunk.length
          if (!overflow && total <= 512 * 1024) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
        up.on('error', reject)
        up.on('end', () => {
          const resHeaders = responseHeaders(up)
          const raw = overflow ? null : Buffer.concat(chunks)
          const cacheable = Boolean(
            raw && up.statusCode === 200 && !up.headers['set-cookie'] &&
            !up.headers['content-encoding'] && /^application\/json/i.test(String(up.headers['content-type'] || '')),
          )
          if (!cacheable) {
            resolve({ cacheable: false, status: up.statusCode || 502, headers: resHeaders, raw })
            return
          }
          for (const hop of HOP_BY_HOP) delete resHeaders[hop]
          delete resHeaders['date']
          delete resHeaders['etag']
          delete resHeaders['content-length']
          resHeaders['cache-control'] = 'public, max-age=300, stale-while-revalidate=3600'
          resolve({ cacheable: true, entry: { status: 200, headers: resHeaders, raw, variants: new Map() } })
        })
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('i18n upstream timeout')))
    upstream.on('error', reject)
    upstream.end()
  })
}

async function storeI18nEntry(key, entry) {
  const now = Date.now()
  entry.expiresAt = now + I18N_CACHE_TTL_MS
  entry.staleUntil = entry.expiresAt + I18N_CACHE_STALE_MS
  entry.variants = new Map()
  const makeVariant = (enc, body) => {
    const headers = enc ? compressionHeaders(entry.headers, enc) : { ...entry.headers }
    for (const hop of HOP_BY_HOP) delete headers[hop]
    delete headers['content-length']
    delete headers['etag']
    delete headers['date']
    headers['content-length'] = String(body.length)
    return { headers, body }
  }
  entry.variants.set('identity', makeVariant(null, entry.raw))
  try {
    const [br, gzip] = await Promise.all([
      compressBuffer(entry.raw, 'br', 11),
      compressBuffer(entry.raw, 'gzip', 6),
    ])
    entry.variants.set('br', makeVariant('br', br))
    entry.variants.set('gzip', makeVariant('gzip', gzip))
  } catch {
    for (const enc of ['br', 'gzip']) buildLoginVariant({ headers: { 'accept-encoding': enc } }, entry)
  }
  i18nCache.delete(key)
  i18nCache.set(key, entry)
  while (i18nCache.size > I18N_CACHE_MAX_ENTRIES) i18nCache.delete(i18nCache.keys().next().value)
}

function refreshI18n(key) {
  const existing = i18nInflight.get(key)
  if (existing) return existing
  const promise = requestI18nEntry(key)
    .then(async (result) => {
      if (result.cacheable) await storeI18nEntry(key, result.entry)
      return result
    })
    .finally(() => {
      if (i18nInflight.get(key) === promise) i18nInflight.delete(key)
    })
  i18nInflight.set(key, promise)
  return promise
}

function sendI18nEntry(req, res, entry, cacheState, started) {
  const variant = buildLoginVariant(req, entry)
  res.writeHead(entry.status, applyAltSvc({ ...variant.headers, 'x-ihui-edge-cache': cacheState }))
  res.end(variant.body)
  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms i18n-${cacheState}`)
  }
}

function serveI18n(req, res, key, started) {
  const now = Date.now()
  const hit = i18nCache.get(key)
  if (hit && hit.expiresAt > now) {
    i18nCache.delete(key)
    i18nCache.set(key, hit)
    sendI18nEntry(req, res, hit, 'HIT', started)
    return
  }
  if (hit && hit.staleUntil > now) {
    i18nCache.delete(key)
    i18nCache.set(key, hit)
    sendI18nEntry(req, res, hit, 'STALE', started)
    refreshI18n(key).catch(() => {})
    return
  }
  refreshI18n(key).then((result) => {
    if (result.cacheable) {
      sendI18nEntry(req, res, result.entry, 'MISS', started)
      return
    }
    if (!result.raw) {
      sendBadGateway(res, new Error('i18n response too large'))
      return
    }
    const headers = { ...result.headers }
    for (const hop of HOP_BY_HOP) delete headers[hop]
    delete headers['etag']
    delete headers['content-encoding']
    headers['content-length'] = String(result.raw.length)
    applyAltSvc(headers)
    res.writeHead(result.status, headers)
    res.end(result.raw)
  }).catch((err) => sendBadGateway(res, err))
}

let i18nPrewarmPromise = null
function prewarmI18n() {
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (i18nPrewarmPromise) return i18nPrewarmPromise
  const paths = ['/', '/login']
  for (const route of PUBLIC_PAGE_ROUTES.values()) paths.push(route.split('?')[0])
  const keys = [...new Set(paths)].map((p) => `/i18n-messages?locale=zh-CN&path=${encodeURIComponent(p)}`)
  const run = async () => {
    let cursor = 0
    const worker = async () => {
      while (cursor < keys.length) {
        const key = keys[cursor++]
        await waitForVisitorIdleWindow()
        try {
          const existing = i18nCache.get(key)
          if (existing && existing.expiresAt > Date.now() + 60000) continue
          await refreshI18n(key)
        } catch {}
      }
    }
    await Promise.all([worker(), worker()])
  }
  i18nPrewarmPromise = run().finally(() => { i18nPrewarmPromise = null })
  return i18nPrewarmPromise
}

function staticCacheKey(req) {
  if (req.method !== 'GET' || req.headers.range) return null
  const url = String(req.url || '')
  return STATIC_PATH_RE.test(url) ? url : null
}

function putStaticEntry(key, entry) {
  const old = staticCache.get(key)
  if (old) {
    staticCacheBytes -= old.raw.length
    staticCache.delete(key)
  }
  staticCache.set(key, entry)
  staticCacheBytes += entry.raw.length
  while (staticCache.size > STATIC_MAX_ENTRIES || staticCacheBytes > STATIC_MAX_CACHE_BYTES) {
    const oldestKey = staticCache.keys().next().value
    const oldest = staticCache.get(oldestKey)
    staticCache.delete(oldestKey)
    if (oldest) staticCacheBytes -= oldest.raw.length
  }
}

function staticVariant(entry, enc, quality) {
  const variantKey = enc || 'identity'
  const ready = entry.variants.get(variantKey)
  if (ready) return Promise.resolve(ready)
  const pending = entry.variantInflight.get(variantKey)
  if (pending) return pending
  const promise = (async () => {
    let headers = { ...entry.headers }
    let body = entry.raw
    if (enc) {
      body = await compressBuffer(entry.raw, enc, quality)
      headers = compressionHeaders(headers, enc)
    }
    for (const hop of HOP_BY_HOP) delete headers[hop]
    delete headers['content-length']
    delete headers['etag']
    delete headers['date']
    headers['content-length'] = String(body.length)
    const variant = { headers, body }
    entry.variants.set(variantKey, variant)
    entry.variantInflight.delete(variantKey)
    return variant
  })().catch((err) => {
    entry.variantInflight.delete(variantKey)
    throw err
  })
  entry.variantInflight.set(variantKey, promise)
  return promise
}

const LOCAL_PUBLIC_ROOT = resolve(HERE, '..', '..', 'apps', 'web', 'public')
const LOCAL_PUBLIC_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
}

// 首页/登录页引用的位图在构建期离线转成更小的 AVIF/WebP，放在边缘自己的 img-opt 目录，
// 按浏览器 Accept 协商返回；不改生产 public，也不用重启 Next。
const IMG_OPT_ROOT = resolve(HERE, 'public-edge', 'img-opt')
let imgOptIndex = null
try {
  const parsed = JSON.parse(readFileSync(resolve(IMG_OPT_ROOT, 'manifest.json'), 'utf8'))
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) imgOptIndex = parsed
} catch {}
const imgOptCache = new Map()
// 优化图片缓存按条数设上限，避免不同宽度/格式的图片变体无限常驻；切流时也会清空重建。
const IMG_OPT_CACHE_MAX_ENTRIES = 1024
function pruneImgOptCache() {
  while (imgOptCache.size > IMG_OPT_CACHE_MAX_ENTRIES) {
    const oldest = imgOptCache.keys().next().value
    if (oldest === undefined) break
    imgOptCache.delete(oldest)
  }
}
const imgOptFileCache = new Map()

function imgOptFile(item, format) {
  const key = `${format}:${item[format]}`
  const cached = imgOptFileCache.get(key)
  if (cached) return cached
  const file = resolve(IMG_OPT_ROOT, String(item[format]))
  if (!file.startsWith(IMG_OPT_ROOT + sep)) return null
  const st = statSync(file)
  if (!st.isFile() || st.size > STATIC_MAX_ENTRY_BYTES) return null
  const info = { file, size: st.size, mtime: st.mtime.toUTCString() }
  imgOptFileCache.set(key, info)
  return info
}

function pickImgOpt(req, url) {
  if (!imgOptIndex) return null
  const [rawPath, query = ''] = String(url || '').split('?')
  const pathname = rawPath
  const baseItem = imgOptIndex[pathname]
  if (!baseItem || typeof baseItem !== 'object') return null
  const wantedWidth = /(?:^|&)w=(\d+)/.exec(query)?.[1] || ''
  const item = wantedWidth && baseItem.sizes && baseItem.sizes[wantedWidth]
    ? { ...baseItem, ...baseItem.sizes[wantedWidth] }
    : baseItem
  const accept = String(req.headers.accept || '').toLowerCase()
  const candidates = []
  if (item.avif && accept.includes('image/avif')) candidates.push('avif')
  if (item.webp && accept.includes('image/webp')) candidates.push('webp')
  if (!candidates.length) return null
  let format = candidates[0]
  if (candidates.length === 2) {
    try {
      const avif = imgOptFile(item, 'avif')
      const webp = imgOptFile(item, 'webp')
      if (avif && webp && webp.size < avif.size) format = 'webp'
    } catch {}
  }
  const cacheKey = `${format}:${pathname}:${item === baseItem ? '' : wantedWidth}`
  const cached = imgOptCache.get(cacheKey)
  if (cached) return cached
  try {
    const info = imgOptFile(item, format)
    if (!info) return null
    const raw = readFileSync(info.file)
    const headers = optimizeStaticHeaders(url, {
      'content-type': format === 'avif' ? 'image/avif' : 'image/webp',
      'content-length': String(raw.length),
      'cache-control': 'public, max-age=86400',
      'last-modified': info.mtime,
      vary: 'Accept',
      'x-ihui-img-opt': format,
    })
    const entry = { status: 200, headers, raw }
    imgOptCache.set(cacheKey, entry)
    pruneImgOptCache()
    return entry
  } catch {
    return null
  }
}

/**
 * 兜底：生产 Next 只在启动时扫描一次 public 文件清单，启动后补进来的运营外挂资产（如小方图片）
 * 会一直 404，且 404 页面是 1.4MB 未压缩 HTML（首页还把它当高优先级图片预加载）。
 * 上游 404 时直接从同一份 public 目录读盘返回并写入静态缓存。
 */
function optimizeStaticHeaders(url, headers) {
  for (const key of [
    'content-security-policy', 'strict-transport-security', 'x-frame-options',
    'referrer-policy', 'permissions-policy',
  ]) delete headers[key]
  if (/^\/fonts\//.test(url)) {
    headers['cache-control'] = 'public, max-age=604800, stale-while-revalidate=604800'
    headers['access-control-allow-origin'] = '*'
    headers['cross-origin-resource-policy'] = 'cross-origin'
    headers['x-content-type-options'] = 'nosniff'
  } else if (url === '/manifest.webmanifest' || url === '/manifest.json') {
    headers['cache-control'] = 'public, max-age=86400, stale-while-revalidate=604800'
  } else if (/^\/(?:images|brands|footer)\//.test(url)) {
    headers['cache-control'] = /[?&]v=/.test(url)
      ? 'public, max-age=2592000, immutable'
      : 'public, max-age=86400, stale-while-revalidate=604800'
  }
  return headers
}

function localPublicEntry(url) {
  try {
    const pathname = decodeURIComponent(String(url || '').split('?')[0])
    if (!pathname.startsWith('/') || pathname.includes('\0')) return null
    const filePath = resolve(LOCAL_PUBLIC_ROOT, `.${pathname}`)
    if (!filePath.startsWith(LOCAL_PUBLIC_ROOT + sep)) return null
    const type = LOCAL_PUBLIC_MIME[extname(filePath).toLowerCase()]
    if (!type) return null
    const st = statSync(filePath)
    if (!st.isFile() || st.size > STATIC_MAX_ENTRY_BYTES) return null
    const raw = readFileSync(filePath)
    const entry = {
      status: 200,
      headers: optimizeStaticHeaders(url, {
        'content-type': type,
        'cache-control': 'public, max-age=3600',
        'last-modified': st.mtime.toUTCString(),
      }),
      raw,
      variants: new Map(),
      variantInflight: new Map(),
      compressible: false,
      quality: 0,
    }
    // 同目录下有更小的 avif / webp 时按 Accept 协商（小方 512px 主视觉 311KB → avif 36KB / webp 54KB）。
    if (type === 'image/png' && raw.length > 64 * 1024) {
      const base = filePath.slice(0, filePath.length - extname(filePath).length)
      const negotiated = {}
      for (const [format, ext, mime] of [
        ['avif', '.avif', 'image/avif'],
        ['webp', '.webp', 'image/webp'],
      ]) {
        try {
          const optPath = base + ext
          const optStat = statSync(optPath)
          if (!optStat.isFile() || optStat.size >= raw.length) continue
          negotiated[format] = { raw: readFileSync(optPath), type: mime }
        } catch {}
      }
      if (Object.keys(negotiated).length) {
        entry.negotiated = negotiated
        entry.headers.vary = 'Accept'
      }
    }
    return entry
  } catch {
    return null
  }
}

function requestStaticEntry(url, headers, quality) {
  return new Promise((resolve, reject) => {
    const upstream = http.request(
      { host: UPSTREAM_HOST, port: UPSTREAM_PORT, method: 'GET', path: url, headers, timeout: 120000 },
      (up) => {
        const chunks = []
        let total = 0
        let overflow = false
        up.on('data', (chunk) => {
          total += chunk.length
          if (!overflow && total <= STATIC_MAX_ENTRY_BYTES) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
        up.on('error', reject)
        up.on('end', () => {
          const resHeaders = responseHeaders(up)
          let raw = overflow ? null : Buffer.concat(chunks)
          if (!raw || up.statusCode !== 200 || up.headers['set-cookie'] || up.headers['content-encoding']) {
            resolve({ cacheable: false, status: up.statusCode || 502, headers: resHeaders, raw })
            return
          }
          raw = appendPublicFontCss(raw, resHeaders['content-type'], url)
          for (const hop of HOP_BY_HOP) delete resHeaders[hop]
          delete resHeaders['date']
          delete resHeaders['etag']
          delete resHeaders['content-length']
          optimizeStaticHeaders(url, resHeaders)
          const entry = {
            status: up.statusCode,
            headers: resHeaders,
            raw,
            variants: new Map(),
            variantInflight: new Map(),
            compressible: COMPRESSIBLE_TYPE.test(String(resHeaders['content-type'] || '')),
            quality,
          }
          resolve({ cacheable: true, entry })
        })
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
    upstream.on('error', reject)
    upstream.end()
  })
}

// R55：Next 哈希静态资源直读活跃构建目录（apps/web/.next-<color>/static），
// 不再经 8801 + Next 回源；当前色缺文件（切流瞬间旧页面还引用上一构建分片）自动回落另一色目录。
// 冷分片用 Brotli q5 现压（152KB 分片 4ms，q11 要 211ms），核心入口仍走构建期 q11 合并包。
const LOCAL_NEXT_MIME = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
}
const STATIC_DISK_QUALITY = Number(process.env.IHUI_LOCAL_EDGE_STATIC_DISK_QUALITY || 5)

async function localNextStaticEntry(url) {
  let pathname = String(url || '').split('?')[0]
  if (!pathname.startsWith('/_next/static/')) return null
  try { pathname = decodeURIComponent(pathname) } catch { return null }
  if (pathname.includes('\0') || pathname.includes('\\')) return null
  const rest = pathname.slice('/_next/static/'.length)
  if (!rest || rest.split('/').some((seg) => !seg || seg === '.' || seg === '..')) return null
  const type = LOCAL_NEXT_MIME[extname(rest).toLowerCase()]
  if (!type) return null
  const colors = []
  if (activeWebColor === 'blue' || activeWebColor === 'green') colors.push(activeWebColor)
  for (const c of ['blue', 'green']) if (!colors.includes(c)) colors.push(c)
  for (const color of colors) {
    const root = join(ACTIVE_WEB_DIR, `.next-${color}`, 'static')
    const file = resolve(root, rest)
    if (!file.startsWith(root + sep)) return null
    try {
      const st = await fsp.stat(file)
      if (!st.isFile() || st.size > STATIC_MAX_ENTRY_BYTES) continue
      const raw = await fsp.readFile(file)
      return {
        status: 200,
        headers: {
          'content-type': type,
          'content-length': String(raw.length),
          'cache-control': 'public, max-age=31536000, immutable',
          'x-content-type-options': 'nosniff',
          'last-modified': st.mtime.toUTCString(),
          'access-control-allow-origin': '*',
        },
        raw,
        variants: new Map(),
        variantInflight: new Map(),
        compressible: COMPRESSIBLE_TYPE.test(type),
        quality: STATIC_DISK_QUALITY,
      }
    } catch {}
  }
  return null
}

function loadStaticEntry(url, headers, quality) {
  const existing = staticCache.get(url)
  if (existing) return Promise.resolve({ cacheable: true, entry: existing })
  const pending = staticInflight.get(url)
  if (pending) return pending
  const promise = (async () => {
    const localNext = await localNextStaticEntry(url)
    if (localNext) {
      putStaticEntry(url, localNext)
      return { cacheable: true, entry: localNext }
    }
    const result = await requestStaticEntry(url, headers, quality)
    if (!result.cacheable && result.status === 404) {
      const local = localPublicEntry(url)
      if (local) {
        putStaticEntry(url, local)
        return { cacheable: true, entry: local }
      }
    }
    if (result.cacheable) putStaticEntry(url, result.entry)
    return result
  })().finally(() => {
    if (staticInflight.get(url) === promise) staticInflight.delete(url)
  })
  staticInflight.set(url, promise)
  return promise
}

function sendStaticEntry(req, res, entry, cacheState, started) {
  if (entry.negotiated) {
    const accept = String(req.headers.accept || '').toLowerCase()
    let picked = null
    if (accept.includes('image/avif')) picked = entry.negotiated.avif
    if (!picked && accept.includes('image/webp')) picked = entry.negotiated.webp
    if (picked) {
      const headers = applyAltSvc({
        ...entry.headers,
        'content-type': picked.type,
        'content-length': String(picked.raw.length),
        'x-ihui-edge-cache': cacheState,
      })
      res.writeHead(entry.status, headers)
      res.end(picked.raw)
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms static-${cacheState} ${picked.type}`)
      }
      return
    }
  }
  const enc = entry.compressible ? pickEncoding(req.headers['accept-encoding']) : null
  const quality = entry.quality || 4
  staticVariant(entry, enc, quality)
    .then((variant) => {
      res.writeHead(entry.status, applyAltSvc({ ...variant.headers, 'x-ihui-edge-cache': cacheState }))
      res.end(variant.body)
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms static-${cacheState}${variant.headers['x-ihui-edge-encoding'] ? ` ${variant.headers['x-ihui-edge-encoding']}` : ''}`)
      }
    })
    .catch((err) => sendBadGateway(res, err))
}

// R52：生产蓝绿切流只替换 .next-blue/.next-green，main/apps/web/public/sw.js 是同一份源文件，
// 构建期 stamp-sw-version 只改一次性净面副本，线上 /sw.js 字节并不会随部署变化 ⇒ 老浏览器
// 永远不触发 SW install/activate 清理旧 cache，切流后可能拿旧页面/旧分片白屏。
// 边缘在出口按当前活跃构建标识重写 SW_BUILD_ID，保证每次切换字节必变且首部禁缓存。
const SW_BUILD_DECL_RE = /(const SW_BUILD_ID = ')([^']*)(')/
function serveServiceWorker(req, res, started) {
  if (req.method !== 'GET') {
    proxyToUpstream(req, res, started)
    return
  }
  const headers = upstreamHeaders(req)
  headers['accept-encoding'] = 'identity'
  delete headers.cookie
  delete headers.authorization
  delete headers['if-none-match']
  delete headers['if-modified-since']
  const upstream = http.request(
    { host: UPSTREAM_HOST, port: UPSTREAM_PORT, method: 'GET', path: '/sw.js', headers, timeout: 30000 },
    (upRes) => {
      const chunks = []
      let size = 0
      upRes.on('data', (chunk) => {
        size += chunk.length
        if (size > 2 * 1024 * 1024) {
          upstream.destroy(new Error('sw.js too large'))
          return
        }
        chunks.push(chunk)
      })
      upRes.on('end', () => {
        if (upRes.statusCode !== 200) {
          const body = Buffer.from('Service Worker unavailable')
          res.writeHead(upRes.statusCode || 502, applyAltSvc({
            'content-type': 'text/plain; charset=utf-8',
            'cache-control': 'no-store',
            'content-length': String(body.length),
          }))
          res.end(body)
          return
        }
        const source = Buffer.concat(chunks).toString('utf8')
        const buildId = (activeWebBuildSignature || 'dev').replace(/[^A-Za-z0-9_-]/g, '-')
        const rewritten = source.replace(SW_BUILD_DECL_RE, `$1${buildId}$3`)
        const body = Buffer.from(rewritten, 'utf8')
        const outHeaders = { ...upRes.headers }
        for (const hop of HOP_BY_HOP) delete outHeaders[hop]
        delete outHeaders.etag
        delete outHeaders['last-modified']
        delete outHeaders['content-encoding']
        delete outHeaders['content-length']
        outHeaders['content-type'] = 'application/javascript; charset=utf-8'
        outHeaders['cache-control'] = 'no-cache, no-store, must-revalidate'
        outHeaders['content-length'] = String(body.length)
        applyAltSvc(outHeaders)
        res.writeHead(200, outHeaders)
        res.end(body)
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} ${req.method} ${req.url} 200 ${Date.now() - started}ms sw build=${buildId} ${body.length}`)
        }
      })
    },
  )
  upstream.on('timeout', () => upstream.destroy(new Error('sw upstream timeout')))
  upstream.on('error', (err) => {
    if (!res.headersSent) sendBadGateway(res, err)
  })
  upstream.end()
}

function serveStatic(req, res, key, started) {
  const opt = pickImgOpt(req, key)
  if (opt) {
    res.writeHead(opt.status, applyAltSvc({ ...opt.headers, 'x-ihui-edge-cache': 'HIT' }))
    res.end(opt.raw)
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${opt.status} ${Date.now() - started}ms static-img-opt ${opt.headers['x-ihui-img-opt']} ${opt.raw.length}`)
    }
    return
  }
  const hit = staticCache.get(key)
  if (hit) {
    sendStaticEntry(req, res, hit, 'HIT', started)
    return
  }
  const headers = upstreamHeaders(req)
  headers['accept-encoding'] = 'identity'
  delete headers.cookie
  delete headers.authorization
  delete headers['if-none-match']
  delete headers['if-modified-since']
  loadStaticEntry(key, headers, STATIC_BROTLI_QUALITY)
    .then((result) => {
      if (result.cacheable) {
        sendStaticEntry(req, res, result.entry, 'MISS', started)
        return
      }
      if (result.status === 404 || result.status === 410) {
        const body = Buffer.from('Not Found')
        res.writeHead(result.status, applyAltSvc({
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'no-store',
          'content-length': String(body.length),
        }))
        res.end(body)
        return
      }
      if (!result.raw) {
        sendBadGateway(res, new Error('static response too large'))
        return
      }
      const headers = { ...result.headers }
      for (const hop of HOP_BY_HOP) delete headers[hop]
      delete headers['etag']
      delete headers['content-encoding']
      headers['content-length'] = String(result.raw.length)
      applyAltSvc(headers)
      res.writeHead(result.status, headers)
      res.end(result.raw)
    })
    .catch((err) => sendBadGateway(res, err))
}

let staticPrewarmPromise = null
function prewarmStatic() {
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (staticPrewarmPromise) return staticPrewarmPromise
  const run = async () => {
    const urls = new Set()
    const seenFamilies = new Set()
    let scanned = 0
    // 快照后分片扫描：每 2 页让出一次事件循环，避免上百页 HTML 一次性正则扫描堵住主线程数百毫秒。
    for (const [key, entry] of [...loginCache.entries()]) {
      if (!entry || !entry.raw) continue
      let family = ''
      if (isHomeCacheKey(key)) family = 'home'
      else if (isLoginCacheKey(key)) family = 'login'
      else {
        const publicEntry = publicPageRouteOfKey(key)
        if (publicEntry) family = `public:${publicEntry.path}`
      }
      if (!family || seenFamilies.has(family)) continue
      seenFamilies.add(family)
      await waitForVisitorIdleWindow()
      if (!Array.isArray(entry.staticUrls)) {
        const html = entry.raw.toString('utf8')
        entry.staticUrls = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)]
          .map((m) => m[1])
          .filter((url) => STATIC_PATH_RE.test(url))
      }
      for (const url of entry.staticUrls) urls.add(url)
      if (++scanned % 2 === 0) await yieldEventLoop()
    }
    if (urls.size === 0) return
    const urlList = [...urls]
    const headers = prewarmHeaders('/login')
    let cursor = 0
    const worker = async () => {
      while (cursor < urlList.length) {
        const url = urlList[cursor++]
        try {
          await waitForVisitorIdleWindow()
          if (staticCache.has(url)) continue
          const result = await loadStaticEntry(url, headers, STATIC_BROTLI_QUALITY)
          if (!result.cacheable) continue
          if (result.entry.compressible) {
            const q = result.entry.quality || STATIC_BROTLI_QUALITY
            await staticVariant(result.entry, 'br', q)
            await staticVariant(result.entry, 'gzip', 6)
          } else {
            await staticVariant(result.entry, null, 0)
          }
        } catch (err) {
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`${new Date().toISOString()} prewarm static failed ${url}: ${err.message}`)
        }
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker))
  }
  staticPrewarmPromise = run().finally(() => { staticPrewarmPromise = null })
  return staticPrewarmPromise
}

// R27：公开 JSON API 边缘微缓存 + Brotli 预压缩。
// 背景：/api/news/articles?pageSize=100 是首页必拉接口，单次 128,366 字节且上游没开压缩、每次都要回源。
// 规则（保守）：只接管 GET /api/* 里「匿名可读」的只读接口；只有上游自己声明 cache-control: public 且带
// s-maxage/max-age 才入缓存（其它接口原样透传，不改语义）。过期后按 stale-while-revalidate 先回旧值再后台刷新；
// 响应按 Accept-Encoding 返回 Brotli（q11）/Gzip 预压缩体，体积降到原来的约 1/6。
const API_CACHE_MAX_RAW_BYTES = 1536 * 1024
const API_CACHE_MAX_ENTRIES = 160
const API_CACHE_MAX_BYTES = 64 * 1024 * 1024
const API_CACHE_MAX_TTL_MS = 3600000
const API_CACHE_SEP = '\u0001'
const apiCache = new Map()
const apiInflight = new Map()
let apiCacheBytes = 0

// R28：根路径公共 JSON 资产（非 /api 前缀）同样纳入微缓存。上游已声明 public + s-maxage + stale-while-revalidate，
// 但只有兜到这层才不会被 Next 重建后的冷缓存拖到 1-3 秒，且顺带拿到 Brotli 预压缩。
const API_CACHE_EXTRA_JSON_RE = /^\/(?:github-stars|downloads)\.json(?:\?|$)/
const FLIGHT_CACHE_MAX_ENTRIES = 6000
// HTML 缓存最长 stale 窗口 30 分钟：比它更老的 flight 包不会再被任何缓存 HTML 引用，才允许淘汰。
const FLIGHT_CACHE_PROTECT_MS = 45 * 60 * 1000
// R45：登录后动态应用页 flight 不进共享缓存，浏览器侧 private immutable 已承担重复访问；
// 边缘最多留 32 份、10 分钟内优先保护，防止大量动态路由把常驻内存撑大。
const FLIGHT_LIVE_CACHE_MAX_ENTRIES = 6000
const FLIGHT_LIVE_CACHE_PROTECT_MS = 10 * 60 * 1000

// R57：只有这些「上游会声明 public 缓存」的公开内容 API 才进公共微缓存通道；
// 其余 /api/*（通知、设置、agent-registry 等私有 GET）直接直连 8802，
// 不再被 servePublicApi 截走绕 8801 整包缓冲（实测可省数百毫秒）。
const PUBLIC_API_CACHE_PREFIXES = [
  '/api/news',
  '/api/ai-feed',
  '/api/ai-world',
  '/api/home/overview',
  '/api/exchange-rates',
  '/api/public/status',
  // 首屏/列表页立即拉的公开只读接口：实测 58~88ms 且漏发 cache-control，逐接口走下方默认 60s 微缓存。
  '/api/ai-pricing',
  '/api/llm/models',
  '/api/home/highlights',
  '/api/feature-center',
]
// 源站 withPublicEdgeCache 因公共 CDN 缓存键不含 Origin 而统一发 private max-age=60（F-289）。
// 本机边缘的缓存键已拼入 Origin 隔离 CORS 回显，因此这里只对已逐条确认「匿名只读、handler 不消费身份」
// 的精确路径放开 private 档；其余 private/no-store 响应仍不缓存。
const PUBLIC_ANONYMOUS_PRIVATE_CACHE_PATHS = new Set([
  '/api/news/feed',
  '/api/news/articles/pinned',
  '/api/models/market',
  '/api/carousels',
  '/api/agents/stats',
  '/api/articles',
  '/api/model-leaderboard',
  '/api/model-leaderboard/insights',
  '/api/configs',
  // 状态页首屏并发拉三个公开只读接口，实测各 46~107ms；模型/事件接口发 private 档，允许按 Origin 匿名缓存 60s。
  '/api/public/status/overview',
  '/api/public/status/models',
  '/api/public/status/incidents',
  // 模型页兜底拉取推荐资讯：公开只读、不消费身份，实测每次 220ms 左右且源站发 private 60s。
  '/api/news/articles/recommended',
])
// 极少数公开只读接口（状态页总览）漏发 cache-control：只对逐条确认过的精确路径补 60s 微缓存，
// 仍保留 200/JSON/无 Set-Cookie/Vary 不含 Cookie 等全部守卫。
const PUBLIC_ANONYMOUS_DEFAULT_API_TTL_MS = new Map([
  ['/api/public/status/overview', 60000],
  // AI 世界/资讯/模型目录/定价/首页动态/功能中心：handler 均为 _request 匿名只读，补齐 60s 微缓存。
  ['/api/ai-world', 60000],
  ['/api/ai-world/news', 60000],
  ['/api/ai-world/news/brief', 60000],
  ['/api/ai-world/news/facets', 60000],
  ['/api/ai-world/apps', 60000],
  // AI 世界榜单/论文/工具/项目/趋势/同步状态：匿名只读，冷查库实测 0.36~1.31 秒，全部 60s 微缓存。
  ['/api/ai-world/rankings', 60000],
  ['/api/ai-world/rankings/leaderboards', 60000],
  ['/api/ai-world/trending', 60000],
  ['/api/ai-world/papers', 60000],
  ['/api/ai-world/projects', 60000],
  ['/api/ai-world/tools', 60000],
  ['/api/ai-world/sync/logs', 60000],
  ['/api/ai-world/authoritative-leaderboard/boards', 60000],
  ['/api/ai-world/authoritative-leaderboard/status', 60000],
  ['/api/ai-pricing', 60000],
  ['/api/llm/models', 60000],
  ['/api/home/highlights', 60000],
  ['/api/feature-center/stats', 60000],
  ['/api/feature-center/documents', 60000],
  ['/api/feature-center/agents', 60000],
  ['/api/feature-center/apis', 60000],
])
function isPublicApiCachePath(pathname) {
  if (PUBLIC_ANONYMOUS_PRIVATE_CACHE_PATHS.has(pathname)) return true
  for (const prefix of PUBLIC_API_CACHE_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) return true
  }
  return false
}

// 公开 API 同样剥离营销追踪参数，避免同一份数据的带参分享链独自占用缓存桶并冷回源。
const API_CACHE_TRACKING_PARAMS = new Set(['fbclid', 'gclid', 'igshid', 'mc_cid', 'mc_eid'])
function canonicalApiCacheUrl(url) {
  if (!url.includes('?')) return url
  try {
    const parsed = new URL(url, 'http://edge.invalid')
    let changed = false
    for (const key of [...parsed.searchParams.keys()]) {
      const lower = key.toLowerCase()
      if (lower.startsWith('utm_') || API_CACHE_TRACKING_PARAMS.has(lower)) {
        parsed.searchParams.delete(key)
        changed = true
      }
    }
    if (!changed) return url
    return parsed.pathname + (parsed.search || '')
  } catch {
    return url
  }
}

function publicApiCacheKey(req) {
  if (req.method !== 'GET' || req.headers.range) return null
  const url = String(req.url || '')
  const isApi = url.startsWith('/api/')
  if ((!isApi && !API_CACHE_EXTRA_JSON_RE.test(url)) || url.length > 1024) return null
  const cacheUrl = canonicalApiCacheUrl(url)
  const pathname = cacheUrl.split('?')[0]
  if (isApi && !isPublicApiCachePath(pathname)) return null
  if (PUBLIC_ANONYMOUS_PRIVATE_CACHE_PATHS.has(pathname) && req.headers.authorization) return null
  // 登录态 / 管理端 / 计费 / AI / 实时推送接口一律不碰
  if (isApi && /^\/api\/(?:auth|admin|user|account|billing|pay|orders|chat|ai|ws)(?:\/|$)/i.test(url)) return null
  // 公开 JSON 接口不读 Accept-Language（实测 7 种语言头返回字节完全一致），
  // 语言头不进缓存键，避免每个浏览器语言写法各占一个缓存桶；Origin 因 CORS 回显必须保留。
  const origin = String(req.headers.origin || '')
  return `${cacheUrl}${API_CACHE_SEP}${origin}`
}

function apiCacheTtlOf(cacheControl, allowPrivate = false) {
  const cc = String(cacheControl || '')
  if (/\bno-store\b/i.test(cc)) return null
  if (/\bprivate\b/i.test(cc)) {
    if (!allowPrivate) return null
  } else if (!/\bpublic\b/i.test(cc)) {
    return null
  }
  const m = /\bs-maxage=(\d+)/i.exec(cc) || /\bmax-age=(\d+)/i.exec(cc)
  if (!m) return null
  const maxTtl = allowPrivate ? Math.min(API_CACHE_MAX_TTL_MS, 60000) : API_CACHE_MAX_TTL_MS
  const ttl = Math.min(Number(m[1]) * 1000, maxTtl)
  if (!(ttl >= 1000)) return null
  const sw = /\bstale-while-revalidate=(\d+)/i.exec(cc)
  const stale = sw ? Math.min(Number(sw[1]) * 1000, maxTtl) : 0
  return { ttl, stale }
}

// 公开 API 冷回源要覆盖 AI 入口的 90s 排队窗口：AI 后端重启时 /api/llm/models 若缓存已过期，
// 旧 30s 超时会在排队请求成功前提前返回 502；95s 留出释放与响应余量，同时低于 Cloudflare 100s 超时。
const PUBLIC_API_UPSTREAM_TIMEOUT_MS = 95000
function requestApiEntry(key, req) {
  return new Promise((resolve, reject) => {
    const [url, origin] = key.split(API_CACHE_SEP)
    let headers
    if (req) {
      headers = upstreamHeaders(req)
      delete headers['if-none-match']
      delete headers['if-modified-since']
      delete headers.range
    } else {
      headers = {
        host: HOST,
        accept: 'application/json',
        'accept-language': 'zh-CN,zh;q=0.9',
        'user-agent': 'ihui-edge-api/1',
        'x-forwarded-host': HOST,
        'x-forwarded-proto': 'https',
        'x-real-ip': '127.0.0.1',
        'x-forwarded-for': '127.0.0.1',
      }
      if (origin) headers.origin = origin
      if (HOST === 'www.aizhs.top') headers['x-ihui-local-edge'] = '1'
    }
    headers['accept-encoding'] = 'identity'
    const upstream = http.request(
      { host: UPSTREAM_HOST, port: upstreamPortFor(url), method: 'GET', path: url, headers, timeout: PUBLIC_API_UPSTREAM_TIMEOUT_MS },
      (up) => {
        const chunks = []
        let total = 0
        let overflow = false
        up.on('data', (chunk) => {
          total += chunk.length
          if (!overflow && total <= API_CACHE_MAX_RAW_BYTES) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
        up.on('error', reject)
        up.on('end', () => {
          const resHeaders = responseHeaders(up)
          const raw = overflow ? null : Buffer.concat(chunks)
          const pathname = url.split('?')[0]
          let ttlInfo = apiCacheTtlOf(
            up.headers['cache-control'],
            PUBLIC_ANONYMOUS_PRIVATE_CACHE_PATHS.has(pathname),
          )
          if (!ttlInfo && !/\bno-store\b/i.test(String(up.headers['cache-control'] || ''))) {
            const defaultTtlMs = PUBLIC_ANONYMOUS_DEFAULT_API_TTL_MS.get(pathname)
            if (defaultTtlMs) ttlInfo = { ttl: defaultTtlMs, stale: defaultTtlMs }
          }
          const cacheable = Boolean(
            raw && up.statusCode === 200 && !up.headers['set-cookie'] &&
            !up.headers['content-encoding'] &&
            /^application\/json/i.test(String(up.headers['content-type'] || '')) &&
            ttlInfo && !/\b(?:cookie|authorization)\b/i.test(String(up.headers.vary || '')),
          )
          if (!cacheable) {
            resolve({ cacheable: false, status: up.statusCode || 502, headers: resHeaders, raw })
            return
          }
          for (const hop of HOP_BY_HOP) delete resHeaders[hop]
          delete resHeaders['date']
          delete resHeaders['etag']
          delete resHeaders['content-length']
          const now = Date.now()
          resolve({
            cacheable: true,
            entry: {
              status: 200,
              headers: resHeaders,
              raw,
              variants: new Map(),
              variantInflight: new Map(),
              expiresAt: now + ttlInfo.ttl,
              staleUntil: now + ttlInfo.ttl + ttlInfo.stale,
            },
          })
        })
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('api upstream timeout')))
    upstream.on('error', reject)
    upstream.end()
  })
}

function storeApiEntry(key, entry) {
  const old = apiCache.get(key)
  if (old) {
    apiCacheBytes -= old.raw.length
    apiCache.delete(key)
  }
  apiCache.set(key, entry)
  apiCacheBytes += entry.raw.length
  while (apiCache.size > API_CACHE_MAX_ENTRIES || apiCacheBytes > API_CACHE_MAX_BYTES) {
    const oldestKey = apiCache.keys().next().value
    const oldest = apiCache.get(oldestKey)
    apiCache.delete(oldestKey)
    if (oldest) apiCacheBytes -= oldest.raw.length
  }
}

function refreshApi(key, req) {
  const existing = apiInflight.get(key)
  if (existing) return existing
  const promise = requestApiEntry(key, req)
    .then((result) => {
      if (result.cacheable) storeApiEntry(key, result.entry)
      return result
    })
    .finally(() => {
      if (apiInflight.get(key) === promise) apiInflight.delete(key)
    })
  apiInflight.set(key, promise)
  return promise
}

function apiVariant(entry, enc) {
  const ready = entry.variants.get(enc)
  if (ready) return Promise.resolve(ready)
  const pending = entry.variantInflight.get(enc)
  if (pending) return pending
  const promise = (async () => {
    let headers = { ...entry.headers }
    let body = entry.raw
    if (enc !== 'identity') {
      // 公共 JSON 接口 br 质量从 11/9 降到 5：q11 压 100KB 新闻 JSON 会让后台预热持续占满线程池十几秒，
// 拖慢同时到达的真实页面/接口请求；q5 压缩耗时降到毫秒级，体积只略增。
  const quality = enc === 'br' ? 5 : 6
      body = await compressBuffer(entry.raw, enc, quality)
      headers = compressionHeaders(headers, enc)
    }
    for (const hop of HOP_BY_HOP) delete headers[hop]
    delete headers['content-length']
    delete headers['etag']
    delete headers['date']
    headers['content-length'] = String(body.length)
    const variant = { headers, body }
    entry.variants.set(enc, variant)
    entry.variantInflight.delete(enc)
    return variant
  })().catch((err) => {
    entry.variantInflight.delete(enc)
    throw err
  })
  entry.variantInflight.set(enc, promise)
  return promise
}

function sendApiEntry(req, res, entry, cacheState, started) {
  const enc = pickEncoding(req.headers['accept-encoding']) || 'identity'
  apiVariant(entry, enc)
    .then((variant) => {
      res.writeHead(entry.status, applyAltSvc({ ...variant.headers, 'x-ihui-edge-cache': cacheState }))
      res.end(variant.body)
      if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
        console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms api-${cacheState}${variant.headers['x-ihui-edge-encoding'] ? ` ${variant.headers['x-ihui-edge-encoding']}` : ''}`)
      }
    })
    .catch((err) => sendBadGateway(res, err))
}

function servePublicApi(req, res, key, started) {
  const now = Date.now()
  const hit = apiCache.get(key)
  if (hit && hit.expiresAt > now) {
    apiCache.delete(key)
    apiCache.set(key, hit)
    sendApiEntry(req, res, hit, 'HIT', started)
    return
  }
  if (hit && hit.staleUntil > now) {
    apiCache.delete(key)
    apiCache.set(key, hit)
    sendApiEntry(req, res, hit, 'STALE', started)
    refreshApi(key).catch(() => {})
    return
  }
  refreshApi(key, req).then((result) => {
    if (result.cacheable) {
      sendApiEntry(req, res, result.entry, 'MISS', started)
      return
    }
    if (!result.raw) {
      proxyToUpstream(req, res, started)
      return
    }
    const headers = { ...result.headers }
    for (const hop of HOP_BY_HOP) delete headers[hop]
    headers['content-length'] = String(result.raw.length)
    applyAltSvc(headers)
    res.writeHead(result.status, headers)
    res.end(result.raw)
  }).catch((err) => sendBadGateway(res, err))
}

let apiPrewarmPromise = null
const PUBLIC_API_PREWARM_URLS = [
  '/api/home/overview',
  '/api/news/articles?pageSize=100',
  // 首屏 CurrencyRuntime 每个页面都会拉实时汇率；冷回源实测 1.2~1.3 秒（471B 小响应），
  // 不预热时边缘重启/缓存过期后的第一位访客会看到金额延迟换算。
  '/api/exchange-rates/live',
  '/api/exchange-rates/currencies',
  // AI 资讯默认真实列表查询与常见分页（?pageSize=20），冷回源实测 0.1~1.8 秒，后台预热掉。
  '/api/news/articles?page=1&pageSize=9',
  '/api/news/articles?pageSize=20',
  // /news 首屏 hydration 立即并发拉分类、精选列表、置顶、情报聚合；不预热时 TTL 一过首访要等 100~240ms。
  '/api/news/categories',
  '/api/news/articles?page=1&pageSize=20&selected=1',
  '/api/news/articles?page=1&pageSize=20&firstParty=1',
  '/api/news/articles?page=1&pageSize=20&topic=model-release',
  '/api/news/articles?page=1&pageSize=20&topic=product',
  '/api/news/articles?page=1&pageSize=20&topic=paper',
  '/api/news/articles?page=1&pageSize=20&topic=tutorial',
  '/api/news/articles?page=1&pageSize=20&topic=opinion',
  '/api/news/articles/pinned',
  '/api/news/intelligence',
  '/github-stars.json',
  '/downloads.json',
  // withPublicEdgeCache 匿名只读接口：源站发 private 档，本机边缘按 Origin 键安全缓存 60s。
  '/api/news/feed?limit=6',
  '/api/models/market',
  '/api/carousels',
  '/api/agents/stats',
  '/api/articles?page=1&pageSize=6',
  '/api/model-leaderboard',
  '/api/model-leaderboard/insights',
  '/api/configs',
  // 900KB 级权威模型榜:TTL 60s,首个访客冷压缩会堵主线程;后台刷新并预生成 br/gzip。
  '/api/ai-world/authoritative-leaderboard',
  // 公开状态页首屏三个并发行接口：冷回源 46~107ms，后台预热成 1ms 命中。
  '/api/public/status/overview',
  '/api/public/status/models',
  '/api/public/status/incidents',
  // 资讯详情右侧热榜实际请求 ?limit=5，无参 URL 预热覆盖不到；未预热首访实测 599ms。
  '/api/news/hot?limit=5',
  '/api/news/hot?limit=10',
  '/api/news/articles/recommended',
  // AI 世界/模型/定价/首页动态/功能中心首屏接口，冷回源 28~142ms，预热后 1ms。
  '/api/ai-world',
  '/api/ai-world/apps?limit=8',
  '/api/ai-world/news/brief',
  '/api/ai-world/news/facets',
  '/api/ai-world/news?limit=18&offset=0&order=latest',
  // AI 世界列表页默认「工具」页签首屏实际按 limit=15/offset=0/order=trending 查询，其余页签同形；无参 URL 覆盖不到。
  '/api/ai-world/tools?limit=15&offset=0&order=trending',
  '/api/ai-world/apps?limit=15&offset=0&order=latest',
  '/api/ai-world/news?limit=15&offset=0&order=latest',
  '/api/ai-world/news?limit=8',
  '/api/ai-world/papers?limit=15&offset=0&order=latest',
  '/api/ai-world/projects?limit=15&offset=0&order=latest',
  '/api/ai-world/rankings',
  '/api/ai-world/rankings/leaderboards',
  '/api/ai-world/trending',
  '/api/ai-world/papers',
  '/api/ai-world/projects',
  '/api/ai-world/tools',
  '/api/ai-world/sync/logs',
  '/api/ai-world/authoritative-leaderboard/boards',
  '/api/ai-world/authoritative-leaderboard/status',
  '/api/ai-pricing?page=1&pageSize=200',
  '/api/llm/models',
  '/api/home/highlights',
  '/api/feature-center/stats',
  '/api/feature-center/documents',
]
// 上游明确 no-store 的公开只读接口不能替它缓存，但冷连接/查询计划首次要 1.3 秒；
// 后台定时轻量访问只用来保活数据库连接和查询缓存，响应仍然每次实时回源、绝不落边缘缓存。
const PUBLIC_WARM_ONLY_PATHS = [
  '/api/relay/channels/public',
  '/api/free-tokens/offers',
  '/api/ai-world/categories',
  '/api/ai-world/newss',
]
let lastPublicWarmOnlyAt = 0
let publicWarmOnlyInflight = false
function warmUncachedPublicApis() {
  const now = Date.now()
  if (publicWarmOnlyInflight || now - lastPublicWarmOnlyAt < 10000) return
  lastPublicWarmOnlyAt = now
  publicWarmOnlyInflight = true
  const headers = {
    host: HOST,
    accept: 'application/json',
    'accept-encoding': 'identity',
    'accept-language': 'zh-CN,zh;q=0.9',
    'user-agent': 'ihui-edge-warm-only/1',
    'x-forwarded-host': HOST,
    'x-forwarded-proto': 'https',
    'x-real-ip': '127.0.0.1',
    'x-forwarded-for': '127.0.0.1',
  }
  Promise.all(PUBLIC_WARM_ONLY_PATHS.map((url) => new Promise((resolve) => {
    const req = http.request(
      { host: UPSTREAM_HOST, port: upstreamPortFor(url), method: 'GET', path: url, headers, timeout: 8000 },
      (res) => { res.resume(); res.on('end', resolve); res.on('error', resolve) },
    )
    req.on('timeout', () => { req.destroy(); resolve() })
    req.on('error', resolve)
    req.end()
  }))).finally(() => { publicWarmOnlyInflight = false })
}
function prewarmPublicApis() {
  warmUncachedPublicApis()
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  if (apiPrewarmPromise) return apiPrewarmPromise
  const now = Date.now()
  const jobs = []
  for (const url of PUBLIC_API_PREWARM_URLS) {
    const key = `${url}${API_CACHE_SEP}`
    const hit = apiCache.get(key)
    if (hit && hit.expiresAt - now > 30000) continue
    jobs.push(refreshApi(key).then(async (result) => {
      if (!result.cacheable) return
      // 首次访问最怕 200KB JSON 现压：后台把现代浏览器必用的 br 与兜底 gzip 预生成好。
      await Promise.all([
        apiVariant(result.entry, 'br').catch(() => {}),
        apiVariant(result.entry, 'gzip').catch(() => {}),
      ])
    }))
  }
  if (!jobs.length) return Promise.resolve()
  apiPrewarmPromise = Promise.all(jobs.map((p) => p.catch(() => {}))).finally(() => { apiPrewarmPromise = null })
  return apiPrewarmPromise
}

let warmAllPromise = null
let heavyWarmPromise = null
let lastHeavyWarmKickAt = 0
// 本次活跃构建的完整快照已恢复（重启场景）：热缓存已就绪，不再自动跑重型后台重扫/重压，避免重启冷窗口把首访拖到秒级。
let restoredPreparedForActiveBuild = false
const HEAVY_WARM_MIN_INTERVAL_MS = 15000
// 404 冷启动预热：Next 新进程首次渲染未知路径 404 需按需装载并编译整页模块（生产实测冷态约 2~3 秒，
// 连续两次后降到约 50ms）；每次活跃构建切换后由边缘在后台提前打两发未知路径，用户永远不撞上冷 404。
// 只预热当前活跃色、只走独立后台请求，不写 HTML 缓存，避免不同未知路径的内嵌 pathname 互相串页。
let notFoundPrewarmSignature = ''
let notFoundPrewarmPromise = null
function prewarmNotFoundRoute() {
  if (!activeWebBuildSignature || notFoundPrewarmSignature === activeWebBuildSignature) return Promise.resolve()
  if (notFoundPrewarmPromise) return notFoundPrewarmPromise
  const signature = activeWebBuildSignature
  const candidates = webUpstreamCandidates()
  if (!candidates.length) return Promise.resolve()
  const port = candidates[0]
  // 实测新活跃色前 3 发 404 仍可能逐发走冷路径（1.4s/2.1s/0.3s），第 4 发起稳定到约 50ms；
  // 预热固定打 4 发，确保首个真实未知路径请求进来前渲染链路已完全拉热。
  const paths = ['/__ihui_edge_prewarm_404_a__', '/__ihui_edge_prewarm_404_b__', '/__ihui_edge_prewarm_404_c__', '/__ihui_edge_prewarm_404_d__']
  const one = (path) => new Promise((resolve) => {
    const headers = prewarmHeaders(path)
    headers['accept-encoding'] = 'identity'
    const req = http.request({ host: UPSTREAM_HOST, port, method: 'GET', path, headers, timeout: 30000 }, (res) => {
      res.resume()
      res.on('end', resolve)
      res.on('error', resolve)
    })
    req.on('timeout', () => req.destroy())
    req.on('error', resolve)
    req.end()
  })
  notFoundPrewarmPromise = (async () => {
    const idleDeadline = Date.now() + 12000
    while (activeRemoteWsSockets > 0 || Date.now() < prewarmQuietUntil || (Date.now() - lastUserRequestAt < 600 && Date.now() < idleDeadline)) {
      await new Promise((r) => setTimeout(r, 100))
    }
    for (const path of paths) await one(path)
    if (activeWebBuildSignature === signature) {
      notFoundPrewarmSignature = signature
      console.log(`${new Date().toISOString()} prewarm notfound done ${signature}`)
    }
  })().catch(() => {}).finally(() => {
    if (notFoundPrewarmPromise) notFoundPrewarmPromise = null
  })
  return notFoundPrewarmPromise
}
function startHeavyWarmIfIdle() {
  // 登录后管理/教务外壳预热独立于重型公开页队列与备色预热：清单热加载/守护重启后几十秒内铺满，
  // 只走本机内网预热端口与验签缓存桶，不对公网暴露，也不等待备色预热结束。
  if (INTERNAL_HTTP_PORT > 0) prewarmAuthShells().catch(() => {})
  if (heavyWarmPromise) return heavyWarmPromise
  // 快照恢复后仍要做增量补齐：现网快照只覆盖基础桶，旧逻辑整段跳过重型预热会让显式币种/缺桶首访持续冷回源。
  // 预热队列只挑缺失/陈旧项并通过访客空闲闸让路，不会重扫已有新鲜缓存。
  const now = Date.now()
  if (now - lastHeavyWarmKickAt < HEAVY_WARM_MIN_INTERVAL_MS) return null
  lastHeavyWarmKickAt = now
  const p = (async () => {
    // 公开页/词库预热与静态资源预热可能持续数十秒，单独在背景跑；
    // 不占用每 30s 的首页/登录页刷新节拍，避免首页 60s TTL 过期后在两轮长预热之间反复落 STALE。
    // 全站公开页/应用外壳/词库/静态预热只由对外公网边缘实例（带内网预热端口的 8443 实例）承担；
    // 本机备用边缘实例不再把同一批 SSR 重复打一遍，冷启动直接省掉一半上游竞争。
    if (INTERNAL_HTTP_PORT > 0) {
      // 边缘重启后先铺登录后应用外壳（含核心工作页+全量243条，单页更重、用户最常先点），
      // 再铺公开页长尾（241条已随部署预水合落盘）；真实访客空闲闸生效时都让路给访客。
      prewarmDesktopLegRedirectPaths(DESKTOP_LEG_PREWARM_PATHS).catch(() => {})
      const apis = prewarmPublicApis().catch(() => {})
      // 先补齐所有公开页（访客首屏与长尾页面）、随内容变化的热门详情页与内容模板种子；
      // 应用外壳（含全量语言/币种桶）与公开页并行补齐，不再排在几千条公开页队列之后，
      // 否则快照缺桶时登录后工作页会在重启/切流后持续几十秒冷回源。
      const appShellPrewarmP = (async () => {
        await prewarmAppShellCoreFirst()
        await prewarmAppShells()
      })().catch(() => {})
      await Promise.all([
        prewarmPublicPages().catch(() => {}),
        prewarmHotDynamicPages({ force: true }).catch(() => {}),
        primeContentTemplateSeeds().catch(() => {}),
        appShellPrewarmP,
      ])
      prewarmDesktopLegRedirectsFromCache().catch(() => {})
      startupCorePrewarmDone = true
      prewarmLongTailPublicPages({ force: true }).catch(() => {})
      // 多语言消息与静态资源改按需回源入缓存：此前重启后全量扫描数百页 HTML 再批量高质压缩，
      // 实测占用主线程/线程池数十秒，把真实首访拖到 2~7 秒；HTML 快照已覆盖热页，不再周期性全量重扫。
      await apis
    }
  })().catch(() => {}).finally(() => {
    if (heavyWarmPromise === p) heavyWarmPromise = null
  })
  heavyWarmPromise = p
  return p
}
// 切流前把即将上线的目标色（蓝绿另一槽）按核心优先顺序直接打一遍上游 Next：
// 部署在切流前 10 秒左右已经起好目标色实例，但新进程路由模块还是冷的；提前把页面模块编译/渲染暖好，
// 切流后边缘预热与用户首访都不再为每条路由多等 0.3~0.8 秒。只读空闲槽，绝不影响当前在线流量。
const EDGE_PROCESS_STARTED_AT = Date.now()
const INACTIVE_TARGET_WARM_INTERVAL_MS = 2000
// 切流前留给目标色预热的窗口实测只有 14~20 秒；4 路只能暖 84~141 条，排在后面的对比/用例/社区页
// 切流后首访还要新进程现编译路由，实测 1.7~2.7 秒。20 核机器上提高到 8 路并优先公开内容页，
// 让切流前把公开导航真的会点到的内容路由全部编译好。
// 2026-12-30 实测：并发 32 会把冷启动目标色压到单页超时（首屏/登录/定价等 32 条 15s 超时 → 闸永不放行）；
// 回到 16 路并配合 30s 超时，既稳又快。
const INACTIVE_TARGET_WARM_CONCURRENCY = Math.max(1, Number(process.env.IHUI_LOCAL_EDGE_INACTIVE_WARM_CONCURRENCY || 16) || 16)
// 注意:/dl/desktop 及其查询参数是安装包 302 分流入口(上游探测可达秒级/超时),由 DESKTOP_LEG_PREWARM_PATHS 单独预热，绝不并入页面渲染预热队列。
const INACTIVE_TARGET_CORE_PUBLIC_ROUTES = [
  '/', '/login', '/pricing', '/news', '/models', '/docs', '/use-cases', '/compare', '/community',
  '/all', '/vip', '/download/desktop', '/download/android-apk', '/models/pricing', '/status',
  '/en/agents', '/en/models', '/en/pricing', '/en/docs', '/sso/login', '/sso/register',
  '/m/master', '/master-float', '/company-float',
]
// 登录后高频应用外壳（默认中文匿名桶）：切流前同样让备色实例渲染好并暂存原始 HTML，
// 切流后边缘直接水合进 dynamicHtmlCache，避免 /dashboard、/sso/login 等首位访客再等 0.3~1.8 秒 SSR。
const INACTIVE_TARGET_APP_SHELL_CORE_ROUTES = [
  '/dashboard', '/assets', '/workspace', '/settings', '/apps', '/knowledge-base', '/workflows',
  '/agent-workbench', '/search', '/image-gen', '/stock', '/schedule', '/app-square', '/agent-timeline',
  '/models/pricing', '/sso/login', '/sso/register',
  '/chat/history', '/chat/settings', '/assets/bank-cards', '/assets/recharge/fail', '/assets/recharge/success',
  '/user/profile', '/settings/billing', '/settings/account-deletion', '/settings/api-keys',
  '/orders', '/subscriptions', '/notifications', '/favorites', '/memory', '/developer/relay', '/developer/relay/keys',
  '/community/asks/edit', '/knowledge-base/edit', '/news/free-tokens', '/news/weekly',
]
const INACTIVE_APP_SHELL_STAGE_SET = new Set([...INACTIVE_TARGET_APP_SHELL_CORE_ROUTES, ...APP_SHELL_PREWARM_ROUTES])
// 切流前置闸等待备色预热完成的进度文件：切流前把 492 条路由都在备色渲染/暂存完，
// 切流后所有公开页与应用外壳都从暂存水合，不再出现首批访客吃新进程冷 SSR 的秒级窗口。
const INACTIVE_PREWARM_STATE_FILE = process.env.IHUI_LOCAL_EDGE_INACTIVE_PREWARM_STATE ||
  resolve(ACTIVE_WEB_BG_FILE, '..', 'edge-inactive-prewarm.json')
let lastInactivePrewarmState = null
function writeInactivePrewarmState(state) {
  lastInactivePrewarmState = state
  try { writeFileSync(INACTIVE_PREWARM_STATE_FILE, JSON.stringify(state)) } catch {}
}
let inactiveTargetWarmPromise = null
let inactiveTargetWarmGeneration = 0
let inactiveTargetWarmLastCheckAt = 0
let inactiveTargetWarmSeenKey = ''
const INACTIVE_TARGET_PRIORITY_ROUTES = [
  '/', '/login', '/pricing', '/news', '/all', '/vip', '/download/desktop', '/download/android-apk',
  '/dashboard', '/assets', '/workspace', '/settings', '/apps', '/knowledge-base', '/workflows',
  '/agent-workbench', '/search', '/image-gen', '/stock', '/schedule', '/app-square', '/agent-timeline',
  '/status', '/en/agents', '/en/models', '/en/pricing', '/en/docs', '/sso/login', '/sso/register', '/models/pricing',
  '/m/master', '/master-float', '/company-float',
  '/assets/recharge/fail', '/assets/recharge/success',
  '/community/asks/edit', '/community/circles/post', '/community/plaza/new',
  '/developer/relay/benefits', '/developer/relay/keys', '/developer/relay/usage',
  '/docs/manual/developer-access', '/edu/parent/bind', '/learn/payment/confirm',
  '/member/exam/record', '/member/exam/sign-up',
  '/news/ai-world/create', '/news/articles/edit',
  '/skills/market/earnings', '/skills/market/purchases',
  // 资讯子视图重写别名（Next 内部重写到 /news/ai-news?desk=…）：不在页面清单里但都是真实导航链接，同样前置预热。
  '/news/free-tokens', '/news/weekly', '/news/monthly',
  '/news/subscriptions', '/news/sources', '/news/reset', '/news/agent',
]
function inactiveTargetWarmRoutes() {
  const ordered = []
  const seen = new Set()
  const push = (route) => {
    if (!route || !route.startsWith('/') || /[:*\[\]]/.test(route) || seen.has(route)) return
    seen.add(route)
    ordered.push(route)
  }
  for (const route of INACTIVE_TARGET_CORE_PUBLIC_ROUTES) push(route)
  // 高频应用外壳紧跟核心公开页，切流前先保它们被渲染并暂存，长尾内容页排后。
  for (const route of INACTIVE_TARGET_APP_SHELL_CORE_ROUTES) push(route)
  // 全部应用外壳路由都纳入切流预热：241 条路由 × 11 个语言/币种桶 = 2651 条，
  // 此前默认只截前 96 条路由，其余应用外壳切流后首访只能现场 SSR（实测 0.8~1.7 秒）。
  for (const route of APP_SHELL_PREWARM_ROUTES) push(route)
  // 全部静态公开页（含文档/对比/用例/外语官网）的 10 个语言桶都提前铺满：
  // 它们无法靠内容模板派生，漏一桶切流/重启后首访就是 0.4~0.6 秒冷回源。
  const contentPriority = (route) => /^(\/docs\/|\/compare\/|\/use-cases\/|\/community\/(asks|circles)$|\/members$)/.test(route)
  for (const route of PUBLIC_EXTRA_STATIC_ROUTES) {
    if (contentPriority(route)) push(route)
  }
  for (const route of PUBLIC_EXTRA_STATIC_ROUTES) push(route)
  for (const route of INACTIVE_TARGET_PRIORITY_ROUTES) push(route)
  for (const [route] of PUBLIC_PREWARM_ROUTES) {
    if (route.startsWith('/download/')) push(route)
  }
  for (const [route] of PUBLIC_PREWARM_ROUTES) push(route)
  // 公开动态详情页：可模板克隆的故事/文章只保留每类 1 条作为模板种子（同一路由铺满 10 个语言桶），
  // 其余数千条长尾详情页走模板克隆，不再在切流前逐条渲染占满部署窗口；
  // 分类/标签/资讯等无法模板派生的少量动态页仍全部纳入预热。
  if (!discoveredDynamicContentRoutesAt) {
    discoverHotDynamicPrewarmRoutes().catch(() => {})
    return ordered
  }
  let storySeedAdded = false
  let articleSeedAdded = false
  const pushDynamic = (route) => {
    if (isContentTemplateRoutePath(route)) {
      if (!storySeedAdded && /^\/news\/story\//.test(route)) {
        storySeedAdded = true
        push(route)
      } else if (!articleSeedAdded && /^\/news\/articles\//.test(route)) {
        articleSeedAdded = true
        push(route)
      }
      return
    }
    push(route)
  }
  for (const route of discoveredDynamicContentRoutes) pushDynamic(route)
  for (const route of fullPublicContentRoutes) pushDynamic(route)
  return ordered
}
const STAGED_INACTIVE_HTML_MAX_ROUTES = Number(process.env.IHUI_LOCAL_EDGE_STAGED_HTML_MAX_ROUTES || 20000)
const STAGED_INACTIVE_HTML_MAX_BYTES = 2 * 1024 * 1024
function inactiveStagedPlan(route) {
  let publicKey = ''
  if (route === '/') publicKey = `${HOME_CACHE_PREFIX}zh-CN|auto|zh|${PREWARM_HOST_TAG}|`
  else if (route === '/login' || route === '/login?') publicKey = `${LOGIN_CACHE_PREFIX}zh-CN|auto|zh|${PREWARM_HOST_TAG}|`
  else {
    const publicRoute = publicPageRouteForUrl(route)
    if (publicRoute) publicKey = `${PUBLIC_PAGE_CACHE_PREFIX}${publicRoute}|zh-CN|auto|zh|${PREWARM_HOST_TAG}|`
    else {
      const dynamicPublic = publicDynamicCachePath(route)
      if (dynamicPublic) publicKey = `${PUBLIC_PAGE_CACHE_PREFIX}${dynamicPublic.path}|zh-CN|auto|zh|${PREWARM_HOST_TAG}|`
    }
  }
  if (publicKey) return { kind: 'public', key: publicKey, headers: prewarmHeadersForKey(publicKey) }
  if (INACTIVE_APP_SHELL_STAGE_SET.has(route)) {
    return {
      kind: 'dynamic',
      key: dynamicStagedDescriptor(HOST, route, 'zh-CN,zh;q=0.9', ''),
      headers: prewarmHeaders(route),
    }
  }
  return null
}
// 中文浏览器与英文浏览器走不同语言桶：备色预热同时暂存英文桶及顶部常用页的外语/多语言桶，
// 让重启后的全量预热名单（524 个公开页键）全部直接命中快照，不再补做几十页 SSR。
function inactiveStagedPublicVariantPlans(route, plan) {
  if (!plan || plan.kind !== 'public' || !plan.key) return []
  const plans = []
  const seen = new Set([plan.key])
  const add = (variant) => {
    const key = plan.key.replace('zh-CN|auto|zh|', `${variant}|`)
    if (!key || key === plan.key || seen.has(key)) return
    seen.add(key)
    plans.push({ kind: 'public', key, headers: prewarmHeadersForKey(key) })
  }
  // 切流速度优化：顶部常用页/核心页保留全部语言桶，长尾静态页只保底中文默认桶 + 英文桶，
  // 其余语种桶交给切流后的活跃色增量预热；任务量约减半，切流等待从数分钟压到分钟级。
  const isPriorityRoute = route === '/' || route === '/login' || PREWARM_TOP_ROUTES.has(route)
  for (const locale of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
    for (const lang of ['zh', 'en']) {
      if (!isPriorityRoute && !(locale === 'en' && lang === 'en')) continue
      add(`${locale}|auto|${lang}`)
    }
  }
  return plans
}
// 备色预热好的原始 HTML 暂存同时落盘：边缘进程因代码更新/重启清空内存缓存后，
// 仍能在毫秒级接管同一构建的公开页与应用外壳，不用重新打上游，也不再出现重启后的 16 秒冷回源超时。
// 公网边缘与本地加速器共用同一脚本，但快照必须按角色分文件：此前两者默认都写
// deploy/run/edge-prepared-html-snapshot.bin，本地加速器的小缓存（几十页）会把公网边缘
// 已预热好的上千页快照整份覆盖，公网重启后只能恢复几十页、重回冷窗口。
const SNAPSHOT_ROLE_SUFFIX = INTERNAL_HTTP_PORT > 0 ? '' : '-local'
const STAGED_SNAPSHOT_FILE = process.env.IHUI_LOCAL_EDGE_STAGED_SNAPSHOT ||
  resolve(INACTIVE_PREWARM_STATE_FILE, '..', `edge-staged-html-snapshot${SNAPSHOT_ROLE_SUFFIX}.bin`)
const STAGED_SNAPSHOT_MAGIC = 'IHUISTAGE1\n'
const PREPARED_SNAPSHOT_FILE = process.env.IHUI_LOCAL_EDGE_PREPARED_SNAPSHOT ||
  resolve(INACTIVE_PREWARM_STATE_FILE, '..', `edge-prepared-html-snapshot${SNAPSHOT_ROLE_SUFFIX}.bin`)
const PREPARED_SNAPSHOT_MAGIC = 'IHUIPREP2\n'
function preparedSnapshotRevisionFile(revision) {
  const rev = String(revision || '').slice(0, 12)
  if (!rev) return ''
  const idx = PREPARED_SNAPSHOT_FILE.lastIndexOf('.')
  return idx > 0 ? `${PREPARED_SNAPSHOT_FILE.slice(0, idx)}-${rev}${PREPARED_SNAPSHOT_FILE.slice(idx)}` : `${PREPARED_SNAPSHOT_FILE}-${rev}`
}
const PREPARED_SNAPSHOT_KEEP_GENERATIONS = Math.max(3, Number(process.env.IHUI_LOCAL_EDGE_SNAPSHOT_KEEP || 4) || 4)
// 每次部署都会生成约 1.4GB 的按构建版本快照；不清理会在 deploy/run 无限累积数十 GB。
// 只保留最近几代 + 当前活跃/预热目标构建，角色后缀由 PREPARED_SNAPSHOT_FILE 自身区分，公网与本机边缘互不误删。
async function prunePreparedSnapshotRevisions(keepRevision) {
  try {
    const filePath = PREPARED_SNAPSHOT_FILE
    const sepIdx = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf(sep))
    const dir = sepIdx >= 0 ? filePath.slice(0, sepIdx) : '.'
    const base = sepIdx >= 0 ? filePath.slice(sepIdx + 1) : filePath
    const ext = extname(base)
    const stem = base.slice(0, base.length - ext.length)
    const escapedStem = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const escapedExt = ext.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const revRe = new RegExp(`^${escapedStem}-([0-9a-f]{12})${escapedExt}$`, 'i')
    const tmpRe = new RegExp(`^${escapedStem}-[0-9a-f]{12}${escapedExt}\\.tmp-\\d+$`, 'i')
    const protectedRevs = new Set()
    for (const rev of [
      keepRevision,
      webBuildRevision(activeWebBuildSignature),
      lastInactivePrewarmState && lastInactivePrewarmState.sha,
    ]) {
      if (rev) protectedRevs.add(String(rev).slice(0, 12).toLowerCase())
    }
    const names = await fsp.readdir(dir)
    const candidates = []
    const now = Date.now()
    for (const name of names) {
      const full = resolve(dir, name)
      let stat
      try { stat = await fsp.stat(full) } catch { continue }
      if (tmpRe.test(name)) {
        if (now - stat.mtimeMs > 60 * 60 * 1000) await fsp.unlink(full).catch(() => {})
        continue
      }
      const match = revRe.exec(name)
      if (!match) continue
      candidates.push({ name, full, rev: match[1].toLowerCase(), mtimeMs: stat.mtimeMs })
    }
    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs)
    const keepNames = new Set(candidates.slice(0, PREPARED_SNAPSHOT_KEEP_GENERATIONS).map((item) => item.name))
    let removed = 0
    for (const item of candidates) {
      if (keepNames.has(item.name) || protectedRevs.has(item.rev)) continue
      try {
        await fsp.unlink(item.full)
        removed += 1
      } catch {}
    }
    if (removed > 0) console.log(`${new Date().toISOString()} pruned ${removed} old prepared snapshot revisions`)
  } catch {}
}
let stagedSnapshotWritePromise = null
let preparedSnapshotWritePromise = null
let lastPreparedSnapshotSavedAt = 0
let lastPreparedSnapshotPublicCount = 0
let preparedSnapshotDirtyCount = 0
let preparedSnapshotPersistTimer = null
let preparedSnapshotPersistDueAt = 0
let preparedSnapshotSuppressDirty = false
const PREPARED_SNAPSHOT_GROW_DELTA = 64

function stagedBucketForBuild(sha) {
  let bucket = stagedInactiveHtmlByRevision.get(sha)
  if (bucket) return bucket
  bucket = { revision: sha, entries: new Map(), dynamicEntries: new Map() }
  stagedInactiveHtmlByRevision.set(sha, bucket)
  while (stagedInactiveHtmlByRevision.size > 3) {
    stagedInactiveHtmlByRevision.delete(stagedInactiveHtmlByRevision.keys().next().value)
  }
  return bucket
}
async function persistStagedHtmlSnapshot(bucket) {
  if (!bucket || !bucket.revision) return false
  if (!bucket.entries.size && !bucket.dynamicEntries.size) return false
  if (stagedSnapshotWritePromise) return false
  const task = (async () => {
    const header = { v: 1, revision: bucket.revision, createdAt: Date.now(), public: [], dynamic: [] }
    const bodies = []
    for (const entry of bucket.entries.values()) {
      if (!entry || !entry.key || !Buffer.isBuffer(entry.body)) continue
      header.public.push({ key: entry.key, url: entry.url, status: entry.status, headers: entry.headers || {}, bodyLen: entry.body.length })
      bodies.push(entry.body)
    }
    for (const [descriptor, entry] of bucket.dynamicEntries) {
      if (!entry || !Buffer.isBuffer(entry.body)) continue
      header.dynamic.push({ descriptor, key: entry.key || '', url: entry.url, status: entry.status, headers: entry.headers || {}, bodyLen: entry.body.length })
      bodies.push(entry.body)
    }
    if (!bodies.length) return false
    const tmp = `${STAGED_SNAPSHOT_FILE}.tmp-${process.pid}`
    try {
      const handle = await fsp.open(tmp, 'w')
      try {
        await handle.writeFile(STAGED_SNAPSHOT_MAGIC, 'utf8')
        await handle.writeFile(`${JSON.stringify(header)}\n`, 'utf8')
        for (const body of bodies) await handle.write(body)
      } finally {
        await handle.close().catch(() => {})
      }
      await fsp.rename(tmp, STAGED_SNAPSHOT_FILE)
    } catch (err) {
      await fsp.rm(tmp, { force: true }).catch(() => {})
      throw err
    }
    const bytes = bodies.reduce((sum, body) => sum + body.length, 0)
    console.log(`${new Date().toISOString()} staged snapshot saved ${header.public.length} public + ${header.dynamic.length} app-shell ${bytes} bytes for ${bucket.revision.slice(0, 10)}`)
    return true
  })().catch((err) => {
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} staged snapshot save failed: ${err && err.message}`)
    }
    return false
  }).finally(() => {
    if (stagedSnapshotWritePromise === task) stagedSnapshotWritePromise = null
  })
  stagedSnapshotWritePromise = task
  return task
}
function restoreStagedSnapshotForActiveBuild() {
  const restoredStartedAt = Date.now()
  const revision = webBuildRevision(activeWebBuildSignature)
  if (!revision) return 0
  let buf
  try { buf = readFileSync(STAGED_SNAPSHOT_FILE) } catch { return 0 }
  const magicLen = Buffer.byteLength(STAGED_SNAPSHOT_MAGIC, 'utf8')
  if (buf.length <= magicLen || buf.subarray(0, magicLen).toString('utf8') !== STAGED_SNAPSHOT_MAGIC) return 0
  const nl = buf.indexOf(0x0a, magicLen)
  if (nl < magicLen) return 0
  let header
  try { header = JSON.parse(buf.subarray(magicLen, nl).toString('utf8')) } catch { return 0 }
  if (!header || header.v !== 1 || header.revision !== revision) return 0
  let offset = nl + 1
  const readBody = (item) => {
    const len = Number(item && item.bodyLen)
    if (!Number.isInteger(len) || len <= 0 || offset + len > buf.length) return null
    const body = buf.subarray(offset, offset + len)
    offset += len
    return body
  }
  const entries = new Map()
  for (const item of Array.isArray(header.public) ? header.public : []) {
    if (!item || !item.key) return 0
    const body = readBody(item)
    if (!body) return 0
    entries.set(item.key, { key: item.key, url: item.url, status: Number(item.status) || 200, headers: item.headers || {}, body })
  }
  const dynamicEntries = new Map()
  const dynamicRoutes = new Set()
  for (const item of Array.isArray(header.dynamic) ? header.dynamic : []) {
    if (!item || !item.descriptor) return 0
    const body = readBody(item)
    if (!body) return 0
    dynamicEntries.set(item.descriptor, { key: item.key || '', url: item.url, status: Number(item.status) || 200, headers: item.headers || {}, body })
    if (String(item.url || '').startsWith('/')) dynamicRoutes.add(String(item.url))
  }
  if (!entries.size && !dynamicEntries.size) return 0
  adoptedStagedHtml = { revision, entries, dynamicEntries, dynamicRoutes, restoredFromDisk: true }
  console.log(`${new Date().toISOString()} restored staged snapshot ${entries.size} public + ${dynamicEntries.size} app-shell routes for ${revision.slice(0, 10)} (${buf.length} bytes ${Date.now() - restoredStartedAt}ms)`)
  return entries.size + dynamicEntries.size
}
// 切流前预水合好的最终缓存条目也落盘：边缘重启时连同已压缩变体与 flight 资源一次接管，
// 首访不再在冷窗口里逐页重做整页变换与 Brotli 压缩。
function preparedManifestIdentity() {
  return {
    jsBuild: String(jsBundleManifest && jsBundleManifest.build || ''),
    jsBuiltAt: String(jsBundleManifest && jsBundleManifest.builtAt || ''),
    cssBuild: String(cssBundleManifest && cssBundleManifest.build || ''),
    cssBuiltAt: String(cssBundleManifest && cssBundleManifest.builtAt || ''),
  }
}
async function persistPreparedHtmlSnapshot(bucket, manifest) {
  if (!bucket || !bucket.revision || !bucket.preparedPublic || !bucket.preparedPublic.size) return false
  if (preparedSnapshotWritePromise) return false
  const task = (async () => {
    const blobs = []
    const put = (buf) => {
      if (!Buffer.isBuffer(buf) || !buf.length) return -1
      blobs.push(buf)
      return blobs.length - 1
    }
    const flights = []
    const flightIndex = new Map()
    const putFlight = (asset, live, name) => {
      if (!asset || !Buffer.isBuffer(asset.raw) || !name) return ''
      const key = `${live ? '1' : '0'}:${name}`
      if (flightIndex.has(key)) return key
      const rawRef = put(asset.raw)
      if (rawRef < 0) return ''
      flightIndex.set(key, true)
      flights.push({ name, live: Boolean(live), rawRef })
      return key
    }
    const i18n = []
    for (const [name, asset] of flightI18nAssetCache) {
      if (!asset || !Buffer.isBuffer(asset.raw)) continue
      const rawRef = put(asset.raw)
      if (rawRef >= 0) i18n.push({ name, rawRef })
    }
    const revisionFile = preparedSnapshotRevisionFile(bucket.revision)
    if (!revisionFile) throw new Error('prepared snapshot revision unavailable')
    const tmp = `${revisionFile}.tmp-${process.pid}`
    let handle = null
    let publicCount = 0
    let dynamicCount = 0
    try {
      handle = await fsp.open(tmp, 'w')
      // 旧实现把 5000+ 条目的请求头/变体头拼成 63MB 对象后整段 JSON.stringify，单次同步序列化
      // 会在写盘时卡住事件循环百毫秒级。这里改为逐条序列化、按 1MB 合批异步写入；
      // 2GB 正文也按 16MB 缓冲合并顺序写，2.7 万次写调用降到一百多次，主线程每次只处理一小块。
      await handle.writeFile(PREPARED_SNAPSHOT_MAGIC, 'utf8')
      let headerBuf = `{"v":2,"revision":${JSON.stringify(bucket.revision)},"createdAt":${Date.now()},"manifest":${JSON.stringify(manifest || {})},"public":[`
      let firstPublic = true
      for (const [key, entry] of bucket.preparedPublic) {
        if (!entry || !Buffer.isBuffer(entry.raw)) continue
        const rawRef = put(entry.raw)
        if (rawRef < 0) continue
        const variants = []
        if (entry.variants && entry.variants.size) {
          for (const [enc, variant] of entry.variants) {
            if (!variant || !Buffer.isBuffer(variant.body)) continue
            // identity 变体与 raw 字节完全相同时复用同一个 blob，避免快照里每页两份原文。
            const bodyRef = enc === 'identity' && (variant.body === entry.raw ||
              (variant.body.length === entry.raw.length && variant.body.equals(entry.raw)))
              ? rawRef
              : put(variant.body)
            if (bodyRef >= 0) variants.push({ enc, headers: variant.headers || {}, bodyRef })
          }
        }
        let flightKey = ''
        if (entry.flightRef && entry.flightRef.name && entry.flightRef.asset) {
          flightKey = putFlight(entry.flightRef.asset, entry.flightRef.live, entry.flightRef.name)
        }
        const record = {
          key,
          status: entry.status || 200,
          headers: entry.headers || {},
          rawRef,
          variants,
          etag: entry.etag || '',
          earlyHints: Array.isArray(entry.earlyHints) ? entry.earlyHints : [],
          flightKey,
        }
        if (!firstPublic) headerBuf += ','
        firstPublic = false
        headerBuf += JSON.stringify(record)
        publicCount += 1
        if (headerBuf.length >= 512 * 1024) {
          const chunk = headerBuf
          headerBuf = ''
          await handle.writeFile(chunk, 'utf8')
          await new Promise((r) => setImmediate(r))
        }
      }
      headerBuf += '],"dynamic":['
      let firstDynamic = true
      for (const [descriptor, entry] of bucket.preparedDynamic || []) {
        if (!entry || !Buffer.isBuffer(entry.body)) continue
        const bodyRef = put(entry.body)
        if (bodyRef < 0) continue
        let flightKey = ''
        if (entry.flightName && entry.flightAsset) flightKey = putFlight(entry.flightAsset, true, entry.flightName)
        const record = {
          descriptor,
          status: entry.status || 200,
          headers: entry.headers || {},
          bodyRef,
          compressible: Boolean(entry.compressible),
          rewrote: Boolean(entry.rewrote),
          etag: entry.etag || '',
          flightName: entry.flightName || '',
          flightKey,
        }
        if (!firstDynamic) headerBuf += ','
        firstDynamic = false
        headerBuf += JSON.stringify(record)
        dynamicCount += 1
        if (headerBuf.length >= 512 * 1024) {
          const chunk = headerBuf
          headerBuf = ''
          await handle.writeFile(chunk, 'utf8')
          await new Promise((r) => setImmediate(r))
        }
      }
      if (!publicCount && !dynamicCount) {
        await handle.close().catch(() => {})
        handle = null
        await fsp.rm(tmp, { force: true }).catch(() => {})
        return false
      }
      const blobLens = blobs.map((b) => b.length)
      headerBuf += `],"flights":${JSON.stringify(flights)},"i18n":${JSON.stringify(i18n)},"blobLens":${JSON.stringify(blobLens)}}\n`
      await handle.writeFile(headerBuf, 'utf8')
      await new Promise((r) => setImmediate(r))
      const WRITE_BATCH_BYTES = 16 * 1024 * 1024
      const batch = Buffer.allocUnsafe(WRITE_BATCH_BYTES)
      let filled = 0
      const flushBatch = async () => {
        let wrote = 0
        while (wrote < filled) {
          const res = await handle.write(batch, wrote, filled - wrote)
          if (!res || !(res.bytesWritten > 0)) throw new Error('prepared snapshot write stalled')
          wrote += res.bytesWritten
        }
        filled = 0
        // 每写完一批显式让出一次事件循环，防止连续异步写盘完成回调把访客请求饿出秒级尾延迟。
        await new Promise((r) => setImmediate(r))
      }
      for (const body of blobs) {
        let off = 0
        while (off < body.length) {
          const take = Math.min(WRITE_BATCH_BYTES - filled, body.length - off)
          body.copy(batch, filled, off, off + take)
          filled += take
          off += take
          if (filled === WRITE_BATCH_BYTES) await flushBatch()
        }
      }
      if (filled) await flushBatch()
      await handle.close()
      handle = null
      await fsp.rename(tmp, revisionFile)
      if (webBuildRevision(activeWebBuildSignature) === bucket.revision) {
        lastPreparedSnapshotSavedAt = Date.now()
        lastPreparedSnapshotPublicCount = publicCount
      }
      const bytes = blobLens.reduce((sum, len) => sum + len, 0)
      console.log(`${new Date().toISOString()} prepared snapshot saved ${publicCount} public + ${dynamicCount} app-shell ${bytes} bytes for ${bucket.revision.slice(0, 10)}`)
      await prunePreparedSnapshotRevisions(bucket.revision)
      return true
    } catch (err) {
      if (handle) await handle.close().catch(() => {})
      await fsp.rm(tmp, { force: true }).catch(() => {})
      throw err
    }
  })().catch((err) => {
    console.log(`${new Date().toISOString()} prepared snapshot save failed: ${err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err}`)
    return false
  }).finally(() => {
    if (preparedSnapshotWritePromise === task) preparedSnapshotWritePromise = null
  })
  preparedSnapshotWritePromise = task
  return task
}
// 全量多语言快照已超过 2GiB：fs.readFileSync 在 Node 上会报 ERR_FS_FILE_TOO_LARGE，
// 改为逐块读头部、逐 blob 精确分配读取，既避开单 Buffer 上限，也不再启动时整文件拷贝一份。
function readPreparedSnapshotFileSync(filePath = PREPARED_SNAPSHOT_FILE, expectedRevision = '') {
  let fd
  try { fd = openSync(filePath, 'r') } catch { return null }
  const readFully = (target, offset, length, position) => {
    let got = 0
    while (got < length) {
      const n = readSync(fd, target, offset + got, length - got, position + got)
      if (n <= 0) throw new Error('prepared snapshot truncated')
      got += n
    }
  }
  try {
    const totalBytes = fstatSync(fd).size
    const magicLen = Buffer.byteLength(PREPARED_SNAPSHOT_MAGIC, 'utf8')
    if (!(totalBytes > magicLen)) return null
    // 头部约 63MB：逐块扫描换行符，最后只拼接一次。旧实现每读 4MB 就把整段历史重新 concat，
    // 累计复制数百 MB，白白拉长重启恢复时间。
    let chunks = []
    let collected = 0
    let offset = 0
    let head = null
    let nl = -1
    // 头部随公开/语言桶扩容线性增长（1.6 万条已约 180MB）：旧 128MB 扫描上限会把 4GB 快照误判为损坏，
// 每次重启都退回旧暂存快照从零预热；上限放宽到 512MB 且按真实换行截断解析。
    const HEADER_SCAN_LIMIT = Math.min(totalBytes, 512 * 1024 * 1024)
    while (offset < totalBytes && collected < HEADER_SCAN_LIMIT) {
      const want = Math.min(8 * 1024 * 1024, totalBytes - offset, HEADER_SCAN_LIMIT - collected)
      if (want <= 0) break
      const chunk = Buffer.allocUnsafe(want)
      readFully(chunk, 0, want, offset)
      const searchFrom = chunks.length === 0 ? magicLen : 0
      const foundInChunk = chunk.indexOf(0x0a, searchFrom)
      chunks.push(chunk)
      collected += want
      offset += want
      if (foundInChunk >= 0) {
        nl = offset - want + foundInChunk
        head = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, collected)
        break
      }
    }
    if (!head || nl < magicLen) return null
    if (head.subarray(0, magicLen).toString('utf8') !== PREPARED_SNAPSHOT_MAGIC) return null
    let header
    try { header = JSON.parse(head.subarray(magicLen, nl).toString('utf8')) } catch { return null }
    // 版本不匹配在解析头部后立刻退出，避免把另一构建的 4GB 正文也读进内存再丢弃。
    if (expectedRevision && header && header.revision !== expectedRevision) return null
    // 及时释放 180MB 头部原始缓冲，避免紧接着分配数 GB 正文 slab 时同时占住双份内存。
    chunks = null
    head = null
    const lens = Array.isArray(header && header.blobLens) ? header.blobLens : []
    let expected = nl + 1
    for (const rawLen of lens) {
      const len = Number(rawLen)
      if (!Number.isInteger(len) || len <= 0) return null
      expected += len
      if (expected > totalBytes) return null
    }
    if (expected !== totalBytes) return null
    // 正文按 64MB 大块连续读取后切片引用：从 2.7 万次同步小读降到几十次系统调用，
    // 既缩短恢复耗时，也让所有缓存条目共享少量大 Buffer，减少内存碎片与垃圾回收停顿。
    const SLAB_BYTES = 64 * 1024 * 1024
    const blobs = new Array(lens.length)
    let idx = 0
    let dataOffset = nl + 1
    while (idx < lens.length) {
      const batchStart = idx
      let batchBytes = 0
      while (idx < lens.length) {
        const len = Number(lens[idx])
        if (batchBytes > 0 && batchBytes + len > SLAB_BYTES) break
        batchBytes += len
        idx += 1
        if (batchBytes >= SLAB_BYTES) break
      }
      const slab = Buffer.allocUnsafe(batchBytes)
      readFully(slab, 0, batchBytes, dataOffset)
      dataOffset += batchBytes
      let local = 0
      for (let j = batchStart; j < idx; j++) {
        const len = Number(lens[j])
        blobs[j] = slab.subarray(local, local + len)
        local += len
      }
    }
    return { header, blobs, totalBytes }
  } finally {
    try { closeSync(fd) } catch {}
  }
}
function restorePreparedSnapshotForActiveBuild() {
  const startedAt = Date.now()
  const revision = webBuildRevision(activeWebBuildSignature)
  if (!revision) return 0
  const current = preparedManifestIdentity()
  if (!current.jsBuild || !current.jsBuiltAt) return 0
  let snapshot = null
  const revisionFile = preparedSnapshotRevisionFile(revision)
  try { snapshot = readPreparedSnapshotFileSync(revisionFile, revision) } catch (err) {
    console.log(`${new Date().toISOString()} prepared snapshot read failed: ${err && err.message}`)
  }
  if (!snapshot && revisionFile !== PREPARED_SNAPSHOT_FILE) {
    try { snapshot = readPreparedSnapshotFileSync(PREPARED_SNAPSHOT_FILE, revision) } catch (err) {
      console.log(`${new Date().toISOString()} prepared snapshot read failed: ${err && err.message}`)
    }
  }
  if (!snapshot) {
    console.log(`${new Date().toISOString()} prepared snapshot unreadable or missing for ${revision.slice(0, 10)}`)
    return 0
  }
  const header = snapshot.header
  const blobs = snapshot.blobs
  const totalBytes = snapshot.totalBytes
  if (!header || header.v !== 2 || header.revision !== revision) {
    console.log(`${new Date().toISOString()} prepared snapshot mismatch revision snapshot=${header && header.revision} active=${revision}`)
    return 0
  }
  const saved = header.manifest || {}
  const manifestMatches = current.jsBuild && current.cssBuild && saved.jsBuild && saved.cssBuild
    ? (saved.jsBuild === current.jsBuild && saved.cssBuild === current.cssBuild)
    : (saved.jsBuild === current.jsBuild && saved.jsBuiltAt === current.jsBuiltAt &&
       saved.cssBuild === current.cssBuild && saved.cssBuiltAt === current.cssBuiltAt)
  if (!manifestMatches) {
    console.log(`${new Date().toISOString()} prepared snapshot manifest mismatch saved=${JSON.stringify(saved)} active=${JSON.stringify(current)}`)
    return 0
  }
  for (const item of Array.isArray(header.i18n) ? header.i18n : []) {
    if (!item || !item.name) continue
    const raw = blobs[item.rawRef]
    if (!raw || flightI18nAssetCache.has(item.name)) continue
    flightI18nAssetCache.set(item.name, { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() })
  }
  const flightAssets = new Map()
  for (const item of Array.isArray(header.flights) ? header.flights : []) {
    if (!item || !item.name) continue
    const raw = blobs[item.rawRef]
    if (!raw) continue
    const asset = { raw, br: null, gz: null, brTask: null, gzTask: null, createdAt: Date.now() }
    const cache = item.live ? flightLiveCache : flightCache
    if (!cache.has(item.name)) cache.set(item.name, asset)
    flightAssets.set(`${item.live ? '1' : '0'}:${item.name}`, asset)
  }
  const now = Date.now()
  let restoredPublic = 0
  preparedSnapshotSuppressDirty = true
  for (const item of Array.isArray(header.public) ? header.public : []) {
    if (!item || !item.key) continue
    const raw = blobs[item.rawRef]
    if (!raw) continue
    // 旧快照内嵌的是旧版直连启动脚本（桌面内置浏览器仍会被强跳 www），丢弃后由启动预热重建。
    if (staleDirectRouteBootHtml(raw)) continue
    // 快照里带合并包标记、正文却仍是上游原始脚本的条目（旧构建残留的 /download/android-apk、/download/desktop
// 默认中文桶曾出现），以及新并入的公开动态模板却未外置 Flight 导致 HTML 膨胀到 400~600KB 的旧条目：
// 重启恢复时丢弃，交给启动预热重新拉取瘦身后的 HTML，避免首访下载页退回 55+ 独立分片或白扛大 HTML。
    const snapshotHeaders = item.headers || {}
    if (snapshotHeaders['x-ihui-edge-jsbundle'] === '1' && raw && !raw.includes('/__edge/js/')) {
      continue
    }
    if (raw && isPublicPageCacheKey(item.key)) {
      const snapshotPublic = publicPageRouteOfKey(item.key)
      const snapshotRoute = snapshotPublic ? snapshotPublic.path : ''
      const snapshotBundle = snapshotRoute ? resolveBundleRouteKey(snapshotRoute) : null
      if (
        snapshotBundle &&
        snapshotBundle !== snapshotRoute &&
        PUBLIC_DYNAMIC_CACHE_BUNDLE_KEYS.has(snapshotBundle) &&
        !raw.includes('/__edge/flight/')
      ) {
        continue
      }
    }
    const variants = new Map()
    for (const variant of Array.isArray(item.variants) ? item.variants : []) {
      if (!variant || !variant.enc) continue
      const body = blobs[variant.bodyRef]
      if (body) variants.set(variant.enc, { headers: variant.headers || {}, body })
    }
    if (!variants.size) continue
    const entry = {
      status: Number(item.status) || 200,
      headers: item.headers || {},
      raw,
      variants,
      etag: item.etag || '',
      earlyHints: Array.isArray(item.earlyHints) ? item.earlyHints : [],
    }
    if (item.flightKey && flightAssets.has(item.flightKey)) {
      const idx = item.flightKey.indexOf(':')
      entry.flightRef = { live: item.flightKey.slice(0, idx) === '1', name: item.flightKey.slice(idx + 1), asset: flightAssets.get(item.flightKey) }
    }
    const lifetime = loginEntryLifetime(item.key)
    entry.expiresAt = now + lifetime.ttl
    entry.staleUntil = entry.expiresAt + lifetime.stale
    activateLoginEntry(item.key, entry)
    if (adoptedStagedHtml && adoptedStagedHtml.revision === revision) adoptedStagedHtml.entries.delete(item.key)
    restoredPublic += 1
  }
  let restoredDynamic = 0
  for (const item of Array.isArray(header.dynamic) ? header.dynamic : []) {
    if (!item || !item.descriptor) continue
    const body = blobs[item.bodyRef]
    if (!body) continue
    if (staleDirectRouteBootHtml(body)) continue
    // 旧版工作线程产物可能只写了外置 Flight 路径却没把对应脚本体回传主线程；
    // 这种条目命中后会请求不到 flight 资产而停在骨架屏，直接跳过让它改由暂存原始 HTML 重新水合。
    if (item.flightName && !(item.flightKey && flightAssets.has(item.flightKey))) continue
    const cacheKey = `${revision}\n${item.descriptor}`
    const entry = {
      status: Number(item.status) || 200,
      headers: item.headers || {},
      body,
      compressible: Boolean(item.compressible),
      rewrote: Boolean(item.rewrote),
      etag: item.etag || '',
      flightName: item.flightName || '',
      flightAsset: item.flightKey && flightAssets.has(item.flightKey) ? flightAssets.get(item.flightKey) : null,
      encoded: Object.create(null),
      expiresAt: now + DYNAMIC_HTML_CACHE_TTL_MS,
      staleUntil: now + DYNAMIC_HTML_CACHE_TTL_MS + DYNAMIC_HTML_STALE_MS,
      lastRefreshAt: 0,
    }
    dynamicHtmlCache.delete(cacheKey)
    dynamicHtmlCache.set(cacheKey, entry)
    dynamicHtmlFlightOf(entry)
    if (adoptedStagedHtml && adoptedStagedHtml.revision === revision) adoptedStagedHtml.dynamicEntries.delete(item.descriptor)
    restoredDynamic += 1
  }
  preparedSnapshotSuppressDirty = false
  preparedSnapshotDirtyCount = 0
  // 准备快照已提供全部缓存条目，无需再加载数百 MB 的原始暂存快照；但从动态描述符保留全部路由清单，
  // 旧版快照若漏了语言/币种桶，启动后仍能自动补齐缺失动态外壳。
  const preparedDynamicRoutes = new Set()
  for (const item of Array.isArray(header.dynamic) ? header.dynamic : []) {
    const route = String(item && item.descriptor || '').split('\n')[1] || ''
    if (route.startsWith('/')) preparedDynamicRoutes.add(route)
  }
  if (preparedDynamicRoutes.size && (!adoptedStagedHtml || adoptedStagedHtml.revision !== revision)) {
    adoptedStagedHtml = { revision, entries: new Map(), dynamicEntries: new Map(), dynamicRoutes: preparedDynamicRoutes, restoredFromDisk: false }
  }
  while (dynamicHtmlCache.size > DYNAMIC_HTML_CACHE_MAX_ENTRIES) {
    const oldest = dynamicHtmlCache.keys().next().value
    if (oldest === undefined) break
    dynamicHtmlCache.delete(oldest)
  }
  if (!restoredPublic && !restoredDynamic) return 0
  // 刚恢复出来的快照就是最新可用状态：记一次落盘冷却，避免重启后预热补几个键又立刻重写数百 MB。
  lastPreparedSnapshotSavedAt = Date.now()
  lastPreparedSnapshotPublicCount = restoredPublic
  console.log(`${new Date().toISOString()} restored prepared snapshot ${restoredPublic} public + ${restoredDynamic} app-shell routes for ${revision.slice(0, 10)} (${totalBytes} bytes ${Date.now() - startedAt}ms)`)
  return restoredPublic + restoredDynamic
}
// 外语长尾页磁盘缓存：全量 4000 条内容 × 5 个外语自然桶会额外吃数 GB 常驻内存，
// 改成每条一个压缩后的小文件落盘（按构建版本分目录，切流自动隔离），命中时按需读盘并直接发送，
// 内存只保留热区与恢复出的快照，既全量覆盖外语长尾首访又不再把边缘堆到 OOM。
const DISK_HTML_CACHE_ROOT = process.env.IHUI_LOCAL_EDGE_DISK_HTML_CACHE ||
  join(dirname(PREPARED_SNAPSHOT_FILE), 'edge-html-disk-cache')
const DISK_HTML_CACHE_MAGIC = 'IHUIDISK1\n'
const DISK_HTML_CACHE_REFRESH_MS = Number(process.env.IHUI_LOCAL_EDGE_DISK_HTML_REFRESH_MS || 6 * 60 * 60 * 1000)
const diskHtmlCacheReadyDirs = new Set()
const diskHtmlCacheKnown = new Map()
let diskHtmlCacheKnownRevision = ''
let diskHtmlCacheWriteSeq = 0
function diskHtmlCacheRevision() {
  return webBuildRevision(activeWebBuildSignature)
}
function syncDiskHtmlCacheKnownRevision() {
  const revision = diskHtmlCacheRevision()
  if (revision !== diskHtmlCacheKnownRevision) {
    diskHtmlCacheKnown.clear()
    diskHtmlCacheKnownRevision = revision
  }
  return revision
}
function diskHtmlCacheFilePath(key, revision = diskHtmlCacheRevision()) {
  if (!revision || !key) return ''
  const digest = crypto.createHash('sha256').update(String(key)).digest('hex')
  return join(DISK_HTML_CACHE_ROOT, revision.slice(0, 10), digest.slice(0, 2), `${digest}.bin`)
}
async function diskHtmlCacheEntrySavedAt(key, revision = diskHtmlCacheRevision()) {
  const file = diskHtmlCacheFilePath(key, revision)
  if (!file) return 0
  try { return (await fsp.stat(file)).mtimeMs } catch { return 0 }
}
async function writeDiskHtmlCacheEntry(key, entry) {
  const revision = syncDiskHtmlCacheKnownRevision()
  if (!revision || !key || !entry || !Buffer.isBuffer(entry.raw) || !entry.variants || !entry.variants.size) return false
  const file = diskHtmlCacheFilePath(key, revision)
  if (!file) return false
  const blobs = []
  const put = (buf) => {
    if (!Buffer.isBuffer(buf) || !buf.length) return -1
    blobs.push(buf)
    return blobs.length - 1
  }
  const rawRef = put(entry.raw)
  if (rawRef < 0) return false
  const variants = []
  for (const [enc, variant] of entry.variants) {
    if (!variant || !Buffer.isBuffer(variant.body)) continue
    const bodyRef = enc === 'identity' && (variant.body === entry.raw ||
      (variant.body.length === entry.raw.length && variant.body.equals(entry.raw)))
      ? rawRef
      : put(variant.body)
    if (bodyRef >= 0) variants.push({ enc, headers: variant.headers || {}, bodyRef })
  }
  if (!variants.length) return false
  let flight = null
  if (entry.flightRef && entry.flightRef.name && entry.flightRef.asset && Buffer.isBuffer(entry.flightRef.asset.raw)) {
    const rawFlightRef = put(entry.flightRef.asset.raw)
    if (rawFlightRef >= 0) flight = { live: Boolean(entry.flightRef.live), name: entry.flightRef.name, rawRef: rawFlightRef }
  }
  const i18n = []
  const seenI18n = new Set()
  for (const m of entry.raw.toString('utf8').matchAll(/\/__edge\/i18n\/(i18n-[0-9a-f]{12}\.js)/g)) {
    const name = m[1]
    if (seenI18n.has(name)) continue
    seenI18n.add(name)
    const asset = flightI18nAssetCache.get(name)
    if (!asset || !Buffer.isBuffer(asset.raw)) continue
    const rawI18nRef = put(asset.raw)
    if (rawI18nRef >= 0) i18n.push({ name, rawRef: rawI18nRef })
  }
  const header = {
    v: 1,
    key,
    createdAt: Date.now(),
    status: entry.status || 200,
    headers: entry.headers || {},
    etag: entry.etag || '',
    earlyHints: Array.isArray(entry.earlyHints) ? entry.earlyHints : [],
    rawRef,
    variants,
    flight,
    i18n,
    blobLens: blobs.map((b) => b.length),
  }
  let payload
  try {
    payload = Buffer.concat([Buffer.from(`${DISK_HTML_CACHE_MAGIC}${JSON.stringify(header)}\n`, 'utf8'), ...blobs])
  } catch { return false }
  const dir = dirname(file)
  try {
    if (!diskHtmlCacheReadyDirs.has(dir)) {
      await fsp.mkdir(dir, { recursive: true })
      diskHtmlCacheReadyDirs.add(dir)
    }
    const tmp = `${file}.tmp-${process.pid}-${++diskHtmlCacheWriteSeq}`
    try {
      await fsp.writeFile(tmp, payload)
      await fsp.rename(tmp, file)
      diskHtmlCacheKnown.set(key, Date.now())
      return true
    } catch {
      await fsp.rm(tmp, { force: true }).catch(() => {})
      return false
    }
  } catch { return false }
}
async function readDiskHtmlCacheEntry(key) {
  const revision = syncDiskHtmlCacheKnownRevision()
  const file = diskHtmlCacheFilePath(key, revision)
  if (!file) return null
  let buf
  try { buf = await fsp.readFile(file) } catch { return null }
  const magicLen = Buffer.byteLength(DISK_HTML_CACHE_MAGIC, 'utf8')
  if (buf.length <= magicLen) return null
  if (buf.subarray(0, magicLen).toString('utf8') !== DISK_HTML_CACHE_MAGIC) return null
  const nl = buf.indexOf(0x0a, magicLen)
  if (nl < magicLen) return null
  let header
  try { header = JSON.parse(buf.subarray(magicLen, nl).toString('utf8')) } catch { return null }
  if (!header || header.v !== 1 || header.key !== key) return null
  const now = Date.now()
  const createdAt = Number(header.createdAt) || 0
  const { ttl, stale } = loginEntryLifetime(key)
  if (!createdAt || now - createdAt > ttl + stale) return null
  diskHtmlCacheKnown.set(key, createdAt)
  const lens = Array.isArray(header.blobLens) ? header.blobLens : []
  let expected = nl + 1
  for (const rawLen of lens) {
    const len = Number(rawLen)
    if (!Number.isInteger(len) || len <= 0) return null
    expected += len
  }
  if (expected !== buf.length) return null
  const blobs = []
  let offset = nl + 1
  for (const rawLen of lens) {
    const len = Number(rawLen)
    blobs.push(buf.subarray(offset, offset + len))
    offset += len
  }
  const raw = blobs[header.rawRef]
  if (!raw || !raw.length) return null
  const variants = new Map()
  for (const item of Array.isArray(header.variants) ? header.variants : []) {
    if (!item || !item.enc) continue
    const body = blobs[item.bodyRef]
    if (body) variants.set(item.enc, { headers: item.headers || {}, body })
  }
  if (!variants.size) return null
  const entry = {
    status: Number(header.status) || 200,
    headers: header.headers || {},
    raw,
    variants,
    etag: header.etag || '',
    earlyHints: Array.isArray(header.earlyHints) ? header.earlyHints : [],
    expiresAt: createdAt + ttl,
    staleUntil: createdAt + ttl + stale,
  }
  if (header.flight && header.flight.name) {
    const flightRaw = blobs[header.flight.rawRef]
    if (flightRaw) {
      const asset = { raw: flightRaw, br: null, gz: null, brTask: null, gzTask: null, createdAt: now }
      const cache = header.flight.live ? flightLiveCache : flightCache
      if (!cache.has(header.flight.name)) {
        cache.set(header.flight.name, asset)
        if (header.flight.live) pruneFlightCache(flightLiveCache, FLIGHT_LIVE_CACHE_MAX_ENTRIES, FLIGHT_LIVE_CACHE_PROTECT_MS)
        else pruneFlightCache(flightCache, FLIGHT_CACHE_MAX_ENTRIES, FLIGHT_CACHE_PROTECT_MS)
      }
      entry.flightRef = { live: Boolean(header.flight.live), name: header.flight.name, asset }
    }
  }
  for (const item of Array.isArray(header.i18n) ? header.i18n : []) {
    if (!item || !item.name) continue
    const body = blobs[item.rawRef]
    if (body && !flightI18nAssetCache.has(item.name)) {
      flightI18nAssetCache.set(item.name, { raw: body, br: null, gz: null, brTask: null, gzTask: null, createdAt: now })
    }
  }
  rememberContentTemplateEntry(key, entry)
  return entry
}
// 预热完成后把当前活跃构建的水合缓存写回快照：即使不走蓝绿部署，后续进程重启也能直接接管最新缓存。
function persistActivePreparedSnapshot() {
  // 运行期只让切流前备色预热独占落盘；长尾/热门/外壳等后台预热不应把快照永久卡住，
  // 否则任一预热承诺未清空时新增数千条目永远进不了快照，重启后又得从零回源。
  // 写入期间缓存继续服务，已落盘的条目是完整子集，下一轮落盘会自动补齐新增项。
  if (inactiveTargetWarmPromise) return Promise.resolve(false)
  const adopted = adoptedStagedHtml
  if (adopted && ((adopted.entries && adopted.entries.size) || (adopted.dynamicEntries && adopted.dynamicEntries.size))) {
    return Promise.resolve(false)
  }
  const revision = webBuildRevision(activeWebBuildSignature)
  if (!revision) return Promise.resolve(false)
  const manifest = preparedManifestIdentity()
  if (!manifest.jsBuild || !manifest.jsBuiltAt || !manifest.cssBuild || !manifest.cssBuiltAt) return Promise.resolve(false)
  const preparedPublic = new Map()
  for (const [key, entry] of loginCache) {
    if (!entry || !Buffer.isBuffer(entry.raw) || !entry.variants || !entry.variants.size) continue
    preparedPublic.set(key, entry)
  }
  if (!preparedPublic.size) return Promise.resolve(false)
  const preparedDynamic = new Map()
  const prefix = `${revision}\n`
  for (const [cacheKey, entry] of dynamicHtmlCache) {
    if (!cacheKey.startsWith(prefix) || !entry || !Buffer.isBuffer(entry.body)) continue
    preparedDynamic.set(cacheKey.slice(prefix.length), entry)
  }
  return persistPreparedHtmlSnapshot({ revision, preparedPublic, preparedDynamic }, manifest)
}
function schedulePreparedSnapshotPersist() {
  // 固定节拍落盘：持续预热/访客流量会让 dirty 每几百毫秒递增一次，旧写法每次都 clearTimeout
  // 把 5 秒定时器无限向后推，整轮预热期间快照永远写不出去；已在排队时不再重置定时器。
  // 但如果先前因 24 小时冷却把定时器挂到了很久以后，而缓存条目已新增一批（例如新上榜的热门详情页 20 桶），
  // 必须把长定时器换成 5 秒节拍，否则这批新条目要等到明天才随快照落盘，重启后又得重新回源。
  if (preparedSnapshotPersistTimer) {
    const grewMuch = loginCache.size >= lastPreparedSnapshotPublicCount + PREPARED_SNAPSHOT_GROW_DELTA
    if (grewMuch && preparedSnapshotPersistDueAt - Date.now() > 5000) {
      clearTimeout(preparedSnapshotPersistTimer)
      preparedSnapshotPersistTimer = null
      preparedSnapshotPersistDueAt = 0
    } else {
      return
    }
  }
  armPreparedSnapshotPersistTimer(5000)
}
// 运行期不再每 5 分钟重建数百 MB 快照：序列化数千条目会触发大堆 GC 与磁盘写，实测把公网命中页拖出 2~5 秒停顿。
  // 活跃快照改由部署/受控重启窗口落盘，运行期保持内存缓存直接服务。
  const PREPARED_SNAPSHOT_MIN_INTERVAL_MS = 24 * 60 * 60 * 1000
const PREPARED_SNAPSHOT_PREWARM_WRITE_INTERVAL_MS = 300000
function armPreparedSnapshotPersistTimer(delayMs) {
  if (preparedSnapshotPersistTimer) return
  const waitMs = Math.max(1000, delayMs)
  preparedSnapshotPersistDueAt = Date.now() + waitMs
  preparedSnapshotPersistTimer = setTimeout(() => {
    preparedSnapshotPersistTimer = null
    preparedSnapshotPersistDueAt = 0
    if (preparedSnapshotWritePromise || inactiveTargetWarmPromise) {
      if (preparedSnapshotDirtyCount >= 32) armPreparedSnapshotPersistTimer(5000)
      return
    }
    // 任何阶段（启动预热、热门补热、长尾预铺）都至少间隔 5 分钟落盘一次：
    // 否则每新增 64 条就重写数百 MB 快照，实测会连续抢占磁盘和主线程，拖慢同时进行的公网命中请求。
    const sinceSaved = lastPreparedSnapshotSavedAt ? Date.now() - lastPreparedSnapshotSavedAt : Infinity
    if (sinceSaved < PREPARED_SNAPSHOT_PREWARM_WRITE_INTERVAL_MS) {
      if (preparedSnapshotDirtyCount >= 32) {
        armPreparedSnapshotPersistTimer(Math.min(300000, Math.max(5000, PREPARED_SNAPSHOT_PREWARM_WRITE_INTERVAL_MS - sinceSaved + 1000)))
      }
      return
    }
    const remain = lastPreparedSnapshotSavedAt
      ? PREPARED_SNAPSHOT_MIN_INTERVAL_MS - (Date.now() - lastPreparedSnapshotSavedAt)
      : 0
    const grewMuch = loginCache.size >= lastPreparedSnapshotPublicCount + PREPARED_SNAPSHOT_GROW_DELTA
    if (remain > 0 && !grewMuch) {
      if (preparedSnapshotDirtyCount >= 32) armPreparedSnapshotPersistTimer(remain)
      return
    }
    const pending = preparedSnapshotDirtyCount
    if (pending < 32) return
    preparedSnapshotDirtyCount = 0
    persistActivePreparedSnapshot().then((ok) => {
      if (!ok) {
        preparedSnapshotDirtyCount += pending
        if (preparedSnapshotDirtyCount >= 32) armPreparedSnapshotPersistTimer(5000)
      } else if (preparedSnapshotDirtyCount >= 32) {
        armPreparedSnapshotPersistTimer(5000)
      }
    }).catch(() => {
      preparedSnapshotDirtyCount += pending
      if (preparedSnapshotDirtyCount >= 32) armPreparedSnapshotPersistTimer(5000)
    })
  }, waitMs)
  preparedSnapshotPersistTimer.unref?.()
}
// 动态外壳/公开页新增到一定量后，空闲 5 秒自动把最新缓存写回预水合快照，重启后无需重新回源补齐。
function notePreparedCacheMutation() {
  if (preparedSnapshotSuppressDirty) return
  preparedSnapshotDirtyCount += 1
  if (preparedSnapshotDirtyCount >= 32) schedulePreparedSnapshotPersist()
}
let restoredPublicHydratePromise = null
function hydrateRestoredPublicEntries() {
  const adopted = adoptedStagedHtml
  if (!adopted || !adopted.restoredFromDisk || !adopted.entries.size) return Promise.resolve()
  if (restoredPublicHydratePromise) return restoredPublicHydratePromise
  const epoch = prewarmEpoch
  const keys = [...adopted.entries.keys()]
  let cursor = 0
  const worker = async () => {
    while (cursor < keys.length && epoch === prewarmEpoch) {
      const key = keys[cursor++]
      if (adoptedStagedHtml !== adopted || !adopted.entries.has(key)) continue
      const result = await runPrewarmPageJob(() => refreshLogin(key, prewarmHeadersForKey(key), { lowPriority: true, deriveCurrency: true }), epoch).catch(() => null)
      if (result && result.entry) {
        try { prewarmEntryFlightEncodings(result.entry) } catch {}
      }
    }
  }
  const p = Promise.all([worker(), worker()]).catch(() => {}).finally(() => {
    if (restoredPublicHydratePromise === p) restoredPublicHydratePromise = null
    if (epoch === prewarmEpoch) setTimeout(() => { backfillDerivedCurrencyEntriesFromCache().catch(() => {}) }, 1500).unref?.()
  })
  restoredPublicHydratePromise = p
  return p
}
async function storeStagedInactiveEntry(sha, kind, key, url, status, headers, raw) {
  if (!key || !raw || status !== 200) return
  if (raw.length > STAGED_INACTIVE_HTML_MAX_BYTES) return
  if (!/^text\/html/i.test(String(headers['content-type'] || ''))) return
  if (headers['set-cookie'] || headers['content-encoding']) return
  const bucket = adoptedStagedHtml && adoptedStagedHtml.revision === sha ? adoptedStagedHtml : stagedBucketForBuild(sha)
  const entries = kind === 'dynamic' ? bucket.dynamicEntries : bucket.entries
  if (!entries) return
  const total = bucket.entries.size + bucket.dynamicEntries.size
  if (total >= STAGED_INACTIVE_HTML_MAX_ROUTES && !entries.has(key)) return
  const cleanHeaders = {}
  for (const [name, value] of Object.entries(headers || {})) {
    if (!HOP_BY_HOP.includes(name.toLowerCase())) cleanHeaders[name] = value
  }
  delete cleanHeaders['content-encoding']
  delete cleanHeaders['content-length']
  delete cleanHeaders.etag
  delete cleanHeaders.date
  const body = await new Promise((resolve, reject) => {
    zlib.brotliCompress(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 3 } }, (err, out) => (err ? reject(err) : resolve(out)))
  })
  entries.set(key, { key, url, status, headers: cleanHeaders, body })
}
function storeStagedInactiveHtml(sha, key, url, status, headers, raw) {
  return storeStagedInactiveEntry(sha, 'public', key, url, status, headers, raw)
}
function storeStagedInactiveDynamicHtml(sha, key, url, status, headers, raw) {
  return storeStagedInactiveEntry(sha, 'dynamic', key, url, status, headers, raw)
}
function requestInactiveTargetRoute(port, route, opts = {}) {
  const capture = Boolean(opts.capture)
  return new Promise((resolve) => {
    let settled = false
    let status = 0
    let resHeaders = {}
    const chunks = []
    let total = 0
    let overflow = false
    const timeoutMs = Math.max(500, Number(opts.timeoutMs) || 8000)
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(overallTimer)
      resolve(value)
    }
    const done = (reachable, ok, timedOut = false) => {
      finish({ reachable, ok, timedOut, status, headers: resHeaders, raw: capture && !overflow && chunks.length ? Buffer.concat(chunks) : null })
    }
    const req = http.request({
      host: '127.0.0.1',
      port,
      method: 'GET',
      path: route,
      timeout: timeoutMs,
      headers: opts.headers || {
        host: HOST || 'fast.aizhs.top',
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'zh-CN,zh;q=0.9',
        'accept-encoding': 'identity',
        'user-agent': 'ihui-edge-inactive-target-warm/1',
      },
    }, (res) => {
      status = res.statusCode || 0
      resHeaders = { ...res.headers }
      if (capture) {
        res.on('data', (chunk) => {
          total += chunk.length
          if (total <= STAGED_INACTIVE_HTML_MAX_BYTES) chunks.push(chunk)
          else { overflow = true; chunks.length = 0 }
        })
      } else {
        res.resume()
      }
      res.on('end', () => done(true, status >= 200 && status < 400))
      res.on('error', () => done(false, false))
      res.on('aborted', () => done(false, false))
    })
    const overallTimer = setTimeout(() => { try { req.destroy() } catch {} ; done(false, false, true) }, timeoutMs)
    req.on('timeout', () => { try { req.destroy() } catch {} ; done(false, false, true) })
    req.on('error', () => done(false, false))
    req.end()
  })
}
function brotliDecompressAsync(buf) {
  return new Promise((resolve, reject) => {
    zlib.brotliDecompress(buf, (err, out) => (err ? reject(err) : resolve(out)))
  })
}

// 备色预热完成后、切流之前，直接用目标色预构建清单把暂存原始 HTML 预水合成最终缓存条目：
// JS/CSS 合并包改写和 br/gzip 压缩全部提前做完，切流 adoption 时直接灌入内存，首个访客即 HIT。
// 否则 adoption 后 241 个公开页要等第一个请求逐个现场解压+改写+压缩，20 路并发首访实测 1.4~1.5 秒。
function readStagedPrepManifest(file, kind, expectedBuild) {
  try {
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    if (!manifest || manifest.version !== 1 || String(manifest.build || '') !== expectedBuild) return null
    if (kind === 'js') {
      if (!manifest.core || !Array.isArray(manifest.coreChunks) || !manifest.routes) return null
      manifest.patternResolvers = Array.isArray(manifest.patterns)
        ? manifest.patterns
            .map((p) => {
              if (!p || typeof p.key !== 'string' || typeof p.regex !== 'string' || !manifest.routes[p.key]) return null
              try { return { key: p.key, regex: new RegExp(p.regex) } } catch { return null }
            })
            .filter(Boolean)
        : []
      return manifest
    }
    if (!manifest.routes) return null
    return manifest
  } catch {
    return null
  }
}

function loadStagedPrepManifestOverride(targetColor, sha) {
  const expectedBuild = `${targetColor}:${sha}`
  const js = readStagedPrepManifest(join(JS_BUNDLE_DIR, `manifest.prebuild-${targetColor}.json`), 'js', expectedBuild)
  const css = readStagedPrepManifest(join(CSS_BUNDLE_DIR, `manifest.prebuild-${targetColor}.json`), 'css', expectedBuild)
  if (!js || !css) return null
  const hasTurbopackRuntime = js.coreChunks.some((u) => typeof u === 'string' && /\/turbopack-[^/]+\.js$/.test(u))
  return {
    jsBundleManifest: js,
    jsBundleCoreChunks: hasTurbopackRuntime ? new Set(js.coreChunks.filter((u) => typeof u === 'string')) : null,
    cssBundleManifest: css,
  }
}

async function prepareStagedInactiveEntriesForCutover(bucket, targetColor, sha, isCancelled, onProgress) {
  // 2026-12-30 极致提速：minimal 预热档直接跳过切流前预水合（不再等预构建清单最多 60s，
  // 也不做 6~14s 的整页预压缩），切流后按需水合并由边缘回源兜底；实测跳过时切流健康门禁照常通过。
  const prewarmScopeNow = String(process.env.IHUI_LOCAL_EDGE_PREWARM_SCOPE || 'minimal').trim().toLowerCase()
  if (prewarmScopeNow === 'minimal' && process.env.IHUI_LOCAL_EDGE_FORCE_PREHYDRATE !== '1') {
    console.log(`${new Date().toISOString()} staged prehydrate skipped: minimal 模式跳过切流前预水合（切流后按需水合） ${targetColor}:${sha.slice(0, 10)}`)
    return { publicPrepared: 0, dynamicPrepared: 0, skipped: true }
  }
  let manifestOverride = loadStagedPrepManifestOverride(targetColor, sha)
  // 备色预热与切流前预构建并行：预热跑得快时目标色预构建清单可能还没落盘，等它最多 60 秒再预水合。
  for (let i = 0; !manifestOverride && i < 60 && !isCancelled(); i++) {
    if (i === 0) {
      console.log(`${new Date().toISOString()} staged prehydrate waiting for prebuild manifests ${targetColor}:${sha.slice(0, 10)}`)
    }
    await new Promise((r) => setTimeout(r, 1000))
    manifestOverride = loadStagedPrepManifestOverride(targetColor, sha)
  }
  if (!manifestOverride) {
    console.log(`${new Date().toISOString()} staged prehydrate skipped: prebuild manifests missing/invalid for ${targetColor}:${sha.slice(0, 10)}`)
    return { publicPrepared: 0, dynamicPrepared: 0, skipped: true }
  }
  // 切流速度优化：默认只预水合高频优先页（热公开页/下载/首页/定价/资讯优先，其次按序），
  // 其余暂存原始 HTML 保留给切流后活跃色增量水合，避免切流等待门被数千页重压缩拖到分钟级。
  const allPublicStaged = [...bucket.entries.values()].filter((staged) => staged && staged.key)
  const publicPrehydrateMaxRaw = Number(process.env.IHUI_LOCAL_EDGE_PREHYDRATE_PUBLIC_MAX || 0)
  const publicPrehydrateMax = publicPrehydrateMaxRaw > 0 ? Math.floor(publicPrehydrateMaxRaw) : Math.min(allPublicStaged.length, 40)
  // 下载页与首页/定价/资讯全语言桶置顶：无论路由排序如何，切流瞬间这些高频页在所有语言下都已就绪，
  // 不会出现下载页某种语言首访退回按需水合而慢几百毫秒。
  const hotPublicStaged = allPublicStaged.filter((staged) => {
    const key = String(staged.key)
    const url = String(staged.url || '')
    return url === '/' || url === '/login' || /\/download\//.test(key) || /\/\||\/(faq|pricing|news|docs|models)(\/|\||$)/.test(key)
  })
  const hotPublicKeys = new Set(hotPublicStaged.map((staged) => staged.key))
  const publicItems = [...hotPublicStaged, ...allPublicStaged.filter((staged) => !hotPublicKeys.has(staged.key))].slice(0, publicPrehydrateMax)
  const allDynamicStaged = [...bucket.dynamicEntries.entries()]
  const dynamicLinesOf = (descriptor) => String(descriptor || '').split('\n')
  const isDefaultDynamic = ([descriptor]) => { const lines = dynamicLinesOf(descriptor); return lines.length >= 4 && lines[3] === 'locale=&ihui-display-currency=' }
  const coreDynamicRoutes = new Set(APP_SHELL_CORE_ROUTES)
  const isCoreDynamic = ([descriptor]) => coreDynamicRoutes.has(String(dynamicLinesOf(descriptor)[1] || ''))
  const coreDynamicItems = allDynamicStaged.filter(isCoreDynamic)
  const coreDynamicSet = new Set(coreDynamicItems.map(([descriptor]) => descriptor))
  const coreDefaultDynamicItems = coreDynamicItems.filter(isDefaultDynamic)
  const coreOtherDynamicItems = coreDynamicItems.filter((item) => !isDefaultDynamic(item))
  const defaultDynamicItems = allDynamicStaged.filter((item) => !coreDynamicSet.has(item[0]) && isDefaultDynamic(item))
  const preferredDynamicSet = new Set([...coreDynamicItems, ...defaultDynamicItems].map(([descriptor]) => descriptor))
  const dynamicPriorityOrdered = [...coreDefaultDynamicItems, ...defaultDynamicItems, ...coreOtherDynamicItems, ...allDynamicStaged.filter(([descriptor]) => !preferredDynamicSet.has(descriptor))]
  // 切流速度优化：默认只预水合核心动态外壳 + 默认中文桶等优先桶，其余桶切流后增量水合。
  const dynamicPrehydrateMaxRaw = Number(process.env.IHUI_LOCAL_EDGE_PREHYDRATE_DYNAMIC_MAX || 0)
  const dynamicPrehydrateMax = dynamicPrehydrateMaxRaw > 0 ? Math.floor(dynamicPrehydrateMaxRaw) : Math.min(dynamicPriorityOrdered.length, 24)
  const dynamicItems = dynamicPriorityOrdered.slice(0, dynamicPrehydrateMax)
  const preparedPublic = new Map()
  const preparedDynamic = new Map()
  let lastCheckpointPrepared = 0
  const report = () => {
    const totalPrepared = preparedPublic.size + preparedDynamic.size
    // 预水合会连续生成数 GB 的临时 HTML 字符串；每积累约 512 条主动回收一次。异步回收压不住分配速度时，
    // 在无人访问间隙做一次同步整堆回收，把临时垃圾挡在约 1GB 内，避免边缘内存冲到 5GB 级峰值甚至触发堆上限。
    if (totalPrepared - lastCheckpointPrepared >= 512) {
      lastCheckpointPrepared = totalPrepared
      const heapUsed = process.memoryUsage().heapUsed
      const visitorQuietMs = Date.now() - (Number(lastUserRequestAt) || 0)
      if (heapUsed > 512 * 1024 * 1024 && visitorQuietMs > 400) runEdgeMajorGcSync('prehydrate-checkpoint')
      else scheduleEdgeAsyncMajorGc('prehydrate-checkpoint')
    }
    if (onProgress) onProgress(preparedPublic.size, preparedDynamic.size)
  }
  // 预水合与线上请求共用主线程：真实访客刚请求过 HTML 时短暂让路，避免部署等待窗口里把线上命中页拖成秒级尾延迟。
  // 但让路最多只持续 2 秒：远控会话（activeRemoteWsSockets 长期 >0）或持续访问会让无限等待把切流前
  // 预热门拖到 30 分钟超时、部署轮反复失败；超预算后仍逐条 setImmediate 让出事件循环，保证切流能完成。
  const visitorYieldDeadline = Date.now() + 2000
  const waitForVisitorIdle = async () => {
    while (!isCancelled() && Date.now() < visitorYieldDeadline && (activeRemoteWsSockets > 0 || Date.now() - lastUserRequestAt < 800)) {
      await new Promise((r) => setTimeout(r, 120))
    }
  }
  const publicWorker = async (cursorRef) => {
    while (cursorRef.i < publicItems.length) {
      if (isCancelled()) return
      await waitForVisitorIdle()
      if (isCancelled()) return
      const staged = publicItems[cursorRef.i++]
      const key = staged.key
      try {
        const raw = await brotliDecompressAsync(staged.body)
        // 解压后立刻丢掉暂存压缩体引用：全部 5000+ 条暂存在切流前预水合期间若一直留在内存，
        // 会与新生成的预水合快照正文叠加约 1GB，把边缘推到 V8 堆上限。
        staged.body = null
        if (isCancelled()) return
        let entry = await buildLoginEntryFromRaw(
          requestPathForKey(key),
          prewarmHeadersForKey(key),
          staged.status || 200,
          { ...(staged.headers || {}) },
          raw,
          { lowPriority: true, manifestOverride },
        )
        if (isCancelled()) return
        entry = await finalizeLoginEntry(key, entry)
        if (isCancelled()) return
        preparedPublic.set(key, entry)
        bucket.entries.delete(key)
        report()
        // 显式币种桶直接由刚预水合好的 auto 基页在本地派生并压好，不再额外打一遍上游 SSR；
        // 全部语言/币种提前进快照，切流与重启后首访无需现场整页改写。
        const derived = deriveCurrencyTargetForBase(key)
        if (derived && !preparedPublic.has(derived.key)) {
          restoreFlightAssetRef(entry)
          const derivedRaw = deriveCurrencyHtml(entry.raw, derived.target)
          if (derivedRaw) {
            const derivedHeaders = { ...entry.headers }
            retargetFlightLinkHeader(derivedHeaders, derivedRaw)
            delete derivedHeaders['content-length']
            delete derivedHeaders['date']
            delete derivedHeaders['etag']
            if (isCancelled()) return
            const derivedEntry = await finalizeLoginEntry(derived.key, { status: entry.status, headers: derivedHeaders, raw: derivedRaw, variants: new Map() })
            if (isCancelled()) return
            preparedPublic.set(derived.key, derivedEntry)
            report()
          }
        }
      } catch (err) {
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} staged prehydrate public failed ${key}: ${err && err.message}`)
        }
      }
      // 逐条让出事件循环：预水合与线上流量共用主线程，连做数千页变换时必须给访客请求插队机会。
      await new Promise((r) => setImmediate(r))
    }
  }
  const publicCursor = { i: 0 }
  const publicWorkerRaw = Number(process.env.IHUI_LOCAL_EDGE_PREHYDRATE_PUBLIC_WORKERS || 0)
  const publicWorkerCount = publicWorkerRaw > 0 ? Math.max(1, Math.min(12, Math.floor(publicWorkerRaw))) : 8
  const publicWorkers = Array.from({ length: Math.min(publicWorkerCount, Math.max(1, publicItems.length)) }, () => publicWorker(publicCursor))
  await Promise.all(publicWorkers)
  if (isCancelled()) return { publicPrepared: 0, dynamicPrepared: 0, cancelled: true }

  const dynamicTasks = []
  for (const [descriptor, staged] of dynamicItems) {
    const route = String(staged && staged.url || '')
    if (!route.startsWith('/')) continue
    const bucket = APP_SHELL_PREWARM_BUCKETS.find((b) =>
      dynamicStagedDescriptor(HOST, route, b.lang, b.cookie || '') === descriptor)
    if (!bucket) continue
    dynamicTasks.push({ descriptor, staged, route, lang: bucket.lang, cookie: bucket.cookie || '' })
  }
  const defaultDynamicWorkers = Math.max(2, Math.min(12, (typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length) - 4))
  const dynamicWorkerRaw = Number(process.env.IHUI_LOCAL_EDGE_PREHYDRATE_WORKERS || 0)
  const dynamicWorkerCount = dynamicWorkerRaw > 0 ? Math.floor(dynamicWorkerRaw) : defaultDynamicWorkers
  let dynamicPoolHandled = false
  if (dynamicTasks.length > 0 && dynamicWorkerCount > 0) {
    try {
      // 动态外壳多语言/币种桶是单线程 CPU 密集整页变换；用多个工作线程并行利用多核，
      // 把全量预水合从单核串行压进切流等待窗，主线程继续优先服务线上访客。
      const poolSize = Math.min(dynamicWorkerCount, dynamicTasks.length)
      await new Promise((resolve, reject) => {
        const workers = []
        const pending = new Map()
        let next = 0
        let completed = 0
        let settled = false
        const cleanup = () => {
          for (const w of workers) {
            try { w.postMessage({ type: 'shutdown' }) } catch {}
            try { w.terminate().catch(() => {}) } catch {}
          }
        }
        const finish = () => {
          if (settled) return
          settled = true
          cleanup()
          resolve()
        }
        const fail = (err) => {
          if (settled) return
          settled = true
          cleanup()
          reject(err)
        }
        const feed = (w) => {
          if (settled) return
          if (isCancelled()) { finish(); return }
          if (next >= dynamicTasks.length) return
          const task = dynamicTasks[next]
          const id = next++
          pending.set(id, task)
          try {
            const bodyCopy = new Uint8Array(task.staged.body)
            w.postMessage({
              type: 'task', id, route: task.route, lang: task.lang, cookie: task.cookie,
              sharedSafe: !isAuthShellPathname(String(task.route || '').split('?')[0]),
              status: task.staged.status || 200, headers: task.staged.headers || {}, body: bodyCopy,
            }, [bodyCopy.buffer])
            // 转交后原暂存 Buffer 已 detach，及时清引用，结果回传后只保留预水合正文一份。
            task.staged.body = null
          } catch (err) {
            pending.delete(id)
            fail(err)
          }
        }
        for (let i = 0; i < poolSize; i += 1) {
          let w
          try {
            w = new Worker(new URL(import.meta.url), {
              workerData: { ihuiPrehydrateWorker: true, targetColor, sha, host: HOST },
            })
          } catch (err) { fail(err); return }
          workers.push(w)
          w.on('message', (msg) => {
            if (settled) return
            if (!msg) return
            if (msg.type === 'ready') { feed(w); return }
            if (msg.type !== 'result') return
            const task = pending.get(msg.id)
            pending.delete(msg.id)
            completed += 1
            if (task) {
              if (msg.error) {
                if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
                  console.log(`${new Date().toISOString()} staged prehydrate dynamic failed ${task.route}: ${msg.error}`)
                }
              } else if (!msg.skip && msg.body) {
                try {
                  registerWorkerPrehydratedAssets(msg)
                  const body = Buffer.from(msg.body.buffer, msg.body.byteOffset, msg.body.byteLength)
                  const entry = finalizeDynamicHtmlCacheEntry(msg.status, msg.headers, body, msg.compressible, msg.rewrote)
                  if (entry) {
                    preparedDynamic.set(task.descriptor, entry)
                    bucket.dynamicEntries.delete(task.descriptor)
                    report()
                  }
                } catch (err) {
                  if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
                    console.log(`${new Date().toISOString()} staged prehydrate dynamic finalize failed ${task.route}: ${err && err.message}`)
                  }
                }
              }
            }
            if (isCancelled() || completed >= dynamicTasks.length) finish()
            else feed(w)
          })
          w.on('error', (err) => fail(err))
          w.on('exit', (code) => {
            if (!settled && code !== 0) fail(new Error(`prehydrate worker exited ${code}`))
          })
        }
      })
      dynamicPoolHandled = true
    } catch (err) {
      console.log(`${new Date().toISOString()} staged prehydrate worker pool failed, fallback sequential: ${err && err.message}`)
    }
  }
  if (!dynamicPoolHandled) {
    const dynamicWorker = async (cursorRef) => {
      while (cursorRef.i < dynamicItems.length) {
        if (isCancelled()) return
        await waitForVisitorIdle()
        if (isCancelled()) return
        const [descriptor, staged] = dynamicItems[cursorRef.i++]
        const route = String(staged && staged.url || '')
        if (!route.startsWith('/')) continue
        try {
          const bucket = APP_SHELL_PREWARM_BUCKETS.find((b) =>
            dynamicStagedDescriptor(HOST, route, b.lang, b.cookie || '') === descriptor)
          if (!bucket) continue
          const syntheticReq = {
            method: 'GET',
            url: route,
            headers: {
              host: HOST,
              accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'accept-language': bucket.lang,
              'x-ihui-edge-prewarm': '1',
              ...(bucket.cookie ? { cookie: bucket.cookie } : {}),
            },
          }
          const raw = await brotliDecompressAsync(staged.body)
          staged.body = null
          if (isCancelled()) return
          const routePath = route.split('?')[0]
          const bundleKey = resolveBundleRouteKey(routePath, manifestOverride.jsBundleManifest) || routePath
          const outHeaders = applyAltSvc({ ...(staged.headers || {}) })
          const built = await transformDynamicHtmlResponse(
            syntheticReq,
            bundleKey,
            Number(staged.status) || 200,
            outHeaders,
            raw,
            { lowPriority: true, manifestOverride, allowSharedAsset: !isAuthShellPathname(routePath) },
          )
          if (isCancelled()) return
          if (!built || built.status !== 200 || !built.compressible) continue
          const entry = finalizeDynamicHtmlCacheEntry(built.status, built.outHeaders, built.body, built.compressible, built.rewrote)
          if (!entry) continue
          preparedDynamic.set(descriptor, entry)
          bucket.dynamicEntries.delete(descriptor)
          report()
        } catch (err) {
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
            console.log(`${new Date().toISOString()} staged prehydrate dynamic failed ${route}: ${err && err.message}`)
          }
        }
        await new Promise((r) => setImmediate(r))
      }
    }
    const dynamicCursor = { i: 0 }
    const dynamicWorkers = Array.from({ length: Math.min(2, Math.max(1, dynamicItems.length)) }, () => dynamicWorker(dynamicCursor))
    await Promise.all(dynamicWorkers)
  }
  if (isCancelled()) return { publicPrepared: 0, dynamicPrepared: 0, cancelled: true }
  bucket.preparedPublic = preparedPublic
  bucket.preparedDynamic = preparedDynamic
  return { publicPrepared: preparedPublic.size, dynamicPrepared: preparedDynamic.size }
}

function prewarmInactiveWebTarget() {
  if (!(INTERNAL_HTTP_PORT > 0)) return
  const now = Date.now()
  if (now - inactiveTargetWarmLastCheckAt < INACTIVE_TARGET_WARM_INTERVAL_MS) return
  inactiveTargetWarmLastCheckAt = now
  let state = null
  try { state = JSON.parse(readFileSync(ACTIVE_WEB_BG_FILE, 'utf8')) } catch { return }
  const active = state && (state.active === 'blue' || state.active === 'green') ? state.active : ''
  if (!active) return
  const targetColor = active === 'blue' ? 'green' : 'blue'
  const port = Number(state[targetColor]) > 0 ? Number(state[targetColor]) : 0
  if (!port) return
  const shaFile = join(ACTIVE_WEB_DIR, `.next-${targetColor}`, 'IHUI_BUILD_SHA')
  let sha = ''
  let mtimeMs = 0
  try { sha = readFileSync(shaFile, 'utf8').trim() } catch { return }
  try { mtimeMs = statSync(shaFile).mtimeMs || 0 } catch { return }
  if (!sha || sha === 'nosha') return
  // 只预热本次进程启动之后刚写入的目标构建标记，避免启动时把上一轮遗留的备色再白白打一遍。
  // 但部署预热途中边缘进程若被重启，先前同一目标未完成的进度状态仍在：允许在 1 小时内续跑，避免切流等待门永远等不到。
  let resumeRecentIncomplete = false
  if (!(mtimeMs > EDGE_PROCESS_STARTED_AT - 60000)) {
    try {
      const prev = JSON.parse(readFileSync(INACTIVE_PREWARM_STATE_FILE, 'utf8'))
      resumeRecentIncomplete = Boolean(
        prev && prev.color === targetColor && prev.sha === sha
        && prev.completed !== true && prev.startedAt
        && now - Number(prev.startedAt || 0) < 3600000,
      )
    } catch {}
    if (!resumeRecentIncomplete) return
  }
  // 换槽后原活跃色变成“非活跃”，它上面还是刚下线的旧构建：标记早于切流时刻就不再预热。
  if (lastActiveWebColorChangeAt && mtimeMs < lastActiveWebColorChangeAt - 5000) return
  // 切流前先拿到当前公开动态路由，补齐分类/标签/资讯等无法模板派生的少量动态页，并取故事/文章各一条做模板种子；
  // 数千条可模板克隆的长尾详情页不再等待全量分页发现，避免白白拖慢切流前预热启动。
  if (!discoveredDynamicContentRoutesAt) {
    if (!inactiveContentDiscoveryStarted) {
      inactiveContentDiscoveryStarted = true
      discoverHotDynamicPrewarmRoutes()
        .catch(() => {}).finally(() => { inactiveContentDiscoveryStarted = false })
    }
    return
  }
  const key = `${targetColor}:${sha}:${Math.round(mtimeMs)}`
  if (inactiveTargetWarmPromise) {
    // 目标色构建在预热途中被新一轮部署换掉：立即作废旧任务，下一拍按新构建重新排队。
    if (key !== inactiveTargetWarmSeenKey) inactiveTargetWarmGeneration += 1
    return
  }
  if (key === inactiveTargetWarmSeenKey) return
  inactiveTargetWarmSeenKey = key
  const generation = inactiveTargetWarmGeneration
  const isCancelled = () => activeWebColor !== active ? true : inactiveTargetWarmGeneration !== generation
  const startActive = active
  // 备色切流前预热：内容长尾已由模板克隆接管，这里只铺全部静态公开页 × 10 语言桶 + 全部应用外壳 × 11 语言/币种桶
  // 与少量非模板动态页，合计约 5000 个桶（远低于此前 10k+ 内容路由 × 10 语言导致 OOM 的量级）。
  // 不再默认截前 96 条路由：截断会把应用外壳和大量静态外语桶留给切流后首访，实测拖出 0.6~1.7 秒冷回源。
  const warmRoutesRaw = Number(process.env.IHUI_LOCAL_EDGE_INACTIVE_PREWARM_MAX_ROUTES || 0)
  const warmRoutesMax = warmRoutesRaw > 0 ? Math.floor(warmRoutesRaw) : 0
  const allWarmRoutes = inactiveTargetWarmRoutes()
  // 2026-12-30 极致提速：默认只预热超核心入口(约 20 条路由)，其余页面切流后按需现场渲染/水合。
  // 实测 223 条预热任务在单实例 Next 上串行 CPU 约 45~60s，是切流前置闸的最大关键路径；
  // 收敛到超核心后预热约 15~20s，同时减少与边缘预构建抢 CPU 的并发请求。
  // 需要旧行为时可用 IHUI_LOCAL_EDGE_PREWARM_SCOPE=critical 或 full 恢复。
  const prewarmScopeRaw = String(process.env.IHUI_LOCAL_EDGE_PREWARM_SCOPE || 'minimal').trim().toLowerCase()
  const criticalRouteSet = new Set([
    ...INACTIVE_TARGET_CORE_PUBLIC_ROUTES,
    ...INACTIVE_TARGET_APP_SHELL_CORE_ROUTES,
    ...INACTIVE_TARGET_PRIORITY_ROUTES,
    ...PREWARM_TOP_ROUTES,
    '/', '/login',
  ])
  const minimalRouteSet = new Set([
    '/', '/login', '/pricing', '/news', '/models', '/docs', '/vip',
    '/download/desktop', '/download/android-apk', '/models/pricing', '/status',
    '/sso/login', '/dashboard', '/workspace', '/assets', '/settings', '/apps',
    '/en', '/en/pricing', '/chat',
  ])
  // minimal 档：仅首页/登录/定价保留全部语言桶，其余超核心页只保底中文默认桶 + 英文桶。
  const minimalAllLangsRoutes = new Set(['/', '/login', '/pricing'])
  const scopedWarmRoutes = prewarmScopeRaw === 'full'
    ? allWarmRoutes
    : prewarmScopeRaw === 'critical'
      ? allWarmRoutes.filter((route) => criticalRouteSet.has(route))
      : allWarmRoutes.filter((route) => minimalRouteSet.has(route))
  const routes = warmRoutesMax > 0 ? scopedWarmRoutes.slice(0, warmRoutesMax) : scopedWarmRoutes
  const routeTasks = []
  for (const route of routes) {
    const stagePlan = inactiveStagedPlan(route)
    const tasks = []
    if (stagePlan && stagePlan.kind === 'public') {
      // 静态公开页（含每类内容模板种子）全部铺满 10 个 auto 语言桶，切流/重启瞬间任意语言首访都直接命中。
      // minimal 档：仅 /、/login、/pricing 铺满多语言桶，其余超核心公开页只保底默认桶+英文桶。
      const variantPlans = inactiveStagedPublicVariantPlans(route, stagePlan)
      const planList = prewarmScopeRaw === 'minimal' && !minimalAllLangsRoutes.has(route)
        ? [stagePlan, ...variantPlans.filter((plan) => String(plan.key).includes('en|auto|en|'))]
        : [stagePlan, ...variantPlans]
      for (const plan of planList) {
        tasks.push({ route, kind: 'public', key: plan.key, headers: plan.headers })
      }
    } else if (stagePlan && stagePlan.kind === 'dynamic') {
      const seen = new Set()
      const addDynamicTask = (descriptor, headers) => {
        if (!descriptor || seen.has(descriptor)) return
        seen.add(descriptor)
        tasks.push({ route, kind: 'dynamic', key: descriptor, headers })
      }
      addDynamicTask(stagePlan.key, stagePlan.headers)
      // 顶部/核心路由保留全部 11 个语言/币种桶；长尾外壳只切流前铺默认中文与英文桶，其余切流后增量预热。
      const isPriorityShell = route === '/' || route === '/login' || PREWARM_TOP_ROUTES.has(route)
      const shellBucketIndexes = isPriorityShell ? [0, 1, 4, 8, 9, 10, 2, 3, 6, 5, 7] : [0, 1]
      for (const bucketIndex of shellBucketIndexes) {
        const bucket = APP_SHELL_PREWARM_BUCKETS[bucketIndex]
        if (!bucket) continue
        const descriptor = dynamicStagedDescriptor(HOST, route, bucket.lang, bucket.cookie || '')
        const headers = {
          host: HOST || 'fast.aizhs.top',
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': bucket.lang,
          'accept-encoding': 'identity',
          'user-agent': 'ihui-edge-inactive-target-warm/1',
        }
        if (bucket.cookie) headers.cookie = bucket.cookie
        addDynamicTask(descriptor, headers)
      }
    } else {
      tasks.push({ route, kind: 'warm', key: '', headers: undefined })
    }
    routeTasks.push(tasks)
  }
  // 按“轮次”展开而不是每条路由一次性串行跑完 10 个桶：默认桶全员优先，任何慢路由不会堵住整条队列。
  const maxRounds = routeTasks.reduce((max, list) => Math.max(max, list.length), 0)
  const tasks = []
  for (let round = 0; round < maxRounds; round++) {
    for (const list of routeTasks) {
      if (round < list.length) tasks.push(list[round])
    }
  }
  const startedAt = Date.now()
  const prewarmState = {
    color: targetColor,
    sha,
    total: tasks.length,
    ok: 0,
    fail: 0,
    processed: 0,
    completed: false,
    stopped: false,
    startedAt,
    updatedAt: startedAt,
  }
  writeInactivePrewarmState(prewarmState)
  stagedBucketForBuild(sha)
  const promise = (async () => {
    let cursor = 0
    let ok = 0
    let fail = 0
    let processed = 0
    const failedSamples = []
    const worker = async () => {
      while (cursor < tasks.length && !isCancelled()) {
        const task = tasks[cursor++]
        let result = { reachable: false, ok: false, timedOut: false }
        for (let attempt = 0; attempt < 20 && !isCancelled(); attempt++) {
          result = await requestInactiveTargetRoute(port, task.route, task.headers ? { capture: true, headers: task.headers, timeoutMs: 30000 } : { timeoutMs: 30000 })
          if (result.ok || result.reachable || result.timedOut) break
          // 目标色实例可能刚被拉起尚未监听：只对连接失败做短重试；HTTP 5xx 或超时不重试，避免单条慢路由卡住全局队列。
          await new Promise((r) => setTimeout(r, 300))
        }
        if (isCancelled()) break
        if (result.ok) {
          ok += 1
          if (task.kind !== 'warm' && result.raw && task.key) {
            try {
              if (task.kind === 'dynamic') {
                await storeStagedInactiveDynamicHtml(sha, task.key, task.route, result.status, result.headers, result.raw)
              } else {
                await storeStagedInactiveHtml(sha, task.key, task.route, result.status, result.headers, result.raw)
              }
            } catch {}
          }
        } else {
          fail += 1
          if (failedSamples.length < 12) failedSamples.push(`${task.route} status=${result.status || 0}${result.timedOut ? ' timeout' : ''}`)
        }
        processed += 1
        if (processed % 16 === 0 || processed === tasks.length) {
          prewarmState.ok = ok
          prewarmState.fail = fail
          prewarmState.processed = processed
          prewarmState.updatedAt = Date.now()
          writeInactivePrewarmState(prewarmState)
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(INACTIVE_TARGET_WARM_CONCURRENCY, Math.max(1, tasks.length)) }, worker))
    const bucket = stagedInactiveHtmlByRevision.get(sha)
    const stagedCount = bucket ? bucket.entries.size + bucket.dynamicEntries.size : 0
    const adoptedCount = adoptedStagedHtml && adoptedStagedHtml.revision === sha
      ? adoptedStagedHtml.entries.size + adoptedStagedHtml.dynamicEntries.size : 0
    let stopped = isCancelled()
    let prep = { publicPrepared: 0, dynamicPrepared: 0 }
    if (!stopped && bucket) {
      prewarmState.phase = 'prehydrating'
      prewarmState.updatedAt = Date.now()
      writeInactivePrewarmState(prewarmState)
      const prepStartedAt = Date.now()
      let lastProgressWriteAt = 0
      try {
        prep = await prepareStagedInactiveEntriesForCutover(
          bucket,
          targetColor,
          sha,
          isCancelled,
          (publicPrepared, dynamicPrepared) => {
            const now = Date.now()
            if (now - lastProgressWriteAt < 1000) return
            lastProgressWriteAt = now
            prewarmState.prepared = publicPrepared + dynamicPrepared
            prewarmState.updatedAt = now
            writeInactivePrewarmState(prewarmState)
          },
        )
      } catch (err) {
        console.log(`${new Date().toISOString()} staged prehydrate failed ${targetColor}:${sha.slice(0, 10)} ${err && err.message}`)
      }
      if (prep.cancelled) stopped = true
      console.log(`${new Date().toISOString()} staged prehydrate ${targetColor}:${sha.slice(0, 10)} public=${prep.publicPrepared || 0} dynamic=${prep.dynamicPrepared || 0} ${prep.skipped ? 'skipped' : 'done'} ${Date.now() - prepStartedAt}ms`)
      // 切流前把原始暂存快照落盘：哪怕边缘进程随后因为代码更新重启，也能直接接管这份构建，不再冷回源。
      if (!stopped) {
        const stagedPersisted = await persistStagedHtmlSnapshot(bucket).catch(() => false)
        let preparedPersisted = false
        const prepManifest = loadStagedPrepManifestOverride(targetColor, sha)
        if (prepManifest && !prep.skipped) {
          preparedPersisted = await persistPreparedHtmlSnapshot(bucket, {
            jsBuild: String(prepManifest.jsBundleManifest && prepManifest.jsBundleManifest.build || ''),
            jsBuiltAt: String(prepManifest.jsBundleManifest && prepManifest.jsBundleManifest.builtAt || ''),
            cssBuild: String(prepManifest.cssBundleManifest && prepManifest.cssBundleManifest.build || ''),
            cssBuiltAt: String(prepManifest.cssBundleManifest && prepManifest.cssBundleManifest.builtAt || ''),
          }).catch(() => false)
        }
        // 落盘成功后释放备色桶的内存副本：部署失败重试或新构建接力预热时，上一版 1GB+ 暂存/预水合数据
        // 若仍挂在内存里，会与下一版叠加再次把边缘推到内存溢出；切流时会按同一份磁盘快照恢复。
        const diskReady = prep.skipped ? stagedPersisted : preparedPersisted
        if (diskReady && webBuildRevision(activeWebBuildSignature) !== sha) {
          if (stagedInactiveHtmlByRevision.get(sha) === bucket) stagedInactiveHtmlByRevision.delete(sha)
          bucket.entries.clear()
          bucket.dynamicEntries.clear()
          bucket.preparedPublic = null
          bucket.preparedDynamic = null
          scheduleEdgeAsyncMajorGc('inactive-prewarm-released')
        }
      }
    }
    prewarmState.ok = ok
    prewarmState.fail = fail
    prewarmState.processed = processed
    prewarmState.stopped = stopped
    prewarmState.completed = !stopped
    prewarmState.phase = stopped ? 'stopped' : 'done'
    prewarmState.staged = stagedCount + adoptedCount
    prewarmState.prepared = (prep.publicPrepared || 0) + (prep.dynamicPrepared || 0)
    prewarmState.finishedAt = Date.now()
    prewarmState.updatedAt = prewarmState.finishedAt
    writeInactivePrewarmState(prewarmState)
    console.log(`${new Date().toISOString()} prewarm inactive target ${targetColor}:${sha.slice(0, 10)} done ${ok}/${tasks.length} tasks ok fail=${fail} staged=${stagedCount} adopted=${adoptedCount} prepared=${prewarmState.prepared} stopped=${stopped} ${Date.now() - startedAt}ms`)
    if (failedSamples.length) {
      console.log(`${new Date().toISOString()} prewarm inactive target failed sample ${failedSamples.join(' | ')}`)
    }
  })().catch(() => {
    prewarmState.completed = false
    prewarmState.stopped = true
    prewarmState.updatedAt = Date.now()
    writeInactivePrewarmState(prewarmState)
  }).finally(() => {
    if (inactiveTargetWarmPromise === promise) inactiveTargetWarmPromise = null
  })
  inactiveTargetWarmPromise = promise
}
function warmAll() {
  if (!(LOGIN_CACHE_TTL_MS > 0)) return Promise.resolve()
  // R62：核心桶（首页/登录页）每一轮都独立刷新并优先占上游；冷启动时等核心桶落缓存后再启动公开页/静态长预热。
  // 长预热在后台跑完后才允许下一轮，但绝不阻塞下个 30s 周期对首页/登录页的刷新。
  // 404 预热串行 4 发在冷构建上可达数秒：只后台并行跑，不并入 core，避免推迟最常用公开页与热门动态页的预热启动。
  const core = Promise.all([prewarmLogin(), prewarmHome()]).catch(() => {})
  warmAllPromise = core
  prewarmNotFoundRoute().catch(() => {})
  core.finally(() => { startHeavyWarmIfIdle() })
  return core
}

// 桌面安装包下载分流入口：上游每次都要读 live feed 解析落点（旧平台 已弃用，只保留镜像/GitHub 两腿）。
// 本机边缘按「路径+查询+国家头+主机」在内存里缓存 302，既保留上游按地域分流语义，也不把不同国家混用。
const DESKTOP_LEG_REDIRECT_PATH = '/dl/desktop'
const DESKTOP_LEG_REDIRECT_TTL_MS = Math.max(1000, Number(process.env.IHUI_LOCAL_EDGE_DESKTOP_REDIRECT_MS || 300000) || 300000)
// 新鲜期过后先原样返回旧 302（毫秒级），后台刷新；避免 TTL 到期后的第一位访客重新等上游 0.2~6 秒。
const DESKTOP_LEG_REDIRECT_STALE_MS = Math.max(60000, Number(process.env.IHUI_LOCAL_EDGE_DESKTOP_REDIRECT_STALE_MS || 86400000) || 86400000)
const DESKTOP_LEG_REDIRECT_MAX_ENTRIES = 96
const desktopLegRedirectCache = new Map()
const desktopLegRedirectInflight = new Map()
const DESKTOP_COUNTRY_HEADERS = ['cf-ipcountry', 'x-forwarded-ip-country', 'x-ip-country', 'x-edge-country', 'ip-country']
const DESKTOP_LEG_PREWARM_PATHS = [
  '/dl/desktop',
  '/dl/desktop?file=update',
  '/dl/desktop?file=AI_0.1.84_x64-setup.exe',
  '/dl/desktop?file=AI_0.1.84_universal.dmg',
  '/dl/desktop?file=AI_0.1.84_amd64.AppImage',
  '/dl/desktop?file=AI_0.1.84_amd64.deb',
]

function desktopLegRedirectKeyValue(rawUrl, geo, host, proto) {
  const qIdx = rawUrl.indexOf('?')
  const pathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl
  if (pathname !== DESKTOP_LEG_REDIRECT_PATH && pathname !== `${DESKTOP_LEG_REDIRECT_PATH}/`) return ''
  return `${pathname}${qIdx >= 0 ? rawUrl.slice(qIdx) : ''}|${geo}|${host}|${proto}`
}
function desktopLegRedirectCacheKey(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return ''
  const geo = DESKTOP_COUNTRY_HEADERS
    .map((name) => String(req.headers[name] || '').trim().toUpperCase())
    .join('|')
  return desktopLegRedirectKeyValue(String(req.url || ''), geo, requestHost(req), req.headers['x-forwarded-proto'] || 'https')
}

// 上游下载分流把本站回退目标写成 apex 域名 aizhs.top；外网访问 apex 还多经 Cloudflare 一跳（实测 TLS/308 达数秒）。
// 本站自家域名的 302 统一改写成同源相对路径，让浏览器留在当前快速入口（fast/www）1ms 内继续，外链下载目标不动。
function sameSiteRelativeDownloadLocation(location) {
  try {
    const u = new URL(location)
    const host = u.hostname.toLowerCase()
    if (host === 'aizhs.top' || host === 'www.aizhs.top' || host === 'fast.aizhs.top') {
      return `${u.pathname}${u.search}${u.hash}`
    }
  } catch {}
  return location
}

function sendDesktopLegRedirect(req, res, entry, cacheState) {
  const headers = applyAltSvc({
    location: sameSiteRelativeDownloadLocation(entry.location),
    'cache-control': 'private, no-store',
    'x-ihui-edge-cache': cacheState,
    'content-length': '0',
  })
  if (entry.leg) headers['x-desktop-leg'] = entry.leg
  res.writeHead(entry.status, headers)
  res.end()
}

function fetchDesktopLegRedirectEntry(reqPath, method, headers) {
  const candidates = [...webColorCandidates(), UPSTREAM_PORT]
  const tryPort = (idx) => new Promise((resolve) => {
    const upstream = http.request(
      {
        host: UPSTREAM_HOST,
        port: candidates[idx],
        method,
        path: reqPath,
        headers,
        timeout: WEB_DIRECT_TIMEOUT_MS || 8000,
      },
      (up) => {
        const status = up.statusCode || 502
        const location = String(up.headers.location || '')
        if (status >= 300 && status < 400 && location) {
          const entry = {
            status,
            location,
            leg: String(up.headers['x-desktop-leg'] || ''),
            expiresAt: Date.now() + DESKTOP_LEG_REDIRECT_TTL_MS,
          }
          up.resume()
          resolve(entry)
          return
        }
        up.resume()
        if (retryableWebStatus(status) && idx < candidates.length - 1) {
          resolve(tryPort(idx + 1))
          return
        }
        resolve(null)
      },
    )
    upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
    upstream.on('error', () => {
      if (idx < candidates.length - 1) resolve(tryPort(idx + 1))
      else resolve(null)
    })
    upstream.end()
  })
  return tryPort(0)
}

function storeDesktopLegRedirect(cacheKey, entry, spec) {
  const now = Date.now()
  entry.expiresAt = now + DESKTOP_LEG_REDIRECT_TTL_MS
  entry.staleUntil = entry.expiresAt + DESKTOP_LEG_REDIRECT_STALE_MS
  entry.requestSpec = spec
  desktopLegRedirectCache.delete(cacheKey)
  desktopLegRedirectCache.set(cacheKey, entry)
  while (desktopLegRedirectCache.size > DESKTOP_LEG_REDIRECT_MAX_ENTRIES) {
    const oldest = desktopLegRedirectCache.keys().next().value
    if (oldest === undefined) break
    desktopLegRedirectCache.delete(oldest)
  }
  return entry
}

function loadDesktopLegRedirect(cacheKey, spec) {
  let pending = desktopLegRedirectInflight.get(cacheKey)
  const joined = Boolean(pending)
  if (!pending) {
    pending = fetchDesktopLegRedirectEntry(spec.path, spec.method, spec.headers)
      .then((entry) => {
        if (entry) storeDesktopLegRedirect(cacheKey, entry, spec)
        return entry
      })
      .catch(() => null)
      .finally(() => {
        if (desktopLegRedirectInflight.get(cacheKey) === pending) desktopLegRedirectInflight.delete(cacheKey)
      })
    desktopLegRedirectInflight.set(cacheKey, pending)
  }
  return { pending, joined }
}

function prewarmDesktopLegRedirectPaths(paths) {
  const list = [...new Set(paths)].filter((p) => /^\/dl\/desktop(\?|$)/.test(p) && p.length <= 512).slice(0, 32)
  const hosts = [...new Set(['fast.aizhs.top', 'www.aizhs.top', PREWARM_HOST_TAG])]
  const geo = DESKTOP_COUNTRY_HEADERS.map(() => '').join('|')
  const jobs = []
  for (const rawPath of list) {
    for (const host of hosts) {
      const key = desktopLegRedirectKeyValue(rawPath, geo, host, 'https')
      if (!key) continue
      const hit = desktopLegRedirectCache.get(key)
      if (hit && hit.expiresAt > Date.now()) continue
      jobs.push({ key, rawPath, host })
    }
  }
  let cursor = 0
  const worker = async () => {
    while (cursor < jobs.length) {
      const job = jobs[cursor++]
      const spec = { path: job.rawPath, method: 'GET', headers: { ...prewarmHeaders(job.rawPath), host: job.host } }
      const entry = await fetchDesktopLegRedirectEntry(job.rawPath, 'GET', spec.headers).catch(() => null)
      if (entry) storeDesktopLegRedirect(job.key, { ...entry }, spec)
    }
  }
  return Promise.all(Array.from({ length: Math.min(4, jobs.length) }, worker)).catch(() => {})
}
function prewarmDesktopLegRedirectsFromCache() {
  const paths = new Set(DESKTOP_LEG_PREWARM_PATHS)
  const hrefRe = /href="(\/dl\/desktop(?:\?[^"]*)?)"/g
  for (const entry of loginCache.values()) {
    if (!entry || !entry.raw) continue
    const html = entry.raw.toString('utf8')
    let match
    while ((match = hrefRe.exec(html))) {
      const path = match[1].replace(/&amp;/g, '&')
      if (path.length <= 512) paths.add(path)
    }
  }
  return prewarmDesktopLegRedirectPaths([...paths])
}

function serveDesktopLegRedirect(req, res, started, cacheKey) {
  const now = Date.now()
  const hit = desktopLegRedirectCache.get(cacheKey)
  if (hit && hit.expiresAt > now) {
    sendDesktopLegRedirect(req, res, hit, 'REDIRECT-HIT')
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${hit.status} ${Date.now() - started}ms redirect-hit`)
    }
    return
  }
  if (hit && hit.staleUntil > now && hit.requestSpec) {
    sendDesktopLegRedirect(req, res, hit, 'REDIRECT-STALE')
    if (now - (hit.lastRefreshAttemptAt || 0) >= 5000 && !desktopLegRedirectInflight.has(cacheKey)) {
      hit.lastRefreshAttemptAt = now
      loadDesktopLegRedirect(cacheKey, hit.requestSpec).pending.catch(() => {})
    }
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${hit.status} ${Date.now() - started}ms redirect-stale`)
    }
    return
  }
  if (hit) desktopLegRedirectCache.delete(cacheKey)
  const spec = { path: req.url, method: req.method, headers: upstreamHeaders(req) }
  const { pending, joined } = loadDesktopLegRedirect(cacheKey, spec)
  pending.then((entry) => {
    if (res.headersSent || res.writableEnded || res.destroyed) return
    if (!entry) {
      proxyToUpstreamCandidates(req, res, started, webUpstreamCandidates())
      return
    }
    sendDesktopLegRedirect(req, res, entry, joined ? 'REDIRECT-HIT' : 'REDIRECT-MISS')
    if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${entry.status} ${Date.now() - started}ms redirect-miss`)
    }
  })
}

function handle(req, res) {
  const started = Date.now()
  // 命中缓存的真实页面访问也要让后台预热让路：否则 20 路并发命中期间预热继续做同步改写，尾延迟被拖到 150~200ms。
  markUserHtmlRequest(req)
  // R36：每个请求入口都做节流构建探测（含绕过缓存的查询串页面与分片请求），
  // 绝不把旧构建 manifest 的 core chunk 桩发给新构建页面。
  syncActiveWebBuild()
  // 切流等待门只信任本进程内存里的真实预热进度，避免磁盘状态文件被并发进程/测试误写“全量完成”而放行冷切流。
  if (INTERNAL_HTTP_PORT > 0 && req.socket && req.socket.localPort === INTERNAL_HTTP_PORT) {
    const internalUrl = String(req.url || '')
    const internalPath = internalUrl.split('?')[0]
    if (internalPath === '/__edge/prewarm-status') {
      const inactivePayload = lastInactivePrewarmState || { pending: Boolean(inactiveTargetWarmPromise), seenKey: inactiveTargetWarmSeenKey }
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(JSON.stringify({
        ...inactivePayload,
        _live: {
          pending: Boolean(inactiveTargetWarmPromise),
          seenKey: inactiveTargetWarmSeenKey,
          activeColor: activeWebColor,
          activeSignature: activeWebBuildSignature,
          publicPrewarmRunning: Boolean(publicPrewarmPromise),
          lastPublicPrewarmAt,
          lastUserRequestAt,
          publicCacheEntries: loginCache.size,
          dynamicCacheEntries: dynamicHtmlCache.size,
          heavyWarmRunning: Boolean(heavyWarmPromise),
          longTailPrewarmRunning: Boolean(longTailPrewarmPromise),
          longTailDiskPrewarmRunning: Boolean(longTailDiskPrewarmPromise),
          inactiveWarmRunning: Boolean(inactiveTargetWarmPromise),
          hotDynamicWarmRunning: Boolean(hotDynamicPrewarmPromise),
          appShellWarmRunning: Boolean(appShellPrewarmPromise),
          derivedBackfillRunning: Boolean(derivedCurrencyBackfillPromise),
          preparedSnapshotDirtyCount,
          preparedSnapshotTimerArmed: Boolean(preparedSnapshotPersistTimer),
          preparedSnapshotWriting: Boolean(preparedSnapshotWritePromise),
          lastPreparedSnapshotSavedAt,
          memory: (() => {
            const m = process.memoryUsage()
            const mb = (n) => Math.round((Number(n) || 0) / 104857.6) / 10
            return {
              rssMb: mb(m.rss), heapUsedMb: mb(m.heapUsed), heapTotalMb: mb(m.heapTotal),
              externalMb: mb(m.external), arrayBuffersMb: mb(m.arrayBuffers),
              cacheEntries: {
                public: loginCache.size, dynamic: dynamicHtmlCache.size,
                flight: flightCache.size, flightLive: flightLiveCache.size,
                i18nAssets: flightI18nAssetCache.size, i18n: i18nCache.size,
                static: staticCache.size, imgOpt: imgOptCache.size, api: apiCache.size,
                notFound: notFoundCache.size, fonts: publicFontCache.size,
                jsBundles: jsBundleCache.size, cssBundles: cssBundleCache.size,
              },
            }
          })(),
        },
      }))
      return
    }
  }
  // R54：本机加速器同时承接 api.aizhs.top（浏览器端 WS/换票/流式直连域名）。
  // 主机名命中 api 时全部路径原样转 API(8802)，不进 HTML/静态缓存与改写链路。
  if (requestHost(req) === 'api.aizhs.top') {
    proxyToUpstream(req, res, started, API_PORT)
    return
  }
  // R61：裸 /chat 是旧的"首页"入口，服务端直接 307 回真正的项目首页 /，避免先下载
  // 整套工作台 JS 才由客户端 useEffect 跳转（教育总览误显 + 首屏卡顿）。只放行
  // 带 handoff/conversationId/turn 的会话深链，深链仍由 ChatPage 同步会话。
  // 带 open-ai=1 回首页：由根布局 ChatLaunchListener 展开 AI 面板并清理参数。
  if (req.method === 'GET' || req.method === 'HEAD') {
    const chatReqUrl = String(req.url || '')
    const chatQIdx = chatReqUrl.indexOf('?')
    const chatPath = chatQIdx >= 0 ? chatReqUrl.slice(0, chatQIdx) : chatReqUrl
    if (chatPath === '/chat' || chatPath === '/chat/') {
      const chatParams = new URLSearchParams(chatQIdx >= 0 ? chatReqUrl.slice(chatQIdx + 1) : '')
      const chatDeepLink = chatParams.has('handoff') || chatParams.has('conversationId') || chatParams.has('turn')
      if (!chatDeepLink) {
        res.writeHead(307, {
          location: '/?open-ai=1',
          'cache-control': 'no-store',
          'x-ihui-edge-redirect': 'bare-chat-home',
        })
        res.end()
        return
      }
    }
  }
  const desktopLegKey = desktopLegRedirectCacheKey(req)
  if (desktopLegKey) {
    serveDesktopLegRedirect(req, res, started, desktopLegKey)
    return
  }
  if (isDirectDownloadPath(req.url)) {
    serveEdgeApkDownload(req, res, {
      rootDir: SERVER_ROOT,
      cache: apkDownloadCache,
      extraHeaders: applyAltSvc({}),
      log: process.env.IHUI_LOCAL_EDGE_LOG === '1' ? (line) => console.log(line) : null,
    })
      .then((handled) => {
        if (!handled && !res.headersSent && !res.writableEnded) {
          proxyToUpstream(req, res, started, CDN_PORT, { endOnly: true })
        }
      })
      .catch((err) => {
        if (!res.headersSent && !res.writableEnded) {
          proxyToUpstream(req, res, started, CDN_PORT, { endOnly: true })
        } else {
          if (process.env.IHUI_LOCAL_EDGE_LOG === '1') console.log(`download error ${req.url} ${err && err.message}`)
          res.destroy(err)
        }
      })
    return
  }
  if (jsBundleManifest && String(req.url || '').startsWith(JS_BUNDLE_PREFIX)) {
    serveJsBundle(req, res, started)
    return
  }
  {
    const reqUrl = String(req.url || '')
    const qIdx = reqUrl.indexOf('?')
    const stubPath = qIdx >= 0 ? reqUrl.slice(0, qIdx) : reqUrl
    if (stubPath.startsWith('/__edge/chunks/')) {
      const mappedChunkPath = '/_next/' + stubPath.slice('/__edge/chunks/'.length)
      if (jsBundleCoreChunks && jsBundleCoreChunks.size > 0 && jsBundleCoreChunks.has(mappedChunkPath)) {
        serveCoreChunkStub(req, res, started)
        return
      }
      req.url = mappedChunkPath + (qIdx >= 0 ? reqUrl.slice(qIdx) : '')
    }
    // 只有合并包改写后的页面引用 /__edge/chunks/ 才发核心桩；原始 /_next/static/chunks/ 请求一律交给真实上游 JS。
    // 这样 manifest 与实际 chunk 集合对不上而回退原始脚本的页面（如登录态/SSO 等动态页）仍能正常水合，不会再拿到空桩停住。
  }
  if (String(req.url || '').startsWith(FLIGHT_I18N_PREFIX)) {
    serveFlightI18nAsset(req, res, started)
    return
  }
  if (String(req.url || '').startsWith(FLIGHT_PREFIX) || String(req.url || '').startsWith(FLIGHT_LIVE_PREFIX)) {
    serveFlightAsset(req, res, started)
    return
  }
  if (cssBundleManifest && String(req.url || '').startsWith(CSS_BUNDLE_PREFIX)) {
    serveCssBundle(req, res, started)
    return
  }
  if (publicFontManifest && String(req.url || '').startsWith(PUBLIC_FONT_PREFIX)) {
    servePublicFont(req, res, started)
    return
  }
  if (String(req.url || '').split('?')[0] === '/sw.js') {
    serveServiceWorker(req, res, started)
    return
  }
  const staticKey = staticCacheKey(req)
  if (staticKey) {
    serveStatic(req, res, staticKey, started)
    return
  }
  const i18nKey = i18nCacheUrl(req)
  if (i18nKey) {
    serveI18n(req, res, i18nKey, started)
    return
  }
  const apiKey = publicApiCacheKey(req)
  if (apiKey) {
    servePublicApi(req, res, apiKey, started)
    return
  }
  // R56：/api/llm/* 原样直达 ai-service(8803)。
  if (isDirectLlmRequest(req)) {
    proxyToUpstream(req, res, started, AI_SERVICE_PORT)
    return
  }
  // R55：默认 /api/* 直连 8802，绕开 Web 路由与 Next 重写（SSE/流式响应原样 pipe，不压缩）。
  if (isDirectApiRequest(req)) {
    proxyToUpstream(req, res, started, API_PORT)
    return
  }
  // R58：公开分享页 `/s/<shareId>` 直连 API（页面、访问控制、子资源都在 8802），且不进匿名 404 缓存。
  if (artifactShareApiPortFor(req.url)) {
    proxyToUpstream(req, res, started, API_PORT)
    return
  }
  const cacheKey = LOGIN_CACHE_TTL_MS > 0 ? loginCacheKey(req) : null
  if (cacheKey) {
    serveLogin(req, res, cacheKey, started)
    return
  }
  const rscPrefetchKey = rscPrefetchCacheKey(req)
  if (rscPrefetchKey) {
    serveRscPrefetch(req, res, started, rscPrefetchKey)
    return
  }
  // 已缓存过的匿名 404 直接在入口直出，绝不再向 Web 进程发起回源（否则命中仍要等上游渲染完 404 才进 proxyResponse）。
  const notFoundKey = notFoundCacheKey(req)
  if (notFoundKey) {
    const notFoundHit = readNotFoundCache(notFoundKey)
    if (notFoundHit) {
      serveNotFoundCacheHit(req, res, notFoundHit, started)
      return
    }
  }
  const authRoute = authShellRouteFor(req)
  if (authRoute) {
    serveDynamicBundleHtml(req, res, started, authRoute, `\nAUTH:${authRoute.principalKey}`)
    return
  }
  const dynamicRoute = dynamicBundleRoutePath(req) || staleAppBundleRoutePath(req)
  if (dynamicRoute) {
    serveDynamicBundleHtml(req, res, started, dynamicRoute)
    return
  }
  // R55：页面/RSC 导航直接回源活跃 Web 色（带另一色与 8801 兜底），比固定经 8801 少一跳且抗切流抖动。
  if ((req.method === 'GET' || req.method === 'HEAD') && webColorCandidates().length > 0) {
    proxyToUpstreamCandidates(req, res, started, webUpstreamCandidates())
    return
  }
  proxyToUpstream(req, res, started)
}

function attachUpgradeHandler(server) {
  server.on('upgrade', (req, socket, head) => {
    const reqUrlForRemote = String(req.url || '')
    // 只认控制端 viewer：被控端 host 的 3 条 lane 是 7×24 常驻长连接，不能把它算成正在远控。
    const isRemoteWs = /^\/ws\/remote(?:\?|$)/.test(reqUrlForRemote) && /[?&]role=viewer(?:&|$)/.test(reqUrlForRemote)
    let viewerState = null
    const releaseRemoteWs = () => {
      if (!viewerState) return
      const st = viewerState
      viewerState = null
      remoteViewerStreams.delete(st)
      recomputeActiveRemoteViewers()
      syncRemoteSessionPresence()
    }
    if (isRemoteWs) {
      viewerState = { streaming: false, curBytes: 0, prevBytes: 0 }
      remoteViewerStreams.add(viewerState)
      // 刚连上先不记活跃，等 tickRemoteSessionPresence 按真实视频流量判定
      syncRemoteSessionPresence()
    }
    socket.once('close', releaseRemoteWs)
    socket.once('error', releaseRemoteWs)
    const upstream = http.request({
      host: UPSTREAM_HOST,
      port: requestHost(req) === 'api.aizhs.top' ? API_PORT : upstreamPortFor(req.url),
      method: req.method,
      path: req.url,
      headers: upstreamHeaders(req, { forUpgrade: true }),
      timeout: 120000,
    })
    upstream.on('upgrade', (up, upSocket, upHead) => {
      let raw = 'HTTP/1.1 101 Switching Protocols\r\n'
      for (let i = 0; i < up.rawHeaders.length; i += 2) raw += `${up.rawHeaders[i]}: ${up.rawHeaders[i + 1]}\r\n`
      raw += '\r\n'
      socket.write(raw)
      if (upHead && upHead.length) socket.write(upHead)
      if (viewerState) {
        const st = viewerState
        upSocket.on('data', (chunk) => { st.curBytes += chunk.length })
      }
      upSocket.pipe(socket)
      socket.pipe(upSocket)
      upSocket.on('error', () => socket.destroy())
      socket.on('error', () => upSocket.destroy())
    })
    upstream.on('response', (up) => {
      socket.write(`HTTP/1.1 ${up.statusCode} ${up.statusMessage}\r\n`)
      for (let i = 0; i < up.rawHeaders.length; i += 2) socket.write(`${up.rawHeaders[i]}: ${up.rawHeaders[i + 1]}\r\n`)
      socket.write('\r\n')
      up.pipe(socket)
    })
    upstream.on('error', () => socket.destroy())
    if (head && head.length) upstream.write(head)
    upstream.end()
    socket.on('error', () => upstream.destroy())
  })
}

// 2026-12-29 远程控制高帧链路止血：边缘进程恢复/预热后会常驻 1.6GB 级 prepared
// 快照对象（loginCache 5180 公开页 + dynamicHtmlCache 2530 应用壳 + adoptedStagedHtml
// + flight/i18n 资产，RSS 实测 2.5~3GB），大堆老年代 GC 一次停顿数秒，直通 WS 的
// 视频/心跳被整段阻塞，手机端表现为延迟 2000ms+、10fps。按实际占用做 LRU 缩容并
// 主动回收，让每次 GC 只扫小堆。
const EDGE_HEAP_SOFT_LIMIT_MB = Number(process.env.IHUI_LOCAL_EDGE_HEAP_SOFT_LIMIT_MB || 1100)
const EDGE_HEAP_HARD_LIMIT_MB = Number(process.env.IHUI_LOCAL_EDGE_HEAP_HARD_LIMIT_MB || 1800)
let edgeLastHeapPruneAt = 0
let edgeForceGc = null
try {
  v8.setFlagsFromString('--expose-gc')
  const gcCandidate = vm.runInNewContext('gc')
  if (typeof gcCandidate === 'function') edgeForceGc = gcCandidate
} catch {
  // 运行时不允许暴露 gc 时退回自然回收
}
function trimMapOldest(map, dropRatio, minKeep) {
  if (!map || map.size <= minKeep) return 0
  const target = Math.max(minKeep, Math.floor(map.size * (1 - dropRatio)))
  let removed = 0
  while (map.size > target) {
    const oldest = map.keys().next().value
    if (oldest === undefined) break
    map.delete(oldest)
    removed += 1
  }
  return removed
}
function pruneEdgeCachesForHeap(forceHard = false) {
  const now = Date.now()
  if (!forceHard && now - edgeLastHeapPruneAt < 5000) return
  const m = process.memoryUsage()
  // 快照里大量内容是 Buffer/外部内存，只看 heapUsed 会漏判，必须把 external/arrayBuffers 算进来。
  const liveMb = (m.heapUsed + m.external + m.arrayBuffers) / 1048576
  const rssMb = m.rss / 1048576
  if (liveMb < EDGE_HEAP_SOFT_LIMIT_MB) return
  edgeLastHeapPruneAt = now
  const hard = forceHard || liveMb >= EDGE_HEAP_HARD_LIMIT_MB
  const ratio = hard ? 0.5 : 0.35
  const adopted = adoptedStagedHtml && adoptedStagedHtml.entries ? adoptedStagedHtml : null
  const removed =
    trimMapOldest(dynamicHtmlCache, ratio, 300) +
    trimMapOldest(loginCache, ratio, 600) +
    trimMapOldest(adopted && adopted.entries, ratio, 300) +
    trimMapOldest(adopted && adopted.dynamicEntries, ratio, 300) +
    trimMapOldest(flightCache, ratio, 300) +
    trimMapOldest(flightLiveCache, ratio, 300) +
    trimMapOldest(flightI18nAssetCache, ratio, 500) +
    trimMapOldest(i18nCache, ratio, 60)
  const remoteBusy = activeRemoteWsSockets > 0
  // 强制 GC 是整段事件循环停顿（大堆时数秒），远控会话期间跳过：宁可不回收，也不让视频/心跳卡住。
  if (!remoteBusy) {
    try { edgeForceGc?.() } catch { /* 忽略回收异常 */ }
  }
  const after = process.memoryUsage()
  console.warn(`[edge] mem heap=${Math.round(after.heapUsed / 1048576)}MB ext=${Math.round((after.external + after.arrayBuffers) / 1048576)}MB rss=${Math.round(after.rss / 1048576)}MB 超软限 ${EDGE_HEAP_SOFT_LIMIT_MB}MB，LRU 腾出 ${removed} 条缓存${remoteBusy ? '（远控会话中跳过强制 GC）' : ''}`)
}
const edgeHeapPruneTimer = setInterval(() => pruneEdgeCachesForHeap(false), 5000)
edgeHeapPruneTimer.unref?.()

// 2026-12-23 根治:边缘重启(edge-bundle-watch 自动部署/看门狗)不能把用户正在下载的 APK 掐断。
// 以前收到停止信号直接退出,在飞连接立刻 RST,客户端只能重试或掉进 旧平台 慢腿;这里改成
// 停止接收新连接 → 等在飞响应写完(最长 IHUI_LOCAL_EDGE_DRAIN_MS,默认 30s)→ 再退出。
const liveServers = []
const liveSockets = new Set()
let activeRequests = 0
let draining = false

function attachServerGuards(server) {
  liveServers.push(server)
  server.on('connection', (socket) => {
    liveSockets.add(socket)
    socket.on('close', () => liveSockets.delete(socket))
  })
  server.on('request', (_req, res) => {
    activeRequests += 1
    let settled = false
    const settle = () => {
      if (settled) return
      settled = true
      activeRequests = Math.max(0, activeRequests - 1)
    }
    res.once('finish', settle)
    res.once('close', settle)
  })
  server.keepAliveTimeout = 65000
  server.headersTimeout = 70000
  attachUpgradeHandler(server)
  server.on('clientError', (_err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
    else socket.destroy()
  })
}

function listenWithRetry(server, listenOpts, label, successLog) {
  // NSSM 重启时旧进程释放端口/IP 可能比新进程启动慢半拍，直接 listen 会抛
  // EADDRNOTAVAIL/EADDRINUSE 让进程退出再被拉起。这里原地每 250ms 重试最多 30 秒，
  // 避免每次重启都产生一次崩溃日志与额外数秒不可用。
  let attempt = 0
  let logged = false
  let listening = false
  const onListening = () => {
    listening = true
    if (!logged) {
      logged = true
      console.log(successLog)
    }
  }
  const onError = (err) => {
    if (listening) {
      console.error(err)
      process.exit(1)
    }
    const code = err && err.code
    if ((code === 'EADDRNOTAVAIL' || code === 'EADDRINUSE') && attempt < 120) {
      if (attempt === 1 || attempt % 20 === 0) {
        console.error(`IHUI edge listen retry ${label}: ${code} attempt=${attempt}`)
      }
      setTimeout(() => {
        attempt += 1
        try { server.listen(listenOpts) } catch (retryErr) { onError(retryErr) }
      }, 250)
      return
    }
    console.error(err)
    process.exit(1)
  }
  // 只挂一次监听器：以前每次重试都把回调传给 server.listen()，
  // 失败的 listen 会把 listening 回调留在服务端实例上，重试 11 次就触发
  // MaxListenersExceededWarning，成功后还会重复执行 20 份回调。
  server.once('listening', onListening)
  server.on('error', onError)
  attempt += 1
  try { server.listen(listenOpts) } catch (err) { onError(err) }
}

function createServer(host) {
  const tls = { ...loadTls(), minVersion: 'TLSv1.2', sessionTimeout: 86400 }
  const serverHandle = (req, res) => altSvcContext.run({ altSvc: altSvcForRequest(req, false) }, () => handle(req, res))
  const server = USE_H2
    ? http2.createSecureServer({
        ...tls,
        allowHTTP1: true,
        // 默认流控窗口仅 64KB：1MB 的 core JS 在海外高延迟链路上会多等一轮 WINDOW_UPDATE。
        // 放大初始窗口与并发流上限，让大资源按 TCP 拥塞窗口连续下发。
        settings: { initialWindowSize: 4 * 1024 * 1024, maxConcurrentStreams: 128 },
        maxSessionMemory: 64,
      }, serverHandle)
    : https.createServer(tls, serverHandle)
  // 会话级（连接级）流控窗口默认同样只有 64KB，且被所有并发流共享：
  // 高延迟链路上单个大资源就能把整条连接卡在 64KB/RTT。放大到 4MB 与流窗口对齐。
  server.on('session', (session) => {
    try { session.setLocalWindowSize(4 * 1024 * 1024) } catch {}
  })
  attachServerGuards(server)
  server.on('secureConnection', (socket) => { try { socket.setNoDelay(true) } catch {} })
  // 通配 IPv6 监听必须显式 ipv6Only：同端口还有 LAN IPv4 监听（IHUI_LOCAL_EDGE_HOST_V4），
  // 双栈绑定会与 IPv4 监听撞端口；只开 IPv6 即可同时接住本机所有公网 IPv6（换网/换前缀免重启）。
  const listenOpts = host === '::'
    ? { port: LISTEN_PORT, host, ipv6Only: true }
    : { port: LISTEN_PORT, host }
  listenWithRetry(
    server,
    listenOpts,
    `${host}:${LISTEN_PORT}`,
    `IHUI edge listening https://${host}:${LISTEN_PORT} -> http://${UPSTREAM_HOST}:${UPSTREAM_PORT}`,
  )
  return server
}

// R16：只绑定回环的明文 HTTP 上游，供本机 Caddy HTTP/3 反代复用同一套 handle，
// 外部仍然只看到 8443(TCP/TLS)/8444(UDP/QUIC) 的 HTTPS，不新增公网明文面。
function createInternalServer() {
  if (!(INTERNAL_HTTP_PORT > 0)) return null
  const server = http.createServer((req, res) => altSvcContext.run({ altSvc: altSvcForRequest(req, true) }, () => handle(req, res)))
  attachServerGuards(server)
  listenWithRetry(
    server,
    { port: INTERNAL_HTTP_PORT, host: '127.0.0.1' },
    `127.0.0.1:${INTERNAL_HTTP_PORT}`,
    `IHUI edge internal http://127.0.0.1:${INTERNAL_HTTP_PORT} -> http://${UPSTREAM_HOST}:${UPSTREAM_PORT}`,
  )
  return server
}

async function runPrehydrateWorker() {
  const job = workerData || {}
  const manifestOverride = job.manifestOverrideData || loadStagedPrepManifestOverride(job.targetColor, job.sha)
  if (!manifestOverride) throw new Error(`prebuild manifests missing for ${job.targetColor || job.color || 'active'}:${String(job.sha || '').slice(0, 10)}`)
  jsBundleManifest = manifestOverride.jsBundleManifest
  cssBundleManifest = manifestOverride.cssBundleManifest
  jsBundleCoreChunks = manifestOverride.jsBundleCoreChunks
  publicFontManifest = loadPublicFontManifest()
  try {
    loadPublicI18nKeys()
    loadPublicKeyMasks()
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) loadPublicShellExtras(locale)
  } catch {}
  parentPort.on('message', async (msg) => {
    if (!msg || msg.type === 'shutdown') {
      try { parentPort.close() } catch {}
      return
    }
    if (msg.type !== 'task') return
    try {
      flightLiveCache.clear()
      flightI18nAssetCache.clear()
      let raw = msg.plain
        ? Buffer.from(msg.body.buffer, msg.body.byteOffset, msg.body.byteLength)
        : await brotliDecompressAsync(Buffer.from(msg.body.buffer, msg.body.byteOffset, msg.body.byteLength))
      if (msg.deriveAutoCny) raw = Buffer.from(deriveAutoCnyHtmlFromExplicitCny(raw.toString('utf8')), 'utf8')
      const syntheticReq = {
        method: 'GET',
        url: msg.route,
        headers: {
          host: job.host || HOST,
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': msg.lang || 'zh-CN',
          'x-ihui-edge-prewarm': '1',
          ...(msg.cookie ? { cookie: msg.cookie } : {}),
        },
      }
      const routePath = String(msg.route).split('?')[0]
      const bundleKey = resolveBundleRouteKey(routePath, manifestOverride.jsBundleManifest) || routePath
      const outHeaders = applyAltSvc({ ...(msg.headers || {}) })
      const built = await transformDynamicHtmlResponse(
        syntheticReq,
        bundleKey,
        Number(msg.status) || 200,
        outHeaders,
        raw,
        { lowPriority: true, manifestOverride, allowSharedAsset: msg.sharedSafe === true },
      )
      if (!built || built.status !== 200 || !built.compressible || !Buffer.isBuffer(built.body)) {
        parentPort.postMessage({ type: 'result', id: msg.id, skip: true })
        return
      }
      const bodyOut = new Uint8Array(built.body)
      const htmlText = built.body.toString('utf8')
      let flightName = ''
      let flightRaw = null
      const flightPath = flightAssetPathOfHtml(htmlText)
      if (flightPath.startsWith(FLIGHT_LIVE_PREFIX)) {
        const name = flightPath.slice(FLIGHT_LIVE_PREFIX.length)
        const asset = flightLiveCache.get(name)
        if (asset && Buffer.isBuffer(asset.raw)) {
          flightName = name
          flightRaw = new Uint8Array(asset.raw)
        }
      }
      const i18nAssets = []
      const seenI18n = new Set()
      for (const m of htmlText.matchAll(/\/__edge\/i18n\/(i18n-[0-9a-f]{12}\.js)/g)) {
        const name = m[1]
        if (seenI18n.has(name)) continue
        seenI18n.add(name)
        const asset = flightI18nAssetCache.get(name)
        if (asset && Buffer.isBuffer(asset.raw)) i18nAssets.push({ name, raw: new Uint8Array(asset.raw) })
      }
      const transfers = [bodyOut.buffer]
      if (flightRaw) transfers.push(flightRaw.buffer)
      for (const item of i18nAssets) transfers.push(item.raw.buffer)
      parentPort.postMessage({
        type: 'result',
        id: msg.id,
        status: built.status,
        headers: built.outHeaders,
        compressible: built.compressible,
        rewrote: built.rewrote,
        body: bodyOut,
        flightName,
        flightRaw,
        i18nAssets,
        sharedSafe: msg.sharedSafe === true,
      }, transfers)
    } catch (err) {
      parentPort.postMessage({ type: 'result', id: msg.id, error: String(err && err.message || err) })
    }
  })
  parentPort.postMessage({ type: 'ready' })
}

if (!isMainThread && workerData && workerData.ihuiPrehydrateWorker) {
  runPrehydrateWorker().catch((err) => {
    console.error(`${new Date().toISOString()} prehydrate worker fatal: ${err && err.stack || err}`)
    process.exit(1)
  })
} else {
jsBundleManifest = loadJsBundleManifest()
if (jsBundleManifest) console.log(`IHUI edge js bundles loaded: core=${jsBundleManifest.core} files=${jsBundleCache.size}`)
cssBundleManifest = loadCssBundleManifest()
if (cssBundleManifest) console.log(`IHUI edge css bundles loaded: routes=${Object.keys(cssBundleManifest.routes).length} files=${cssBundleCache.size}`)
publicFontManifest = loadPublicFontManifest()
if (publicFontManifest) console.log(`IHUI edge public fonts loaded: ${Object.keys(publicFontManifest.faces).join(',')} files=${publicFontCache.size}`)
syncActiveWebBuild(true)
reloadEdgeManifestsForBuild()
try {
  let restoredStaged = 0
  let restoredPrepared = 0
  try { restoredPrepared = restorePreparedSnapshotForActiveBuild() } catch (err) {
    console.log(`${new Date().toISOString()} restore prepared snapshot failed: ${err && err.stack || err}`)
  }
  // 准备快照就绪时不再加载原始暂存快照（两份合计超 1.5GB，启动峰值会把准备快照读取挤失败）；
  // 只有准备快照缺失或明显不完整时才回退暂存快照。
  if (!restoredPrepared || (loginCache.size < 500 && dynamicHtmlCache.size < 1000)) {
    try { restoredStaged = restoreStagedSnapshotForActiveBuild() } catch (err) {
      console.log(`${new Date().toISOString()} restore staged snapshot failed: ${err && err.stack || err}`)
    }
  }
  if (restoredPrepared > 0) restoredPreparedForActiveBuild = true
  if (restoredStaged || restoredPrepared) {
    // 恢复快照后先留 2.5 秒静默窗：任何首访都能先走毫秒级命中，之后再让后台补热缺失桶。
    prewarmQuietUntil = Date.now() + 2500
  }
  if (adoptedStagedHtml && adoptedStagedHtml.entries && adoptedStagedHtml.entries.size) {
    setTimeout(() => { hydrateRestoredPublicEntries().catch(() => {}) }, 1000).unref?.()
  }
  if (adoptedStagedHtml && (
    (adoptedStagedHtml.dynamicEntries && adoptedStagedHtml.dynamicEntries.size) ||
    (adoptedStagedHtml.dynamicRoutes && adoptedStagedHtml.dynamicRoutes.size)
  )) {
    setTimeout(() => { hydrateStagedDynamicHtmlEntries().catch(() => {}) }, 1500).unref?.()
  }
  if (restoredStaged || restoredPrepared) {
    setTimeout(() => { backfillDerivedCurrencyEntriesFromCache().catch(() => {}) }, 1800).unref?.()
  }
  setTimeout(() => { prunePreparedSnapshotRevisions(webBuildRevision(activeWebBuildSignature)).catch(() => {}) }, 15000).unref?.()
} catch {}
try {
  loadPublicI18nKeys()
  loadPublicKeyMasks()
  for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) loadPublicShellExtras(locale)
} catch {}
if (activeWebBuildSignature) console.log(`IHUI edge active web build: ${activeWebBuildSignature}`)
createServer(LISTEN_HOST_V4)
if (LISTEN_HOST_V6 && LISTEN_HOST_V6 !== 'off') createServer(LISTEN_HOST_V6)
createInternalServer()

function shutdownEdge(signal) {
  if (draining) return
  draining = true
  const drainMs = Math.max(1000, Number(process.env.IHUI_LOCAL_EDGE_DRAIN_MS || 30000))
  try {
    console.log(`IHUI edge draining on ${signal} active=${activeRequests} sockets=${liveSockets.size} drainMs=${drainMs}`)
  } catch {}
  for (const server of liveServers) {
    try { server.close() } catch {}
    try { server.closeIdleConnections?.() } catch {}
  }
  const finish = () => {
    for (const socket of liveSockets) { try { socket.destroy() } catch {} }
    process.exit(0)
  }
  if (activeRequests <= 0) { finish(); return }
  const startedAt = Date.now()
  const timer = setInterval(() => {
    if (activeRequests <= 0 || Date.now() - startedAt >= drainMs) {
      clearInterval(timer)
      finish()
    }
  }, 100)
  timer.unref?.()
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
  try { process.once(sig, () => shutdownEdge(sig)) } catch {}
}

if (LOGIN_CACHE_TTL_MS > 0) {
  const refreshEvery = Math.max(5000, Math.min(LOGIN_CACHE_REFRESH_MS, Math.floor(LOGIN_CACHE_TTL_MS * 0.9)))
  // R39：监听就绪立即开始预热，不再白等 300ms。
  prewarmDesktopLegRedirectPaths(DESKTOP_LEG_PREWARM_PATHS).catch(() => {})
  warmEdgeDownloadCache('startup')
  setInterval(() => { warmEdgeDownloadCache('refresh') }, 60000).unref?.()
  warmAll()
  setInterval(warmAll, refreshEvery).unref?.()
  // 热门动态详情页独立补热节拍：内容榜单几分钟一变，不等 8 分钟一轮的公开页全量预热。
  // 启动完成立即补一轮，避免重启/切流后到首个 10 秒节拍前新上榜详情页的首访 MISS。
  if (INTERNAL_HTTP_PORT > 0) {
    setTimeout(() => { prewarmHotDynamicPages({ force: true }).catch(() => {}) }, 100).unref?.()
    setInterval(() => { prewarmHotDynamicPages().catch(() => {}) }, HOT_DYNAMIC_PREWARM_INTERVAL_MS).unref?.()
    setInterval(() => { prewarmLongTailPublicPages().catch(() => {}) }, LONG_TAIL_PREWARM_INTERVAL_MS).unref?.()
    setInterval(() => { prewarmLongTailDiskPages().catch(() => {}) }, LONG_TAIL_PREWARM_INTERVAL_MS).unref?.()
    // 重启/切流恢复快照后先留 2.5 秒静默窗，再独立启动中文长尾内存预热与外语长尾落盘预铺，不等重型启动预热。
    setTimeout(() => { prewarmLongTailPublicPages({ force: true }).catch(() => {}) }, 4000).unref?.()
    setTimeout(() => { prewarmLongTailDiskPages({ force: true }).catch(() => {}) }, 2500).unref?.()
  }
  // 公开 JSON 独立短节拍刷新:不被长耗时的静态资源/公开页预热拖住,避免 60 秒 TTL 过期后掉到 STALE。
  const apiWarmEvery = Math.max(5000, Math.min(15000, refreshEvery))
  setInterval(() => { prewarmPublicApis().catch(() => {}) }, apiWarmEvery).unref?.()
}
// 2026-12-21：每 500ms 主动探测一次活跃构建与合并包 manifest（含无请求的空闲时段），
// 重建落盘/蓝绿切流后 0.5 秒内完成进程内热切换与重新预热，无需重启服务（实测热加载等待减少约 1.5 秒）。
setInterval(() => { try { syncActiveWebBuild(true) } catch {} }, 500).unref?.()
setInterval(() => { try { prewarmInactiveWebTarget() } catch {} }, INACTIVE_TARGET_WARM_INTERVAL_MS).unref?.()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠