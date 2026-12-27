// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { decodePsdRgba, isPsdExt, psdFailureOf, PsdPreviewError } from '@/lib/psd-preview'

interface BuildPsdOptions {
  readonly width: number
  readonly height: number
  readonly channels: number
  readonly mode?: number
  readonly depth?: number
  readonly version?: number
  readonly compression?: 0 | 1
  readonly planes: readonly number[][]
}

function packBitsRow(row: readonly number[]): number[] {
  const out: number[] = []
  let i = 0
  while (i < row.length) {
    let run = 1
    while (i + run < row.length && row[i + run] === row[i] && run < 128) run += 1
    if (run >= 3) {
      out.push(257 - run, row[i] ?? 0)
      i += run
      continue
    }
    const start = i
    i += 1
    while (i < row.length && i - start < 128) {
      let nextRun = 1
      while (i + nextRun < row.length && row[i + nextRun] === row[i] && nextRun < 3) nextRun += 1
      if (nextRun >= 3) break
      i += 1
    }
    const count = i - start
    out.push(count - 1)
    for (let j = start; j < i; j += 1) out.push(row[j] ?? 0)
  }
  return out
}

function buildPsd(options: BuildPsdOptions): ArrayBuffer {
  const { width, height, channels, mode = 3, depth = 8, version = 1, compression = 0 } = options
  const isPsb = version === 2
  const rowCount = channels * height
  let payload: number[]
  if (compression === 0) {
    payload = []
    for (let c = 0; c < channels; c += 1) {
      for (let y = 0; y < height; y += 1) {
        const plane = options.planes[c] ?? []
        for (let x = 0; x < width; x += 1) payload.push(plane[y * width + x] ?? 0)
      }
    }
  } else {
    const encodedRows: number[][] = []
    for (let c = 0; c < channels; c += 1) {
      for (let y = 0; y < height; y += 1) {
        const plane = options.planes[c] ?? []
        encodedRows.push(packBitsRow(plane.slice(y * width, (y + 1) * width)))
      }
    }
    if (encodedRows.length !== rowCount) throw new Error('row count mismatch')
    payload = []
    for (const row of encodedRows) {
      if (isPsb)
        payload.push(
          (row.length >>> 24) & 0xff,
          (row.length >>> 16) & 0xff,
          (row.length >>> 8) & 0xff,
          row.length & 0xff,
        )
      else payload.push((row.length >> 8) & 0xff, row.length & 0xff)
    }
    for (const row of encodedRows) payload.push(...row)
  }

  const headerBytes = isPsb ? 44 : 40
  const bytes = new Uint8Array(headerBytes + payload.length)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, 0x38425053, false)
  view.setUint16(4, version, false)
  view.setUint16(12, channels, false)
  view.setUint32(14, height, false)
  view.setUint32(18, width, false)
  view.setUint16(22, depth, false)
  view.setUint16(24, mode, false)
  // 颜色模式数据与图像资源段长度均为 0(4 字节);PSB 图层与蒙版段长度为 8 字节 0。
  view.setUint16(headerBytes - 2, compression, false)
  bytes.set(payload, headerBytes)
  return bytes.buffer
}

function expectPsdFailure(run: () => unknown, failure: string): void {
  expect(run).toThrow(expect.objectContaining({ failure }))
  try {
    run()
  } catch (error) {
    expect(error).toBeInstanceOf(PsdPreviewError)
    expect(psdFailureOf(error)).toBe(failure)
  }
}

describe('psd-preview', () => {
  it('识别 .psd/.psb 且大小写与前导点无关', () => {
    expect(isPsdExt('psd')).toBe(true)
    expect(isPsdExt('.PSD')).toBe(true)
    expect(isPsdExt('psb')).toBe(true)
    expect(isPsdExt('.PSB')).toBe(true)
    expect(isPsdExt('png')).toBe(false)
    expect(isPsdExt(undefined)).toBe(false)
  })

  it('解码 RAW 8 位 RGB 合成图并补全不透明 alpha', () => {
    const decoded = decodePsdRgba(
      buildPsd({
        width: 2,
        height: 2,
        channels: 3,
        planes: [
          [255, 0, 0, 10],
          [0, 255, 0, 20],
          [0, 0, 255, 30],
        ],
      }),
    )
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(2)
    expect(Array.from(decoded.rgba)).toEqual([
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 10, 20, 30, 255,
    ])
  })

  it('解码 PackBits RLE 压缩 RGB（含重复段与字面段）结果与 RAW 一致', () => {
    const planes = [
      [200, 200, 200, 50],
      [0, 0, 0, 0],
      [255, 255, 255, 255],
    ]
    const raw = decodePsdRgba(buildPsd({ width: 2, height: 2, channels: 3, planes }))
    const rle = decodePsdRgba(
      buildPsd({ width: 2, height: 2, channels: 3, compression: 1, planes }),
    )
    expect(Array.from(rle.rgba)).toEqual(Array.from(raw.rgba))
    expect(Array.from(rle.rgba.slice(0, 16))).toEqual([
      200, 0, 255, 255, 200, 0, 255, 255, 200, 0, 255, 255, 50, 0, 255, 255,
    ])
  })

  it('解码带透明通道的 RGBA 与灰度图', () => {
    const rgba = decodePsdRgba(
      buildPsd({
        width: 1,
        height: 1,
        channels: 4,
        planes: [[10], [20], [30], [40]],
      }),
    )
    expect(Array.from(rgba.rgba)).toEqual([10, 20, 30, 40])

    const gray = decodePsdRgba(
      buildPsd({
        width: 2,
        height: 1,
        channels: 1,
        mode: 1,
        planes: [[0, 128]],
      }),
    )
    expect(Array.from(gray.rgba)).toEqual([0, 0, 0, 255, 128, 128, 128, 255])
  })

  it('解码 PSB 大文档合成图(8 字节图层段长 + 4 字节 RLE 行表)', () => {
    const planes = [
      [200, 200, 200, 50],
      [0, 0, 0, 0],
      [255, 255, 255, 255],
    ]
    const rawPsd = decodePsdRgba(buildPsd({ width: 2, height: 2, channels: 3, planes }))
    const rawPsb = decodePsdRgba(buildPsd({ width: 2, height: 2, channels: 3, version: 2, planes }))
    const rlePsb = decodePsdRgba(
      buildPsd({ width: 2, height: 2, channels: 3, version: 2, compression: 1, planes }),
    )
    expect(Array.from(rawPsb.rgba)).toEqual(Array.from(rawPsd.rgba))
    expect(Array.from(rlePsb.rgba)).toEqual(Array.from(rawPsd.rgba))
  })

  it('损坏/不支持/过大分别返回明确失败码', () => {
    expectPsdFailure(() => decodePsdRgba(new TextEncoder().encode('bad psd').buffer), 'corrupt')
    expectPsdFailure(
      () =>
        decodePsdRgba(
          buildPsd({ width: 1, height: 1, channels: 3, depth: 16, planes: [[1], [2], [3]] }),
        ),
      'unsupported',
    )
    expectPsdFailure(
      () =>
        decodePsdRgba(
          buildPsd({ width: 1, height: 1, channels: 3, version: 3, planes: [[1], [2], [3]] }),
        ),
      'unsupported',
    )
    expectPsdFailure(
      () => decodePsdRgba(buildPsd({ width: 20000, height: 1, channels: 3, planes: [[], [], []] })),
      'tooLarge',
    )
  })
})
