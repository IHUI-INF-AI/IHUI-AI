// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 浏览器原生 `<img>` 不能解码的游戏/专业纹理位图（TGA、DDS 的 DXT1/3/5/BC5 与未压缩 RGBA）。
 *
 * 与 TIFF/PSD/HEIC 共用 raster-preview 的失败码与 RGBA→PNG 落画布；判型唯一源仍是
 * `file-preview-kind.ts`，这里只负责格式解码，不写第二张扩展名判据表。
 * 只解首幅图（忽略 mipmap / 多帧），全部在内存中完成，不写盘。
 */

import {
  RasterPreviewError,
  isRasterTooLarge,
  rasterFailureOf,
  rgbaToPngBlob,
  type DecodedRaster,
  type RasterPreviewFailure,
} from './raster-preview'

const TEXTURE_EXTS = new Set(['tga', 'dds'])

/** 纹理预览失败码，与 TIFF/PSD/HEIC/HEIF 共用同一套用户提示映射。 */
export class TexturePreviewError extends RasterPreviewError {
  constructor(failure: RasterPreviewFailure) {
    super(failure)
    this.name = 'TexturePreviewError'
  }
}

export function textureFailureOf(error: unknown): RasterPreviewFailure {
  return rasterFailureOf(error)
}

export function isTextureExt(ext: string | undefined): boolean {
  return TEXTURE_EXTS.has(ext?.replace(/^\./, '').toLowerCase() ?? '')
}

function fail(failure: RasterPreviewFailure): never {
  throw new TexturePreviewError(failure)
}

function emptyRgba(width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  return new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
}

function u16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)
}

/** 解出 TGA / DDS 首幅图 RGBA。调用方负责在浏览器里转 PNG。 */
export function decodeTextureRgba(buffer: ArrayBuffer, ext: string | undefined): DecodedRaster {
  const normalized = ext?.replace(/^\./, '').toLowerCase() ?? ''
  if (normalized === 'tga') return decodeTgaRgba(buffer)
  if (normalized === 'dds') return decodeDdsRgba(buffer)
  fail('unsupported')
}

/** 统一入口：取字节 → 按扩展名解码 → 转 PNG Blob 交给统一图片视口。 */
export async function textureBlobToPngBlob(blob: Blob, ext: string | undefined): Promise<Blob> {
  const decoded = decodeTextureRgba(await blob.arrayBuffer(), ext)
  return rgbaToPngBlob(decoded.width, decoded.height, decoded.rgba)
}

// ───────────────────────────── TGA ─────────────────────────────

type Rgba = readonly [number, number, number, number]

function expand5(value: number): number {
  return (value << 3) | (value >> 2)
}

function expand6(value: number): number {
  return (value << 2) | (value >> 4)
}

function readTgaColor(bytes: Uint8Array, offset: number, depth: number): Rgba {
  if (depth === 15 || depth === 16) {
    const v = u16(bytes, offset)
    return [expand5((v >> 10) & 0x1f), expand5((v >> 5) & 0x1f), expand5(v & 0x1f), 255]
  }
  if (depth === 24) {
    return [bytes[offset + 2] ?? 0, bytes[offset + 1] ?? 0, bytes[offset] ?? 0, 255]
  }
  if (depth === 32) {
    return [bytes[offset + 2] ?? 0, bytes[offset + 1] ?? 0, bytes[offset] ?? 0, bytes[offset + 3] ?? 255]
  }
  fail('unsupported')
}

