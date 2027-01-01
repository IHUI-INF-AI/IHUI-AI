#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IHUI-AI 图片 CDN 静态文件服务器(零依赖 Node.js,自带 HTTPS)
 *
 * 用途:替换已失效的 file.aizhs.top / bspapp.com,托管小程序远程图标
 *
 * 用法:
 *   # 1. 把 apps/miniapp-taro/src/assets/remote 目录放到 server-root/ 下
 *   # 2. 启动(默认监听 :80 和 :443)
 *   # 3. 配置 img.aizhs.top 域名解析/内网穿透到本机
 *
 *   # HTTP only(开发):
 *   node cdn-server.js --root ./server-root --http-port 8080
 *
 *   # HTTPS(生产,带自签证书):
 *   node cdn-server.js --root ./server-root --https-port 443 --http-port 80
 *       --cert ./cert.pem --key ./key.pem
 *
 *   # 首次运行(--gen-cert)会生成自签名证书
 *   node cdn-server.js --gen-cert --out ./cert.pem --key-out ./key.pem
 *
 * 404 行为:对不存在的图片路径,返回一张带文字的占位 PNG(标注缺失路径),
 *          方便开发时一眼识别哪些图标需要替换。
 */

const fs = require('fs')
const path = require('path')
const http = require('http')
const https = require('https')
const { execFileSync } = require('child_process')
const { checkCdnStartGuard } = require('./cdn-origin-guard')

/**
 * 下载路径单源(2026-11-24 统一 /downloads)。
 *
 * `scripts/data/mobile-download-leg.json` 是移动端对外下载腿的唯一真源:
 *   siteLegUrlPrefix       → 新地址前缀 /downloads/mobile
 *   legacySiteLegUrlPrefix → 旧地址前缀 /remote-images/download(只做兼容别名)
 * 本进程只读这一份配置;物理落点 = <server-root>/downloads/mobile。
 * 配置读不到时用同值兜底,CDN 不能因一份可选配置缺失而起不来。
 */
let MOBILE_LEG = {}
try {
  MOBILE_LEG = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '..', 'scripts', 'data', 'mobile-download-leg.json'),
      'utf8',
    ),
  )
} catch (_) {
  MOBILE_LEG = {}
}
const DOWNLOAD_URL_PREFIX = String(MOBILE_LEG.siteLegUrlPrefix || '/downloads/mobile').replace(
  /\/+$/,
  '',
)
const LEGACY_DOWNLOAD_URL_PREFIX = String(
  MOBILE_LEG.legacySiteLegUrlPrefix || '/remote-images/download',
).replace(/\/+$/, '')

// ====================== PNG 占位图编码辅助(crc32 + chunk 组装) ======================

function crc32(data) {
  let c = 0xffffffff
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c0 = n
    for (let k = 0; k < 8; k++) c0 = c0 & 1 ? 0xedb88320 ^ (c0 >>> 1) : c0 >>> 1
    table[n] = c0 >>> 0
  }
  for (let i = 0; i < data.length; i++) c = table[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function createPlaceholderPng(label, width, height, bgColor) {
  // 纯色占位 PNG(仅 `?placeholder=1` 调试时返回,通过 X-Placeholder header 和 tEXt chunk 标注缺失路径)
  // 2027-01-01 深挖修合法性:原实现按 RGBA 4 字节/像素写扫描线却声明 colorType=2(RGB)、缺每行 filter 字节、
  // tEXt 的 length/CRC 也算错 ⇒ 返回的是坏 PNG,调试占位在浏览器里打不开。现按规范生成合法 RGBA PNG。
  width = width || 64
  height = height || 64
  const rows = []
  const rgba = hex2rgba(bgColor || '#374151')
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(width * 4)
    for (let x = 0; x < width; x++) {
      const px = x * 4
      row[px] = rgba[0]
      row[px + 1] = rgba[1]
      row[px + 2] = rgba[2]
      row[px + 3] = 255
    }
    rows.push(Buffer.from([0]), row) // filter type 0 (None) + scanline
  }
  const image = Buffer.concat(rows)

  const zlib = require('zlib')
  const compressed = zlib.deflateSync(image) // PNG IDAT 必须是 zlib 封装流(旧实现 deflateRawSync 无 zlib 头,坏图)

  const IHDR = makeIHDR(width, height, 6) // RGBA 8bit (与 4 字节/像素扫描线一致)
  const IDAT = compressed
  const IEND = makeChunk('IEND', Buffer.alloc(0)) // 旧常量漏了 4 字节 length(只有 8 字节),规范 IEND 为 12 字节

  // 附加 tEXt:PNG 规范要求 keyword + NUL + text,文本用 Latin1 可打印字符,避免非法 chunk。
  let textChunk = Buffer.alloc(0)
  if (label && String(label).length > 0) {
    const safeLabel = String(label).replace(/[^\x20-\x7e]/g, '?').slice(0, 78)
    textChunk = makeChunk('tEXt', Buffer.from('Missing\0' + safeLabel, 'latin1'))
  }

  const chunks = [IHDR, ...(textChunk.length ? [textChunk] : []), makeChunk('IDAT', IDAT), IEND]
  const png = Buffer.concat([PNG_SIG, ...chunks])
  return png
}

