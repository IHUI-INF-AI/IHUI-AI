// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * JPEG 2000(JP2/J2K)像素解码(2026-12-28 第六档)。
 * 复用现有 PDF.js 依赖自带的 OpenJPEG WASM:把码流包进单页图像 PDF,
 * 由 PDF.js 的 JPXDecode 解码链渲染成画布像素,不引入第二套图像引擎或新依赖。
 * 仅浏览器环境执行(需要画布),Node/测试环境返回 null 保留元数据卡。
 */

import { loadPdfjs, pdfjsDocumentOptions } from './pdfjs'

export interface Jp2ImageInfo {
  readonly width: number
  readonly height: number
  readonly components: number
  readonly bitDepth: number
}

export interface Jp2DecodedImage {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
  readonly note: string
}

const utf8 = new TextEncoder()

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

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  let total = 0
  for (const part of parts) total += part.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/**
 * 从 JP2 标准容器中取出 jp2c 码流盒内容;裸 J2K/J2C 码流原样返回。
 * 取不出时返回 null,调用方保留元数据卡而不是误报解码失败。
 */
export function extractJp2Codestream(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0x4f) return bytes
  if (
    bytes.length < 12 ||
    u32be(bytes, 0) !== 12 ||
    asciiAt(bytes, 4, 4) !== 'jP  ' ||
    !bytes.subarray(8, 12).every((v, i) => v === [0x0d, 0x0a, 0x87, 0x0a][i])
  ) {
    return null
  }
  let pos = 0
  while (pos + 8 <= bytes.length) {
    const length = u32be(bytes, pos)
    const type = asciiAt(bytes, pos + 4, 4)
    let boxEnd = bytes.length
    let headerSize = 8
    if (length === 1) {
      if (pos + 16 > bytes.length) break
      const high = u32be(bytes, pos + 8)
      const low = u32be(bytes, pos + 12)
      const size = high * 4294967296 + low
      if (size < 16 || pos + size > bytes.length) break
      boxEnd = pos + size
      headerSize = 16
    } else if (length >= 8) {
      if (pos + length > bytes.length) break
      boxEnd = pos + length
    } else if (length !== 0) {
      break
    }
    if (type === 'jp2c') {
      const start = pos + headerSize
      return start < boxEnd ? bytes.subarray(start, boxEnd) : null
    }
    if (length === 0) break
    pos = boxEnd
  }
  return null
}

function pdfText(value: string): Uint8Array {
  return utf8.encode(value)
}

/**
 * 构造只含一张 JPXDecode 图像的极简 PDF,交给 PDF.js 既有渲染链解码。
 * 导出供单测核对 PDF 结构,不依赖浏览器画布。
 */
export function buildJp2Pdf(codestream: Uint8Array, info: Jp2ImageInfo): Uint8Array {
  const width = Math.max(1, Math.round(info.width))
  const height = Math.max(1, Math.round(info.height))
  const colorSpace =
    info.components === 1 ? '/DeviceGray' : info.components === 4 ? '/DeviceCMYK' : '/DeviceRGB'
  const content = `q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`
  const objects: Uint8Array[] = []
  objects.push(pdfText('<< /Type /Catalog /Pages 2 0 R >>'))
  objects.push(pdfText('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'))
  objects.push(
    pdfText(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] ` +
        '/Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>',
    ),
  )
  const contentBytes = pdfText(content)
  objects.push(
    concatBytes([
      pdfText(`<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      pdfText('endstream'),
    ]),
  )
  objects.push(
    concatBytes([
      pdfText(
        `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} ` +
          `/ColorSpace ${colorSpace} /BitsPerComponent 8 /Filter /JPXDecode ` +
          `/Length ${codestream.length} >>\nstream\n`,
      ),
      codestream,
      pdfText('\nendstream'),
    ]),
  )

  const chunks: Uint8Array[] = [pdfText('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')]
  let offset = chunks[0]?.length ?? 0
  const offsets: number[] = []
  for (let i = 0; i < objects.length; i++) {
    offsets.push(offset)
    const head = pdfText(`${i + 1} 0 obj\n`)
    const tail = pdfText('\nendobj\n')
    chunks.push(head, objects[i] as Uint8Array, tail)
    offset += head.length + (objects[i]?.length ?? 0) + tail.length
  }
  const xrefOffset = offset
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const objOffset of offsets) {
    xref += `${String(objOffset).padStart(10, '0')} 00000 n \n`
  }
  xref +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` + `startxref\n${xrefOffset}\n%%EOF\n`
  chunks.push(pdfText(xref))
  return concatBytes(chunks)
}

function browserCanvasAvailable(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.createElement === 'function' &&
    typeof OffscreenCanvas !== 'undefined'
  )
}

/** 浏览器里把 JP2/J2K 码流解码为 RGBA 像素;非浏览器环境返回 null。 */
export async function decodeJp2Preview(
  bytes: Uint8Array,
  info: Jp2ImageInfo,
): Promise<Jp2DecodedImage | null> {
  if (!browserCanvasAvailable()) return null
  const codestream = extractJp2Codestream(bytes)
  if (!codestream) return null
  if (info.width <= 0 || info.height <= 0) return null
  if (info.width > 12000 || info.height > 12000 || info.width * info.height > 64_000_000) {
    throw new Error(`画面尺寸过大（${info.width} × ${info.height}），已停止解码`)
  }

  const pdfjs = await loadPdfjs()
  const pdfBytes = buildJp2Pdf(codestream, info)
  const task = pdfjs.getDocument(pdfjsDocumentOptions({ data: pdfBytes }))
  const doc = await task.promise
  try {
    const page = await doc.getPage(1)
    const viewport = page.getViewport({ scale: 1, rotation: 0 })
    const width = Math.max(1, Math.round(viewport.width))
    const height = Math.max(1, Math.round(viewport.height))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('浏览器画布不可用')
    const renderTask = page.render({ canvasContext: ctx, viewport })
    await renderTask.promise
    const data = ctx.getImageData(0, 0, width, height)
    return {
      width,
      height,
      pixels: data.data,
      note: `${width} × ${height} · JPEG 2000 小波解码 · OpenJPEG WASM`,
    }
  } finally {
    // PDFDocumentProxy 没有 destroy(销毁入口在加载任务上);清理失败不能覆盖解码结果。
    await Promise.resolve(doc.cleanup?.()).catch(() => undefined)
    await Promise.resolve(task.destroy?.()).catch(() => undefined)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
