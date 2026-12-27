// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 浏览器 `<img>` 不能原生解码的小众/历史位图（HDR、PCX、PNM/PPM/PGM/PBM/PAM、QOI、WBMP）。
 *
 * 与 TIFF/PSD/HEIC/TGA/DDS 共用 `raster-preview.ts` 的失败码与 RGBA→PNG 落画布；
 * 扩展名判据唯一源仍是 `file-preview-kind.ts`，这里只负责格式解码，不另建支持表。
 * 全部在内存中解码首幅图，不写盘。
 */

import { ADDITIONAL_IMAGE_EXTS } from './file-preview-kind'
import {
  RasterPreviewError,
  isRasterTooLarge,
  rasterFailureOf,
  rgbaToPngBlob,
  type DecodedRaster,
  type RasterPreviewFailure,
} from './raster-preview'

export { rasterFailureOf }

export function isLegacyRasterExt(ext: string | undefined): boolean {
  return ADDITIONAL_IMAGE_EXTS.has(ext?.replace(/^\./, '').toLowerCase() ?? '')
}

function fail(failure: RasterPreviewFailure): never {
  throw new RasterPreviewError(failure)
}

function allocateRgba(width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  if (isRasterTooLarge(width, height)) fail('tooLarge')
  return new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
}

function setPixel(
  rgba: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  const offset = (y * width + x) * 4
  rgba[offset] = r
  rgba[offset + 1] = g
  rgba[offset + 2] = b
  rgba[offset + 3] = a
}

/** 统一入口：取字节 → 按扩展名解码 → 转 PNG Blob 交给统一图片视口。 */
export async function legacyImageBlobToPngBlob(blob: Blob, ext: string | undefined): Promise<Blob> {
  const decoded = decodeLegacyImageRgba(await blob.arrayBuffer(), ext)
  return rgbaToPngBlob(decoded.width, decoded.height, decoded.rgba)
}

export function decodeLegacyImageRgba(buffer: ArrayBuffer, ext: string | undefined): DecodedRaster {
  if (buffer.byteLength === 0) fail('corrupt')
  const bytes = new Uint8Array(buffer)
  const normalized = ext?.replace(/^\./, '').toLowerCase() ?? ''
  if (normalized === 'hdr') return decodeHdr(bytes)
  if (normalized === 'pcx') return decodePcx(bytes)
  if (
    normalized === 'ppm' ||
    normalized === 'pgm' ||
    normalized === 'pbm' ||
    normalized === 'pnm' ||
    normalized === 'pam'
  ) {
    return decodePnm(bytes)
  }
  if (normalized === 'qoi') return decodeQoi(bytes)
  if (normalized === 'wbmp') return decodeWbmp(bytes)
  fail('unsupported')
}

// ───────────────────────────── HDR / Radiance RGBE ─────────────────────────────