function hex2rgba(h) {
  h = h.replace('#', '')
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function makeChunk(type, data) {
  const name = Buffer.from([
    type.charCodeAt(0),
    type.charCodeAt(1),
    type.charCodeAt(2),
    type.charCodeAt(3),
  ])
  const len = Buffer.from([
    (data.length >> 24) & 0xff,
    (data.length >> 16) & 0xff,
    (data.length >> 8) & 0xff,
    data.length & 0xff,
  ])
  const crc = crc32(Buffer.concat([name, data]))
  return Buffer.concat([
    len,
    name,
    data,
    Buffer.from([(crc >> 24) & 0xff, (crc >> 16) & 0xff, (crc >> 8) & 0xff, crc & 0xff]),
  ])
}

function makeIHDR(w, h, colorType) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = colorType
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return makeChunk('IHDR', ihdr)
}

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// 缓存占位图,避免重复生成
// 2027-01-01 加固:占位图缓存必须有上限。外部可通过 ?placeholder=1 对任意随机路径触发占位图生成,
// 原 Map 无上限会让内存随随机路径无限增长(最终 OOM 崩进程,又是一次"图片 CDN 无应答")。
const placeholderCache = new Map()
const PLACEHOLDER_CACHE_MAX = 256
function getPlaceholder(label) {
  const key = label || 'unknown'
  if (placeholderCache.has(key)) return placeholderCache.get(key)
  const png = createPlaceholderPng(key, 64, 64, '#374151')
  if (png) {
    if (placeholderCache.size >= PLACEHOLDER_CACHE_MAX) {
      const oldest = placeholderCache.keys().next().value
      if (oldest !== undefined) placeholderCache.delete(oldest)
    }
    placeholderCache.set(key, png)
  }
  return png
}

// ====================== 图片格式探测 ======================
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.apng': 'image/apng',
  '.apk': 'application/vnd.android.package-archive',
  // 2026-12-06: 之前缺这几项,`.html`/`.webm` 全落 application/octet-stream ⇒
  // 浏览器打开 /downloads/connect.html 直接触发下载而不是渲染,落地页等于打不开
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
}
function mimeFor(ext) {
  return MIME[ext.toLowerCase()] || 'application/octet-stream'
}
// 占位图只对图片扩展名生效。安装包缺文件时必须真 404:2026-10-29 实测
// `/remote-images/download/ihui-ai-latest.apk`(现兼容别名到 `/downloads/mobile/`)缺文件时
// 返回 200 + 156 字节 PNG,手机浏览器"下载成功"却装不上,而且全链路没有任何失败信号。
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.apng'])

/**
 * 安装包固定地址的指针:`<name>.apk` 旁边放 `<name>.apk.redirect.json` ⇒ 该请求转 302。
 * 为什么要这一层:带版本号的包名可以长缓存(下面给 7 天),而用户记住的那一条地址必须
 * 每次都指到最新包;把"新鲜度"压进一条几百字节的 no-cache 302,回源成本与包大小无关。
 * 指针读不到/形态不合法一律不转(回落到"文件在就直发、缺就 404"),绝不打断下载成 500。
 */
