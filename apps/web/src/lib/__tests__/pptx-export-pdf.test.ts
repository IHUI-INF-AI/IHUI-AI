import { describe, expect, it } from 'vitest'
import { buildJpegPdf } from '../pptx-export-pdf'

function decodeLatin(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes)
}

describe('buildJpegPdf', () => {
  it('把多张 JPEG 页面合成为带目录、页面树、图片流与交叉引用表的 PDF', () => {
    const pages = [
      { jpegBytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), pixelWidth: 800, pixelHeight: 600 },
      { jpegBytes: new Uint8Array([0xff, 0xd8, 0x01, 0xff, 0xd9]), pixelWidth: 600, pixelHeight: 600 },
    ]
    const bytes = buildJpegPdf(pages)!
    const text = decodeLatin(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Type /Catalog')
    expect(text).toContain('/Type /Pages')
    expect(text).toContain('/Count 2')
    expect(text).toContain('/Filter /DCTDecode')
    expect(text).toContain('/MediaBox [0 0 960 720]')
    expect(text).toContain('/MediaBox [0 0 720 720]')
    expect(text).toContain('startxref')
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toMatch(/xref\n0 9\n0000000000 65535 f/)
  })

  it('空页面列表返回 null', () => {
    expect(buildJpegPdf([])).toBeNull()
  })
})