function decodeHdr(bytes: Uint8Array): DecodedRaster {
  const headerLimit = Math.min(bytes.length, 8192)
  let pos = 0
  let firstLine = true
  let sawBlank = false
  let resolution = ''
  while (pos < headerLimit) {
    let end = pos
    while (end < headerLimit && bytes[end] !== 0x0a) end++
    if (end >= headerLimit) fail('corrupt')
    const line = new TextDecoder('latin1').decode(bytes.subarray(pos, end)).replace(/\r$/, '')
    pos = end + 1
    if (firstLine) {
      if (!line.startsWith('#?')) fail('corrupt')
      firstLine = false
      continue
    }
    if (!sawBlank) {
      if (line.length === 0) sawBlank = true
      continue
    }
    resolution = line
    break
  }
  if (!resolution) fail('corrupt')
  const match = /^([+-][XY])\s+(\d+)\s+([+-][XY])\s+(\d+)$/.exec(resolution.trim())
  if (!match) fail('corrupt')
  const axis1 = match[1] ?? ''
  const axis2 = match[3] ?? ''
  if (axis1.endsWith('Y') && axis2.endsWith('X')) {
    const height = Number.parseInt(match[2] ?? '', 10)
    const width = Number.parseInt(match[4] ?? '', 10)
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      fail('corrupt')
    }
    const rgba = allocateRgba(width, height)
    const flipY = axis1.startsWith('+')
    const flipX = axis2.startsWith('-')
    let cursor = pos
    const readScanline = (y: number): void => {
      const line = new Uint8Array(width * 4)
      if (cursor + 4 > bytes.length) fail('corrupt')
      const newRle =
        width >= 8 &&
        width <= 32767 &&
        bytes[cursor] === 2 &&
        bytes[cursor + 1] === 2 &&
        ((bytes[cursor + 2] ?? 0) & 0x80) === 0 &&
        ((bytes[cursor + 2] ?? 0) << 8) + (bytes[cursor + 3] ?? 0) === width
      if (newRle) {
        cursor += 4
        for (let channel = 0; channel < 4; channel++) {
          let x = 0
          while (x < width) {
            if (cursor >= bytes.length) fail('corrupt')
            const code = bytes[cursor] ?? 0
            cursor += 1
            if (code > 128) {
              const count = code - 128
              if (cursor >= bytes.length) fail('corrupt')
              const value = bytes[cursor] ?? 0
              cursor += 1
              if (count <= 0 || x + count > width) fail('corrupt')
              for (let i = 0; i < count; i++) line[(x + i) * 4 + channel] = value
              x += count
            } else {
              const count = code
              if (count <= 0 || x + count > width || cursor + count > bytes.length) fail('corrupt')
              for (let i = 0; i < count; i++) line[(x + i) * 4 + channel] = bytes[cursor + i] ?? 0
              cursor += count
              x += count
            }
          }
        }
      } else {
        const needed = width * 4
        if (cursor + needed > bytes.length) fail('corrupt')
        line.set(bytes.subarray(cursor, cursor + needed))
        cursor += needed
      }
      const targetY = flipY ? height - 1 - y : y
      for (let x = 0; x < width; x++) {
        const targetX = flipX ? width - 1 - x : x
        const source = x * 4
        const exponent = line[source + 3] ?? 0
        if (exponent === 0) {
          setPixel(rgba, width, targetX, targetY, 0, 0, 0, 255)
          continue
        }
        const scale = 2 ** (exponent - 136)
        const tone = (mantissa: number): number => {
          const linear = Math.min(1, Math.max(0, mantissa * scale))
          return Math.round(255 * Math.pow(linear, 1 / 2.2))
        }
        setPixel(
          rgba,
          width,
          targetX,
          targetY,
          tone(line[source] ?? 0),
          tone(line[source + 1] ?? 0),
          tone(line[source + 2] ?? 0),
          255,
        )
      }
    }
    for (let y = 0; y < height; y++) readScanline(y)
    return { width, height, rgba }
  }
  fail('unsupported')
}

// ───────────────────────────── PCX ─────────────────────────────