function readReleasePointer(text) {
  try {
    const j = JSON.parse(String(text))
    const u = new URL(String(j && j.url))
    if (u.protocol !== 'https:') return null
    // 安装包指针只认自有分发腿的两种实物包;第三方地址一律不转(与 APK 同一纪律)
    if (!/\.(apk|ipa)$/i.test(u.pathname)) return null
    return {
      url: u.href,
      // 2027-01-01: 版本字段会进响应头,必须先清洗成可打印 ASCII 并限长,杜绝非法头字符抛错崩进程。
      version: String(j.version || '').replace(/[^\x20-\x7e]/g, '').slice(0, 64),
      versionCode: String(j.versionCode || '').replace(/[^\x20-\x7e]/g, '').slice(0, 64),
    }
  } catch (_) {
    return null
  }
}

// ====================== 路由 ======================
// 2027-01-01 深挖:响应头 X-Missing-Path 曾直接回写解码后的 url —— Node 的 writeHead 对
// 非 Latin1 字符(如中文路径)或控制字符会抛 ERR_INVALID_CHAR,在 fs.stat 回调里等于未捕获异常,
// 外部请求一个不存在的中文文件名就能把整个 CDN 进程打死。所有回写头统一用 ASCII 安全编码并截断。
function headerSafePath(value) {
  try {
    return encodeURI(String(value)).slice(0, 512)
  } catch (_) {
    return String(value).replace(/[^\x20-\x7e]/g, '_').slice(0, 512)
  }
}

