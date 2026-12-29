// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 相机 RAW 预览：不解析传感器原始数据，只扫描容器内嵌的 JPEG 预览图，挑分辨率最大的一张
 * 直接交给统一图片视口。覆盖 DNG / CR2 / CR3 / NEF / ARW / ORF / RW2 / RAF / PEF / SRW 等常见 RAW。
 * 没有可读内嵌预览的 RAW 明确返回失败码，绝不把原始字节当图片显示。
 */

import { RAW_IMAGE_EXTS } from './file-preview-kind'
import { RasterPreviewError, isRasterTooLarge } from './raster-preview'

export type RawPreviewFailure = 'tooLarge' | 'corrupt' | 'failed' | 'unsupported'

const MAX_RAW_BYTES = 256 * 1024 * 1024
const MIN_JPEG_BYTES = 512

export class RawPreviewError extends RasterPreviewError {
  constructor(failure: RawPreviewFailure) {
    super(failure)
    this.name = 'RawPreviewError'
  }
}

export function isRawExt(ext: string | undefined): boolean {
  return RAW_IMAGE_EXTS.has(ext?.replace(/^\./, '').toLowerCase() ?? '')
}

export interface JpegPreviewCandidate {
  readonly start: number
  readonly end: number
  readonly width: number
  readonly height: number
}

function isSofMarker(marker: number): boolean {
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  )
}

function parseJpegAt(bytes: Uint8Array, start: number): JpegPreviewCandidate | null {
  const len = bytes.length
  let cursor = start + 2
  let width = 0
  let height = 0
  let sawFrame = false
  while (cursor + 1 < len) {
    if (bytes[cursor] !== 0xff) return null
    while (cursor < len && bytes[cursor] === 0xff) cursor += 1
    if (cursor >= len) return null
    const marker = bytes[cursor] ?? 0
    cursor += 1
    if (marker === 0x00 || marker === 0xd8 || marker === 0xd9) return null
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (cursor + 2 > len) return null
    const segmentLength = (bytes[cursor]! << 8) | bytes[cursor + 1]!
    if (segmentLength < 2 || cursor + segmentLength > len) return null
    if (isSofMarker(marker)) {
      if (segmentLength < 7) return null
      const h = (bytes[cursor + 3]! << 8) | bytes[cursor + 4]!
      const w = (bytes[cursor + 5]! << 8) | bytes[cursor + 6]!
      if (!w || !h) return null
      if (!sawFrame) {
        width = w
        height = h
        sawFrame = true
      }
    }
    if (marker === 0xda) {
      if (!sawFrame) return null
      let p = cursor + segmentLength
      let foundNextMarker = false
      while (p + 1 < len) {
        if (bytes[p] !== 0xff) {
          p += 1
          continue
        }
        let q = p + 1
        while (q < len && bytes[q] === 0xff) q += 1
        if (q >= len) return null
        const next = bytes[q] ?? 0
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          p = q + 1
          continue
        }
        if (next === 0xd9) {
          const end = q + 1
          if (end - start < MIN_JPEG_BYTES) return null
          return { start, end, width, height }
        }
        cursor = p
        foundNextMarker = true
        break
      }
      if (!foundNextMarker) return null
      continue
    }
    cursor += segmentLength
  }
  return null
}

/** 扫描字节流中所有结构完整（带帧尺寸且正常以 EOI 收尾）的内嵌 JPEG。 */
export function findEmbeddedJpegCandidates(bytes: Uint8Array): JpegPreviewCandidate[] {
  const found: JpegPreviewCandidate[] = []
  const last = bytes.length - 4
  for (let i = 0; i < last; i += 1) {
    if (bytes[i] !== 0xff || bytes[i + 1] !== 0xd8 || bytes[i + 2] !== 0xff) continue
    const parsed = parseJpegAt(bytes, i)
    if (!parsed) continue
    found.push(parsed)
    i = parsed.end - 3
  }
  return found
}

function looksLikeRawContainer(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false
  const isTiff =
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  if (isTiff) return true
  const head = String.fromCharCode(...bytes.subarray(0, 12))
  if (head.startsWith('FUJIFILMCCD-RAW')) return true
  if (head.slice(4, 8) === 'ftyp') return true
  if (String.fromCharCode(...bytes.subarray(0, 4)) === 'FOVb') return true
  return false
}

export async function rawBlobToJpegBlob(blob: Blob): Promise<Blob> {
  if (blob.size === 0) throw new RawPreviewError('corrupt')
  if (blob.size > MAX_RAW_BYTES) throw new RawPreviewError('tooLarge')
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await blob.arrayBuffer())
  } catch {
    throw new RawPreviewError('failed')
  }
  const candidates = findEmbeddedJpegCandidates(bytes)
  let best: JpegPreviewCandidate | null = null
  let sawOversized = false
  for (const candidate of candidates) {
    if (isRasterTooLarge(candidate.width, candidate.height)) {
      sawOversized = true
      continue
    }
    if (!best) {
      best = candidate
      continue
    }
    const area = candidate.width * candidate.height
    const bestArea = best.width * best.height
    if (
      area > bestArea ||
      (area === bestArea && candidate.end - candidate.start > best.end - best.start)
    ) {
      best = candidate
    }
  }
  if (!best) {
    if (sawOversized) throw new RawPreviewError('tooLarge')
    throw new RawPreviewError(looksLikeRawContainer(bytes) ? 'unsupported' : 'corrupt')
  }
  const out = new Uint8Array(best.end - best.start)
  out.set(bytes.subarray(best.start, best.end))
  return new Blob([out.buffer], { type: 'image/jpeg' })
}
