// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { inspectAdvancedFormat } from '../format-inspect'
import { extractJxlCodestream } from '../jxl-preview'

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

function asciiBytes(text: string): Uint8Array {
  return Uint8Array.from(Array.from(text, (c) => c.charCodeAt(0)))
}

const SIGNATURE_BOX = box('JXL ', new Uint8Array([0x0d, 0x0a, 0x87, 0x0a]))

describe('第七档:JPEG XL(JXL)像素预览准备', () => {
  it('裸 JXL 码流(FF0A)原样返回', () => {
    const raw = new Uint8Array([0xff, 0x0a, 0x00, 0x01, 0x02])
    expect(extractJxlCodestream(raw)).toBe(raw)
  })

  it('从 ISOBMFF 容器取出 jxlc 码流,并正确拼回带末片标记的 jxlp 分片', () => {
    const codestream = new Uint8Array([0xff, 0x0a, 1, 2, 3, 4, 5])
    const ftyp = box('ftyp', concat([asciiBytes('jxl '), new Uint8Array(4), asciiBytes('jxl ')]))
    const jxlcContainer = concat([SIGNATURE_BOX, ftyp, box('jxlc', codestream)])
    expect(Array.from(extractJxlCodestream(jxlcContainer))).toEqual(Array.from(codestream))

    const part0 = box('jxlp', concat([new Uint8Array([0, 0, 0, 0]), codestream.subarray(0, 3)]))
    const part1 = box('jxlp', concat([new Uint8Array([0x80, 0, 0, 1]), codestream.subarray(3)]))
    const partialContainer = concat([SIGNATURE_BOX, ftyp, part0, part1])
    expect(Array.from(extractJxlCodestream(partialContainer))).toEqual(Array.from(codestream))
  })

  it('裸 JXL 信息卡新增像素预览字段且 Node 环境不崩溃', async () => {
    const raw = new Uint8Array([0xff, 0x0a, 0x78, 0x8c, 0xfe, 0x04])
    const result = await inspectAdvancedFormat('jxl', raw)
    expect(result.kind).toBe('jxl')
    expect(result.fields.find((f) => f.label === '容器形态')?.value).toContain('裸码流')
    expect(result.fields.find((f) => f.label === '像素预览')?.value).toBe(
      '仅元数据（当前环境不支持浏览器画布解码）',
    )
    expect(result.image).toBeUndefined()
  })

  it('JXL 容器信息卡识别码流数据块且不崩溃', async () => {
    const codestream = new Uint8Array([0xff, 0x0a, 9, 8, 7])
    const ftyp = box('ftyp', concat([asciiBytes('jxl '), new Uint8Array(4), asciiBytes('jxl ')]))
    const container = concat([SIGNATURE_BOX, ftyp, box('jxlc', codestream)])
    const result = await inspectAdvancedFormat('jxl', container)
    expect(result.fields.find((f) => f.label === '容器形态')?.value).toContain('ISOBMFF')
    expect(result.fields.find((f) => f.label === '码流数据块')?.value).toContain('(jxlc)')
    expect(result.fields.find((f) => f.label === '像素预览')?.value).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