function decodeTgaRgba(buffer: ArrayBuffer): DecodedRaster {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 18) fail('corrupt')
  const view = new DataView(buffer)
  const idLength = bytes[0] ?? 0
  const colorMapType = bytes[1] ?? 0
  const imageType = bytes[2] ?? 0
  const colorMapFirst = view.getUint16(3, true)
  const colorMapLength = view.getUint16(5, true)
  const colorMapDepth = bytes[7] ?? 0
  const width = view.getUint16(12, true)
  const height = view.getUint16(14, true)
  const pixelDepth = bytes[16] ?? 0
  const descriptor = bytes[17] ?? 0
  if (width <= 0 || height <= 0) fail('corrupt')
  if (isRasterTooLarge(width, height)) fail('tooLarge')

  const colorMapped = imageType === 1 || imageType === 9
  const trueColor = imageType === 2 || imageType === 10
  const grayscale = imageType === 3 || imageType === 11
  if (!colorMapped && !trueColor && !grayscale) fail('unsupported')
  const rle = imageType >= 9

  const bytesPerPixel = Math.ceil(pixelDepth / 8)
  if (bytesPerPixel < 1 || bytesPerPixel > 4) fail('unsupported')
  if (trueColor && ![15, 16, 24, 32].includes(pixelDepth)) fail('unsupported')
  if (grayscale && pixelDepth !== 8 && pixelDepth !== 16) fail('unsupported')
  if (colorMapped && colorMapType !== 1) fail('corrupt')

  let cursor = 18 + idLength
  if (cursor > bytes.length) fail('corrupt')

  const palette: Rgba[] = []
  if (colorMapped) {
    const entryBytes = Math.ceil(colorMapDepth / 8)
    if (entryBytes < 1 || entryBytes > 4) fail('unsupported')
    if (![15, 16, 24, 32].includes(colorMapDepth)) fail('unsupported')
    if (cursor + colorMapLength * entryBytes > bytes.length) fail('corrupt')
    for (let i = 0; i < colorMapLength; i += 1) {
      palette.push(readTgaColor(bytes, cursor + i * entryBytes, colorMapDepth))
    }
    cursor += colorMapLength * entryBytes
  }

  const readPixel = (at: number): Rgba => {
    if (at + bytesPerPixel > bytes.length) fail('corrupt')
    if (colorMapped) {
      const rawIndex = pixelDepth === 16 ? u16(bytes, at) : (bytes[at] ?? 0)
      const mapped = palette[rawIndex - colorMapFirst]
      return mapped ?? [0, 0, 0, 255]
    }
    if (grayscale) {
      const gray = bytes[at] ?? 0
      return [gray, gray, gray, pixelDepth === 16 ? (bytes[at + 1] ?? 255) : 255]
    }
    return readTgaColor(bytes, at, pixelDepth)
  }

  const rightToLeft = (descriptor & 0x10) !== 0
  const topToBottom = (descriptor & 0x20) !== 0
  const rgba = emptyRgba(width, height)
  const total = width * height
  let decoded = 0

  const put = (color: Rgba): void => {
    if (decoded >= total) fail('corrupt')
    const rawX = decoded % width
    const rawY = Math.floor(decoded / width)
    const x = rightToLeft ? width - 1 - rawX : rawX
    const y = topToBottom ? rawY : height - 1 - rawY
    const target = (y * width + x) * 4
    rgba[target] = color[0]
    rgba[target + 1] = color[1]
    rgba[target + 2] = color[2]
    rgba[target + 3] = color[3]
    decoded += 1
  }

  if (!rle) {
    for (let i = 0; i < total; i += 1) {
      put(readPixel(cursor))
      cursor += bytesPerPixel
    }
    return { width, height, rgba }
  }

  while (decoded < total) {
    if (cursor >= bytes.length) fail('corrupt')
    const header = bytes[cursor] ?? 0
    cursor += 1
    const count = (header & 0x7f) + 1
    if ((header & 0x80) !== 0) {
      const color = readPixel(cursor)
      cursor += bytesPerPixel
      for (let i = 0; i < count; i += 1) put(color)
    } else {
      for (let i = 0; i < count; i += 1) {
        put(readPixel(cursor))
        cursor += bytesPerPixel
      }
    }
  }
  return { width, height, rgba }
}

// ───────────────────────────── DDS ─────────────────────────────

const DDS_MAGIC = 0x20534444 // 'DDS ' little-endian
const DDS_DDPF_FOURCC = 0x4
const DDS_DDPF_RGB = 0x40
const DDS_DDPF_ALPHAPIXELS = 0x1

type BlockFormat = 'dxt1' | 'dxt3' | 'dxt5' | 'bc5'

