// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { decodePreviewText } from '@/lib/decode-preview-text'

describe('decode-preview-text', () => {
  it('UTF-8 带/不带 BOM 都按 UTF-8 解码并去掉 BOM', () => {
    const plain = new TextEncoder().encode('中文 UTF-8')
    expect(decodePreviewText(plain)).toBe('中文 UTF-8')
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...plain])
    expect(decodePreviewText(withBom)).toBe('中文 UTF-8')
  })

  it('Windows 导出的 UTF-16LE BOM 文本（.reg / Unicode txt）不再乱码', () => {
    const text = 'Windows Registry Editor Version 5.00\r\n"名称"="值"'
    const body = new Uint8Array(text.length * 2)
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i)
      body[i * 2] = code & 0xff
      body[i * 2 + 1] = code >> 8
    }
    expect(decodePreviewText(new Uint8Array([0xff, 0xfe, ...body]))).toBe(text)
  })

  it('UTF-16BE BOM 文本可读', () => {
    const text = '智汇AI'
    const body = new Uint8Array(text.length * 2)
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i)
      body[i * 2] = code >> 8
      body[i * 2 + 1] = code & 0xff
    }
    expect(decodePreviewText(new Uint8Array([0xfe, 0xff, ...body]))).toBe(text)
  })

  it('无 BOM 的 GBK 中文旧文本回退 GB18030 解码', () => {
    // “中文测试”的 GBK 字节
    const gbk = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4, 0xb2, 0xe2, 0xca, 0xd4])
    expect(decodePreviewText(gbk)).toBe('中文测试')
  })
})