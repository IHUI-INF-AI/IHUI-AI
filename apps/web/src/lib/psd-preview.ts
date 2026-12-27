// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * PSD/PSB 合成图预览：只读取文件尾部的合成图（maximize compatibility），不解析图层，
 * 支持最常见的 8 位 RGB / 灰度，以及 RAW / PackBits RLE 两种压缩（PSB 按版本 2 的 8 字节段长与 4 字节行表解析）。
 * 浏览器原生 `<img>` 不能解码 PSD，解码后复用 `raster-preview.ts` 的 RGBA→PNG。
 */

import {
  RasterPreviewError,
  isRasterTooLarge,
  rgbaToPngBlob,
  type DecodedRaster,
  type RasterPreviewFailure,
} from './raster-preview'

export type PsdPreviewFailure = RasterPreviewFailure

export class PsdPreviewError extends RasterPreviewError {
  constructor(failure: PsdPreviewFailure) {
    super(failure)
    this.name = 'PsdPreviewError'
  }
}

const PSD_SIGNATURE = 0x38425053 // "8BPS"
const PSD_COLOR_MODE_GRAYSCALE = 1
const PSD_COLOR_MODE_RGB = 3

export function isPsdExt(ext: string | undefined): boolean {
  const normalized = ext?.replace(/^\./, '').toLowerCase() ?? ''
  return normalized === 'psd' || normalized === 'psb'
}

export function psdFailureOf(error: unknown): PsdPreviewFailure {
  return error instanceof RasterPreviewError ? error.failure : 'failed'
}

function readSectionEnd(
  view: DataView,
  offset: number,
  lengthBytes: 4 | 8,
): { start: number; next: number } {
  if (offset + lengthBytes > view.byteLength) throw new PsdPreviewError('corrupt')
  const length =
    lengthBytes === 8 ? view.getBigUint64(offset, false) : BigInt(view.getUint32(offset, false))
  if (length > BigInt(view.byteLength)) throw new PsdPreviewError('corrupt')
  const start = offset + lengthBytes
  const next = start + Number(length)
  if (next > view.byteLength) throw new PsdPreviewError('corrupt')
  return { start, next }
}

function decodePackBitsRow(
  bytes: Uint8Array,
  start: number,
  end: number,
  row: Uint8Array,
  width: number,
): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let cursor = start
  let out = 0
  while (out < width) {
    if (cursor >= end) throw new PsdPreviewError('corrupt')
    const header = view.getInt8(cursor)
    cursor += 1
    if (header >= 0) {
      const count = header + 1
      if (cursor + count > end || out + count > width) throw new PsdPreviewError('corrupt')
      row.set(bytes.subarray(cursor, cursor + count), out)
      cursor += count
      out += count
    } else if (header !== -128) {
      const count = 1 - header
      if (cursor >= end || out + count > width) throw new PsdPreviewError('corrupt')
      row.fill(bytes[cursor] ?? 0, out, out + count)
      cursor += 1
      out += count
    }
  }
}

