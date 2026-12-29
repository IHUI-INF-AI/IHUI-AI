// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { B10 } from './batch10-fixtures'
import { inspectAdvancedFormat } from '../format-inspect'
import { buildJp2Pdf, extractJp2Codestream } from '../jp2-preview'

function bytesOf(base64: string): Uint8Array {
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function box(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.length)
  new DataView(out.buffer).setUint32(0, out.length, false)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(payload, 8)
  return out
}

describe('第六档:JPEG 2000(JP2/J2K)像素预览准备', () => {
  it('从 JP2 容器盒链中精确取出 jp2c 码流', () => {
    const signature = new Uint8Array([0x0d, 0x0a, 0x87, 0x0a])
    const ftyp = box(
      'ftyp',
      new Uint8Array([
        ...'jp2 '.split('').map((c) => c.charCodeAt(0)),
        0,
        0,
        0,
        0,
        ...'jp2 '.split('').map((c) => c.charCodeAt(0)),
      ]),
    )
    const codestream = new Uint8Array([0xff, 0x4f, 0xff, 0x51, 0x00, 0x2f, 1, 2, 3, 4, 5])
    const jp2c = box('jp2c', codestream)
    const container = concat([box('jP  ', signature), ftyp, jp2c])
    expect(Array.from(extractJp2Codestream(container) ?? [])).toEqual(Array.from(codestream))
  })

  it('裸 J2K 码流原样返回,非 JP2 数据返回 null', () => {
    const raw = new Uint8Array([0xff, 0x4f, 0xff, 0x51, 9, 8, 7])
    expect(extractJp2Codestream(raw)).toBe(raw)
    expect(extractJp2Codestream(new Uint8Array([1, 2, 3, 4]))).toBeNull()
  })

  it('生成的包装 PDF 含 JPXDecode 图像字典与完整码流字节', () => {
    const codestream = concat([
      new Uint8Array([0xff, 0x4f, 0xff, 0x51]),
      new Uint8Array(200).fill(65),
    ])
    const pdf = buildJp2Pdf(codestream, {
      width: 1280,
      height: 720,
      components: 3,
      bitDepth: 8,
    })
    let text = ''
    for (let i = 0; i < Math.min(pdf.length, 1400); i++) text += String.fromCharCode(pdf[i] ?? 0)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/MediaBox [0 0 1280 720]')
    expect(text).toContain('/Filter /JPXDecode')
    expect(text).toContain('/ColorSpace /DeviceRGB')
    expect(text).toContain('/Width 1280 /Height 720')
    let foundCodestream = false
    for (let i = 0; i <= pdf.length - codestream.length; i++) {
      if (pdf[i] === 0xff && pdf[i + 1] === 0x4f && pdf[i + 2] === 0xff && pdf[i + 3] === 0x51) {
        foundCodestream = true
        break
      }
    }
    expect(foundCodestream).toBe(true)
    const tail = String.fromCharCode(...pdf.subarray(pdf.length - 80))
    expect(tail).toContain('startxref')
    expect(tail).toContain('%%EOF')
  })

  it('JP2 信息卡新增像素预览字段且无浏览器环境时不崩溃', async () => {
    const result = await inspectAdvancedFormat('jp2', bytesOf(B10.jp2))
    const pixel = result.fields.find((f) => f.label === '像素预览')
    expect(pixel?.value).toBeTruthy()
    expect(result.image).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