function decodePcx(bytes: Uint8Array): DecodedRaster {
  if (bytes.length < 128 || bytes[0] !== 0x0a) fail('corrupt')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const encoding = bytes[2] ?? 0
  if (encoding !== 1) fail('unsupported')
  const bitsPerPixel = bytes[3] ?? 0
  const xMin = view.getUint16(4, true)
  const yMin = view.getUint16(6, true)
  const xMax = view.getUint16(8, true)
  const yMax = view.getUint16(10, true)
  const width = xMax - xMin + 1
  const height = yMax - yMin + 1
  if (width <= 0 || height <= 0) fail('corrupt')
  const planes = bytes[65] ?? 0
  const bytesPerLine = view.getUint16(66, true)
  if (planes < 1 || planes > 4 || bytesPerLine < 1) fail('corrupt')
  if (![1, 2, 4, 8].includes(bitsPerPixel)) fail('unsupported')
  const neededPerPlane = Math.ceil((width * bitsPerPixel) / 8)
  if (bytesPerLine < neededPerPlane) fail('corrupt')
  if (isRasterTooLarge(width, height)) fail('tooLarge')
  const rowBytes = bytesPerLine * planes
  const totalBytes = rowBytes * height
  if (totalBytes > 512 * 1024 * 1024) fail('tooLarge')
  const decoded = new Uint8Array(totalBytes)
  let source = 128
  let out = 0
  while (out < totalBytes) {
    if (source >= bytes.length) fail('corrupt')
    const value = bytes[source] ?? 0
    source += 1
    if ((value & 0xc0) === 0xc0) {
      const count = value & 0x3f
      if (count === 0 || source >= bytes.length) fail('corrupt')
      const runValue = bytes[source] ?? 0
      source += 1
      if (out + count > totalBytes) fail('corrupt')
      decoded.fill(runValue, out, out + count)
      out += count
    } else {
      decoded[out] = value
      out += 1
    }
  }

  const palette16 = new Uint8Array(48)
  palette16.set(bytes.subarray(16, 64))
  const hasHeaderPalette = palette16.some((v) => v !== 0)
  const hasVgaPalette = bytes.length >= 769 && bytes[bytes.length - 769] === 0x0c
  const vgaPalette = hasVgaPalette ? bytes.subarray(bytes.length - 768) : null
  const lookup = (index: number): readonly [number, number, number] => {
    if (vgaPalette && index < 256) {
      return [
        vgaPalette[index * 3] ?? 0,
        vgaPalette[index * 3 + 1] ?? 0,
        vgaPalette[index * 3 + 2] ?? 0,
      ]
    }
    const normalized = index & 0x0f
    if (hasHeaderPalette) {
      return [
        palette16[normalized * 3] ?? 0,
        palette16[normalized * 3 + 1] ?? 0,
        palette16[normalized * 3 + 2] ?? 0,
      ]
    }
    const gray = normalized * 17
    return [gray, gray, gray]
  }

  const rgba = allocateRgba(width, height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowBytes
    const plane = (index: number): Uint8Array =>
      decoded.subarray(rowStart + index * bytesPerLine, rowStart + (index + 1) * bytesPerLine)
    if (bitsPerPixel === 8 && planes >= 3) {
      const rPlane = plane(0)
      const gPlane = plane(1)
      const bPlane = plane(2)
      const aPlane = planes === 4 ? plane(3) : null
      for (let x = 0; x < width; x++) {
        setPixel(
          rgba,
          width,
          x,
          y,
          rPlane[x] ?? 0,
          gPlane[x] ?? 0,
          bPlane[x] ?? 0,
          aPlane ? (aPlane[x] ?? 255) : 255,
        )
      }
    } else if (bitsPerPixel === 8 && planes === 1) {
      const indexPlane = plane(0)
      for (let x = 0; x < width; x++) {
        const [r, g, b] = lookup(indexPlane[x] ?? 0)
        setPixel(rgba, width, x, y, r, g, b)
      }
    } else if (bitsPerPixel === 1 && planes === 1) {
      const indexPlane = plane(0)
      for (let x = 0; x < width; x++) {
        const bit = ((indexPlane[x >> 3] ?? 0) >> (7 - (x & 7))) & 1
        const [r, g, b] = lookup(bit)
        setPixel(rgba, width, x, y, r, g, b)
      }
    } else if (bitsPerPixel === 1 && planes === 4) {
      const p0 = plane(0)
      const p1 = plane(1)
      const p2 = plane(2)
      const p3 = plane(3)
      for (let x = 0; x < width; x++) {
        const shift = 7 - (x & 7)
        const byteIndex = x >> 3
        const index =
          (((p0[byteIndex] ?? 0) >> shift) & 1) |
          ((((p1[byteIndex] ?? 0) >> shift) & 1) << 1) |
          ((((p2[byteIndex] ?? 0) >> shift) & 1) << 2) |
          ((((p3[byteIndex] ?? 0) >> shift) & 1) << 3)
        const [r, g, b] = lookup(index)
        setPixel(rgba, width, x, y, r, g, b)
      }
    } else if (bitsPerPixel === 4 && planes === 1) {
      const indexPlane = plane(0)
      for (let x = 0; x < width; x++) {
        const value = indexPlane[x >> 1] ?? 0
        const index = (x & 1) === 0 ? value >> 4 : value & 0x0f
        const [r, g, b] = lookup(index)
        setPixel(rgba, width, x, y, r, g, b)
      }
    } else {
      fail('unsupported')
    }
  }
  return { width, height, rgba }
}

// ───────────────────────────── PNM / PBM / PGM / PPM / PAM ─────────────────────────────

interface TokenReader {
  pos: number
}