function rgb565(value: number): [number, number, number] {
  return [expand5((value >> 11) & 0x1f), expand6((value >> 5) & 0x3f), expand5(value & 0x1f)]
}

function bcnAlphaPalette(a0: number, a1: number): number[] {
  const palette = new Array<number>(8)
  palette[0] = a0
  palette[1] = a1
  if (a0 > a1) {
    for (let i = 1; i <= 6; i += 1) {
      palette[i + 1] = Math.round(((7 - i) * a0 + i * a1) / 7)
    }
  } else {
    for (let i = 1; i <= 4; i += 1) {
      palette[i + 1] = Math.round(((5 - i) * a0 + i * a1) / 5)
    }
    palette[6] = 0
    palette[7] = 255
  }
  return palette
}

/** BC4/DXT5 的 8 字节 alpha 块 → 16 个 0..255 的透明度值（按 4×4 行优先）。 */
function decodeAlphaBlock(bytes: Uint8Array, offset: number): number[] {
  const a0 = bytes[offset] ?? 0
  const a1 = bytes[offset + 1] ?? 0
  const palette = bcnAlphaPalette(a0, a1)
  const out = new Array<number>(16)
  let low = 0
  let high = 0
  for (let i = 0; i < 6; i += 1) {
    const byte = bytes[offset + 2 + i] ?? 0
    if (i === 0) low = byte
    if (i === 1) low |= byte << 8
    if (i === 2) low |= byte << 16
  }
  // 后 3 字节拼成 24 位高位，避免 48 位 bit 运算超出 JS 32 位整数范围。
  for (let i = 3; i < 6; i += 1) {
    high = high * 256 + (bytes[offset + 2 + i] ?? 0)
  }
  for (let i = 0; i < 16; i += 1) {
    const bit = i * 3
    const chunk =
      bit < 24 ? (low >>> bit) & 0x7 : Math.floor(high / 2 ** (bit - 24)) & 0x7
    out[i] = palette[chunk] ?? 0
  }
  return out
}

function decodeDxtColorBlock(
  bytes: Uint8Array,
  offset: number,
  rgba: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  blockX: number,
  blockY: number,
  alphas: readonly number[] | null,
): void {
  const c0 = u16(bytes, offset)
  const c1 = u16(bytes, offset + 2)
  const p0 = rgb565(c0)
  const p1 = rgb565(c1)
  const palette: Array<[number, number, number, number]> = [
    [p0[0], p0[1], p0[2], 255],
    [p1[0], p1[1], p1[2], 255],
    [0, 0, 0, 255],
    [0, 0, 0, 0],
  ]
  if (c0 > c1) {
    palette[2] = [
      Math.round((2 * p0[0] + p1[0]) / 3),
      Math.round((2 * p0[1] + p1[1]) / 3),
      Math.round((2 * p0[2] + p1[2]) / 3),
      255,
    ]
    palette[3] = [
      Math.round((p0[0] + 2 * p1[0]) / 3),
      Math.round((p0[1] + 2 * p1[1]) / 3),
      Math.round((p0[2] + 2 * p1[2]) / 3),
      255,
    ]
  } else {
    palette[2] = [
      Math.round((p0[0] + p1[0]) / 2),
      Math.round((p0[1] + p1[1]) / 2),
      Math.round((p0[2] + p1[2]) / 2),
      255,
    ]
    palette[3] = [0, 0, 0, 0]
  }
  const indices = new DataView(bytes.buffer, bytes.byteOffset + offset + 4, 4).getUint32(0, true)
  for (let py = 0; py < 4; py += 1) {
    for (let px = 0; px < 4; px += 1) {
      const x = blockX * 4 + px
      const y = blockY * 4 + py
      if (x >= width || y >= height) continue
      const index = py * 4 + px
      const code = (indices >>> (index * 2)) & 0x3
      const color = palette[code] ?? palette[0]!
      const target = (y * width + x) * 4
      rgba[target] = color[0]
      rgba[target + 1] = color[1]
      rgba[target + 2] = color[2]
      rgba[target + 3] = alphas ? (alphas[index] ?? 255) : color[3]
    }
  }
}

