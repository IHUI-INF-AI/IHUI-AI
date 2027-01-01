/**
 * 极简图片页 PDF 合成器：把多张 JPEG（已按幻灯片画布渲染）按顺序合成一份 PDF。
 * 仅依赖浏览器环境已有的 JPEG 字节，不引入第三方库；每页按图片像素比铺满纸张。
 */
export interface JpegPdfPage {
  readonly jpegBytes: Uint8Array
  readonly pixelWidth: number
  readonly pixelHeight: number
}

function asciiBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i) & 0xff
  return bytes
}

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0
  for (const chunk of chunks) total += chunk.length
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

/** 把多张 JPEG 页面合成为 PDF 字节；空列表返回 null。 */
export function buildJpegPdf(pages: readonly JpegPdfPage[]): Uint8Array<ArrayBuffer> | null {
  if (pages.length === 0) return null
  const chunks: Uint8Array[] = []
  const offsets: number[] = [0]
  let length = 0
  const push = (data: Uint8Array): void => {
    chunks.push(data)
    length += data.length
  }
  const pushText = (text: string): void => push(asciiBytes(text))

  pushText('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')

  const objectCount = 2 + pages.length * 3
  const pageIds = pages.map((_, index) => 3 + index * 3)
  const beginObject = (id: number): void => {
    offsets[id] = length
    pushText(`${id} 0 obj\n`)
  }
  const endObject = (): void => pushText('endobj\n')

  beginObject(1)
  pushText('<< /Type /Catalog /Pages 2 0 R >>\n')
  endObject()

  beginObject(2)
  pushText(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\n`,
  )
  endObject()

  pages.forEach((page, index) => {
    const pageId = 3 + index * 3
    const contentId = pageId + 1
    const imageId = pageId + 2
    const scale = Math.min(960 / page.pixelWidth, 720 / page.pixelHeight)
    const pageW = Math.max(1, Math.round(page.pixelWidth * scale))
    const pageH = Math.max(1, Math.round(page.pixelHeight * scale))
    const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q\n`
    beginObject(pageId)
    pushText(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\n`,
    )
    endObject()
    beginObject(contentId)
    pushText(`<< /Length ${content.length} >>\nstream\n${content}endstream\n`)
    endObject()
    beginObject(imageId)
    pushText(
      `<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`,
    )
    push(page.jpegBytes)
    pushText('\nendstream\n')
    endObject()
  })

  const xrefOffset = length
  pushText(`xref\n0 ${objectCount + 1}\n`)
  pushText('0000000000 65535 f \n')
  for (let id = 1; id <= objectCount; id += 1) {
    pushText(`${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`)
  }
  pushText(
    `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  )
  return concatBytes(chunks)
}