function isPnmWhitespace(byte: number): boolean {
  return (
    byte === 0x20 ||
    byte === 0x09 ||
    byte === 0x0a ||
    byte === 0x0d ||
    byte === 0x0b ||
    byte === 0x0c
  )
}

function readPnmToken(bytes: Uint8Array, reader: TokenReader): string {
  while (reader.pos < bytes.length) {
    const byte = bytes[reader.pos] ?? 0
    if (isPnmWhitespace(byte)) {
      reader.pos += 1
      continue
    }
    if (byte === 0x23) {
      while (reader.pos < bytes.length && bytes[reader.pos] !== 0x0a) reader.pos += 1
      continue
    }
    break
  }
  if (reader.pos >= bytes.length) fail('corrupt')
  const start = reader.pos
  while (reader.pos < bytes.length) {
    const byte = bytes[reader.pos] ?? 0
    if (isPnmWhitespace(byte) || byte === 0x23) break
    reader.pos += 1
  }
  if (reader.pos === start) fail('corrupt')
  return new TextDecoder('ascii').decode(bytes.subarray(start, reader.pos))
}

function skipBinarySeparator(bytes: Uint8Array, reader: TokenReader): void {
  if (reader.pos >= bytes.length || !isPnmWhitespace(bytes[reader.pos] ?? 0)) fail('corrupt')
  if (bytes[reader.pos] === 0x0d && bytes[reader.pos + 1] === 0x0a) reader.pos += 2
  else reader.pos += 1
}

function parsePnmDimension(token: string): number {
  const value = Number.parseInt(token, 10)
  if (!Number.isFinite(value) || value <= 0) fail('corrupt')
  return value
}

function decodePnm(bytes: Uint8Array): DecodedRaster {
  const reader: TokenReader = { pos: 0 }
  const magic = readPnmToken(bytes, reader)
  if (magic === 'P7') return decodePam(bytes, reader)
  const formats: Record<string, 'pbm' | 'pgm' | 'ppm'> = {
    P1: 'pbm',
    P2: 'pgm',
    P3: 'ppm',
    P4: 'pbm',
    P5: 'pgm',
    P6: 'ppm',
  }
  const family = formats[magic]
  if (!family) fail('corrupt')
  const width = parsePnmDimension(readPnmToken(bytes, reader))
  const height = parsePnmDimension(readPnmToken(bytes, reader))
  const maxval = family === 'pbm' ? 1 : parsePnmDimension(readPnmToken(bytes, reader))
  if (maxval > 65535) fail('corrupt')
  const ascii = magic === 'P1' || magic === 'P2' || magic === 'P3'
  const depth = family === 'ppm' ? 3 : 1
  const rgba = allocateRgba(width, height)
  const scale = (sample: number): number => Math.round((sample * 255) / maxval)

  if (ascii) {
    if (family === 'pbm') {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const token = readPnmToken(bytes, reader)
          if (token !== '0' && token !== '1') fail('corrupt')
          const value = token === '1' ? 0 : 255
          setPixel(rgba, width, x, y, value, value, value)
        }
      }
      return { width, height, rgba }
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const values: number[] = []
        for (let c = 0; c < depth; c++) {
          const value = Number.parseInt(readPnmToken(bytes, reader), 10)
          if (!Number.isFinite(value) || value < 0 || value > maxval) fail('corrupt')
          values.push(scale(value))
        }
        setPixel(
          rgba,
          width,
          x,
          y,
          values[0] ?? 0,
          depth === 3 ? (values[1] ?? 0) : (values[0] ?? 0),
          depth === 3 ? (values[2] ?? 0) : (values[0] ?? 0),
        )
      }
    }
    return { width, height, rgba }
  }

  skipBinarySeparator(bytes, reader)
  const remaining = bytes.length - reader.pos
  if (family === 'pbm') {
    const rowBytes = Math.ceil(width / 8)
    if (remaining < rowBytes * height) fail('corrupt')
    for (let y = 0; y < height; y++) {
      const rowStart = reader.pos + y * rowBytes
      for (let x = 0; x < width; x++) {
        const bit = ((bytes[rowStart + (x >> 3)] ?? 0) >> (7 - (x & 7))) & 1
        const value = bit === 1 ? 0 : 255
        setPixel(rgba, width, x, y, value, value, value)
      }
    }
    return { width, height, rgba }
  }
  const bytesPerSample = maxval < 256 ? 1 : 2
  const needed = width * height * depth * bytesPerSample
  if (remaining < needed) fail('corrupt')
  let cursor = reader.pos
  const readSample = (): number => {
    if (bytesPerSample === 1) {
      const value = bytes[cursor] ?? 0
      cursor += 1
      return value
    }
    const value = ((bytes[cursor] ?? 0) << 8) | (bytes[cursor + 1] ?? 0)
    cursor += 2
    return value
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (depth === 3) {
        const r = scale(readSample())
        const g = scale(readSample())
        const b = scale(readSample())
        setPixel(rgba, width, x, y, r, g, b)
      } else {
        const gray = scale(readSample())
        setPixel(rgba, width, x, y, gray, gray, gray)
      }
    }
  }
  return { width, height, rgba }
}

