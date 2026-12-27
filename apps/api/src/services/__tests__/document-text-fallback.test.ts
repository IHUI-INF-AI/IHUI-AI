// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { decodePlainTextBuffer } from '../document-parser.js'
import { sliceCanvasFileText } from '../document-text-extract.js'

describe('decodePlainTextBuffer — 任意纯文本格式按内容安全解码', () => {
  it('未登记扩展名的代码文件按 UTF-8 返回原文', () => {
    const code = '# 中文注释\nprint("hello")\n'
    expect(decodePlainTextBuffer(Buffer.from(code, 'utf8'))).toBe(code)
  })

  it('带 BOM 的 UTF-16LE / UTF-16BE 文本可解码', () => {
    const text = 'SELECT 1;\n-- 中文\n'
    const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')])
    expect(decodePlainTextBuffer(le)).toContain('SELECT 1;')
    const beBody = Buffer.from(text, 'utf16le')
    for (let i = 0; i + 1 < beBody.length; i += 2) {
      const first = beBody[i]!
      beBody[i] = beBody[i + 1]!
      beBody[i + 1] = first
    }
    const be = Buffer.concat([Buffer.from([0xfe, 0xff]), beBody])
    expect(decodePlainTextBuffer(be)).toContain('SELECT 1;')
  })

  it('二进制、非法 UTF-8 与空文件分别返回 null / 空串', () => {
    expect(decodePlainTextBuffer(Buffer.from([0x00, 0x01, 0x02, 0x03]))).toBeNull()
    expect(decodePlainTextBuffer(Buffer.from([0xc3, 0x28, 0xff]))).toBeNull()
    expect(decodePlainTextBuffer(Buffer.alloc(0))).toBe('')
  })

  it('大文件可按 charOffset 与 maxChars 分页续读且末段不标记截断', () => {
    const full = '0123456789abcdef'
    const first = sliceCanvasFileText(full, { charOffset: 0, maxChars: 6 })
    expect(first).toMatchObject({
      text: '012345',
      chars: 16,
      returnedChars: 6,
      charOffset: 0,
      truncated: true,
      nextCharOffset: 6,
    })
    const second = sliceCanvasFileText(full, {
      charOffset: first.nextCharOffset ?? 0,
      maxChars: 6,
    })
    expect(second).toMatchObject({ text: '6789ab', truncated: true, nextCharOffset: 12 })
    const last = sliceCanvasFileText(full, { charOffset: 12, maxChars: 6 })
    expect(last).toMatchObject({
      text: 'cdef',
      returnedChars: 4,
      truncated: false,
      nextCharOffset: null,
    })
    expect(sliceCanvasFileText(full, { charOffset: 99, maxChars: 6 }).text).toBe('')
  })
})
