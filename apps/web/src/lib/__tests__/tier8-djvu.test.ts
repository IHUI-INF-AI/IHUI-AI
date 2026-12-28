// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { inspectAdvancedFormat } from '../format-inspect'
import { decodeDjvuPreview } from '../djvu-preview'

function asciiAt(target: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) target[offset + i] = text.charCodeAt(i)
}

function minimalDjvu(width: number, height: number, dpi: number): Uint8Array {
  const bytes = new Uint8Array(96)
  asciiAt(bytes, 0, 'AT&T')
  asciiAt(bytes, 12, 'DJVU')
  asciiAt(bytes, 20, 'INFO')
  const view = new DataView(bytes.buffer)
  view.setUint32(24, 10, false)
  view.setUint16(28, width, false)
  view.setUint16(30, height, false)
  bytes[32] = 1
  view.setUint16(34, dpi, true)
  return bytes
}

describe('第八档:DjVu 像素预览准备', () => {
  it('信息卡保留 INFO 页面尺寸与 DPI,Node 环境新增像素预览提示且不崩溃', async () => {
    const result = await inspectAdvancedFormat('djvu', minimalDjvu(640, 480, 300))
    expect(result.kind).toBe('djvu')
    expect(result.fields.find((f) => f.label === '页面尺寸')?.value).toBe('640 × 480 像素')
    expect(result.fields.find((f) => f.label === '分辨率')?.value).toBe('300 DPI')
    expect(result.fields.find((f) => f.label === '像素预览')?.value).toBe(
      '仅元数据（当前环境不支持浏览器画布解码）',
    )
    expect(result.image).toBeUndefined()
  })

  it('旧式 5 字节 INFO 不把后续块头误读成 DPI', async () => {
    const bytes = minimalDjvu(640, 480, 300)
    new DataView(bytes.buffer).setUint32(24, 5, false)
    const result = await inspectAdvancedFormat('djvu', bytes)
    expect(result.fields.find((f) => f.label === '页面尺寸')?.value).toBe('640 × 480 像素')
    expect(result.fields.find((f) => f.label === '分辨率')).toBeUndefined()
  })

  it('DjVu 无 AT&T 文件头时抛出明确错误', async () => {
    await expect(inspectAdvancedFormat('djvu', new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(
      'AT&T',
    )
  })

  it('非浏览器环境 decodeDjvuPreview 返回 null 而不是加载 WASM', async () => {
    await expect(decodeDjvuPreview(minimalDjvu(320, 240, 100))).resolves.toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
