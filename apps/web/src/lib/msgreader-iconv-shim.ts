// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 浏览器端 `iconv-lite` 最小替身(只给 @kenjiuno/msgreader 的 DataStream 用)。
 *
 * 为什么需要:msgreader 顶层 `require('iconv-lite')`,而 iconv-lite 依赖 Node 的
 * `buffer` 模块;Next/Turbopack 浏览器产物不保证注入 Node Buffer polyfill,轻则
 * 打包失败、重则运行时 `Buffer is not defined`。这里改用浏览器原生 WHATWG
 * TextDecoder/TextEncoder 完成 ANSI/GBK/日文等代码页解码,零 Node 依赖。
 * 服务端构建与 Node 单测仍走真实 iconv-lite(next.config.ts 按 browser 条件别名)。
 */

function normalizeEncoding(encoding: string | undefined): string {
  const raw = (encoding ?? 'utf-8').trim().toLowerCase().replace(/_/g, '-')
  if (!raw || raw === 'utf8') return 'utf-8'
  if (raw === 'ascii' || raw === 'us-ascii' || raw === 'latin1' || raw === 'iso8859-1') {
    return 'windows-1252'
  }
  if (raw === 'gb2312' || raw === 'gbk' || raw === 'gb18030' || raw === 'x-gbk') return 'gbk'
  const codePage = /^(?:cp|win|windows-)?(\d{3,5})$/.exec(raw)
  if (codePage?.[1]) return `windows-${codePage[1]}`
  return raw
}

function toUint8Array(input: unknown): Uint8Array {
  if (input instanceof Uint8Array) return input
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input)
  if (input === null || input === undefined) return new Uint8Array()
  if (typeof input === 'string') return new TextEncoder().encode(input)
  return new Uint8Array()
}

export function decode(input: unknown, encoding?: string): string {
  const bytes = toUint8Array(input)
  if (bytes.byteLength === 0) return ''
  try {
    return new TextDecoder(normalizeEncoding(encoding)).decode(bytes)
  } catch {
    try {
      return new TextDecoder('utf-8').decode(bytes)
    } catch {
      return ''
    }
  }
}

export function encode(input: string, _encoding?: string): Uint8Array {
  return new TextEncoder().encode(input ?? '')
}

const shim = { decode, encode }
export default shim