function serveStatic(req, res, root) {
  // 2027-01-01 加固:畸形百分号编码会让 decodeURIComponent 抛 URIError;含 %00 的路径会让
  // fs.stat 同步抛 TypeError —— 这两种都在 HTTP 回调顶层直接崩掉整个 cdn-server 进程(nssm 5s
  // 后才能拉回),外部扫描/坏链接就能制造一次"图片 CDN 无应答"。统一收成 400,绝不让进程退。
  let url
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost')
    url = decodeURIComponent(parsedUrl.pathname)
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('Bad Request')
  }
  if (/[\u0000-\u001f\u007f]/.test(url)) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('Bad Request')
  }
  const safePath = headerSafePath(url)
  // 占位图只在显式 `?placeholder=1` 时返回(调试用);默认把缺失当作真 404/410。
  // 绝不把故障伪装成 200 —— 前端 <Image> 的 onError、监控与 CDN 缓存都只认状态码,
  // 200 + 灰块会让"文件丢了"这件事在三层(前端/监控/边缘)同时隐身(2026-11-24 机主实报灰块)。
  const wantsPlaceholder = /[?&]placeholder=1(?:&|$)/.test(req.url || '')
  /**
   * 旧下载地址兼容(2026-11-24):`/remote-images/download/*` 内部改写到
   * `/downloads/mobile/*`,与文件实际移动与否无关 —— 用户手里的旧链接仍 302/下载。
   * 只精确匹配这一段;`/remote-images/` 下的图片资源原样直出,绝不整棵改道。
   */
  if (url === LEGACY_DOWNLOAD_URL_PREFIX || url.startsWith(LEGACY_DOWNLOAD_URL_PREFIX + '/')) {
    url = DOWNLOAD_URL_PREFIX + url.slice(LEGACY_DOWNLOAD_URL_PREFIX.length)
  }
  // 2026-12-22:旧公开固定地址 `/apk/ihui-ai-latest.apk`(原 apps/web/public/apk 实体文件 2026-12-16 已删)
  // 老链接/收藏仍会访问 ⇒ 归并到同一指针腿,302 到最新版本化包,不再 404。
  if (url === '/apk/ihui-ai-latest.apk') {
    url = DOWNLOAD_URL_PREFIX + '/ihui-ai-latest.apk'
  }
  // 安全:禁止路径穿越。2027-01-01 深挖:改用 path.relative 判"是否仍在 root 之内"
  // (旧 filePath.indexOf(root)===0 对同前缀兄弟目录 /root2 天然放行;%5c 反斜杠变体也要挡住)。
  if (url.includes('..')) {
    res.writeHead(403)
    return res.end('Forbidden')
  }
  const filePath = path.join(root, url)
  const relToRoot = path.relative(root, filePath)
  if (relToRoot.startsWith('..') || path.isAbsolute(relToRoot)) {
    res.writeHead(403)
    return res.end('Forbidden')
  }

  // 安装包的「恒定地址 + 版本副本」形态:latest 指针走 no-cache 302,带版本号的实物才给长缓存
  // (APK 与 iOS 的 .ipa 同一机制;字节不变才谈得上缓存,否则用户拿到的还是上一版)
  const reqExt = path.extname(url).toLowerCase()
  if (reqExt === '.apk' || reqExt === '.ipa') {
    const pointerPath = filePath + '.redirect.json'
    if (fs.existsSync(pointerPath)) {
      // 2027-01-01 深挖:存在性检查与读取之间文件可能被部署轮替换/删除或权限变化,
      // readFileSync 同步抛错会直接打死请求回调 ⇒ 进程退出。这里吞成"本次不转指针、回落直发"。
      let pointerRaw = null
      try {
        pointerRaw = fs.readFileSync(pointerPath, 'utf8')
      } catch (_) {
        pointerRaw = null
      }
      const ptr = pointerRaw === null ? null : readReleasePointer(pointerRaw)
      if (ptr) {
        res.writeHead(302, {
          Location: ptr.url,
          'Cache-Control': 'no-cache, must-revalidate',
          'Access-Control-Allow-Origin': '*',
          'X-Release-Version': ptr.version,
          'X-Release-Version-Code': ptr.versionCode,
        })
        return res.end()
      }
      if (pointerRaw !== null) console.error('[cdn] 指针形态不合法,回落直发: ' + pointerPath)
    }
  }

  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      const ext = path.extname(url)
      // 显式调试请求才给占位图(?placeholder=1);默认一律真 404
      if (wantsPlaceholder && IMAGE_EXT.has(ext.toLowerCase())) {
        const placeholder = getPlaceholder(url)
        if (placeholder) {
          res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': placeholder.length,
            'Cache-Control': 'no-store',
            'X-Placeholder': 'missing-image',
            'X-Missing-Path': safePath,
          })
          return res.end(placeholder)
        }
      }
      // 真 404 + no-store:前端 onError 能触发、监控能看见、CDN 不会把"缺"缓存成 24h
      res.writeHead(404, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Missing-Path': safePath,
      })
      return res.end(JSON.stringify({ missing: url, tip: '请上传对应图标到此路径' }))
    }
    const size = st.size
    if (size === 0) {
      const ext = path.extname(url)
      if (wantsPlaceholder && IMAGE_EXT.has(ext.toLowerCase())) {
        const placeholder = getPlaceholder(url)
        if (placeholder) {
          res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': placeholder.length,
            'Cache-Control': 'no-store',
            'X-Placeholder': 'empty-file',
          })
          return res.end(placeholder)
        }
      }
      // 空的可分发文件(如上传中断的 .apk)当作不存在:0 字节 200 只会让用户拿到装不上的包
      res.writeHead(410, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Missing-Path': safePath,
      })
      return res.end(JSON.stringify({ missing: url, tip: '文件为 0 字节,请重新上传' }))
    }
    const ext = path.extname(filePath).toLowerCase()
    const isTxt = ['.txt', '.md', '.json', '.js', '.css', '.html'].includes(ext)
    // 安装脚本必须每次回源:客户端有长缓存会拿到旧版,自升级校验也会被旧版挡住
    const isScript = ['.ps1', '.cmd', '.bat', '.sh', '.version'].includes(ext)
    const headers = {
      'Content-Type': mimeFor(ext),
      'Content-Length': String(size),
      'Cache-Control': isScript
        ? 'no-cache, must-revalidate'
        : ext === '.html'
          ? 'public,max-age=300'
          : isTxt
            ? 'public,max-age=86400'
            : 'public,max-age=604800',
      'Access-Control-Allow-Origin': '*',
      'Accept-Ranges': 'bytes',
    }
    // APK/iOS 包等下载类型:强制附件下载并保留原始文件名(.ipa 不在 MIME 表里 ⇒ 按
    // mimeFor 默认落 application/octet-stream,正是要的形态,不要再加一条 MIME)
    if (ext === '.apk' || ext === '.ipa') {
      // 2027-01-01: Content-Disposition 也是响应头,文件名非 ASCII 同样会让 writeHead 抛 ERR_INVALID_CHAR;
      // 统一清洗成可打印 ASCII(去掉引号/反斜杠/控制字符),绝不因磁盘文件名把进程打死。
      const asciiName = path.basename(filePath).replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '')
      headers['Content-Disposition'] = 'attachment; filename="' + asciiName + '"'
    }
    // 支持单段 Range + 流式读取:安装包 70MB+ 不能整包读进内存再发,否则首字节要等整包读完,
    // 多路 Range 下载也会被降级成整包重下。返回 206 + Content-Range,越界返回 416。
    let status = 200
    let start = 0
    let end = size - 1
    const rangeHeader = req.headers.range
    if (rangeHeader) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim())
      if (m && (m[1] !== '' || m[2] !== '')) {
        if (m[1] === '') {
          const suffix = Number(m[2])
          if (Number.isSafeInteger(suffix) && suffix > 0) {
            start = Math.max(0, size - suffix)
            end = size - 1
            status = 206
          }
        } else {
          const s = Number(m[1])
          const e = m[2] === '' ? size - 1 : Number(m[2])
          if (Number.isSafeInteger(s) && Number.isSafeInteger(e) && s <= e && s < size) {
            start = s
            end = Math.min(e, size - 1)
            status = 206
          }
        }
      }
      if (status !== 206) {
        res.writeHead(416, {
          'Content-Range': `bytes */${size}`,
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        })
        return res.end()
      }
      headers['Content-Range'] = `bytes ${start}-${end}/${size}`
      headers['Content-Length'] = String(end - start + 1)
    }
    res.writeHead(status, headers)
    if (req.method === 'HEAD') return res.end()
    const stream = fs.createReadStream(filePath, { start, end })
    stream.on('error', () => {
      try {
        res.destroy()
      } catch (_) {
        /* 连接已断则忽略 */
      }
    })
    return stream.pipe(res)
  })
}

