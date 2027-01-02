// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  decodeLegacyImageRgba,
  isLegacyRasterExt,
  rasterFailureOf,
} from '@/lib/legacy-image-preview'

const encoder = new TextEncoder()

function joinBytes(...parts: (Uint8Array | number[])[]): Uint8Array {
  const arrays = parts.map((part) => (part instanceof Uint8Array ? part : new Uint8Array(part)))
  const total = arrays.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of arrays) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function rgbaAt(decoded: ReturnType<typeof decodeLegacyImageRgba>, x: number, y: number): number[] {
  const offset = (y * decoded.width + x) * 4
  return [
    decoded.rgba[offset] ?? 0,
    decoded.rgba[offset + 1] ?? 0,
    decoded.rgba[offset + 2] ?? 0,
    decoded.rgba[offset + 3] ?? 0,
  ]
}

function decode(bytes: Uint8Array, ext: string): ReturnType<typeof decodeLegacyImageRgba> {
  return decodeLegacyImageRgba(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    ext,
  )
}

function pcxHeader(
  width: number,
  height: number,
  planes: number,
  bytesPerLine: number,
): Uint8Array {
  const header = new Uint8Array(128)
  const view = new DataView(header.buffer)
  header[0] = 0x0a
  header[1] = 5
  header[2] = 1
  header[3] = 8
  view.setUint16(4, 0, true)
  view.setUint16(6, 0, true)
  view.setUint16(8, width - 1, true)
  view.setUint16(10, height - 1, true)
  header[65] = planes
  view.setUint16(66, bytesPerLine, true)
  header[68] = 1
  return header
}

function pcxEscape(bytes: number[]): number[] {
  const out: number[] = []
  for (const byte of bytes) {
    if (byte >= 0xc0) out.push(0xc1, byte)
    else out.push(byte)
  }
  return out
}