function decodeBlockCompressed(
  bytes: Uint8Array,
  dataOffset: number,
  format: BlockFormat,
  width: number,
  height: number,
): DecodedRaster {
  const blockBytes = format === 'dxt1' ? 8 : 16
  const blocksX = Math.ceil(width / 4)
  const blocksY = Math.ceil(height / 4)
  const needed = dataOffset + blocksX * blocksY * blockBytes
  if (needed > bytes.length) fail('corrupt')
  const rgba = emptyRgba(width, height)
  let cursor = dataOffset
  for (let by = 0; by < blocksY; by += 1) {
    for (let bx = 0; bx < blocksX; bx += 1) {
      let colorOffset = cursor
      let alphas: readonly number[] | null = null
      if (format === 'dxt3') {
        const explicit = new Array<number>(16)
        for (let i = 0; i < 16; i += 1) {
          const byte = bytes[cursor + (i >> 1)] ?? 0
          explicit[i] = ((i & 1) === 0 ? byte & 0x0f : byte >> 4) * 17
        }
        alphas = explicit
        colorOffset = cursor + 8
      } else if (format === 'dxt5') {
        alphas = decodeAlphaBlock(bytes, cursor)
        colorOffset = cursor + 8
      } else if (format === 'bc5') {
        const red = decodeAlphaBlock(bytes, cursor)
        const green = decodeAlphaBlock(bytes, cursor + 8)
        for (let py = 0; py < 4; py += 1) {
          for (let px = 0; px < 4; px += 1) {
            const x = bx * 4 + px
            const y = by * 4 + py
            if (x >= width || y >= height) continue
            const index = py * 4 + px
            const target = (y * width + x) * 4
            rgba[target] = red[index] ?? 0
            rgba[target + 1] = green[index] ?? 0
            rgba[target + 2] = 0
            rgba[target + 3] = 255
          }
        }
        cursor += blockBytes
        continue
      }
      decodeDxtColorBlock(bytes, colorOffset, rgba, width, height, bx, by, alphas)
      cursor += blockBytes
    }
  }
  return { width, height, rgba }
}

function trailingZeroBits(value: number): number {
  let v = value >>> 0
  if (v === 0) return 0
  let count = 0
  while ((v & 1) === 0) {
    count += 1
    v >>>= 1
  }
  return count
}

function channelFrom(color: number, mask: number): number {
  if (mask === 0) return 255
  const shift = trailingZeroBits(mask)
  const bits = mask.toString(2).replace(/0/g, '').length
  const max = 2 ** bits - 1
  if (max <= 0) return 255
  const raw = Math.floor((color >>> 0) / 2 ** shift) & max
  return Math.round((raw / max) * 255)
}

