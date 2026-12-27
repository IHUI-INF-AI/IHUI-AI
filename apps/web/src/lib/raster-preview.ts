// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 浏览器原生 `<img>` 不能解码的位图（TIFF、PSD、HEIC/HEIF 等）共用同一套失败码与 RGBA→PNG 转换。
 * 只做格式无关的像素落画布，具体格式解析由 `tiff-preview.ts` / `psd-preview.ts` / `heic-preview.ts` 负责。
 */

export type RasterPreviewFailure = 'tooLarge' | 'corrupt' | 'failed' | 'unsupported'

/** 全仓位图预览统一内存上限：避免超大扫描件/设计稿/手机照片把 WebView 内存吃满。 */
export const RASTER_MAX_EDGE = 16384
export const RASTER_MAX_PIXELS = 64_000_000

export function isRasterTooLarge(width: number, height: number): boolean {
  return width <= 0 || height <= 0 || width > RASTER_MAX_EDGE || height > RASTER_MAX_EDGE || width * height > RASTER_MAX_PIXELS
}

export class RasterPreviewError extends Error {
  readonly failure: RasterPreviewFailure

  constructor(failure: RasterPreviewFailure) {
    super(`raster preview ${failure}`)
    this.name = 'RasterPreviewError'
    this.failure = failure
  }
}

export function rasterFailureOf(error: unknown): RasterPreviewFailure {
  return error instanceof RasterPreviewError ? error.failure : 'failed'
}

export interface DecodedRaster {
  readonly width: number
  readonly height: number
  readonly rgba: Uint8ClampedArray<ArrayBuffer>
}

/** 把已解码的 RGBA 像素写进离屏画布并编码成 PNG Blob（统一图片视口可直接显示）。 */
export async function rgbaToPngBlob(
  width: number,
  height: number,
  rgba: Uint8ClampedArray<ArrayBuffer>,
): Promise<Blob> {
  if (typeof document === 'undefined') throw new RasterPreviewError('failed')

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new RasterPreviewError('failed')
  try {
    context.putImageData(new ImageData(rgba, width, height), 0, 0)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new RasterPreviewError('failed')
    return png
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}