describe('legacy-image-preview', () => {
  it('扩展名判据只认小众位图登记表', () => {
    expect(isLegacyRasterExt('hdr')).toBe(true)
    expect(isLegacyRasterExt('.PCX')).toBe(true)
    expect(isLegacyRasterExt('qoi')).toBe(true)
    expect(isLegacyRasterExt('wbmp')).toBe(true)
    expect(isLegacyRasterExt('png')).toBe(false)
    expect(isLegacyRasterExt('')).toBe(false)
  })

  it('HDR:解析 header、flat 与 new RLE 扫描线并做色调映射', () => {
    const header = encoder.encode('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 2 +X 2\n')
    const flat = decode(
      joinBytes(header, [128, 0, 0, 129, 0, 128, 0, 129, 0, 0, 128, 129, 0, 0, 0, 0]),
      'hdr',
    )
    expect(flat.width).toBe(2)
    expect(flat.height).toBe(2)
    expect(rgbaAt(flat, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(flat, 1, 0)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(flat, 0, 1)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(flat, 1, 1)).toEqual([0, 0, 0, 255])

    const rleHeader = encoder.encode('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 8\n')
    const rle = decode(
      joinBytes(
        rleHeader,
        [2, 2, 0, 8],
        [8, 128, 128, 128, 128, 128, 128, 128, 128],
        [8, 0, 0, 0, 0, 0, 0, 0, 0],
        [8, 0, 0, 0, 0, 0, 0, 0, 0],
        [8, 129, 129, 129, 129, 129, 129, 129, 129],
      ),
      'hdr',
    )
    expect(rle.width).toBe(8)
    expect(rgbaAt(rle, 4, 0)).toEqual([255, 0, 0, 255])
  })

  it('PCX:解 RLE 与 24 位分平面像素', () => {
    const header = pcxHeader(2, 2, 3, 2)
    const planeBytes = pcxEscape([255, 0, 0, 255, 0, 0, 0, 255, 0, 255, 255, 0])
    const decoded = decode(joinBytes(header, planeBytes), 'pcx')
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(2)
    expect(rgbaAt(decoded, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(decoded, 0, 1)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded, 1, 1)).toEqual([255, 255, 0, 255])
  })

  it('PNM/PBM/PAM:二进制、ASCII 与 RGBA 样本均正确解码', () => {
    const ppm = decode(joinBytes(encoder.encode('P6\n2 1\n255\n'), [255, 0, 0, 0, 0, 255]), 'ppm')
    expect(rgbaAt(ppm, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(ppm, 1, 0)).toEqual([0, 0, 255, 255])

    const pgm = decode(encoder.encode('P2\n# comment\n2 1\n15\n0 15\n'), 'pgm')
    expect(rgbaAt(pgm, 0, 0)).toEqual([0, 0, 0, 255])
    expect(rgbaAt(pgm, 1, 0)).toEqual([255, 255, 255, 255])

    const pbm = decode(joinBytes(encoder.encode('P4\n8 1\n'), [0b10101010]), 'pbm')
    expect(rgbaAt(pbm, 0, 0)).toEqual([0, 0, 0, 255])
    expect(rgbaAt(pbm, 1, 0)).toEqual([255, 255, 255, 255])

    const pam = decode(
      joinBytes(
        encoder.encode('P7\nWIDTH 2\nHEIGHT 1\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n'),
        [255, 0, 0, 128, 0, 255, 0, 255],
      ),
      'pam',
    )
    expect(rgbaAt(pam, 0, 0)).toEqual([255, 0, 0, 128])
    expect(rgbaAt(pam, 1, 0)).toEqual([0, 255, 0, 255])
  })

  it('QOI:解 RGB 块并还原 2x2 像素', () => {
    const header = joinBytes(encoder.encode('qoif'), [0, 0, 0, 2, 0, 0, 0, 2, 3, 0])
    const ops = [0xfe, 255, 0, 0, 0xfe, 0, 255, 0, 0xfe, 0, 0, 255, 0xfe, 255, 255, 255]
    const decoded = decode(joinBytes(header, ops), 'qoi')
    expect(decoded.width).toBe(2)
    expect(rgbaAt(decoded, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(decoded, 0, 1)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded, 1, 1)).toEqual([255, 255, 255, 255])
  })

  it('WBMP:解单色位图并按 1=黑 0=白映射', () => {
    const decoded = decode(joinBytes([0, 0, 2, 2, 0b10000000, 0b01000000]), 'wbmp')
    expect(decoded.width).toBe(2)
    expect(rgbaAt(decoded, 0, 0)).toEqual([0, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([255, 255, 255, 255])
    expect(rgbaAt(decoded, 0, 1)).toEqual([255, 255, 255, 255])
    expect(rgbaAt(decoded, 1, 1)).toEqual([0, 0, 0, 255])
  })

  it('损坏或截断输入统一抛 corrupt 失败码', () => {
    for (const [ext, bytes] of [
      ['hdr', encoder.encode('not hdr')],
      ['pcx', new Uint8Array([0x0a])],
      ['qoi', encoder.encode('qoif')],
      ['wbmp', new Uint8Array([0, 0, 2])],
      ['ppm', encoder.encode('P6\n2 2\n255\n')],
      ['dib', new Uint8Array([40, 0, 0, 0])],
      ['sgi', encoder.encode('not sgi')],
      ['ras', new Uint8Array(32)],
      ['fits', encoder.encode('not fits')],
    ] as const) {
      try {
        decode(bytes, ext)
        throw new Error('expected decode failure')
      } catch (error) {
        expect(rasterFailureOf(error)).toBe('corrupt')
      }
    }
  })

  it('DIB:无文件头 BMP 的 24 位行填充与上下方向解码正确', () => {
    const header = new Uint8Array(40)
    const view = new DataView(header.buffer)
    view.setUint32(0, 40, true)
    view.setInt32(4, 2, true)
    view.setInt32(8, 2, true)
    view.setUint16(12, 1, true)
    view.setUint16(14, 24, true)
    const bottomRow = [0, 0, 255, 0, 255, 0, 0, 0]
    const topRow = [255, 0, 0, 255, 255, 255, 0, 0]
    const decoded = decode(joinBytes(header, bottomRow, topRow), 'dib')
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(2)
    expect(rgbaAt(decoded, 0, 0)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([255, 255, 255, 255])
    expect(rgbaAt(decoded, 0, 1)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 1)).toEqual([0, 255, 0, 255])
  })

  it('SGI/RGB:未压缩分平面与 RLE 都正确还原', () => {
    const header = new Uint8Array(512)
    const view = new DataView(header.buffer)
    view.setUint16(0, 474, false)
    header[2] = 0
    header[3] = 1
    view.setUint16(4, 3, false)
    view.setUint16(6, 2, false)
    view.setUint16(8, 2, false)
    view.setUint16(10, 3, false)
    const planes = [255, 0, 0, 255, 0, 255, 0, 0, 0, 0, 255, 255]
    const decoded = decode(joinBytes(header, planes), 'sgi')
    expect(rgbaAt(decoded, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(decoded, 0, 1)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded, 1, 1)).toEqual([255, 0, 255, 255])

    const rleHeader = new Uint8Array(512)
    const rleView = new DataView(rleHeader.buffer)
    rleView.setUint16(0, 474, false)
    rleHeader[2] = 1
    rleHeader[3] = 1
    rleView.setUint16(4, 2, false)
    rleView.setUint16(6, 1, false)
    rleView.setUint16(8, 1, false)
    rleView.setUint16(10, 1, false)
    const channel: number[] = [0, 0, 0, 8, 0, 0, 0, 2, 0x81, 200]
    const rle = decode(joinBytes(rleHeader, channel), 'rgb')
    expect(rgbaAt(rle, 0, 0)).toEqual([200, 200, 200, 255])
  })

  it('Sun Raster:标准 24 位 BGR 与 RLE 字节流解码正确', () => {
    const header = new Uint8Array(32)
    const view = new DataView(header.buffer)
    view.setUint32(0, 0x59a66a95, false)
    view.setUint32(4, 2, false)
    view.setUint32(8, 2, false)
    view.setUint32(12, 24, false)
    view.setUint32(16, 12, false)
    view.setUint32(20, 1, false)
    const data = [0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255]
    const decoded = decode(joinBytes(header, data), 'ras')
    expect(rgbaAt(decoded, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(decoded, 0, 1)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded, 1, 1)).toEqual([255, 255, 255, 255])

    const rleHeader = new Uint8Array(32)
    const rleView = new DataView(rleHeader.buffer)
    rleView.setUint32(0, 0x59a66a95, false)
    rleView.setUint32(4, 2, false)
    rleView.setUint32(8, 1, false)
    rleView.setUint32(12, 8, false)
    rleView.setUint32(16, 3, false)
    rleView.setUint32(20, 2, false)
    const rle = decode(joinBytes(rleHeader, [0x80, 0x01, 0xaa]), 'ras')
    expect(rgbaAt(rle, 0, 0)).toEqual([170, 170, 170, 255])
    expect(rgbaAt(rle, 1, 0)).toEqual([170, 170, 170, 255])
  })

  it('FITS:解析 2880 字节头卡、BZERO 无符号 16 位与自动拉伸', () => {
    const card = (key: string, value: string): string =>
      `${key.padEnd(8)}=${value.padStart(20)}`.padEnd(80)
    const headerText = [
      card('SIMPLE', 'T'),
      card('BITPIX', '16'),
      card('NAXIS', '2'),
      card('NAXIS1', '2'),
      card('NAXIS2', '1'),
      card('BZERO', '32768'),
      card('BSCALE', '1'),
      `${'END'.padEnd(80)}`,
    ].join('')
    const header = encoder.encode(headerText.padEnd(2880, ' '))
    const decoded = decode(joinBytes(header, [0x80, 0x00, 0x7f, 0xff]), 'fits')
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(1)
    expect(rgbaAt(decoded, 0, 0)).toEqual([0, 0, 0, 255])
    expect(rgbaAt(decoded, 1, 0)).toEqual([255, 255, 255, 255])
  })
})