function decodePam(bytes: Uint8Array, reader: TokenReader): DecodedRaster {
  // PAM 头在魔数 P7 后逐行给出,ENDHDR 后紧接二进制样本。
  let cursor = reader.pos
  if (bytes[cursor] === 0x0d) cursor += 1
  if (bytes[cursor] !== 0x0a) fail('corrupt')
  cursor += 1
  let width = 0
  let height = 0
  let depth = 0
  let maxval = 0
  let ended = false
  while (cursor < bytes.length && !ended) {
    let end = cursor
    while (end < bytes.length && bytes[end] !== 0x0a) end += 1
    if (end >= bytes.length) fail('corrupt')
    const line = new TextDecoder('ascii').decode(bytes.subarray(cursor, end)).replace(/\r$/, '')
    cursor = end + 1
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const [key, ...rest] = trimmed.split(/\s+/)
    const value = rest.join(' ')
    if (key === 'ENDHDR') {
      ended = true
    } else if (key === 'WIDTH') {
      width = parsePnmDimension(value)
    } else if (key === 'HEIGHT') {
      height = parsePnmDimension(value)
    } else if (key === 'DEPTH') {
      depth = parsePnmDimension(value)
    } else if (key === 'MAXVAL') {
      maxval = parsePnmDimension(value)
    }
  }
  if (!ended || depth < 1 || depth > 4 || maxval > 65535) fail('corrupt')
  const rgba = allocateRgba(width, height)
  const bytesPerSample = maxval < 256 ? 1 : 2
  const needed = width * height * depth * bytesPerSample
  if (bytes.length - cursor < needed) fail('corrupt')
  const readSample = (): number => {
    if (bytesPerSample === 1) {
      const value = bytes[cursor] ?? 0
      cursor += 1
      return Math.round((value * 255) / maxval)
    }
    const value = ((bytes[cursor] ?? 0) << 8) | (bytes[cursor + 1] ?? 0)
    cursor += 2
    return Math.round((value * 255) / maxval)
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (depth === 1) {
        const gray = readSample()
        setPixel(rgba, width, x, y, gray, gray, gray)
      } else if (depth === 2) {
        const gray = readSample()
        const alpha = readSample()
        setPixel(rgba, width, x, y, gray, gray, gray, alpha)
      } else if (depth === 3) {
        const r = readSample()
        const g = readSample()
        const b = readSample()
        setPixel(rgba, width, x, y, r, g, b)
      } else {
        const r = readSample()
        const g = readSample()
        const b = readSample()
        const a = readSample()
        setPixel(rgba, width, x, y, r, g, b, a)
      }
    }
  }
  return { width, height, rgba }
}

// ───────────────────────────── QOI ─────────────────────────────

