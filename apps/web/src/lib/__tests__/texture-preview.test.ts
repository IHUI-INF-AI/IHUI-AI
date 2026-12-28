// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  TexturePreviewError,
  decodeTextureRgba,
  isTextureExt,
  textureFailureOf,
} from '@/lib/texture-preview'

function rgbaAt(rgba: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const offset = (y * width + x) * 4
  return [rgba[offset] ?? -1, rgba[offset + 1] ?? -1, rgba[offset + 2] ?? -1, rgba[offset + 3] ?? -1]
}

function tgaHeader(options: {
  imageType: number
  width: number
  height: number
  depth: number
  descriptor?: number
}): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(18)
  header[2] = options.imageType
  header[12] = options.width & 0xff
  header[13] = options.width >> 8
  header[14] = options.height & 0xff
  header[15] = options.height >> 8
  header[16] = options.depth
  header[17] = options.descriptor ?? 0
  return header
}

function ddsHeader(options: {
  width: number
  height: number
  pfFlags: number
  fourcc?: string
  bitCount?: number
  masks?: [number, number, number, number]
  pitch?: number
}): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(128)
  const view = new DataView(header.buffer)
  header[0] = 0x44 // D
  header[1] = 0x44 // D
  header[2] = 0x53 // S
  header[3] = 0x20 // space
  view.setUint32(4, 124, true)
  view.setUint32(12, options.height, true)
  view.setUint32(16, options.width, true)
  view.setUint32(20, options.pitch ?? 0, true)
  view.setUint32(76, 32, true)
  view.setUint32(80, options.pfFlags, true)
  if (options.fourcc) {
    for (let i = 0; i < 4; i += 1) header[84 + i] = options.fourcc.charCodeAt(i)
  } else {
    view.setUint32(88, options.bitCount ?? 32, true)
    const masks = options.masks ?? [0x00ff0000, 0x0000ff00, 0x000000ff, 0xff000000]
    view.setUint32(92, masks[0], true)
    view.setUint32(96, masks[1], true)
    view.setUint32(100, masks[2], true)
    view.setUint32(104, masks[3], true)
  }
  return header
}

describe('texture-preview TGA', () => {
  it('识别 tga/dds 扩展名（大小写与点前缀均可）', () => {
    expect(isTextureExt('tga')).toBe(true)
    expect(isTextureExt('.DDS')).toBe(true)
    expect(isTextureExt('png')).toBe(false)
  })

  it('未压缩 24 位 TGA 按左下起算翻转成正确的顶行与底行', () => {
    // 2×2 底左起：底行红/绿，顶行蓝/白
    const header = tgaHeader({ imageType: 2, width: 2, height: 2, depth: 24, descriptor: 0 })
    const pixels = new Uint8Array([
      0, 0, 255, 0, 255, 0, // 底行：红、绿（BGR）
      255, 0, 0, 255, 255, 255, // 顶行：蓝、白
    ])
    const decoded = decodeTextureRgba(new Uint8Array([...header, ...pixels]).buffer, 'tga')
    expect([decoded.width, decoded.height]).toEqual([2, 2])
    expect(rgbaAt(decoded.rgba, 2, 0, 0)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded.rgba, 2, 1, 0)).toEqual([255, 255, 255, 255])
    expect(rgbaAt(decoded.rgba, 2, 0, 1)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded.rgba, 2, 1, 1)).toEqual([0, 255, 0, 255])
  })

  it('RLE 压缩 TGA（imageType 10）重复包与原始包都可解', () => {
    const header = tgaHeader({ imageType: 10, width: 4, height: 1, depth: 24, descriptor: 0x20 })
    const body = new Uint8Array([
      0x83, 0, 0, 255, // 4 个红色重复包
    ])
    const decoded = decodeTextureRgba(new Uint8Array([...header, ...body]).buffer, 'tga')
    for (let x = 0; x < 4; x += 1) expect(rgbaAt(decoded.rgba, 4, x, 0)).toEqual([255, 0, 0, 255])
  })

  it('调色板 TGA（imageType 1）按索引取颜色', () => {
    const header = tgaHeader({ imageType: 1, width: 2, height: 1, depth: 8, descriptor: 0x20 })
    header[1] = 1 // 有颜色表
    header[5] = 2 // 颜色表 2 项
    header[7] = 24
    const palette = new Uint8Array([0, 255, 0, 255, 0, 0]) // 绿、蓝（BGR）
    const indices = new Uint8Array([1, 0])
    const decoded = decodeTextureRgba(new Uint8Array([...header, ...palette, ...indices]).buffer, 'tga')
    expect(rgbaAt(decoded.rgba, 2, 0, 0)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded.rgba, 2, 1, 0)).toEqual([0, 255, 0, 255])
  })

  it('损坏或未知类型 TGA 给出明确失败码', () => {
    expect(() => decodeTextureRgba(new Uint8Array([1, 2, 3]).buffer, 'tga')).toThrow(TexturePreviewError)
    try {
      decodeTextureRgba(new Uint8Array(18).buffer, 'tga')
    } catch (error) {
      expect(textureFailureOf(error)).toBe('corrupt')
    }
    const unknown = tgaHeader({ imageType: 7, width: 1, height: 1, depth: 24 })
    try {
      decodeTextureRgba(unknown.buffer, 'tga')
    } catch (error) {
      expect(textureFailureOf(error)).toBe('unsupported')
    }
  })
})