// ====================== CLI 参数解析 ======================
const args = process.argv.slice(2)
const cfg = {
  root: './server-root',
  httpPort: null,
  httpsPort: null,
  host: '0.0.0.0',
  cert: null,
  key: null,
  genCert: false,
  certOut: 'cert.pem',
  keyOut: 'key.pem',
  hostName: 'img.aizhs.top',
}
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root' && args[i + 1]) {
    cfg.root = args[++i]
    continue
  }
  if (args[i] === '--http-port' && args[i + 1]) {
    cfg.httpPort = +args[++i]
    continue
  }
  if (args[i] === '--https-port' && args[i + 1]) {
    cfg.httpsPort = +args[++i]
    continue
  }
  if (args[i] === '--host' && args[i + 1]) {
    cfg.host = args[++i]
    continue
  }
  if (args[i] === '--cert' && args[i + 1]) {
    cfg.cert = args[++i]
    continue
  }
  if (args[i] === '--key' && args[i + 1]) {
    cfg.key = args[++i]
    continue
  }
  if (args[i] === '--gen-cert') {
    cfg.genCert = true
    continue
  }
  if (args[i] === '--cert-out' && args[i + 1]) {
    cfg.certOut = args[++i]
    continue
  }
  if (args[i] === '--key-out' && args[i + 1]) {
    cfg.keyOut = args[++i]
    continue
  }
  if (args[i] === '--host-name' && args[i + 1]) {
    cfg.hostName = args[++i]
    continue
  }
}

// ====================== 自签名证书生成(仅本地开发/测试用) ======================
// ⚠️ 生产必须用受信任 CA 证书(Let's Encrypt/win-acme),微信小程序拒绝自签证书
function generateSelfSignedCert() {
  const openssl = [
    'openssl',
    'C:\\Program Files\\Git\\usr\\bin\\openssl.exe',
    'C:\\Program Files\\OpenSSL-Win64\\bin\\openssl.exe',
  ].find((cmd) => {
    try {
      execFileSync(/\.exe/.test(cmd) ? cmd : cmd, ['version'], { stdio: 'ignore' })
      return true
    } catch (_) {
      return false
    }
  })
  if (!openssl) {
    console.error('[错误] 未找到 openssl。')
    console.error("       自签证书仅用于本地测试;生产请用 win-acme 申请 Let's Encrypt 免费证书:")
    console.error('       https://www.win-acme.com/')
    process.exit(1)
  }
  const days = 365
  const cn = cfg.hostName
  try {
    // 一条命令同时产出证书与私钥
    execFileSync(
      openssl,
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-keyout',
        cfg.keyOut,
        '-out',
        cfg.certOut,
        '-days',
        String(days),
        '-subj',
        `/CN=${cn}/O=IHUI-AI/OU=Image CDN`,
        '-addext',
        `subjectAltName=DNS:${cn}`,
      ],
      { stdio: 'inherit' },
    )
    console.log(`[证书] 已生成 ${cfg.certOut} 和 ${cfg.keyOut} (CN=${cn}, 有效期 ${days} 天)`)
    console.log("[提醒] 自签证书仅供本地测试,微信真机环境请换 Let's Encrypt!")
  } catch (e) {
    console.error('[错误] openssl 执行失败:', e.message)
    process.exit(1)
  }
}
if (cfg.genCert) {
  generateSelfSignedCert()
  process.exit(0)
}