/** 解出 PSD 合成图 RGBA。调用方负责转 PNG；不支持的特性返回明确失败码。 */
export function decodePsdRgba(buffer: ArrayBuffer): DecodedRaster {
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  if (view.byteLength < 26 || view.getUint32(0, false) !== PSD_SIGNATURE) {
    throw new PsdPreviewError('corrupt')
  }
  const version = view.getUint16(4, false)
  const isPsb = version === 2
  if (version !== 1 && !isPsb) throw new PsdPreviewError('unsupported')

  const channels = view.getUint16(12, false)
  const height = view.getUint32(14, false)
  const width = view.getUint32(18, false)
  const depth = view.getUint16(22, false)
  const mode = view.getUint16(24, false)

  if (!width || !height) throw new PsdPreviewError('corrupt')
  if (isRasterTooLarge(width, height)) throw new PsdPreviewError('tooLarge')
  if (depth !== 8 || (mode !== PSD_COLOR_MODE_RGB && mode !== PSD_COLOR_MODE_GRAYSCALE)) {
    throw new PsdPreviewError('unsupported')
  }
  const baseChannels = mode === PSD_COLOR_MODE_RGB ? 3 : 1
  if (channels !== baseChannels && channels !== baseChannels + 1) {
    throw new PsdPreviewError('unsupported')
  }

  // 跳过颜色模式数据、图像资源、图层与蒙版信息，定位到合成图 image data。
  // PSB(版本 2)的图层与蒙版段长度是 8 字节，RLE 行字节数表每行用 4 字节，其余布局与 PSD 一致。
  let offset = 26
  offset = readSectionEnd(view, offset, 4).next
  offset = readSectionEnd(view, offset, 4).next
  offset = readSectionEnd(view, offset, isPsb ? 8 : 4).next
  if (offset + 2 > view.byteLength) throw new PsdPreviewError('corrupt')
  const compression = view.getUint16(offset, false)
  offset += 2
  if (compression !== 0 && compression !== 1) throw new PsdPreviewError('unsupported')

  const pixels = width * height
  const rgba = new Uint8ClampedArray(pixels * 4)
  const hasAlpha = channels === baseChannels + 1

  const writeRow = (channel: number, y: number, row: Uint8Array): void => {
    const base = y * width * 4
    if (mode === PSD_COLOR_MODE_RGB) {
      if (channel === 0) for (let x = 0; x < width; x += 1) rgba[base + x * 4] = row[x] ?? 0
      else if (channel === 1)
        for (let x = 0; x < width; x += 1) rgba[base + x * 4 + 1] = row[x] ?? 0
      else if (channel === 2)
        for (let x = 0; x < width; x += 1) rgba[base + x * 4 + 2] = row[x] ?? 0
      else if (channel === 3)
        for (let x = 0; x < width; x += 1) rgba[base + x * 4 + 3] = row[x] ?? 0
    } else if (channel === 0) {
      for (let x = 0; x < width; x += 1) {
        const value = row[x] ?? 0
        const p = base + x * 4
        rgba[p] = value
        rgba[p + 1] = value
        rgba[p + 2] = value
      }
    } else if (channel === 1) {
      for (let x = 0; x < width; x += 1) rgba[base + x * 4 + 3] = row[x] ?? 0
    }
  }

  if (compression === 0) {
    const needed = channels * pixels
    if (offset + needed > view.byteLength) throw new PsdPreviewError('corrupt')
    for (let channel = 0; channel < channels; channel += 1) {
      const plane = offset + channel * pixels
      for (let y = 0; y < height; y += 1) {
        const rowStart = plane + y * width
        writeRow(channel, y, bytes.subarray(rowStart, rowStart + width))
      }
    }
  } else {
    const rowCount = channels * height
    const rowBytes = isPsb ? 4 : 2
    if (offset + rowCount * rowBytes > view.byteLength) throw new PsdPreviewError('corrupt')
    let cursor = offset + rowCount * rowBytes
    const row = new Uint8Array(width)
    for (let channel = 0; channel < channels; channel += 1) {
      for (let y = 0; y < height; y += 1) {
        const countOffset = offset + (channel * height + y) * rowBytes
        const count = isPsb
          ? view.getUint32(countOffset, false)
          : view.getUint16(countOffset, false)
        const end = cursor + count
        if (end > view.byteLength) throw new PsdPreviewError('corrupt')
        decodePackBitsRow(bytes, cursor, end, row, width)
        writeRow(channel, y, row)
        cursor = end
      }
    }
  }

  // 合成图没有显式 alpha 时默认完全不透明。
  if (!hasAlpha) for (let i = 0; i < pixels; i += 1) rgba[i * 4 + 3] = 255

  return { width, height, rgba }
}

export async function psdBufferToPngBlob(buffer: ArrayBuffer): Promise<Blob> {
  const decoded = decodePsdRgba(buffer)
  try {
    return await rgbaToPngBlob(decoded.width, decoded.height, decoded.rgba)
  } catch (error) {
    throw error instanceof RasterPreviewError
      ? new PsdPreviewError(error.failure)
      : new PsdPreviewError('failed')
  }
}

export async function psdBlobToPngBlob(blob: Blob): Promise<Blob> {
  let buffer: ArrayBuffer
  try {
    buffer = await blob.arrayBuffer()
  } catch {
    throw new PsdPreviewError('failed')
  }
  return psdBufferToPngBlob(buffer)
}
