// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 浏览器原生 `<img>` 不能解码 TIFF，这里用 utif 把首帧解成 8 位 RGBA，再转成 PNG 交给统一图片视口。
 * 只负责解码与格式转换，不写 UI 判定；判型唯一源仍是 `file-preview-kind.ts`。
 */

import type { TiffIfd } from 'utif'

type UtifApi = {
  decode: (buffer: ArrayBuffer) => TiffIfd[]
  decodeImages: (buffer: ArrayBuffer, ifds: TiffIfd[]) => void
  toRGBA8: (ifd: TiffIfd) => Uint8Array
}

export type TiffPreviewFailure = 'tooLarge' | 'corrupt' | 'failed'

export class TiffPreviewError extends Error {
  readonly failure: TiffPreviewFailure

  constructor(failure: TiffPreviewFailure) {
    super(`tiff preview ${failure}`)
    this.name = 'TiffPreviewError'
    this.failure = failure
  }
}

/** 单边与总像素上限：避免超大扫描件/恶意 TIFF 把 WebView 内存吃满。 */
const MAX_TIFF_EDGE = 16384
const MAX_TIFF_PIXELS = 64_000_000

export function isTiffExt(ext: string | undefined): boolean {
  const normalized = ext?.replace(/^\./, '').toLowerCase() ?? ''
  return normalized === 'tif' || normalized === 'tiff'
}

export function tiffFailureOf(error: unknown): TiffPreviewFailure {
  return error instanceof TiffPreviewError ? error.failure : 'failed'
}

export interface DecodedTiff {
  readonly width: number
  readonly height: number
  readonly rgba: Uint8ClampedArray<ArrayBuffer>
}

/** 解出 TIFF 首帧 RGBA。调用方负责在浏览器里转 PNG。 */
export async function decodeTiffRgba(buffer: ArrayBuffer): Promise<DecodedTiff> {
  let utif: UtifApi & { default?: UtifApi }
  try {
    utif = await import('utif')
  } catch {
    throw new TiffPreviewError('failed')
  }
  const api = utif.default ?? utif

  let ifds: TiffIfd[]
  try {
    ifds = api.decode(buffer)
  } catch {
    throw new TiffPreviewError('corrupt')
  }
  const ifd = ifds[0]
  if (!ifd) throw new TiffPreviewError('corrupt')

  const width = Number(ifd.t256?.[0] ?? ifd.width)
  const height = Number(ifd.t257?.[0] ?? ifd.height)
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new TiffPreviewError('corrupt')
  }
  if (width > MAX_TIFF_EDGE || height > MAX_TIFF_EDGE || width * height > MAX_TIFF_PIXELS) {
    throw new TiffPreviewError('tooLarge')
  }

  try {
    api.decodeImages(buffer, [ifd])
  } catch {
    throw new TiffPreviewError('corrupt')
  }
  const decodedWidth = Number(ifd.width ?? width)
  const decodedHeight = Number(ifd.height ?? height)
  let raw: Uint8Array
  try {
    raw = api.toRGBA8(ifd)
  } catch {
    throw new TiffPreviewError('corrupt')
  }
  const expected = decodedWidth * decodedHeight * 4
  if (
    decodedWidth <= 0 ||
    decodedHeight <= 0 ||
    decodedWidth > MAX_TIFF_EDGE ||
    decodedHeight > MAX_TIFF_EDGE ||
    decodedWidth * decodedHeight > MAX_TIFF_PIXELS ||
    raw.length < expected
  ) {
    throw new TiffPreviewError('corrupt')
  }

  const pixels = new Uint8ClampedArray(expected)
  pixels.set(raw.subarray(0, expected))
  return { width: decodedWidth, height: decodedHeight, rgba: pixels }
}

/** 把 TIFF 字节转成浏览器可直接显示的 PNG Blob。 */
export async function tiffBufferToPngBlob(buffer: ArrayBuffer): Promise<Blob> {
  const decoded = await decodeTiffRgba(buffer)
  if (typeof document === 'undefined') throw new TiffPreviewError('failed')

  const canvas = document.createElement('canvas')
  canvas.width = decoded.width
  canvas.height = decoded.height
  const context = canvas.getContext('2d')
  if (!context) throw new TiffPreviewError('failed')
  try {
    context.putImageData(new ImageData(decoded.rgba, decoded.width, decoded.height), 0, 0)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new TiffPreviewError('failed')
    return png
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

export async function tiffBlobToPngBlob(blob: Blob): Promise<Blob> {
  let buffer: ArrayBuffer
  try {
    buffer = await blob.arrayBuffer()
  } catch {
    throw new TiffPreviewError('failed')
  }
  return tiffBufferToPngBlob(buffer)
}