describe('texture-preview DDS', () => {
  it('DXT1 4×4 纯红块解码', () => {
    const header = ddsHeader({ width: 4, height: 4, pfFlags: 0x4, fourcc: 'DXT1' })
    const block = new Uint8Array(8)
    const view = new DataView(block.buffer)
    view.setUint16(0, 0xf800, true) // RGB565 纯红
    view.setUint16(2, 0xf800, true)
    const decoded = decodeTextureRgba(new Uint8Array([...header, ...block]).buffer, 'dds')
    expect(rgbaAt(decoded.rgba, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded.rgba, 4, 3, 3)).toEqual([255, 0, 0, 255])
  })

  it('DXT5 16 字节块解码颜色并读取显式 alpha', () => {
    const header = ddsHeader({ width: 4, height: 4, pfFlags: 0x4, fourcc: 'DXT5' })
    const block = new Uint8Array(16)
    block[0] = 128 // a0
    block[1] = 128 // a1
    const view = new DataView(block.buffer)
    view.setUint16(8, 0x001f, true) // RGB565 纯蓝
    view.setUint16(10, 0x001f, true)
    const decoded = decodeTextureRgba(new Uint8Array([...header, ...block]).buffer, 'dds')
    expect(rgbaAt(decoded.rgba, 4, 1, 1)).toEqual([0, 0, 255, 128])
  })

  it('未压缩 32 位 BGRA 掩码格式可解', () => {
    const header = ddsHeader({
      width: 2,
      height: 1,
      pfFlags: 0x41,
      bitCount: 32,
      pitch: 8,
      masks: [0x00ff0000, 0x0000ff00, 0x000000ff, 0xff000000],
    })
    // BGRA：像素 0 半透明红 (B=0,G=0,R=255,A=128)，像素 1 蓝
    const pixels = new Uint8Array([0, 0, 255, 128, 255, 0, 0, 255])
    const decoded = decodeTextureRgba(new Uint8Array([...header, ...pixels]).buffer, 'dds')
    expect(rgbaAt(decoded.rgba, 2, 0, 0)).toEqual([255, 0, 0, 128])
    expect(rgbaAt(decoded.rgba, 2, 1, 0)).toEqual([0, 0, 255, 255])
  })

  it('DDS 坏头与不支持的 BC7 返回明确失败码', () => {
    try {
      decodeTextureRgba(new Uint8Array([1, 2, 3, 4]).buffer, 'dds')
    } catch (error) {
      expect(textureFailureOf(error)).toBe('corrupt')
    }
    const header = ddsHeader({ width: 4, height: 4, pfFlags: 0x4, fourcc: 'BC7 ' })
    try {
      decodeTextureRgba(new Uint8Array([...header, ...new Uint8Array(16)]).buffer, 'dds')
    } catch (error) {
      expect(textureFailureOf(error)).toBe('unsupported')
    }
  })
})