function decodeQoi(bytes: Uint8Array): DecodedRaster {
  if (bytes.length < 22) fail('corrupt')
  if (bytes[0] !== 0x71 || bytes[1] !== 0x6f || bytes[2] !== 0x69 || bytes[3] !== 0x66) {
    fail('corrupt')
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const width = view.getUint32(4, false)
  const height = view.getUint32(8, false)
  const channels = bytes[12] ?? 0
  if (channels !== 3 && channels !== 4) fail('corrupt')
  const rgba = allocateRgba(width, height)
  const index = new Uint8Array(64 * 4)
  let r = 0
  let g = 0
  let b = 0
  let a = 255
  let cursor = 14
  let pixel = 0
  const totalPixels = width * height
  const hash = (): number => (r * 3 + g * 5 + b * 7 + a * 11) % 64
  const writePixel = (): void => {
    rgba[pixel * 4] = r
    rgba[pixel * 4 + 1] = g
    rgba[pixel * 4 + 2] = b
    rgba[pixel * 4 + 3] = a
    pixel += 1
  }
  while (pixel < totalPixels) {
    if (cursor >= bytes.length) fail('corrupt')
    const op = bytes[cursor] ?? 0
    cursor += 1
    if (op === 0xfe) {
      if (cursor + 3 > bytes.length) fail('corrupt')
      r = bytes[cursor] ?? 0
      g = bytes[cursor + 1] ?? 0
      b = bytes[cursor + 2] ?? 0
      cursor += 3
      index.set([r, g, b, a], hash() * 4)
    } else if (op === 0xff) {
      if (cursor + 4 > bytes.length) fail('corrupt')
      r = bytes[cursor] ?? 0
      g = bytes[cursor + 1] ?? 0
      b = bytes[cursor + 2] ?? 0
      a = bytes[cursor + 3] ?? 255
      cursor += 4
      index.set([r, g, b, a], hash() * 4)
    } else if ((op & 0xc0) === 0x00) {
      const slot = (op & 0x3f) * 4
      r = index[slot] ?? 0
      g = index[slot + 1] ?? 0
      b = index[slot + 2] ?? 0
      a = index[slot + 3] ?? 255
    } else if ((op & 0xc0) === 0x40) {
      r = (r + ((op >> 4) & 0x03) - 2) & 0xff
      g = (g + ((op >> 2) & 0x03) - 2) & 0xff
      b = (b + (op & 0x03) - 2) & 0xff
      index.set([r, g, b, a], hash() * 4)
    } else if ((op & 0xc0) === 0x80) {
      if (cursor >= bytes.length) fail('corrupt')
      const next = bytes[cursor] ?? 0
      cursor += 1
      const dg = (op & 0x3f) - 32
      r = (r + dg + ((next >> 4) & 0x0f) - 8) & 0xff
      g = (g + dg) & 0xff
      b = (b + dg + (next & 0x0f) - 8) & 0xff
      index.set([r, g, b, a], hash() * 4)
    } else {
      const run = (op & 0x3f) + 1
      if (pixel + run > totalPixels) fail('corrupt')
      for (let i = 0; i < run; i++) writePixel()
      continue
    }
    if (pixel >= totalPixels) fail('corrupt')
    writePixel()
  }
  return { width, height, rgba }
}

// ───────────────────────────── WBMP ─────────────────────────────

function readUintVar(bytes: Uint8Array, start: number): readonly [number, number] {
  let value = 0
  let cursor = start
  for (let i = 0; i < 6; i++) {
    if (cursor >= bytes.length) fail('corrupt')
    const byte = bytes[cursor] ?? 0
    cursor += 1
    value = value * 128 + (byte & 0x7f)
    if ((byte & 0x80) === 0) return [value, cursor]
  }
  fail('corrupt')
}

function decodeWbmp(bytes: Uint8Array): DecodedRaster {
  if (bytes.length < 4) fail('corrupt')
  if (bytes[0] !== 0 || bytes[1] !== 0) fail('corrupt')
  const [width, afterWidth] = readUintVar(bytes, 2)
  const [height, dataStart] = readUintVar(bytes, afterWidth)
  if (width <= 0 || height <= 0) fail('corrupt')
  const rgba = allocateRgba(width, height)
  const rowBytes = Math.ceil(width / 8)
  if (bytes.length - dataStart < rowBytes * height) fail('corrupt')
  for (let y = 0; y < height; y++) {
    const rowStart = dataStart + y * rowBytes
    for (let x = 0; x < width; x++) {
      const bit = ((bytes[rowStart + (x >> 3)] ?? 0) >> (7 - (x & 7))) & 1
      const value = bit === 1 ? 0 : 255
      setPixel(rgba, width, x, y, value, value, value)
    }
  }
  return { width, height, rgba }
}
