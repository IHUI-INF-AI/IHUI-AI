// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { decodeExrRgba, parseExrHeader } from '@/lib/exr-decoder'
import { inspectAdvancedFormat } from '@/lib/format-inspect'

const FIXTURES = {
  none: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAAGRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFsBAAAAAAAAgwEAAAAAAAAAAAAAIAAAAAA8ADwAPAA8AAAAAAA8ADwAAAA8AAAAPAA8AAAAAAA8AQAAACAAAAAAPAA8ADwAPAAAADoAOM00AAAANAA6ZjIAAAA4ADRmLg==',
  rle: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAAWRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFsBAAAAAAAAeAEAAAAAAAAAAAAAFQAAAP8AD4D/vAOA9ESAvIBEvES8gESAvAEAAAAeAAAA/wAGgPZNs4CA5hqAgOZWA4D0RLp+fEy0hnhOuHx6',
  zips: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAAmRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFsBAAAAAAAAegEAAAAAAAAAAAAAFwAAAHicY2hABXuA2AVIuuxx2QNiAAD6eA+9AQAAACAAAAAAPAA8ADwAPAAAADoAOM00AAAANAA6ZjIAAAA4ADRmLg==',
  zip: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAAA2RhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/AFMBAAAAAAAAAAAAAC0AAAB4nGNowAp8Nzc0PJMC4jAgx6VhT4PLHpc9YAaIv6uuxmdLW4XfjpoqAPYuH68=',
  piz: 'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAABGRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAAQAAAAAA8ADwAPAA8AAAAAAA8ADwAAAA8AAAAPAA8AAAAAAA8ADwAPAA8ADwAAAA6ADjNNAAAADQAOmYyAAAAOAA0Zi4=',
  pxr24:
    'di8xAQIAAABjaGFubmVscwBjaGxpc3QASQAAAEEAAQAAAAAAAAABAAAAAQAAAEIAAQAAAAAAAAABAAAAAQAAAEcAAQAAAAAAAAABAAAAAQAAAFIAAQAAAAAAAAABAAAAAQAAAABjb21wcmVzc2lvbgBjb21wcmVzc2lvbgABAAAABWRhdGFXaW5kb3cAYm94MmkAEAAAAAAAAAAAAAAAAwAAAAEAAABkaXNwbGF5V2luZG93AGJveDJpABAAAAAAAAAAAAAAAAMAAAABAAAAbGluZU9yZGVyAGxpbmVPcmRlcgABAAAAAHBpeGVsQXNwZWN0UmF0aW8AZmxvYXQABAAAAAAAgD9zY3JlZW5XaW5kb3dDZW50ZXQAdjJmAAgAAAAAAAAAAAAAAHNjcmVlbldpbmRvd1dpZHRoAGZsb2F0AAQAAAAAAIA/dHlwZQBzdHJpbmcADQAAAHNjYW5saW5laW1hZ2UAcAEAAAAAAAAAAAAALgAAAHhes2GAARsodQTMsDkCEYCKMjBY/fsDJM8ymLD9ANJpDBZ/fjEwMKQBAOmxClo=',
} as const

function bytesOf(base64: string): Uint8Array {
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function pixelAt(
  pixels: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
): [number, number, number, number] {
  const at = (y * width + x) * 4
  return [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0, pixels[at + 3] ?? 0]
}

describe('OpenEXR 扫描线像素解码', () => {
  it('无压缩、RLE、ZIPS、ZIP、PIZ、PXR24 六种模式还原出正确的 RGBA 像素', async () => {
    const baseline = await inspectAdvancedFormat('exr', bytesOf(FIXTURES.none))
    expect(baseline.image).toMatchObject({ width: 4, height: 2 })
    const expected = Array.from(baseline.image?.pixels ?? [])
    expect(expected).toHaveLength(32)
    for (const mode of ['rle', 'zips', 'zip', 'piz'] as const) {
      const result = await inspectAdvancedFormat('exr', bytesOf(FIXTURES[mode]))
      expect(result.fields.find((field) => field.label === '像素预览')?.value).toContain('已解码')
      expect(Array.from(result.image?.pixels ?? []), mode).toEqual(expected)
    }
    const lossy = await inspectAdvancedFormat('exr', bytesOf(FIXTURES.pxr24))
    expect(lossy.fields.find((field) => field.label === '像素预览')?.value).toContain('已解码')
    expect(lossy.image?.pixels).toHaveLength(32)
    lossy.image?.pixels.forEach((value, index) => {
      expect(Math.abs(value - expected[index]!)).toBeLessThanOrEqual(1)
    })
    const pixels = baseline.image?.pixels ?? new Uint8ClampedArray()
    const rgb = pixelAt(pixels, 4, 0, 0)
    expect(rgb[0]).toBeGreaterThan(180)
    expect(rgb[1]).toBeLessThan(10)
    expect(rgb[2]).toBeLessThan(10)
    expect(rgb[3]).toBe(255)
    const green = pixelAt(pixels, 4, 1, 0)
    expect(green[1]).toBeGreaterThan(green[0] + 100)
    const blue = pixelAt(pixels, 4, 2, 0)
    expect(blue[2]).toBeGreaterThan(blue[0] + 100)
    const mixed = pixelAt(pixels, 4, 1, 1)
    expect(mixed[2]).toBeGreaterThan(mixed[1])
  })

  it('B44 等未内置压缩方式保留元数据并返回无像素图', async () => {
    const bytes = bytesOf(FIXTURES.zip)
    const marker = new Uint8Array([
      0x63, 0x6f, 0x6d, 0x70, 0x72, 0x65, 0x73, 0x73, 0x69, 0x6f, 0x6e,
    ])
    let attrAt = -1
    for (let i = 0; i <= bytes.length - marker.length; i++) {
      let hit = true
      for (let k = 0; k < marker.length; k++) if (bytes[i + k] !== marker[k]) hit = false
      if (hit) {
        attrAt = i
        break
      }
    }
    expect(attrAt).toBeGreaterThan(0)
    // compression 属性紧跟在 channels 之后：跳过两段 cstring + 4 字节 size 后即压缩方式字节
    const nameEnd = bytes.indexOf(0, attrAt)
    const typeEnd = bytes.indexOf(0, nameEnd + 1)
    const valueStart = typeEnd + 1 + 4
    expect(bytes[valueStart]).toBe(3)
    bytes[valueStart] = 6
    const header = parseExrHeader(bytes)
    expect(header.compression).toBe(6)
    expect(await decodeExrRgba(bytes, header)).toBeNull()
    const result = await inspectAdvancedFormat('exr', bytes)
    expect(result.image).toBeUndefined()
    expect(result.fields.find((field) => field.label === '压缩方式')?.value).toBe('B44')
    expect(result.fields.find((field) => field.label === '像素预览')?.value).toContain('暂未内置')
  })
})
