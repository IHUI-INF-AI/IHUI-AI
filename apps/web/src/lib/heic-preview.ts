import {
  RasterPreviewError,
  isRasterTooLarge,
  rasterFailureOf,
  rgbaToPngBlob,
  type DecodedRaster,
  type RasterPreviewFailure,
} from './raster-preview'

/** HEIC/HEIF 预览失败码，与 TIFF/PSD 共用同一套用户提示映射。 */
export class HeicPreviewError extends RasterPreviewError {
  constructor(failure: RasterPreviewFailure) {
    super(failure)
    this.name = 'HeicPreviewError'
  }
}

export function heicFailureOf(error: unknown): RasterPreviewFailure {
  return rasterFailureOf(error)
}

const HEIC_EXTS = new Set(['heic', 'heif'])
const HEIC_DISPLAY_TIMEOUT_MS = 60_000

type LibHeifRuntime = {
  HeifDecoder: new () => {
    decode(data: Uint8Array): HeifImageLike[]
  }
}

type HeifDisplayTargetLike = {
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
}

type HeifImageLike = {
  get_width(): number
  get_height(): number
  is_primary?(): boolean
  display(target: HeifDisplayTargetLike, callback: (data: HeifDisplayTargetLike | null) => void): void
}

export function isHeicExt(ext: string | undefined): boolean {
  return HEIC_EXTS.has(ext?.replace(/^\./, '').toLowerCase() ?? '')
}

/** 快速校验 ISO BMFF 文件头，避免明显不是 HEIC 的文件也去加载 2MB 的 WASM 解码器。 */
function hasIsoBmffHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false
  const head = new Uint8Array(buffer, 0, 12)
  return head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70 // "ftyp"
}

function displayToRgba(image: HeifImageLike, width: number, height: number): Promise<Uint8ClampedArray<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (run: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      run()
    }
    const timer = setTimeout(() => {
      finish(() => reject(new HeicPreviewError('failed')))
    }, HEIC_DISPLAY_TIMEOUT_MS)
    const rgba = new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
    try {
      image.display({ data: rgba, width, height }, (result) => {
        finish(() => {
          if (!result || !result.data) {
            reject(new HeicPreviewError('corrupt'))
            return
          }
          if (result.data !== rgba) {
            if (result.data.length < rgba.length) {
              reject(new HeicPreviewError('corrupt'))
              return
            }
            rgba.set(result.data.subarray(0, rgba.length))
          }
          resolve(rgba)
        })
      })
    } catch {
      finish(() => reject(new HeicPreviewError('corrupt')))
    }
  })
}

/** 解码 HEIC/HEIF 主图首帧为 RGBA 像素，供统一 PNG 编码与预览使用。 */
export async function decodeHeicRgba(buffer: ArrayBuffer): Promise<DecodedRaster> {
  if (!hasIsoBmffHeader(buffer)) throw new HeicPreviewError('corrupt')
  let runtime: LibHeifRuntime
  try {
    const imported = (await import('libheif-js/wasm-bundle')) as unknown as {
      default?: LibHeifRuntime
      HeifDecoder?: LibHeifRuntime['HeifDecoder']
    }
    const resolved = imported.default ?? imported
    if (!resolved.HeifDecoder) throw new Error('HeifDecoder missing')
    runtime = { HeifDecoder: resolved.HeifDecoder }
  } catch {
    throw new HeicPreviewError('failed')
  }

  let images: HeifImageLike[]
  try {
    const decoder = new runtime.HeifDecoder()
    images = decoder.decode(new Uint8Array(buffer))
  } catch {
    throw new HeicPreviewError('corrupt')
  }
  if (!images || images.length === 0) throw new HeicPreviewError('corrupt')

  const primary = images.find((candidate) => {
    try {
      return candidate.is_primary?.() === true
    } catch {
      return false
    }
  })
  const image = primary ?? images[0]
  if (!image) throw new HeicPreviewError('corrupt')

  let width = 0
  let height = 0
  try {
    width = image.get_width()
    height = image.get_height()
  } catch {
    throw new HeicPreviewError('corrupt')
  }
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new HeicPreviewError('corrupt')
  }
  if (isRasterTooLarge(width, height)) throw new HeicPreviewError('tooLarge')

  const rgba = await displayToRgba(image, width, height)
  return { width, height, rgba }
}

export async function heicBlobToPngBlob(blob: Blob): Promise<Blob> {
  let buffer: ArrayBuffer
  try {
    buffer = await blob.arrayBuffer()
  } catch {
    throw new HeicPreviewError('failed')
  }
  const decoded = await decodeHeicRgba(buffer)
  try {
    return await rgbaToPngBlob(decoded.width, decoded.height, decoded.rgba)
  } catch (error) {
    throw error instanceof RasterPreviewError ? new HeicPreviewError(error.failure) : new HeicPreviewError('failed')
  }
}

export const HEIC_MIME_TYPES = ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'] as const