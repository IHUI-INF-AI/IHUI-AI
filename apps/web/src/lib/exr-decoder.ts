// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { decompressDeflateBytes } from './stream-decompress'

export interface ExrChannel {
  readonly name: string
  readonly pixelType: number
  readonly xSampling: number
  readonly ySampling: number
}

export interface ExrHeader {
  readonly version: number
  readonly attrs: ReadonlyMap<string, Uint8Array>
  readonly channels: readonly ExrChannel[]
  readonly width: number
  readonly height: number
  readonly xMin: number
  readonly yMin: number
  readonly compression: number
  readonly lineOrder: number
  readonly headerEnd: number
}

export interface ExrDecodedImage {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
  readonly compressionName: string
}

const utf8 = new TextDecoder('utf-8')
const MAX_PIXELS = 16_000_000

function u16le(b: Uint8Array, o: number): number {
  return (b[o] ?? 0) | ((b[o + 1] ?? 0) << 8)
}
function u32le(b: Uint8Array, o: number): number {
  return (
    ((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0
  )
}
function i32le(b: Uint8Array, o: number): number {
  return (u32le(b, o) | 0) - 0
}
function f32le(b: Uint8Array, o: number): number {
  return new DataView(b.buffer, b.byteOffset + o, 4).getFloat32(0, true)
}
function u64le(b: Uint8Array, o: number): number {
  return Number(new DataView(b.buffer, b.byteOffset + o, 8).getBigUint64(0, true))
}
function readCString(b: Uint8Array, o: number): readonly [string, number] {
  let end = o
  while (end < b.length && b[end] !== 0) end++
  return [utf8.decode(b.subarray(o, end)), end + 1]
}

/** 解析 OpenEXR 头属性、通道表与数据窗口；失败时抛出可读错误。 */
export function parseExrHeader(bytes: Uint8Array): ExrHeader {
  if (
    bytes.length < 8 ||
    bytes[0] !== 0x76 ||
    bytes[1] !== 0x2f ||
    bytes[2] !== 0x31 ||
    bytes[3] !== 0x01
  ) {
    throw new Error('不是有效的 OpenEXR 文件')
  }
  const version = u32le(bytes, 4)
  const attrs = new Map<string, Uint8Array>()
  let pos = 8
  while (pos < bytes.length) {
    const [name, next] = readCString(bytes, pos)
    if (!name) {
      pos = next
      break
    }
    const [, afterType] = readCString(bytes, next)
    if (afterType + 4 > bytes.length) throw new Error('EXR 属性头损坏')
    const size = u32le(bytes, afterType)
    const valueStart = afterType + 4
    if (valueStart + size > bytes.length) throw new Error('EXR 属性数据被截断')
    attrs.set(name, bytes.subarray(valueStart, valueStart + size))
    pos = valueStart + size
  }
  const win = attrs.get('dataWindow')
  if (!win || win.length < 16) throw new Error('EXR 缺少 dataWindow 属性')
  const xMin = i32le(win, 0)
  const yMin = i32le(win, 4)
  const xMax = i32le(win, 8)
  const yMax = i32le(win, 12)
  const width = xMax - xMin + 1
  const height = yMax - yMin + 1
  if (width <= 0 || height <= 0) throw new Error('EXR 数据窗口尺寸无效')
  const channels: ExrChannel[] = []
  const chlist = attrs.get('channels')
  if (chlist) {
    let p = 0
    while (p < chlist.length) {
      const [name, next] = readCString(chlist, p)
      if (!name) break
      if (next + 16 > chlist.length) break
      channels.push({
        name,
        pixelType: i32le(chlist, next),
        xSampling: i32le(chlist, next + 8),
        ySampling: i32le(chlist, next + 12),
      })
      p = next + 16
    }
  }
  if (channels.length === 0) throw new Error('EXR 缺少通道表')
  const compression = attrs.get('compression')?.[0] ?? 0
  const lineOrder = attrs.get('lineOrder')?.[0] ?? 0
  return {
    version,
    attrs,
    channels,
    width,
    height,
    xMin,
    yMin,
    compression,
    lineOrder,
    headerEnd: pos,
  }
}

function halfToFloat(h: number): number {
  const sign = (h & 0x8000) !== 0
  const exponent = (h >> 10) & 0x1f
  const fraction = h & 0x3ff
  if (exponent === 0) {
    if (fraction === 0) return sign ? -0 : 0
    return (sign ? -1 : 1) * Math.pow(2, -14) * (fraction / 1024)
  }
  if (exponent === 31) return fraction === 0 ? (sign ? -Infinity : Infinity) : NaN
  return (sign ? -1 : 1) * Math.pow(2, exponent - 15) * (1 + fraction / 1024)
}

function reorderInverse(input: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size)
  const secondHalf = Math.ceil(size / 2)
  for (let i = 0; i < secondHalf; i++) {
    out[2 * i] = input[i] ?? 0
    const odd = 2 * i + 1
    if (odd < size) out[odd] = input[secondHalf + i] ?? 0
  }
  return out
}

function predictorInverse(input: Uint8Array): Uint8Array {
  const out = input.slice()
  for (let i = 1; i < out.length; i++) {
    out[i] = ((out[i] ?? 0) + (out[i - 1] ?? 0) - 128) & 0xff
  }
  return out
}

function decodeZipPixelData(compressed: Uint8Array, expectedSize: number): Promise<Uint8Array> {
  return decompressDeflateBytes(compressed, 'deflate').then((raw) => {
    if (raw.length < expectedSize) throw new Error('EXR ZIP 解压后数据长度不足')
    let data = raw.subarray(0, expectedSize)
    data = predictorInverse(data)
    return reorderInverse(data, expectedSize)
  })
}

function decodeRlePixelData(compressed: Uint8Array, expectedSize: number): Uint8Array {
  const raw = new Uint8Array(expectedSize)
  let source = 0
  let target = 0
  while (source < compressed.length && target < raw.length) {
    const control = (compressed[source++]! << 24) >> 24
    if (control < 0) {
      const count = Math.min(-control, compressed.length - source, raw.length - target)
      if (count <= 0) break
      raw.set(compressed.subarray(source, source + count), target)
      source += count
      target += count
    } else {
      if (control === 0 || source >= compressed.length) break
      const value = compressed[source++]!
      const count = Math.min(control, raw.length - target)
      raw.fill(value, target, target + count)
      target += count
    }
  }
  if (target < expectedSize) throw new Error('EXR RLE 解压后数据长度不足')
  return reorderInverse(predictorInverse(raw), expectedSize)
}

function pizUncompress(src: Uint8Array, start: number, end: number, out: Uint16Array): void {
  if (end - start < 20) throw new Error('EXR PIZ 数据过短')
  const minSymbol = u32le(src, start)
  const maxSymbol = u32le(src, start + 4)
  const bitLength = u32le(src, start + 12)
  if (minSymbol > 65536 || maxSymbol > 65536 || minSymbol > maxSymbol) {
    throw new Error('EXR PIZ 霍夫曼表范围无效')
  }
  let pos = start + 20
  let bitPos = 0
  const readTableBits = (count: number): number => {
    let value = 0
    for (let i = 0; i < count; i++) {
      if (pos >= end) throw new Error('EXR PIZ 霍夫曼表被截断')
      value = value * 2 + ((src[pos]! >> (7 - bitPos)) & 1)
      bitPos += 1
      if (bitPos === 8) {
        bitPos = 0
        pos += 1
      }
    }
    return value
  }
  const lengths = new Uint8Array(65537)
  let symbol = minSymbol
  while (symbol <= maxSymbol) {
    const length = readTableBits(6)
    if (length === 63) {
      const run = readTableBits(8) + 6
      if (symbol + run > maxSymbol + 1) throw new Error('EXR PIZ 霍夫曼零游程越界')
      symbol += run
    } else if (length >= 59) {
      const run = length - 59 + 2
      if (symbol + run > maxSymbol + 1) throw new Error('EXR PIZ 霍夫曼零游程越界')
      symbol += run
    } else {
      lengths[symbol++] = length
    }
  }
  if (bitPos !== 0) pos += 1
  const dataStart = pos
  if (dataStart + Math.ceil(bitLength / 8) > end) throw new Error('EXR PIZ 霍夫曼码流被截断')

  const counts = new Float64Array(59)
  for (let i = 0; i <= 65536; i++) {
    const length = lengths[i]!
    if (length > 58) throw new Error('EXR PIZ 霍夫曼码长非法')
    counts[length]! += 1
  }
  const starts = new Float64Array(59)
  const codeCounts = new Float64Array(59)
  let nextCode = 0
  for (let i = 58; i > 0; i--) {
    const count = counts[i]!
    const next = Math.floor((nextCode + count) / 2)
    starts[i] = nextCode
    codeCounts[i] = count
    nextCode = next
  }
  const symbolsByLength: number[][] = Array.from({ length: 59 }, () => [])
  for (let i = 0; i <= 65536; i++) {
    const length = lengths[i]!
    if (length > 0) symbolsByLength[length]!.push(i)
  }

  const total = out.length
  let outPos = 0
  let dataPos = dataStart
  let dataBit = 0
  let bitsLeft = bitLength
  let code = 0
  let codeLength = 0
  const readStreamBit = (): number => {
    if (bitsLeft <= 0 || dataPos >= end) throw new Error('EXR PIZ 霍夫曼码流提前结束')
    const bit = (src[dataPos]! >> (7 - dataBit)) & 1
    bitsLeft -= 1
    dataBit += 1
    if (dataBit === 8) {
      dataBit = 0
      dataPos += 1
    }
    return bit
  }
  while (bitsLeft > 0) {
    code = code * 2 + readStreamBit()
    codeLength += 1
    if (codeLength > 58) throw new Error('EXR PIZ 霍夫曼编码无效')
    const count = codeCounts[codeLength]!
    const begin = starts[codeLength]!
    if (count > 0 && code >= begin && code < begin + count) {
      const decoded = symbolsByLength[codeLength]![code - begin]!
      code = 0
      codeLength = 0
      if (decoded === maxSymbol) {
        let run = 0
        for (let i = 0; i < 8; i++) run = run * 2 + readStreamBit()
        if (outPos === 0 || outPos + run > total) throw new Error('EXR PIZ 游程重复越界')
        const previous = out[outPos - 1]!
        for (let i = 0; i < run; i++) out[outPos++] = previous
      } else {
        if (outPos >= total) throw new Error('EXR PIZ 解压数据超出预期长度')
        out[outPos++] = decoded
      }
    }
  }
  if (outPos !== total) throw new Error('EXR PIZ 霍夫曼解压数据长度不足')
}

function wdec14(l: number, h: number): readonly [number, number] {
  const ls = (l << 16) >> 16
  const hi = (h << 16) >> 16
  const ai = ls + (hi & 1) + (hi >> 1)
  return [((ai << 16) >> 16) & 0xffff, (((ai - hi) << 16) >> 16) & 0xffff]
}

function wdec16(l: number, h: number): readonly [number, number] {
  const m = l
  const d = h
  const bb = (m - (d >> 1)) & 0xffff
  const aa = (d + bb - 0x8000) & 0xffff
  return [aa, bb]
}

function wav2Decode(
  data: Uint16Array,
  base: number,
  nx: number,
  ox: number,
  ny: number,
  oy: number,
  maxValue: number,
): void {
  const w14 = maxValue < 1 << 14
  const dec = (l: number, h: number): readonly [number, number] =>
    w14 ? wdec14(l, h) : wdec16(l, h)
  // 与 OpenEXR ImfWav.cpp 同序：编码从细到粗，解码必须从最粗一级逐层回落；
  // 固定从 p=1、p2=2 起步只会还原最细一级，画面会退化成规则点阵。
  const n = Math.min(nx, ny)
  let p = 1
  while (p <= n) p <<= 1
  p >>= 1
  let p2 = p
  p >>= 1
  while (p >= 1) {
    const oy1 = oy * p
    const oy2 = oy * p2
    const ox1 = ox * p
    const ox2 = ox * p2
    let py = base
    const ey = base + oy * (ny - p2)
    for (; py <= ey; py += oy2) {
      let px = py
      const ex = py + ox * (nx - p2)
      for (; px <= ex; px += ox2) {
        const p01 = px + ox1
        const p10 = px + oy1
        const p11 = p10 + ox1
        const [i00, i10] = dec(data[px]!, data[p10]!)
        const [i01, i11] = dec(data[p01]!, data[p11]!)
        const [a0, a1] = dec(i00, i01)
        const [b0, b1] = dec(i10, i11)
        data[px] = a0
        data[p01] = a1
        data[p10] = b0
        data[p11] = b1
      }
      if ((nx & p) !== 0) {
        const p10 = px + oy1
        const [i00, i10] = dec(data[px]!, data[p10]!)
        data[px] = i00
        data[p10] = i10
      }
    }
    if ((ny & p) !== 0) {
      let px = py
      const ex = py + ox * (nx - p2)
      for (; px <= ex; px += ox2) {
        const p01 = px + ox1
        const [i00, i01] = dec(data[px]!, data[p01]!)
        data[px] = i00
        data[p01] = i01
      }
    }
    p2 = p
    p >>= 1
  }
}

function decodePizChunk(stored: Uint8Array, header: ExrHeader, rows: number): Uint16Array {
  if (stored.length < 4) throw new Error('EXR PIZ 数据过短')
  const minNonZero = u16le(stored, 0)
  const maxNonZero = u16le(stored, 2)
  if (maxNonZero >= 8192) throw new Error('EXR PIZ 位图范围无效')
  const bitmap = new Uint8Array(8192)
  let pos = 4
  if (minNonZero <= maxNonZero) {
    const bytesToRead = maxNonZero - minNonZero + 1
    if (pos + bytesToRead > stored.length) throw new Error('EXR PIZ 位图被截断')
    bitmap.set(stored.subarray(pos, pos + bytesToRead), minNonZero)
    pos += bytesToRead
  }
  const lut = new Uint16Array(65536)
  let lutSize = 0
  for (let i = 0; i < 65536; i++) {
    if (i === 0 || (bitmap[i >> 3]! & (1 << (i & 7))) !== 0) lut[lutSize++] = i
  }
  const maxValue = lutSize - 1
  if (pos + 4 > stored.length) throw new Error('EXR PIZ 缺少霍夫曼长度')
  const hufLength = i32le(stored, pos)
  pos += 4
  if (hufLength < 0 || pos + hufLength > stored.length) throw new Error('EXR PIZ 霍夫曼长度无效')
  const wordsOf = (channel: ExrChannel): number => (channel.pixelType === 1 ? 1 : 2)
  const totalWords = header.channels.reduce(
    (sum, channel) => sum + header.width * rows * wordsOf(channel),
    0,
  )
  const words = new Uint16Array(totalWords)
  pizUncompress(stored, pos, pos + hufLength, words)
  let offset = 0
  for (const channel of header.channels) {
    const size = wordsOf(channel)
    const channelWords = header.width * rows * size
    for (let j = 0; j < size; j++) {
      wav2Decode(words, offset + j, header.width, size, rows, header.width * size, maxValue)
    }
    offset += channelWords
  }
  for (let i = 0; i < words.length; i++) words[i] = lut[words[i]!]!
  return words
}

function pizWordsToScanlines(words: Uint16Array, header: ExrHeader, rows: number): Uint8Array {
  const rowBytes = header.channels.reduce(
    (sum, channel) => sum + header.width * (channel.pixelType === 1 ? 2 : 4),
    0,
  )
  const out = new Uint8Array(rows * rowBytes)
  const channelOffsets: number[] = []
  let wordOffset = 0
  for (const channel of header.channels) {
    channelOffsets.push(wordOffset)
    wordOffset += header.width * rows * (channel.pixelType === 1 ? 1 : 2)
  }
  let target = 0
  for (let row = 0; row < rows; row++) {
    for (let ci = 0; ci < header.channels.length; ci++) {
      const channel = header.channels[ci]!
      const size = channel.pixelType === 1 ? 1 : 2
      const count = header.width * size
      const start = channelOffsets[ci]! + row * count
      for (let i = 0; i < count; i++) {
        const value = words[start + i]!
        out[target++] = value & 0xff
        out[target++] = value >> 8
      }
    }
  }
  return out
}

async function decodePxr24Chunk(
  stored: Uint8Array,
  header: ExrHeader,
  rows: number,
): Promise<Uint8Array> {
  const raw = await decompressDeflateBytes(stored, 'deflate')
  const rowBytes = header.channels.reduce(
    (sum, channel) => sum + header.width * (channel.pixelType === 1 ? 2 : 4),
    0,
  )
  const out = new Uint8Array(rows * rowBytes)
  let source = 0
  let target = 0
  for (let row = 0; row < rows; row++) {
    for (const channel of header.channels) {
      const n = header.width
      if (channel.pixelType === 1) {
        if (source + 2 * n > raw.length) throw new Error('EXR PXR24 解压数据长度不足')
        let pixel = 0
        for (let j = 0; j < n; j++) {
          const diff = (raw[source + j]! << 8) | raw[source + n + j]!
          pixel = (pixel + diff) & 0xffff
          out[target++] = pixel & 0xff
          out[target++] = pixel >> 8
        }
        source += 2 * n
      } else if (channel.pixelType === 0) {
        if (source + 4 * n > raw.length) throw new Error('EXR PXR24 解压数据长度不足')
        let pixel = 0
        for (let j = 0; j < n; j++) {
          const diff =
            ((raw[source + j]! << 24) |
              (raw[source + n + j]! << 16) |
              (raw[source + 2 * n + j]! << 8) |
              raw[source + 3 * n + j]!) >>>
            0
          pixel = (pixel + diff) >>> 0
          out[target++] = pixel & 0xff
          out[target++] = (pixel >>> 8) & 0xff
          out[target++] = (pixel >>> 16) & 0xff
          out[target++] = (pixel >>> 24) & 0xff
        }
        source += 4 * n
      } else {
        if (source + 3 * n > raw.length) throw new Error('EXR PXR24 解压数据长度不足')
        let pixel = 0
        for (let j = 0; j < n; j++) {
          const diff =
            ((raw[source + j]! << 24) |
              (raw[source + n + j]! << 16) |
              (raw[source + 2 * n + j]! << 8)) >>>
            0
          pixel = (pixel + diff) >>> 0
          out[target++] = pixel & 0xff
          out[target++] = (pixel >>> 8) & 0xff
          out[target++] = (pixel >>> 16) & 0xff
          out[target++] = (pixel >>> 24) & 0xff
        }
        source += 3 * n
      }
    }
  }
  return out
}

function findChannel(
  channels: readonly ExrChannel[],
  names: readonly string[],
): ExrChannel | undefined {
  for (const name of names) {
    const hit = channels.find((channel) => channel.name === name)
    if (hit) return hit
  }
  return undefined
}

function toneMapChannel(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  const mapped = value / (1 + value)
  const srgb = mapped <= 0.0031308 ? 12.92 * mapped : 1.055 * Math.pow(mapped, 1 / 2.4) - 0.055
  return Math.max(0, Math.min(255, Math.round(srgb * 255)))
}

function channelValue(raw: Uint8Array, offset: number, pixelType: number): number {
  if (pixelType === 0) return u32le(raw, offset) / 0xffffffff
  if (pixelType === 1) return halfToFloat(u16le(raw, offset))
  return f32le(raw, offset)
}

/**
 * 解码 OpenEXR 扫描线像素（支持 NO_COMPRESSION / RLE / ZIPS / ZIP）。
 * PIZ、PXR24、B44、DWAA/DWAB 返回 null，由上层保留元数据预览。
 */
export async function decodeExrRgba(
  bytes: Uint8Array,
  header: ExrHeader,
): Promise<ExrDecodedImage | null> {
  if (header.compression < 0 || header.compression > 5) {
    return null
  }
  if (header.width * header.height > MAX_PIXELS) {
    throw new Error(`图像像素数超过安全上限（${MAX_PIXELS / 1_000_000} 百万像素）`)
  }
  if (header.channels.some((channel) => channel.xSampling !== 1 || channel.ySampling !== 1)) {
    return null
  }
  const linesPerChunk =
    header.compression === 4 ? 32 : header.compression === 3 || header.compression === 5 ? 16 : 1
  const chunkCount = Math.ceil(header.height / linesPerChunk)
  const tableEnd = header.headerEnd + chunkCount * 8
  if (tableEnd > bytes.length) throw new Error('EXR 扫描线偏移表被截断')
  const r = findChannel(header.channels, ['R'])
  const g = findChannel(header.channels, ['G'])
  const b = findChannel(header.channels, ['B'])
  const alpha = findChannel(header.channels, ['A'])
  const hasColor = Boolean(r && g && b)
  const gray = hasColor
    ? undefined
    : (findChannel(header.channels, ['Y', 'y']) ?? r ?? header.channels[0])
  const needed = new Set<string>()
  if (hasColor) {
    for (const channel of [r, g, b, alpha]) if (channel) needed.add(channel.name)
  } else {
    if (gray) needed.add(gray.name)
    if (alpha) needed.add(alpha.name)
  }
  const pixelSizeOf = (pixelType: number): number => (pixelType === 1 ? 2 : 4)
  const rowBytes = header.channels.reduce(
    (sum, channel) => sum + header.width * pixelSizeOf(channel.pixelType),
    0,
  )
  const pixels = new Uint8ClampedArray(header.width * header.height * 4)
  let decodedChunks = 0
  for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex++) {
    const chunkOffset = u64le(bytes, header.headerEnd + chunkIndex * 8)
    if (chunkOffset + 8 > bytes.length) continue
    const y = i32le(bytes, chunkOffset)
    const dataSize = i32le(bytes, chunkOffset + 4)
    const dataStart = chunkOffset + 8
    if (dataSize < 0 || dataStart + dataSize > bytes.length) continue
    const line = y - header.yMin
    if (line < 0 || line >= header.height) continue
    const rows = Math.min(linesPerChunk, header.height - line)
    const expectedSize = rows * rowBytes
    const stored = bytes.subarray(dataStart, dataStart + dataSize)
    let raw: Uint8Array
    if (header.compression === 0 || dataSize >= expectedSize) {
      if (dataSize < expectedSize) continue
      raw = stored.subarray(0, expectedSize)
    } else if (header.compression === 1) {
      raw = decodeRlePixelData(stored, expectedSize)
    } else if (header.compression === 4) {
      raw = pizWordsToScanlines(decodePizChunk(stored, header, rows), header, rows)
    } else if (header.compression === 5) {
      raw = await decodePxr24Chunk(stored, header, rows)
    } else {
      raw = await decodeZipPixelData(stored, expectedSize)
    }
    let offset = 0
    for (let row = 0; row < rows; row++) {
      const values = new Map<string, Float32Array>()
      for (const channel of header.channels) {
        const sampleSize = pixelSizeOf(channel.pixelType)
        const channelBytes = header.width * sampleSize
        if (needed.has(channel.name)) {
          const samples = new Float32Array(header.width)
          for (let x = 0; x < header.width; x++) {
            samples[x] = channelValue(raw, offset + x * sampleSize, channel.pixelType)
          }
          values.set(channel.name, samples)
        }
        offset += channelBytes
      }
      const targetRow = line + row
      let out = targetRow * header.width * 4
      for (let x = 0; x < header.width; x++) {
        let red: number
        let green: number
        let blue: number
        if (hasColor && r && g && b) {
          red = values.get(r.name)?.[x] ?? 0
          green = values.get(g.name)?.[x] ?? 0
          blue = values.get(b.name)?.[x] ?? 0
        } else {
          red = green = blue = gray ? (values.get(gray.name)?.[x] ?? 0) : 0
        }
        const a = alpha ? Math.max(0, Math.min(1, values.get(alpha.name)?.[x] ?? 1)) : 1
        pixels[out++] = toneMapChannel(red)
        pixels[out++] = toneMapChannel(green)
        pixels[out++] = toneMapChannel(blue)
        pixels[out++] = Math.round(a * 255)
      }
    }
    decodedChunks += 1
  }
  if (decodedChunks === 0) throw new Error('EXR 没有可解码的扫描线数据')
  return {
    width: header.width,
    height: header.height,
    pixels,
    compressionName:
      ['无压缩', 'RLE', 'ZIPS (1 行)', 'ZIP (16 行)', 'PIZ (32 行)', 'PXR24 (16 行)'][
        header.compression
      ] ?? `#${header.compression}`,
  }
}
