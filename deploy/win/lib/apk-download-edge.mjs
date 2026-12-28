// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 安装包下载的边缘直出层（2026-12-18）。
 *
 * 立因不是“再快一点”，而是把下载从易抖动的业务链路上摘出去：
 *   · 线上 APK 原先走 8443 边缘 → 8801 Web 路由 → Next 重写 → 80 cdn-server 四跳；
 *     发布期间 8801/Next 重启或高负载时，下载会掉到 1MB/s 甚至 502。
 *   · 这里让边缘直接读 server-root/downloads/mobile 下的版本化 APK，并把文件缓存到内存：
 *     同一个地址 16 路 Range 只从内存切片响应，不碰业务路由、不反复扫盘（Defender/构建抢占盘 IO 也不影响）。
 *
 * 只处理 `/downloads/**`、旧别名 `/remote-images/download/**` 与历史公开地址
 * `/apk/ihui-ai-latest.apk`；其它路径一律不碰。
 * 文件缺失/指针不合法时返回 false 交给调用方回源 cdn-server，保持 404/302 语义不变。
 */

import { readFile as defaultReadFile, stat as defaultStat } from 'node:fs/promises'
import { basename, join } from 'node:path'

export const DOWNLOAD_PATH_PREFIXES = ['/downloads/', '/remote-images/download/']
/**
 * 2026-08-06 至 2026-12-16 期间对用户承诺过的官方 APK 固定地址（原由 apps/web/public/apk 承载）。
 * 实体文件 2026-12-16 删除后，收藏/老外链仍会访问它（2026-12-22 实测 404）⇒ 当
 * `/downloads/mobile/ihui-ai-latest.apk` 的兼容别名，统一走指针 302 到最新版本化包。
 */
export const LEGACY_PUBLIC_APK_PATH = '/apk/ihui-ai-latest.apk'
/** 单文件缓存上限（默认 300MB），超过的不进内存，回落磁盘流式代理。 */
export const MAX_CACHED_APK_BYTES = 300 * 1024 * 1024
/** 缓存最近几个版本：当前包 + 回退包，足够覆盖灰度/回滚，不把内存吃光。 */
export const MAX_CACHED_APK_ENTRIES = 3
const APK_ASSET_RE = /^(?:ihui-ai-[0-9A-Za-z._+-]+\.(?:apk|ipa))$/
const EXTENSION_ASSET_RE = /^(?:IHUI-AI-Extension-chrome-[0-9A-Za-z._+-]+\.zip)$/
const CONTENT_TYPES = {
  '.apk': 'application/vnd.android.package-archive',
  '.ipa': 'application/octet-stream',
  '.zip': 'application/zip',
}

/** 取 URL 的 pathname（只看路径，不走网络；去掉 query/hash）。 */
export function downloadPathname(rawUrl) {
  const raw = String(rawUrl || '').trim()
  if (!raw) return ''
  const query = raw.indexOf('?')
  const hash = raw.indexOf('#')
  let cut = raw.length
  if (query >= 0) cut = Math.min(cut, query)
  if (hash >= 0) cut = Math.min(cut, hash)
  const pathname = raw.slice(0, cut)
  if (!pathname.startsWith('/')) return ''
  if (pathname.includes('..') || pathname.includes('\\') || pathname.includes('\0')) return ''
  return pathname
}

/** 是否是需要绕开业务路由、直连静态 cdn-server 的下载路径。 */
export function isDirectDownloadPath(rawUrl) {
  const pathname = downloadPathname(rawUrl)
  if (!pathname) return false
  if (pathname === LEGACY_PUBLIC_APK_PATH) return true
  return DOWNLOAD_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

/**
 * 解析可走边缘内存缓存的静态下载资产：移动端 APK/IPA 与 Chrome 扩展 ZIP。
 * 旧别名 `/remote-images/download/<name>` 与 `/downloads/mobile/<name>` 指向同一份文件。
 */
export function cacheableDownloadAsset(rawUrl) {
  const pathname = downloadPathname(rawUrl)
  if (!pathname) return null
  let dir = ''
  let name = ''
  if (pathname.startsWith('/downloads/mobile/')) {
    dir = 'mobile'
    name = pathname.slice('/downloads/mobile/'.length)
  } else if (pathname.startsWith('/remote-images/download/')) {
    dir = 'mobile'
    name = pathname.slice('/remote-images/download/'.length)
  } else if (pathname === LEGACY_PUBLIC_APK_PATH) {
    dir = 'mobile'
    name = 'ihui-ai-latest.apk'
  } else if (pathname.startsWith('/downloads/extension/')) {
    dir = 'extension'
    name = pathname.slice('/downloads/extension/'.length)
  } else return null
  if (!name || name.includes('/')) return null
  if (dir === 'mobile' && !APK_ASSET_RE.test(name)) return null
  if (dir === 'extension' && !EXTENSION_ASSET_RE.test(name)) return null
  return { dir, name }
}

/** 提取可走内存缓存的移动端安装包文件名；不是 .apk/.ipa 或名字不安全则返回 null。 */
export function cacheableApkFileName(rawUrl) {
  const asset = cacheableDownloadAsset(rawUrl)
  return asset && asset.dir === 'mobile' ? asset.name : null
}

/** 解析固定的 latest 指针（<name>.apk.redirect.json），与 cdn-server 同一口径。 */
export function parseReleasePointer(text) {
  try {
    const parsed = JSON.parse(String(text))
    const url = new URL(String(parsed && parsed.url))
    if (url.protocol !== 'https:') return null
    if (!/\.(apk|ipa)$/i.test(url.pathname)) return null
    return {
      url: url.href,
      version: String(parsed.version || ''),
      versionCode: String(parsed.versionCode || ''),
    }
  } catch {
    return null
  }
}

/**
 * 解析单段 Range。返回：
 *   - null：请求头是合法的“不处理 Range”，按整包 200 返回；
 *   - { invalid: true }：Range 头非法或越界 ⇒ 416；
 *   - { status: 206, start, end }：合法分片（end 含端点，已按文件长度截断）。
 */
export function parseRangeHeader(rangeHeader, size) {
  if (!rangeHeader || !Number.isFinite(size) || size <= 0) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim())
  if (!m || (m[1] === '' && m[2] === '')) return { invalid: true }
  let start
  let end
  if (m[1] === '') {
    const suffix = Number(m[2])
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { invalid: true }
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    const s = Number(m[1])
    const e = m[2] === '' ? size - 1 : Number(m[2])
    if (!Number.isSafeInteger(s) || !Number.isSafeInteger(e) || s > e || s >= size)
      return { invalid: true }
    start = s
    end = Math.min(e, size - 1)
  }
  return { status: 206, start, end }
}

