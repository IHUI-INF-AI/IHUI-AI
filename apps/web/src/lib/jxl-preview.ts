// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * JPEG XL(JXL)像素解码(2026-12-28 第七档)。
 * 复用开源 @jsquash/jxl(libjxl WASM,Apache-2.0)解码器,原样内嵌在 jxl-codec/ 下,
 * 浏览器加载 /jxl/jxl_dec.wasm 把裸码流或 ISOBMFF 容器解码为 RGBA 像素。
 * 仅浏览器环境执行(需要 WebAssembly 与画布运行时),Node/测试环境返回 null 保留元数据卡。
 */

export interface JxlDecodedImage {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
  readonly note: string
}

const MAX_SIDE = 12000
const MAX_PIXELS = 64_000_000
const MAX_INPUT_BYTES = 64 * 1024 * 1024
const JXL_WASM_URL = '/jxl/jxl_dec.wasm'

function u32be(b: Uint8Array, o: number): number {
  return (
    (((b[o] ?? 0) << 24) | ((b[o + 1] ?? 0) << 16) | ((b[o + 2] ?? 0) << 8) | (b[o + 3] ?? 0)) >>> 0
  )
}

function asciiAt(b: Uint8Array, o: number, n: number): string {
  let s = ''
  for (let i = 0; i < n && o + i < b.length; i++) s += String.fromCharCode(b[o + i] ?? 0)
  return s
}

/**
 * 从 JPEG XL 容器中取出裸码流:裸码流(FF0A)原样返回;ISOBMFF 容器按 jxlc 或
 * 按序号拼回 jxlp 分片;识别不到时原样返回交给解码器自行判断。
 */
export function extractJxlCodestream(bytes: Uint8Array): Uint8Array {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0x0a) return bytes
  const signature = [0x0d, 0x0a, 0x87, 0x0a]
  if (
    bytes.length < 12 ||
    u32be(bytes, 0) !== 12 ||
    asciiAt(bytes, 4, 4) !== 'JXL ' ||
    !signature.every((v, i) => bytes[8 + i] === v)
  ) {
    return bytes
  }
  const partial: { seq: number; payload: Uint8Array }[] = []
  let single: Uint8Array | null = null
  let pos = 0
  while (pos + 8 <= bytes.length) {
    const length = u32be(bytes, pos)
    const type = asciiAt(bytes, pos + 4, 4)
    const boxEnd = length === 0 ? bytes.length : pos + length
    if (length !== 0 && (length < 8 || boxEnd > bytes.length)) break
    const start = pos + 8
    if (type === 'jxlc' && start <= boxEnd) {
      single = bytes.subarray(start, boxEnd)
    } else if (type === 'jxlp' && start + 4 <= boxEnd) {
      // jxlp 分片序号高 1 位是“最后一片”标记,排序时只取低 31 位。
      partial.push({
        seq: u32be(bytes, start) & 0x7fffffff,
        payload: bytes.subarray(start + 4, boxEnd),
      })
    }
    if (length === 0) break
    pos = boxEnd
  }
  if (single) return single
  if (partial.length > 0) {
    partial.sort((a, b) => a.seq - b.seq)
    const total = partial.reduce((sum, part) => sum + part.payload.length, 0)
    const merged = new Uint8Array(total)
    let offset = 0
    for (const part of partial) {
      merged.set(part.payload, offset)
      offset += part.payload.length
    }
    return merged
  }
  return bytes
}

function browserDecoderAvailable(): boolean {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  // 测试用的 jsdom/happy-dom 也挂着 window/document/OffscreenCanvas 壳,不能当真实浏览器去拉 WASM。
  const testWindow =
    typeof window !== 'undefined'
      ? (window as unknown as { happyDOM?: unknown; jsdom?: unknown })
      : null
  if (testWindow && (testWindow.happyDOM !== undefined || testWindow.jsdom !== undefined))
    return false
  if (/jsdom|happy-dom/i.test(userAgent)) return false
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof WebAssembly !== 'undefined'
  )
}

/** 把 JXL 裸码流(FF0A)或 ISOBMFF 容器解码为 RGBA 像素;非浏览器环境返回 null。 */
export async function decodeJxlPreview(bytes: Uint8Array): Promise<JxlDecodedImage | null> {
  if (!browserDecoderAvailable()) return null
  if (bytes.length === 0) throw new Error('JXL 文件为空')
  if (bytes.length > MAX_INPUT_BYTES) {
    throw new Error(`文件过大（${(bytes.length / 1024 / 1024).toFixed(1)} MB），已停止解码`)
  }
  const codestream = extractJxlCodestream(bytes)
  const { default: decode, init } = await import('./jxl-codec/decode.js')
  await init(null, {
    locateFile: (path: string) => (path === 'jxl_dec.wasm' ? JXL_WASM_URL : path),
  })
  const buffer = codestream.buffer.slice(
    codestream.byteOffset,
    codestream.byteOffset + codestream.byteLength,
  ) as ArrayBuffer
  const image = await decode(buffer)
  if (!image || image.width <= 0 || image.height <= 0) throw new Error('JXL 解码未返回图像')
  if (
    image.width > MAX_SIDE ||
    image.height > MAX_SIDE ||
    image.width * image.height > MAX_PIXELS
  ) {
    throw new Error(`画面尺寸过大（${image.width} × ${image.height}），已停止显示`)
  }
  return {
    width: image.width,
    height: image.height,
    pixels: image.data,
    note: `${image.width} × ${image.height} · JPEG XL 模块化/变分像素解码 · libjxl WASM`,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