function decodeUncompressed(
  bytes: Uint8Array,
  view: DataView,
  dataOffset: number,
  width: number,
  height: number,
  directLayout: 'rgba' | 'bgra' | null,
): DecodedRaster {
  const bitCount = view.getUint32(88, true)
  const bytesPerPixel = directLayout ? 4 : bitCount / 8
  if (!directLayout && ![24, 32].includes(bitCount)) fail('unsupported')
  const pitch = view.getUint32(20, true)
  const minRow = width * bytesPerPixel
  const rowStride = pitch >= minRow && pitch <= bytes.length ? pitch : minRow
  if (dataOffset + rowStride * (height - 1) + minRow > bytes.length) fail('corrupt')
  const rMask = directLayout ? 0 : view.getUint32(92, true)
  const gMask = directLayout ? 0 : view.getUint32(96, true)
  const bMask = directLayout ? 0 : view.getUint32(100, true)
  const aMask = directLayout ? 0 : view.getUint32(104, true)
  const hasAlpha = directLayout !== null || (view.getUint32(80, true) & DDS_DDPF_ALPHAPIXELS) !== 0
  const rgba = emptyRgba(width, height)
  for (let y = 0; y < height; y += 1) {
    let row = dataOffset + y * rowStride
    for (let x = 0; x < width; x += 1) {
      let r: number
      let g: number
      let b: number
      let a: number
      if (directLayout) {
        const b0 = bytes[row] ?? 0
        const b1 = bytes[row + 1] ?? 0
        const b2 = bytes[row + 2] ?? 0
        const b3 = bytes[row + 3] ?? 0
        if (directLayout === 'rgba') {
          r = b0
          g = b1
          b = b2
          a = b3
        } else {
          r = b2
          g = b1
          b = b0
          a = b3
        }
      } else if (bitCount === 32) {
        const color = view.getUint32(row, true)
        r = channelFrom(color, rMask)
        g = channelFrom(color, gMask)
        b = channelFrom(color, bMask)
        a = hasAlpha ? channelFrom(color, aMask) : 255
      } else {
        const b0 = bytes[row] ?? 0
        const b1 = bytes[row + 1] ?? 0
        const b2 = bytes[row + 2] ?? 0
        const color = b0 | (b1 << 8) | (b2 << 16)
        r = channelFrom(color, rMask)
        g = channelFrom(color, gMask)
        b = channelFrom(color, bMask)
        a = 255
      }
      const target = (y * width + x) * 4
      rgba[target] = r
      rgba[target + 1] = g
      rgba[target + 2] = b
      rgba[target + 3] = a
      row += bytesPerPixel
    }
  }
  return { width, height, rgba }
}

function decodeDdsRgba(buffer: ArrayBuffer): DecodedRaster {
  const bytes = new Uint8Array(buffer)
  if (bytes.length < 128) fail('corrupt')
  const view = new DataView(buffer)
  if (view.getUint32(0, true) !== DDS_MAGIC) fail('corrupt')
  if (view.getUint32(4, true) !== 124) fail('corrupt')
  const height = view.getUint32(12, true)
  const width = view.getUint32(16, true)
  if (width <= 0 || height <= 0) fail('corrupt')
  if (isRasterTooLarge(width, height)) fail('tooLarge')
  if (view.getUint32(76, true) !== 32) fail('corrupt')
  const pfFlags = view.getUint32(80, true)
  const fourcc = String.fromCharCode(
    bytes[84] ?? 0,
    bytes[85] ?? 0,
    bytes[86] ?? 0,
    bytes[87] ?? 0,
  )

  if ((pfFlags & DDS_DDPF_FOURCC) !== 0) {
    if (fourcc === 'DXT1') return decodeBlockCompressed(bytes, 128, 'dxt1', width, height)
    if (fourcc === 'DXT2' || fourcc === 'DXT3') return decodeBlockCompressed(bytes, 128, 'dxt3', width, height)
    if (fourcc === 'DXT4' || fourcc === 'DXT5') return decodeBlockCompressed(bytes, 128, 'dxt5', width, height)
    if (fourcc === 'BC5U' || fourcc === 'BC5S' || fourcc === 'ATI2') {
      return decodeBlockCompressed(bytes, 128, 'bc5', width, height)
    }
    if (fourcc === 'DX10') {
      if (bytes.length < 148) fail('corrupt')
      const dxgi = view.getUint32(128, true)
      const dx10Map: Record<number, BlockFormat | 'rgba' | 'bgra'> = {
        28: 'rgba',
        29: 'rgba',
        87: 'bgra',
        88: 'bgra',
        91: 'bgra',
        71: 'dxt1',
        72: 'dxt1',
        74: 'dxt3',
        75: 'dxt3',
        77: 'dxt5',
        78: 'dxt5',
        83: 'bc5',
        84: 'bc5',
      }
      const target = dx10Map[dxgi]
      if (!target) fail('unsupported')
      if (target === 'rgba' || target === 'bgra') {
        return decodeUncompressed(bytes, view, 148, width, height, target)
      }
      return decodeBlockCompressed(bytes, 148, target, width, height)
    }
    fail('unsupported')
  }

  if ((pfFlags & (DDS_DDPF_RGB | 0x2)) !== 0) {
    return decodeUncompressed(bytes, view, 128, width, height, null)
  }
  fail('unsupported')
}