// ====================== 单所有者守卫(2027-01-01) ======================
// Windows 上 :80 由 nssm 服务 IHUI-IMAGE-CDN 独占;只要该服务存在,只允许服务宿主的子进程启动。
// 任何计划任务/手工直接跑 `node cdn-server.js --http-port 80` 都在这里拒绝,防止低优先级野节点抢端口
// 再次被部署构建饿死 → ops-watch 误报「图片 CDN 无应答」。
const cdnStartVerdict = checkCdnStartGuard({ port: cfg.httpPort })
if (cdnStartVerdict.refuse) {
  console.error(cdnStartVerdict.message)
  process.exit(2)
}

// ====================== 启动服务器 ======================
const root = path.resolve(cfg.root)
if (!fs.existsSync(root)) {
  console.error(`[错误] 目录不存在: ${root}`)
  console.error(`        请把 apps/miniapp-taro/src/assets/remote 目录放到: ${root}`)
  process.exit(1)
}

const handlers = {
  cert: cfg.cert,
  key: cfg.key,
  host: cfg.host,
  serve: (req, res) => serveStatic(req, res, root),
}

const servers = []
if (cfg.httpPort) {
  const httpSrv = http.createServer((req, res) => {
    // HTTP 重定向到 HTTPS
    if (cfg.httpsPort) {
      const host = String(req.headers.host || 'localhost').replace(/:\d+$/, '')
      res.writeHead(301, { Location: `https://${host}${req.url || '/'}` })
      return res.end()
    }
    handlers.serve(req, res)
  })
  // 监听失败(EADDRINUSE 等)必须记一行日志后明确退出,交给 nssm/SCM 拉起;不得留下半死进程或抛未捕获异常。
  httpSrv.on('error', (err) => {
    console.error(`[HTTP] 服务错误: ${err && err.message ? err.message : err}`)
    process.exit(1)
  })
  httpSrv.listen(cfg.httpPort, cfg.host, () => {
    console.log(`[HTTP] 监听 ${cfg.host}:${cfg.httpPort}`)
    console.log(`[HTTP] 静态根目录: ${root}`)
    servers.push(httpSrv)
  })
}
if (cfg.httpsPort && cfg.cert && cfg.key) {
  const options = { key: fs.readFileSync(cfg.key), cert: fs.readFileSync(cfg.cert) }
  const httpsSrv = https.createServer(options, handlers.serve)
  httpsSrv.on('error', (err) => {
    console.error(`[HTTPS] 服务错误: ${err && err.message ? err.message : err}`)
    process.exit(1)
  })
  httpsSrv.listen(cfg.httpsPort, cfg.host, () => {
    console.log(`[HTTPS] 监听 ${cfg.host}:${cfg.httpsPort}`)
    console.log(`[HTTPS] 证书: ${cfg.cert}, 私钥: ${cfg.key}`)
    servers.push(httpsSrv)
  })
}
if (!cfg.httpPort && !(cfg.httpsPort && cfg.cert && cfg.key)) {
  console.error('[错误] 必须指定 --http-port,或 --https-port + 证书')
  process.exit(1)
}

process.on('SIGINT', () => {
  servers.forEach((s) => s.close())
  process.exit(0)
})
process.on('SIGTERM', () => {
  servers.forEach((s) => s.close())
  process.exit(0)
})

setInterval(() => {
  const count = placeholderCache.size
  if (count) console.log(`[缓存] 占位图缓存 ${count} 条`)
}, 60000)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