/** 构造安装包响应头；206 带 Content-Range，200 不带。 */
export function buildApkHeaders(fileName, size, range) {
  const ext = fileName.slice(fileName.lastIndexOf('.')).toLowerCase()
  const headers = {
    'Content-Type': CONTENT_TYPES[ext] || 'application/octet-stream',
    'Content-Length': String(range && range.status === 206 ? range.end - range.start + 1 : size),
    'Cache-Control': 'public,max-age=604800',
    'Access-Control-Allow-Origin': '*',
    'Accept-Ranges': 'bytes',
    'Content-Disposition': `attachment; filename="${basename(fileName).replace(/"/g, '')}"`,
  }
  if (range && range.status === 206) {
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`
  }
  return headers
}

/**
 * 安装包内存缓存：按真实路径 + mtime/size 校验，文件替换后自动重读；并发首请求共享同一个读盘 Promise。
 */
export function createApkBufferCache(opts = {}) {
  const maxEntries = Math.max(1, Number(opts.maxEntries) || MAX_CACHED_APK_ENTRIES)
  const maxTotalBytes = Math.max(1, Number(opts.maxTotalBytes) || MAX_CACHED_APK_BYTES)
  const readFileImpl = opts.readFile || defaultReadFile
  /** @type {Map<string, {mtimeMs:number,size:number,buf:Buffer}>} */
  const entries = new Map()
  /** @type {Map<string, Promise<Buffer>>} */
  const inflight = new Map()

  function put(key, entry) {
    entries.delete(key)
    entries.set(key, entry)
    let total = 0
    for (const item of entries.values()) total += item.buf.length
    while (entries.size > maxEntries || (total > maxTotalBytes && entries.size > 1)) {
      const oldestKey = entries.keys().next().value
      if (oldestKey === undefined) break
      const oldest = entries.get(oldestKey)
      entries.delete(oldestKey)
      total -= oldest ? oldest.buf.length : 0
    }
  }

  return {
    async get(key, st) {
      const mtimeMs = Number(st.mtimeMs)
      const size = Number(st.size)
      const hit = entries.get(key)
      if (hit && hit.mtimeMs === mtimeMs && hit.size === size) {
        entries.delete(key)
        entries.set(key, hit)
        return hit.buf
      }
      const flightKey = `${key}\0${mtimeMs}\0${size}`
      const pending = inflight.get(flightKey)
      if (pending) return pending
      const task = Promise.resolve()
        .then(() => readFileImpl(key))
        .then((buf) => {
          if (!Buffer.isBuffer(buf)) throw new Error('readFile did not return a Buffer')
          put(key, { mtimeMs, size, buf })
          return buf
        })
        .finally(() => {
          inflight.delete(flightKey)
        })
      inflight.set(flightKey, task)
      return task
    },
    size() {
      return entries.size
    },
  }
}

function writeText(res, status, headers, text) {
  const body = Buffer.from(text, 'utf8')
  res.writeHead(status, { ...headers, 'Content-Length': String(body.length) })
  res.end(body)
}

/**
 * 尝试由边缘直接响应安装包下载。返回 true 表示已处理；false 表示应交回上层（回源 cdn-server）。
 * 不修改 req 流；只处理 GET/HEAD，其它方法也返回 false 交给原链路。
 */
export async function serveEdgeApkDownload(req, res, opts = {}) {
  const rootDir = opts.rootDir
  if (!rootDir) return false
  const method = String(req.method || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return false
  if (!isDirectDownloadPath(req.url)) return false
  const asset = cacheableDownloadAsset(req.url)
  if (!asset) return false
  const fileName = asset.name
  const filePath = join(rootDir, 'downloads', asset.dir, fileName)
  const pointerPath = `${filePath}.redirect.json`
  const log = typeof opts.log === 'function' ? opts.log : null
  const readFileImpl = opts.readFile || defaultReadFile
  const statImpl = opts.stat || defaultStat

  // 1) 恒定地址指针：只读几百字节，返回 302，和 cdn-server 一致。
  try {
    const pointerRaw = await readFileImpl(pointerPath, 'utf8').catch(() => null)
    if (pointerRaw !== null) {
      const ptr = parseReleasePointer(pointerRaw)
      if (ptr) {
        res.writeHead(302, {
          Location: ptr.url,
          'Cache-Control': 'no-cache, must-revalidate',
          'Access-Control-Allow-Origin': '*',
          'X-Release-Version': ptr.version,
          'X-Release-Version-Code': ptr.versionCode,
          'X-Ihui-Edge-Download': 'pointer',
        })
        res.end()
        if (log) log(`${new Date().toISOString()} ${method} ${req.url} 302 pointer`)
        return true
      }
    }
  } catch {
    // 指针不可读按“无指针”处理，交由文件直出/回源判断
  }

  // 2) 读文件真实状态：不存在/空文件不在这里造语义，交回 cdn-server 给标准 404/410。
  let st
  try {
    st = await statImpl(filePath)
  } catch {
    return false
  }
  if (
    !st ||
    !st.isFile() ||
    !(st.size > 0) ||
    st.size > (opts.maxCachedBytes || MAX_CACHED_APK_BYTES)
  ) {
    return false
  }

  let buf
  try {
    buf = await (opts.cache || defaultCache).get(filePath, st)
  } catch (err) {
    if (log)
      log(
        `${new Date().toISOString()} ${method} ${req.url} cache-load-failed ${err && err.message}`,
      )
    return false
  }
  if (!buf || buf.length !== st.size) return false

  const rangeHeader = req.headers && req.headers.range
  const parsed = parseRangeHeader(rangeHeader, buf.length)
  if (parsed && parsed.invalid) {
    res.writeHead(416, {
      'Content-Range': `bytes */${buf.length}`,
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    })
    res.end()
    return true
  }
  const range = parsed || { status: 200, start: 0, end: buf.length - 1 }
  const headers = buildApkHeaders(fileName, buf.length, range)
  if (opts.extraHeaders && typeof opts.extraHeaders === 'object') {
    for (const [k, v] of Object.entries(opts.extraHeaders)) {
      if (v !== undefined && v !== null) headers[k] = String(v)
    }
  }
  headers['X-Ihui-Edge-Download'] = 'memory'
  res.writeHead(range.status, headers)
  if (method === 'HEAD') {
    res.end()
  } else if (range.status === 206) {
    res.end(buf.subarray(range.start, range.end + 1))
  } else {
    res.end(buf)
  }
  if (log)
    log(
      `${new Date().toISOString()} ${method} ${req.url} ${range.status} memory ${range.end - range.start + 1}`,
    )
  return true
}

/** 边缘进程共用的一个缓存实例（由调用方持有，避免每请求新建）。 */
export const defaultCache = createApkBufferCache()

/**
 * 启动/定时预载移动端最新版安装包进内存缓存：
 * 首个 HEAD/Range 请求不必等 68MB 磁盘整读（实测重启后首次 HEAD 要 953ms）。
 * 只读指针 JSON 定位版本化文件，缺文件/指针不合法时安静跳过，不影响请求链路。
 */
export async function prewarmLatestMobileDownloads(opts = {}) {
  const rootDir = opts.rootDir
  if (!rootDir) return []
  const cache = opts.cache || defaultCache
  const readFileImpl = opts.readFile || defaultReadFile
  const statImpl = opts.stat || defaultStat
  const log = typeof opts.log === 'function' ? opts.log : null
  const names = ['ihui-ai-latest.apk', 'ihui-ai-latest.ipa']
  const loaded = []
  await Promise.all(names.map(async (pointerName) => {
    try {
      const pointerRaw = await readFileImpl(
        join(rootDir, 'downloads', 'mobile', `${pointerName}.redirect.json`),
        'utf8',
      ).catch(() => null)
      if (pointerRaw === null) return
      const ptr = parseReleasePointer(pointerRaw)
      if (!ptr) return
      const fileName = basename(new URL(ptr.url).pathname)
      if (!APK_ASSET_RE.test(fileName)) return
      const filePath = join(rootDir, 'downloads', 'mobile', fileName)
      const st = await statImpl(filePath)
      if (
        !st ||
        !st.isFile() ||
        !(st.size > 0) ||
        st.size > (opts.maxCachedBytes || MAX_CACHED_APK_BYTES)
      ) return
      const buf = await cache.get(filePath, st)
      if (!buf || buf.length !== st.size) return
      loaded.push({ name: fileName, size: st.size })
    } catch (err) {
      if (log) log(`${new Date().toISOString()} prewarm mobile download failed ${pointerName}: ${err && err.message}`)
    }
  }))
  return loaded
}
