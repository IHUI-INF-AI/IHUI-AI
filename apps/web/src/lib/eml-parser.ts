// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * EML (RFC 822) 邮件解析核心:头解码、multipart 递归、quoted-printable/base64、
 * RFC 2047 编码字(主题/发件人/附件名)、字符集转码(UTF-8/GBK 等浏览器 TextDecoder 支持集)。
 * 浏览器与 Node 单元测试共用同一实现;不依赖 Buffer,不写盘。
 */

export interface EmlAttachment {
  readonly filename: string
  readonly contentType: string
  readonly size: number
  readonly data: Uint8Array
}

export interface ParsedEmail {
  readonly subject: string
  readonly from: string
  readonly to: string
  readonly cc: string
  readonly date: string
  readonly replyTo: string
  readonly text: string
  readonly html: string | null
  readonly attachments: readonly EmlAttachment[]
}

type Headers = Map<string, string>

interface ContentType {
  readonly type: string
  readonly params: Record<string, string>
}

function bytesToBinary(bytes: Uint8Array): string {
  let out = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + chunk)))
  }
  return out
}

function binaryToBytes(binary: string): Uint8Array {
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i) & 0xff
  return out
}

function normalizeCharset(charset: string): string {
  const c = charset
    .trim()
    .toLowerCase()
    .replace(/^["']|["']$/g, '')
  if (!c || c === 'utf8') return 'utf-8'
  if (c === 'gb2312' || c === 'gbk' || c === 'gb18030' || c === 'x-gbk') return 'gbk'
  if (c === 'latin1' || c === 'iso8859-1' || c === 'us-ascii' || c === 'ascii')
    return 'windows-1252'
  return c
}

function decodeBytes(bytes: Uint8Array, charset = 'utf-8'): string {
  try {
    return new TextDecoder(normalizeCharset(charset)).decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

function base64ToBytes(raw: string): Uint8Array {
  const cleaned = raw.replace(/[^A-Za-z0-9+/=]/g, '')
  try {
    const padded = cleaned.padEnd(cleaned.length + ((4 - (cleaned.length % 4)) % 4), '=')
    const binary = atob(padded)
    return binaryToBytes(binary)
  } catch {
    return new Uint8Array()
  }
}

function decodeQuotedPrintable(binary: string): string {
  let out = ''
  for (let i = 0; i < binary.length; i++) {
    const ch = binary[i]
    if (ch !== '=') {
      out += ch
      continue
    }
    const next = binary[i + 1]
    if (next === '\r' && binary[i + 2] === '\n') {
      i += 2
      continue
    }
    if (next === '\n') {
      i += 1
      continue
    }
    const hex = binary.slice(i + 1, i + 3)
    if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
      out += String.fromCharCode(Number.parseInt(hex, 16))
      i += 2
    } else {
      out += ch
    }
  }
  return out
}

function decodeTransferBody(body: string, encoding: string): string {
  const cte = encoding.trim().toLowerCase()
  if (cte === 'base64') return bytesToBinary(base64ToBytes(body))
  if (cte === 'quoted-printable') return decodeQuotedPrintable(body)
  return body
}

function decodeRfc2047(input: string): string {
  return input.replace(
    /=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g,
    (_all, charset: string, enc: string, payload: string) => {
      const cs = charset.split('*')[0]
      if (enc.toUpperCase() === 'B') return decodeBytes(base64ToBytes(payload), cs)
      const binary = payload
        .replace(/_/g, ' ')
        .replace(/=([0-9A-Fa-f]{2})/g, (_m, h: string) =>
          String.fromCharCode(Number.parseInt(h, 16)),
        )
      return decodeBytes(binaryToBytes(binary), cs)
    },
  )
}

function decodeHeaderValue(raw: string): string {
  let base = raw
  // 原始 8bit UTF-8 头(不规范的国内客户端)先转成可读字符串;含编码字时本身是 ASCII 不受影响。
  if (/[\u0080-\u00ff]/.test(raw)) {
    try {
      base = new TextDecoder('utf-8', { fatal: true }).decode(binaryToBytes(raw))
    } catch {
      base = raw
    }
  }
  return decodeRfc2047(base).replace(/\s+/g, ' ').trim()
}

function parseHeaderValue(raw: string): ContentType {
  const parts: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '"' && raw[i - 1] !== '\\') quoted = !quoted
    if (ch === ';' && !quoted) {
      parts.push(cur)
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim()) parts.push(cur)
  const type = (parts.shift() ?? 'text/plain').trim().toLowerCase()
  const params: Record<string, string> = {}
  for (const part of parts) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const key = part.slice(0, eq).trim().toLowerCase()
    let value = part.slice(eq + 1).trim()
    if (value.startsWith('"') && value.endsWith('"'))
      value = value.slice(1, -1).replace(/\\(.)/g, '$1')
    if (key.endsWith('*')) {
      // RFC 2231: charset'lang'percent-encoded
      const star = value.indexOf("'")
      const star2 = star >= 0 ? value.indexOf("'", star + 1) : -1
      if (star >= 0 && star2 > star) {
        const cs = value.slice(0, star) || 'utf-8'
        const pct = value.slice(star2 + 1)
        const bytes: number[] = []
        for (let i = 0; i < pct.length; i++) {
          if (pct[i] === '%' && /^[0-9A-Fa-f]{2}$/.test(pct.slice(i + 1, i + 3))) {
            bytes.push(Number.parseInt(pct.slice(i + 1, i + 3), 16))
            i += 2
          } else {
            bytes.push(pct.charCodeAt(i) & 0xff)
          }
        }
        params[key.slice(0, -1)] = decodeBytes(new Uint8Array(bytes), cs)
      }
    } else {
      params[key] = value
    }
  }
  return { type, params }
}

function splitHeadBody(binary: string): { head: string; body: string } {
  const crlf = binary.indexOf('\r\n\r\n')
  const lf = binary.indexOf('\n\n')
  let index = -1
  let sepLen = 0
  if (crlf >= 0 && (lf < 0 || crlf <= lf)) {
    index = crlf
    sepLen = 4
  } else if (lf >= 0) {
    index = lf
    sepLen = 2
  }
  if (index < 0) return { head: binary, body: '' }
  return { head: binary.slice(0, index), body: binary.slice(index + sepLen) }
}

function parseHeaders(head: string): Headers {
  const map: Headers = new Map()
  const lines = head.split(/\r?\n/)
  const unfolded: string[] = []
  for (const line of lines) {
    if (/^[ \t]/.test(line) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += ' ' + line.trim()
    } else if (line.trim()) {
      unfolded.push(line)
    }
  }
  for (const line of unfolded) {
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const value = line.slice(colon + 1).trim()
    const prev = map.get(key)
    map.set(key, prev ? `${prev}; ${value}` : value)
  }
  return map
}

function header(map: Headers, key: string): string {
  const value = map.get(key)
  return value ? decodeHeaderValue(value) : ''
}

interface Collector {
  texts: { charset: string; body: string }[]
  htmls: { charset: string; body: string }[]
  attachments: EmlAttachment[]
}

function parseEntity(binary: string, collector: Collector, depth: number): void {
  if (depth > 12) return
  const { head, body } = splitHeadBody(binary)
  const headers = parseHeaders(head)
  const contentType = parseHeaderValue(headers.get('content-type') ?? 'text/plain')
  const disposition = parseHeaderValue(headers.get('content-disposition') ?? '')
  const cte = headers.get('content-transfer-encoding') ?? '7bit'

  if (contentType.type.startsWith('multipart/')) {
    const boundary = contentType.params.boundary
    if (boundary) {
      const marker = `--${boundary}`
      const segments = body.split(marker)
      for (let i = 1; i < segments.length; i++) {
        let seg = segments[i]
        if (seg === undefined) continue
        if (seg.startsWith('--')) break
        if (seg.startsWith('\r\n')) seg = seg.slice(2)
        else if (seg.startsWith('\n')) seg = seg.slice(1)
        if (seg.endsWith('\r\n')) seg = seg.slice(0, -2)
        else if (seg.endsWith('\n')) seg = seg.slice(0, -1)
        if (seg) parseEntity(seg, collector, depth + 1)
      }
    }
    return
  }

  const filenameRaw = disposition.params.filename ?? contentType.params.name
  const filename = filenameRaw ? decodeHeaderValue(filenameRaw) : ''
  const isAttachment = Boolean(filename) || disposition.type === 'attachment'
  if (isAttachment) {
    const decodedBinary = decodeTransferBody(body, cte)
    const data = binaryToBytes(decodedBinary)
    const fallback = `附件-${collector.attachments.length + 1}`
    collector.attachments.push({
      filename: filename || fallback,
      contentType: contentType.type || 'application/octet-stream',
      size: data.byteLength,
      data,
    })
    return
  }

  const decoded = decodeTransferBody(body, cte)
  const charset = contentType.params.charset ?? 'utf-8'
  if (contentType.type === 'text/html') {
    collector.htmls.push({ charset, body: decoded })
  } else if (contentType.type === 'text/plain' || !contentType.type) {
    collector.texts.push({ charset, body: decoded })
  } else {
    const data = binaryToBytes(decoded)
    collector.attachments.push({
      filename: filename || `附件-${collector.attachments.length + 1}`,
      contentType: contentType.type,
      size: data.byteLength,
      data,
    })
  }
}

/** 解析 EML 原始字节。任何字段缺失返回空串/空数组,不抛异常。 */
export function parseEml(input: Uint8Array | ArrayBuffer): ParsedEmail {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const binary = bytesToBinary(bytes)
  const { head } = splitHeadBody(binary)
  const headers = parseHeaders(head)
  const collector: Collector = { texts: [], htmls: [], attachments: [] }
  parseEntity(binary, collector, 0)

  // 正文与 HTML 都要按各自 charset 从原始字节转回文本。
  const text = collector.texts
    .map((part) => decodeBytes(binaryToBytes(part.body), part.charset))
    .join('\n\n')
    .trim()
  const html = collector.htmls.length
    ? collector.htmls
        .map((part) => decodeBytes(binaryToBytes(part.body), part.charset))
        .join('\n')
        .trim()
    : null

  return {
    subject: header(headers, 'subject'),
    from: header(headers, 'from'),
    to: header(headers, 'to'),
    cc: header(headers, 'cc'),
    date: header(headers, 'date'),
    replyTo: header(headers, 'reply-to'),
    text,
    html: html || null,
    attachments: collector.attachments,
  }
}
