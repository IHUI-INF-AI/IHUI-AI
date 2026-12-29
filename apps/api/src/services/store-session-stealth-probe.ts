// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 店铺探针 TLS 指纹伪装客户端（2026-12-29 立）。
 *
 * 立因：APKPure 开发者后台前面是 Cloudflare 托管人机校验，Node fetch 的 TLS/HTTP2
 * 指纹会被判成机器人 → 403 挑战页；而真 Chrome 的指纹（TLS 套件顺序、椭圆曲线、
 * HTTP/2 伪头与 sec-ch-ua 头族）能直接放行。这里不拉起任何浏览器进程（遵守浏览器
 * 禁令），只在纯 Node 里按 Chrome 的参数发一次 HTTP/2 请求，取回同源接口的业务响应。
 *
 * 约束：只用于「纯 fetch 过不了人机墙」的探针；失败一律抛错，由调用方回落到原
 * 纯 HTTP 探针，不改变其它平台任何行为。
 */

import http2 from 'node:http2'
import zlib from 'node:zlib'

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
// Chrome 的 TLS 套件顺序（TLS1.3 在前，再 TLS1.2），实测这套顺序 + X25519 能过 Cloudflare 指纹校验
const CHROME_CIPHERS =
  'TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-RSA-AES128-SHA:ECDHE-RSA-AES256-SHA:AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-SHA:AES256-SHA'
const DEFAULT_TIMEOUT_MS = 15_000

export interface ChromeFingerprintFetchOptions {
  url: string
  cookieHeader?: string
  timeoutMs?: number
}

export interface ChromeFingerprintFetchResult {
  status: number
  body: string
  headers: Record<string, string>
  /** 响应里原始的 Set-Cookie 行（HTTP/2 是多值数组，不能用逗号拼——Expires 里自带逗号） */
  setCookies: string[]
}

function decodeBody(raw: Buffer, encoding: string | undefined): Buffer {
  switch ((encoding ?? '').trim().toLowerCase()) {
    case 'gzip':
      return zlib.gunzipSync(raw)
    case 'deflate':
      return zlib.inflateSync(raw)
    case 'br':
      return zlib.brotliDecompressSync(raw)
    default:
      return raw
  }
}

/**
 * 按 Chrome 的 TLS/HTTP2 指纹参数发一次 HTTPS GET，返回解压后的响应体。
 * 只支持 https，只发 GET；非 2xx 也会照常 resolve（由调用方按业务体判定）。
 */
export function fetchWithChromeFingerprint(
  opts: ChromeFingerprintFetchOptions,
): Promise<ChromeFingerprintFetchResult> {
  return new Promise((resolve, reject) => {
    let target: URL
    try {
      target = new URL(opts.url)
    } catch {
      reject(new Error('无效的请求地址'))
      return
    }
    if (target.protocol !== 'https:') {
      reject(new Error('TLS 指纹请求只支持 https'))
      return
    }
    const timeoutMs = Math.max(1_000, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    const client = http2.connect(target.origin, {
      ciphers: CHROME_CIPHERS,
      ecdhCurve: 'X25519:P-256:P-384',
      ALPNProtocols: ['h2', 'http/1.1'],
    })
    let settled = false
    const finish = (done: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        client.close()
      } catch {
        // 连接已断开
      }
      done()
    }
    const timer = setTimeout(() => finish(() => reject(new Error('TLS 指纹请求超时'))), timeoutMs)
    client.on('error', (err) => finish(() => reject(err)))

    let stream: http2.ClientHttp2Stream
    try {
      const headers: http2.OutgoingHttpHeaders = {
        ':method': 'GET',
        ':path': `${target.pathname}${target.search}`,
        ':authority': target.host,
        ':scheme': 'https',
        'user-agent': CHROME_UA,
        accept: 'application/json, text/plain, */*',
        'accept-language': 'en-US,en;q=0.9,zh-CN;q=0.8',
        'accept-encoding': 'gzip, deflate, br',
        'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
      }
      if (opts.cookieHeader) headers.cookie = opts.cookieHeader
      stream = client.request(headers)
    } catch (err) {
      finish(() => reject(err))
      return
    }

    let status = 0
    let responseHeaders: Record<string, string> = {}
    let setCookies: string[] = []
    const chunks: Buffer[] = []
    stream.on('response', (h) => {
      status = Number(h[':status'] ?? 0)
      responseHeaders = {}
      setCookies = []
      for (const [key, value] of Object.entries(h)) {
        if (key.startsWith(':')) continue
        if (key.toLowerCase() === 'set-cookie') {
          setCookies = Array.isArray(value) ? value.map(String) : [String(value ?? '')]
          continue
        }
        responseHeaders[key] = Array.isArray(value) ? value.join(', ') : String(value ?? '')
      }
    })
    stream.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)))
    stream.on('end', () => {
      try {
        const body = decodeBody(Buffer.concat(chunks), responseHeaders['content-encoding']).toString(
          'utf8',
        )
        finish(() => resolve({ status, body, headers: responseHeaders, setCookies }))
      } catch (err) {
        finish(() => reject(err))
      }
    })
    stream.on('error', (err) => finish(() => reject(err)))
    stream.end()
  })
}
