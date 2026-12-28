// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { decodeTiffRgba, isTiffExt, tiffFailureOf, TiffPreviewError } from '@/lib/tiff-preview'

// PIL 生成的 4x4 纯色 LZW 压缩 TIFF（RGB 220,40,60）。
const TINY_LZW_TIFF_BASE64 =
  'SUkqAB4AAACANwUDyBQSBwWEQeFQaGQmGwuCwEAACgAAAQMAAQAAAAQAAAABAQMAAQAAAAQAAAACAQMAAwAAAJwAAAADAQMAAQAAAAUAAAAGAQMAAQAAAAIAAAARAQQAAQAAAAgAAAAVAQMAAQAAAAMAAAAWAQMAAQAAAAQAAAAXAQQAAQAAABUAAAAcAQMAAQAAAAEAAAAAAAAACAAIAAgA'

function tinyTiffBuffer(): ArrayBuffer {
  const raw = atob(TINY_LZW_TIFF_BASE64)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i)
  return bytes.buffer
}

describe('tiff-preview', () => {
  it('识别 .tif/.tiff 且大小写与前导点无关', () => {
    expect(isTiffExt('tif')).toBe(true)
    expect(isTiffExt('.TIFF')).toBe(true)
    expect(isTiffExt('png')).toBe(false)
    expect(isTiffExt(undefined)).toBe(false)
  })

  it('解码 LZW 压缩 TIFF 首帧并输出 RGBA 像素', async () => {
    const decoded = await decodeTiffRgba(tinyTiffBuffer())
    expect(decoded.width).toBe(4)
    expect(decoded.height).toBe(4)
    expect(Array.from(decoded.rgba.slice(0, 4))).toEqual([220, 40, 60, 255])
    expect(decoded.rgba.length).toBe(4 * 4 * 4)
  })

  it('损坏字节返回 corrupt 失败码', async () => {
    await expect(decodeTiffRgba(new TextEncoder().encode('not a tiff').buffer)).rejects.toSatisfy(
      (error: unknown) => error instanceof TiffPreviewError && tiffFailureOf(error) === 'corrupt',
    )
  })
})