// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { decompressDeflateBytes, decompressZstdBytes } from './stream-decompress'
import { canUseOpenJphCodec, loadOpenJphCodec } from './openjph-loader'

export interface ExrChannel {
  readonly name: string
  readonly pixelType: number
  readonly pLinear: boolean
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
        pLinear: (chlist[next + 4] ?? 0) !== 0,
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

interface HufReader {
  readonly maxSymbol: number
  readSymbol(): number | null
  readBits(count: number): number
  bitsLeft(): number
}

/** OpenEXR ImfHuf 码表与码流读取器；PIZ 与 DWA 共用同一实现。 */
function createHufReader(src: Uint8Array, start: number, end: number): HufReader {
  if (end - start < 20) throw new Error('EXR 霍夫曼数据过短')
  const minSymbol = u32le(src, start)
  const maxSymbol = u32le(src, start + 4)
  const bitLength = u32le(src, start + 12)
  if (minSymbol > 65536 || maxSymbol > 65536 || minSymbol > maxSymbol) {
    throw new Error('EXR 霍夫曼表范围无效')
  }
  let pos = start + 20
  let bitPos = 0
  const readTableBits = (count: number): number => {
    let value = 0
    for (let i = 0; i < count; i++) {
      if (pos >= end) throw new Error('EXR 霍夫曼表被截断')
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
      if (symbol + run > maxSymbol + 1) throw new Error('EXR 霍夫曼零游程越界')
      symbol += run
    } else if (length >= 59) {
      const run = length - 59 + 2
      if (symbol + run > maxSymbol + 1) throw new Error('EXR 霍夫曼零游程越界')
      symbol += run
    } else {
      lengths[symbol++] = length
    }
  }
  if (bitPos !== 0) pos += 1
  const dataStart = pos
  if (dataStart + Math.ceil(bitLength / 8) > end) throw new Error('EXR 霍夫曼码流被截断')

  const counts = new Float64Array(59)
  for (let i = 0; i <= 65536; i++) {
    const length = lengths[i]!
    if (length > 58) throw new Error('EXR 霍夫曼码长非法')
    counts[length]! += 1
  }
  const startsBig = new Array<bigint>(59).fill(0n)
  const codeCounts = new Float64Array(59)
  let nextCode = 0n
  for (let i = 58; i > 0; i--) {
    const count = counts[i]!
    startsBig[i] = nextCode
    codeCounts[i] = count
    nextCode = (nextCode + BigInt(count)) >> 1n
  }
  // 霍夫曼码最长 58 位，超过 JS 双精度 53 位，用高低 32 位分段精确比较。
  const startsHi = new Uint32Array(59)
  const startsLo = new Uint32Array(59)
  const endsHi = new Uint32Array(59)
  const endsLo = new Uint32Array(59)
  for (let i = 1; i <= 58; i++) {
    const begin = startsBig[i]!
    const end = begin + BigInt(codeCounts[i]!)
    startsHi[i] = Number(begin >> 32n)
    startsLo[i] = Number(begin & 0xffffffffn)
    endsHi[i] = Number(end >> 32n)
    endsLo[i] = Number(end & 0xffffffffn)
  }
  const symbolsByLength: number[][] = Array.from({ length: 59 }, () => [])
  for (let i = 0; i <= 65536; i++) {
    const length = lengths[i]!
    if (length > 0) symbolsByLength[length]!.push(i)
  }

  let dataPos = dataStart
  let dataBit = 0
  let bitsLeft = bitLength
  let codeHi = 0
  let codeLo = 0
  let codeLength = 0
  const readStreamBit = (): number => {
    if (bitsLeft <= 0 || dataPos >= end) throw new Error('EXR 霍夫曼码流提前结束')
    const bit = (src[dataPos]! >> (7 - dataBit)) & 1
    bitsLeft -= 1
    dataBit += 1
    if (dataBit === 8) {
      dataBit = 0
      dataPos += 1
    }
    return bit
  }
  const readSymbol = (): number | null => {
    while (bitsLeft > 0) {
      const bit = readStreamBit()
      codeHi = ((codeHi << 1) | (codeLo >>> 31)) >>> 0
      codeLo = ((codeLo << 1) | bit) >>> 0
      codeLength += 1
      if (codeLength > 58) throw new Error('EXR 霍夫曼编码无效')
      if (codeCounts[codeLength]! === 0) continue
      const beginHi = startsHi[codeLength]!
      const beginLo = startsLo[codeLength]!
      const endHi = endsHi[codeLength]!
      const endLo = endsLo[codeLength]!
      const afterBegin = codeHi > beginHi || (codeHi === beginHi && codeLo >= beginLo)
      const beforeEnd = codeHi < endHi || (codeHi === endHi && codeLo < endLo)
      if (afterBegin && beforeEnd) {
        const index = (codeHi - beginHi) * 4294967296 + (codeLo - beginLo)
        const decoded = symbolsByLength[codeLength]![index]!
        codeHi = 0
        codeLo = 0
        codeLength = 0
        return decoded
      }
    }
    return null
  }
  const readBits = (count: number): number => {
    let value = 0
    for (let i = 0; i < count; i++) value = value * 2 + readStreamBit()
    return value
  }
  return { maxSymbol, readSymbol, readBits, bitsLeft: () => bitsLeft }
}

function hufDecodeWords(src: Uint8Array, total: number): Uint16Array {
  const out = new Uint16Array(total)
  if (total === 0) return out
  const reader = createHufReader(src, 0, src.length)
  let outPos = 0
  while (outPos < total) {
    const symbol = reader.readSymbol()
    if (symbol === null) throw new Error('EXR 霍夫曼码流长度不足')
    if (symbol === reader.maxSymbol) {
      const run = reader.readBits(8)
      if (outPos === 0 || outPos + run > total) throw new Error('EXR 霍夫曼游程重复越界')
      const previous = out[outPos - 1]!
      for (let i = 0; i < run; i++) out[outPos++] = previous
    } else if (symbol > 0xffff) {
      throw new Error('EXR 霍夫曼符号超出范围')
    } else {
      out[outPos++] = symbol
    }
  }
  return out
}

function pizUncompress(src: Uint8Array, start: number, end: number, out: Uint16Array): void {
  const reader = createHufReader(src, start, end)
  const { maxSymbol } = reader
  const total = out.length
  let outPos = 0
  while (reader.bitsLeft() > 0) {
    const decoded = reader.readSymbol()
    if (decoded === null) break
    if (decoded === maxSymbol) {
      const run = reader.readBits(8)
      if (outPos === 0 || outPos + run > total) throw new Error('EXR PIZ 游程重复越界')
      const previous = out[outPos - 1]!
      for (let i = 0; i < run; i++) out[outPos++] = previous
    } else {
      if (outPos >= total) throw new Error('EXR PIZ 解压数据超出预期长度')
      out[outPos++] = decoded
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

function halfFromFloat(value: number): number {
  const sign = value < 0 || Object.is(value, -0) ? 0x8000 : 0
  if (Number.isNaN(value)) return 0x7e00
  if (!Number.isFinite(value)) return sign | 0x7c00
  const abs = Math.abs(value)
  if (abs === 0) return sign
  if (abs >= 65520) return sign | 0x7c00
  const exponent = Math.floor(Math.log2(abs))
  let biased = exponent + 15
  if (biased <= 0) {
    const mantissa = Math.round(abs / Math.pow(2, -24))
    if (mantissa === 0) return sign
    if (mantissa >= 1024) return sign | (1 << 10)
    return sign | mantissa
  }
  let mantissa = Math.round((abs / Math.pow(2, exponent) - 1) * 1024)
  if (mantissa === 1024) {
    mantissa = 0
    biased += 1
  }
  if (biased >= 31) return sign | 0x7c00
  return sign | (biased << 10) | mantissa
}

/** B44 对 pLinear 通道存的是 8*ln(value) 编码，解码时按同一公式还原。 */
function b44LogHalf(bits: number): number {
  const value = halfToFloat(bits)
  if (!Number.isFinite(value) || value < 0) return 0
  if (value === 0) return 0xfc00
  return halfFromFloat(8 * Math.log(value))
}

function b44Unpack14(b: Uint8Array, s: Uint16Array): void {
  s[0] = ((b[0]! << 8) | b[1]!) & 0xffff
  const shift = b[2]! >> 2
  const bias = 0x20 << shift
  s[4] = (s[0]! + ((((b[2]! << 4) | (b[3]! >> 4)) & 0x3f) << shift) - bias) & 0xffff
  s[8] = (s[4]! + ((((b[3]! << 2) | (b[4]! >> 6)) & 0x3f) << shift) - bias) & 0xffff
  s[12] = (s[8]! + ((b[4]! & 0x3f) << shift) - bias) & 0xffff
  s[1] = (s[0]! + ((b[5]! >> 2) << shift) - bias) & 0xffff
  s[5] = (s[4]! + ((((b[5]! << 4) | (b[6]! >> 4)) & 0x3f) << shift) - bias) & 0xffff
  s[9] = (s[8]! + ((((b[6]! << 2) | (b[7]! >> 6)) & 0x3f) << shift) - bias) & 0xffff
  s[13] = (s[12]! + ((b[7]! & 0x3f) << shift) - bias) & 0xffff
  s[2] = (s[1]! + ((b[8]! >> 2) << shift) - bias) & 0xffff
  s[6] = (s[5]! + ((((b[8]! << 4) | (b[9]! >> 4)) & 0x3f) << shift) - bias) & 0xffff
  s[10] = (s[9]! + ((((b[9]! << 2) | (b[10]! >> 6)) & 0x3f) << shift) - bias) & 0xffff
  s[14] = (s[13]! + ((b[10]! & 0x3f) << shift) - bias) & 0xffff
  s[3] = (s[2]! + ((b[11]! >> 2) << shift) - bias) & 0xffff
  s[7] = (s[6]! + ((((b[11]! << 4) | (b[12]! >> 4)) & 0x3f) << shift) - bias) & 0xffff
  s[11] = (s[10]! + ((((b[12]! << 2) | (b[13]! >> 6)) & 0x3f) << shift) - bias) & 0xffff
  s[15] = (s[14]! + ((b[13]! & 0x3f) << shift) - bias) & 0xffff
  for (let i = 0; i < 16; i++) {
    const value = s[i]!
    s[i] = (value & 0x8000) !== 0 ? value & 0x7fff : ~value & 0xffff
  }
}

function b44Unpack3(b: Uint8Array, s: Uint16Array): void {
  let value = ((b[0]! << 8) | b[1]!) & 0xffff
  value = (value & 0x8000) !== 0 ? value & 0x7fff : ~value & 0xffff
  s.fill(value)
}

/** 解码 B44/B44A 扫描线块：HALF 通道按 4×4 像素解包，UINT/FLOAT 通道原样保留。 */
function decodeB44Chunk(stored: Uint8Array, header: ExrHeader, rows: number): Uint8Array {
  const rowBytes = header.channels.reduce(
    (sum, channel) => sum + header.width * (channel.pixelType === 1 ? 2 : 4),
    0,
  )
  const out = new Uint8Array(rows * rowBytes)
  const channelRowOffsets: number[] = []
  let rowOffset = 0
  for (const channel of header.channels) {
    channelRowOffsets.push(rowOffset)
    rowOffset += header.width * (channel.pixelType === 1 ? 2 : 4)
  }
  const block = new Uint16Array(16)
  let src = 0
  for (let ci = 0; ci < header.channels.length; ci++) {
    const channel = header.channels[ci]!
    const sampleSize = channel.pixelType === 1 ? 2 : 4
    const rowSlice = header.width * sampleSize
    if (channel.pixelType !== 1) {
      const channelBytes = rows * rowSlice
      if (src + channelBytes > stored.length) throw new Error('EXR B44 原始通道数据被截断')
      for (let row = 0; row < rows; row++) {
        out.set(
          stored.subarray(src + row * rowSlice, src + (row + 1) * rowSlice),
          row * rowBytes + channelRowOffsets[ci]!,
        )
      }
      src += channelBytes
      continue
    }
    const channelData = new Uint16Array(header.width * rows)
    for (let y = 0; y < rows; y += 4) {
      for (let x = 0; x < header.width; x += 4) {
        if (src + 3 > stored.length) throw new Error('EXR B44 压缩数据被截断')
        if (stored[src + 2]! >= 13 << 2) {
          b44Unpack3(stored.subarray(src, src + 3), block)
          src += 3
        } else {
          if (src + 14 > stored.length) throw new Error('EXR B44 压缩数据被截断')
          b44Unpack14(stored.subarray(src, src + 14), block)
          src += 14
        }
        if (channel.pLinear) {
          for (let i = 0; i < 16; i++) block[i] = b44LogHalf(block[i]!)
        }
        const maxRows = Math.min(4, rows - y)
        const maxCols = Math.min(4, header.width - x)
        for (let by = 0; by < maxRows; by++) {
          for (let bx = 0; bx < maxCols; bx++) {
            channelData[(y + by) * header.width + x + bx] = block[by * 4 + bx]!
          }
        }
      }
    }
    for (let row = 0; row < rows; row++) {
      let target = row * rowBytes + channelRowOffsets[ci]!
      const source = row * header.width
      for (let x = 0; x < header.width; x++) {
        const value = channelData[source + x]!
        out[target++] = value & 0xff
        out[target++] = value >> 8
      }
    }
  }
  return out
}

interface DwaRule {
  readonly suffix: string
  readonly scheme: number
  readonly type: number
  readonly cscIdx: number
  readonly caseInsensitive: boolean
}

interface DwaChannelEntry {
  readonly channel: ExrChannel
  readonly index: number
  readonly prefix: string
  readonly suffix: string
  compression: number
}

const DWA_SCHEME_UNKNOWN = 0
const DWA_SCHEME_DCT = 1
const DWA_SCHEME_RLE = 2

function buildDwaRules(legacy: boolean): DwaRule[] {
  const rules: DwaRule[] = []
  const add = (suffix: string, scheme: number, type: number, cscIdx: number): void => {
    rules.push({
      suffix: legacy ? suffix.toLowerCase() : suffix,
      scheme,
      type,
      cscIdx,
      caseInsensitive: legacy,
    })
  }
  const color: ReadonlyArray<readonly [string, number]> = legacy
    ? [
        ['r', 0],
        ['red', 0],
        ['g', 1],
        ['grn', 1],
        ['green', 1],
        ['b', 2],
        ['blu', 2],
        ['blue', 2],
      ]
    : [
        ['R', 0],
        ['G', 1],
        ['B', 2],
      ]
  for (const [name, cscIdx] of color) {
    for (const type of [1, 2]) add(name, DWA_SCHEME_DCT, type, cscIdx)
  }
  for (const name of legacy ? ['y', 'by', 'ry'] : ['Y', 'BY', 'RY']) {
    for (const type of [1, 2]) add(name, DWA_SCHEME_DCT, type, -1)
  }
  for (const name of legacy ? ['a'] : ['A']) {
    for (const type of [0, 1, 2]) add(name, DWA_SCHEME_RLE, type, -1)
  }
  return rules
}

const DWA_RULES_LEGACY = buildDwaRules(true)

function parseDwaRules(stored: Uint8Array, start: number, ruleSize: number): readonly DwaRule[] {
  if (ruleSize < 2) throw new Error('EXR DWA 通道规则长度无效')
  const end = start + ruleSize - 2
  if (end > stored.length) throw new Error('EXR DWA 通道规则被截断')
  const rules: DwaRule[] = []
  let pos = start
  while (pos < end) {
    let nul = pos
    while (nul < end && stored[nul] !== 0) nul++
    if (nul + 3 > end) throw new Error('EXR DWA 通道规则损坏')
    const suffix = utf8.decode(stored.subarray(pos, nul))
    const value = stored[nul + 1]!
    const type = stored[nul + 2]!
    const cscIdx = (value >> 4) - 1
    const scheme = (value >> 2) & 3
    if (type > 2 || cscIdx < -1 || cscIdx >= 3 || scheme >= 3) {
      throw new Error('EXR DWA 通道规则取值非法')
    }
    rules.push({ suffix, scheme, type, cscIdx, caseInsensitive: (value & 1) !== 0 })
    pos = nul + 3
  }
  return rules
}

let dwaLinearTable: Uint16Array | null = null
const float32Scratch = new Float32Array(1)
const float32ScratchBits = new Uint32Array(float32Scratch.buffer)

/** 按 IEEE 754 最近偶数舍入，把 Float32 值转成 half 位模式。 */
function float32ToHalfBits(value: number): number {
  float32Scratch[0] = value
  const bits = float32ScratchBits[0]!
  const sign = bits >>> 31
  const exponent = (bits >>> 23) & 0xff
  const fraction = bits & 0x7fffff
  if (exponent === 255) return (sign << 15) | 0x7c00 | (fraction ? 0x200 : 0)
  let halfExp = exponent - 127 + 15
  if (halfExp >= 31) return (sign << 15) | 0x7c00
  if (halfExp <= 0) {
    if (halfExp < -10) return sign << 15
    const mantissa = fraction | 0x800000
    const shift = 14 - halfExp
    const kept = mantissa >>> shift
    const remainder = mantissa & ((1 << shift) - 1)
    const halfway = 1 << (shift - 1)
    const rounded =
      kept + (remainder > halfway || (remainder === halfway && (kept & 1) !== 0) ? 1 : 0)
    return (sign << 15) | rounded
  }
  let mantissa = fraction >>> 13
  const remainder = fraction & 0x1fff
  if (remainder > 0x1000 || (remainder === 0x1000 && (mantissa & 1) !== 0)) {
    mantissa += 1
    if (mantissa === 0x400) {
      mantissa = 0
      halfExp += 1
      if (halfExp >= 31) return (sign << 15) | 0x7c00
    }
  }
  return (sign << 15) | (halfExp << 10) | mantissa
}

/** DWA 非线性 half → 线性 half 查找表，逐项与 OpenEXR dwaCompressorToLinear 对拍一致。 */
function getDwaLinearTable(): Uint16Array {
  if (dwaLinearTable) return dwaLinearTable
  const table = new Uint16Array(65536)
  const logBase = Math.fround(Math.pow(2.7182818, 2.2))
  for (let i = 0; i < 65536; i++) {
    if ((i & 0x7c00) === 0x7c00) {
      table[i] = 0
      continue
    }
    const value = halfToFloat(i)
    const sign = value < 0 ? -1 : 1
    const magnitude = Math.abs(value)
    const linear =
      magnitude <= 1
        ? sign * Math.fround(Math.pow(magnitude, Math.fround(2.2)))
        : sign * Math.fround(Math.pow(logBase, Math.fround(magnitude - 1)))
    table[i] = float32ToHalfBits(linear)
  }
  dwaLinearTable = table
  return table
}

const DWA_ZIG_ZAG = [
  0, 1, 5, 6, 14, 15, 27, 28, 2, 4, 7, 13, 16, 26, 29, 42, 3, 8, 12, 17, 25, 30, 41, 43, 9, 11, 18,
  24, 31, 40, 44, 53, 10, 19, 23, 32, 39, 45, 52, 54, 20, 22, 33, 38, 46, 51, 55, 60, 21, 34, 37,
  47, 50, 56, 59, 61, 35, 36, 48, 49, 57, 58, 62, 63,
] as const

const DWA_DCT_A = 0.5 * Math.cos(3.14159 / 4)
const DWA_DCT_B = 0.5 * Math.cos(3.14159 / 16)
const DWA_DCT_C = 0.5 * Math.cos(3.14159 / 8)
const DWA_DCT_D = 0.5 * Math.cos((3 * 3.14159) / 16)
const DWA_DCT_E = 0.5 * Math.cos((5 * 3.14159) / 16)
const DWA_DCT_F = 0.5 * Math.cos((3 * 3.14159) / 8)
const DWA_DCT_G = 0.5 * Math.cos((7 * 3.14159) / 16)

function dctInverse8x8(data: Float32Array): void {
  const a = DWA_DCT_A
  const b = DWA_DCT_B
  const c = DWA_DCT_C
  const d = DWA_DCT_D
  const e = DWA_DCT_E
  const f = DWA_DCT_F
  const g = DWA_DCT_G
  const alpha = [0, 0, 0, 0]
  const beta = [0, 0, 0, 0]
  const theta = [0, 0, 0, 0]
  const gamma = [0, 0, 0, 0]
  for (let row = 0; row < 8; row++) {
    const o = row * 8
    alpha[0] = c * data[o + 2]!
    alpha[1] = f * data[o + 2]!
    alpha[2] = c * data[o + 6]!
    alpha[3] = f * data[o + 6]!
    beta[0] = b * data[o + 1]! + d * data[o + 3]! + e * data[o + 5]! + g * data[o + 7]!
    beta[1] = d * data[o + 1]! - g * data[o + 3]! - b * data[o + 5]! - e * data[o + 7]!
    beta[2] = e * data[o + 1]! - b * data[o + 3]! + g * data[o + 5]! + d * data[o + 7]!
    beta[3] = g * data[o + 1]! - e * data[o + 3]! + d * data[o + 5]! - b * data[o + 7]!
    theta[0] = a * (data[o]! + data[o + 4]!)
    theta[3] = a * (data[o]! - data[o + 4]!)
    theta[1] = alpha[0]! + alpha[3]!
    theta[2] = alpha[1]! - alpha[2]!
    gamma[0] = theta[0]! + theta[1]!
    gamma[1] = theta[3]! + theta[2]!
    gamma[2] = theta[3]! - theta[2]!
    gamma[3] = theta[0]! - theta[1]!
    data[o] = gamma[0]! + beta[0]!
    data[o + 1] = gamma[1]! + beta[1]!
    data[o + 2] = gamma[2]! + beta[2]!
    data[o + 3] = gamma[3]! + beta[3]!
    data[o + 4] = gamma[3]! - beta[3]!
    data[o + 5] = gamma[2]! - beta[2]!
    data[o + 6] = gamma[1]! - beta[1]!
    data[o + 7] = gamma[0]! - beta[0]!
  }
  for (let col = 0; col < 8; col++) {
    alpha[0] = c * data[16 + col]!
    alpha[1] = f * data[16 + col]!
    alpha[2] = c * data[48 + col]!
    alpha[3] = f * data[48 + col]!
    beta[0] = b * data[8 + col]! + d * data[24 + col]! + e * data[40 + col]! + g * data[56 + col]!
    beta[1] = d * data[8 + col]! - g * data[24 + col]! - b * data[40 + col]! - e * data[56 + col]!
    beta[2] = e * data[8 + col]! - b * data[24 + col]! + g * data[40 + col]! + d * data[56 + col]!
    beta[3] = g * data[8 + col]! - e * data[24 + col]! + d * data[40 + col]! - b * data[56 + col]!
    theta[0] = a * (data[col]! + data[32 + col]!)
    theta[3] = a * (data[col]! - data[32 + col]!)
    theta[1] = alpha[0]! + alpha[3]!
    theta[2] = alpha[1]! - alpha[2]!
    gamma[0] = theta[0]! + theta[1]!
    gamma[1] = theta[3]! + theta[2]!
    gamma[2] = theta[3]! - theta[2]!
    gamma[3] = theta[0]! - theta[1]!
    data[col] = gamma[0]! + beta[0]!
    data[8 + col] = gamma[1]! + beta[1]!
    data[16 + col] = gamma[2]! + beta[2]!
    data[24 + col] = gamma[3]! + beta[3]!
    data[32 + col] = gamma[3]! - beta[3]!
    data[40 + col] = gamma[2]! - beta[2]!
    data[48 + col] = gamma[1]! - beta[1]!
    data[56 + col] = gamma[0]! - beta[0]!
  }
}

function decodeDwaDctGroup(
  width: number,
  height: number,
  comps: number,
  state: { acPos: number; dcPos: number },
  ac: Uint16Array,
  dc: Uint16Array,
  applyLinear: readonly boolean[],
): Uint16Array[] {
  const numBlocksX = Math.ceil(width / 8)
  const numBlocksY = Math.ceil(height / 8)
  const leftoverX = width - (numBlocksX - 1) * 8
  const leftoverY = height - (numBlocksY - 1) * 8
  const blocks = numBlocksX * numBlocksY
  const dcBase = state.dcPos
  if (dcBase + comps * blocks > dc.length) throw new Error('EXR DWA DC 数据长度不足')
  state.dcPos += comps * blocks
  const planes = Array.from({ length: comps }, () => new Uint16Array(width * height))
  const dctData = Array.from({ length: comps }, () => new Float32Array(64))
  const zig = new Uint16Array(64)
  const needsLinear = applyLinear.some(Boolean)
  const linearTable = needsLinear ? getDwaLinearTable() : null
  for (let blocky = 0; blocky < numBlocksY; blocky++) {
    for (let blockx = 0; blockx < numBlocksX; blockx++) {
      for (let comp = 0; comp < comps; comp++) {
        zig.fill(0)
        const dcIndex = dcBase + comp * blocks + blocky * numBlocksX + blockx
        zig[0] = dc[dcIndex]!
        let dctComp = 1
        let lastNonZero = 0
        while (dctComp < 64) {
          if (state.acPos >= ac.length) throw new Error('EXR DWA AC 数据长度不足')
          const value = ac[state.acPos++]!
          if (value === 0xff00) {
            dctComp = 64
          } else if (value >> 8 === 0xff) {
            dctComp += value & 0xff
          } else {
            lastNonZero = dctComp
            zig[dctComp] = value
            dctComp += 1
          }
        }
        const data = dctData[comp]!
        data.fill(0)
        if (lastNonZero === 0) {
          data[0] = halfToFloat(zig[0]!)
        } else {
          for (let i = 0; i < 64; i++) data[i] = halfToFloat(zig[DWA_ZIG_ZAG[i]!]!)
        }
        dctInverse8x8(data)
      }
      if (comps === 3) {
        const yData = dctData[0]!
        const cbData = dctData[1]!
        const crData = dctData[2]!
        for (let i = 0; i < 64; i++) {
          const y = yData[i]!
          const cb = cbData[i]!
          const cr = crData[i]!
          yData[i] = y + 1.5747 * cr
          cbData[i] = y - 0.1873 * cb - 0.4682 * cr
          crData[i] = y + 1.8556 * cb
        }
      }
      const maxY = blocky === numBlocksY - 1 ? leftoverY : 8
      const maxX = blockx === numBlocksX - 1 ? leftoverX : 8
      for (let comp = 0; comp < comps; comp++) {
        const plane = planes[comp]!
        const data = dctData[comp]!
        const linear = applyLinear[comp]!
        for (let py = 0; py < maxY; py++) {
          const target = (blocky * 8 + py) * width + blockx * 8
          for (let px = 0; px < maxX; px++) {
            const bits = float32ToHalfBits(data[py * 8 + px]!)
            plane[target + px] = linear ? linearTable![bits]! : bits
          }
        }
      }
    }
  }
  return planes
}

function writeDwaDctPlane(
  out: Uint8Array,
  plane: Uint16Array,
  channel: ExrChannel,
  width: number,
  rows: number,
  rowBytes: number,
  channelRowOffset: number,
): void {
  const isFloat = channel.pixelType === 2
  for (let row = 0; row < rows; row++) {
    let target = row * rowBytes + channelRowOffset
    const source = row * width
    for (let x = 0; x < width; x++) {
      const bits = plane[source + x]!
      if (isFloat) {
        float32Scratch[0] = halfToFloat(bits)
        const raw = float32ScratchBits[0]!
        out[target++] = raw & 0xff
        out[target++] = (raw >>> 8) & 0xff
        out[target++] = (raw >>> 16) & 0xff
        out[target++] = (raw >>> 24) & 0xff
      } else {
        out[target++] = bits & 0xff
        out[target++] = bits >> 8
      }
    }
  }
}

function rleUncompressDwa(src: Uint8Array, rawSize: number): Uint8Array {
  const out = new Uint8Array(rawSize)
  let inPos = 0
  let outPos = 0
  while (inPos < src.length) {
    const control = (src[inPos++]! << 24) >> 24
    if (control < 0) {
      const count = -control
      if (inPos + count > src.length || outPos + count > rawSize) {
        throw new Error('EXR DWA RLE 字面量越界')
      }
      out.set(src.subarray(inPos, inPos + count), outPos)
      inPos += count
      outPos += count
    } else {
      if (inPos >= src.length) throw new Error('EXR DWA RLE 数据被截断')
      const count = control + 1
      if (outPos + count > rawSize) throw new Error('EXR DWA RLE 游程越界')
      out.fill(src[inPos++]!, outPos, outPos + count)
      outPos += count
    }
  }
  if (outPos !== rawSize) throw new Error('EXR DWA RLE 解压长度不符')
  return out
}

function u16WordsFromBytes(raw: Uint8Array, count: number): Uint16Array {
  if (raw.length < count * 2) throw new Error('EXR DWA 16 位字数据长度不足')
  const out = new Uint16Array(count)
  for (let i = 0; i < count; i++) out[i] = u16le(raw, i * 2)
  return out
}

/** 解码 DWAA / DWAB 压缩块（DCT + CSC、AC 霍夫曼/Deflate、DC ZIP、RLE、UNKNOWN 全链路）。 */
async function decodeDwaChunk(
  stored: Uint8Array,
  header: ExrHeader,
  rows: number,
): Promise<Uint8Array> {
  if (stored.length < 88) throw new Error('EXR DWA 数据过短')
  const version = u64le(stored, 0)
  if (version > 2) throw new Error('EXR DWA 数据版本不受支持')
  const unknownUncompressedSize = u64le(stored, 8)
  const unknownCompressedSize = u64le(stored, 16)
  const acCompressedSize = u64le(stored, 24)
  const dcCompressedSize = u64le(stored, 32)
  const rleCompressedSize = u64le(stored, 40)
  const rleUncompressedSize = u64le(stored, 48)
  const rleRawSize = u64le(stored, 56)
  const totalAcUncompressedCount = u64le(stored, 64)
  const totalDcUncompressedCount = u64le(stored, 72)
  const acCompression = u64le(stored, 80)
  const compressedSize =
    unknownCompressedSize + acCompressedSize + dcCompressedSize + rleCompressedSize
  let pos = 88
  let rules: readonly DwaRule[]
  if (version < 2) {
    rules = DWA_RULES_LEGACY
  } else {
    if (pos + 2 > stored.length) throw new Error('EXR DWA 通道规则被截断')
    const ruleSize = u16le(stored, pos)
    pos += 2
    rules = parseDwaRules(stored, pos, ruleSize)
    pos += ruleSize - 2
  }
  if (pos + compressedSize > stored.length) throw new Error('EXR DWA 压缩数据被截断')

  const blocksMax = Math.ceil(header.width / 8) * Math.ceil(rows / 8)
  const channelCount = header.channels.length
  if (
    totalAcUncompressedCount > blocksMax * 64 * channelCount + 64 ||
    totalDcUncompressedCount > blocksMax * channelCount + 64
  ) {
    throw new Error('EXR DWA 计数器超出安全范围')
  }
  if (acCompressedSize > 0 && totalAcUncompressedCount === 0) {
    throw new Error('EXR DWA AC 计数非法')
  }
  if (dcCompressedSize > 0 && totalDcUncompressedCount === 0) {
    throw new Error('EXR DWA DC 计数非法')
  }

  const compressedUnknown = stored.subarray(pos, pos + unknownCompressedSize)
  pos += unknownCompressedSize
  const compressedAc = stored.subarray(pos, pos + acCompressedSize)
  pos += acCompressedSize
  const compressedDc = stored.subarray(pos, pos + dcCompressedSize)
  pos += dcCompressedSize
  const compressedRle = stored.subarray(pos, pos + rleCompressedSize)
  pos += rleCompressedSize

  let unknownRaw: Uint8Array = new Uint8Array(0)
  if (unknownCompressedSize > 0) {
    const raw = await decompressDeflateBytes(compressedUnknown, 'deflate')
    if (raw.length < unknownUncompressedSize) throw new Error('EXR DWA UNKNOWN 解压数据不足')
    unknownRaw = raw.subarray(0, unknownUncompressedSize)
  } else if (unknownUncompressedSize !== 0) {
    throw new Error('EXR DWA UNKNOWN 计数非法')
  }

  let acWords: Uint16Array
  if (acCompressedSize === 0) {
    if (totalAcUncompressedCount !== 0) throw new Error('EXR DWA AC 数据缺失')
    acWords = new Uint16Array(0)
  } else if (acCompression === 0) {
    acWords = hufDecodeWords(compressedAc, totalAcUncompressedCount)
  } else if (acCompression === 1) {
    const raw = await decompressDeflateBytes(compressedAc, 'deflate')
    if (raw.length !== totalAcUncompressedCount * 2) throw new Error('EXR DWA AC 解压长度不符')
    acWords = u16WordsFromBytes(raw, totalAcUncompressedCount)
  } else {
    throw new Error('EXR DWA AC 压缩方式不受支持')
  }

  let dcWords: Uint16Array
  if (dcCompressedSize === 0) {
    if (totalDcUncompressedCount !== 0) throw new Error('EXR DWA DC 数据缺失')
    dcWords = new Uint16Array(0)
  } else {
    const raw = await decodeZipPixelData(compressedDc, totalDcUncompressedCount * 2)
    dcWords = u16WordsFromBytes(raw, totalDcUncompressedCount)
  }

  let rleRaw: Uint8Array = new Uint8Array(0)
  if (rleRawSize > 0) {
    if (rleCompressedSize === 0) throw new Error('EXR DWA RLE 数据缺失')
    const raw = await decompressDeflateBytes(compressedRle, 'deflate')
    if (raw.length !== rleUncompressedSize) throw new Error('EXR DWA RLE 解压长度不符')
    rleRaw = rleUncompressDwa(raw, rleRawSize)
  } else if (rleCompressedSize !== 0 || rleUncompressedSize !== 0) {
    throw new Error('EXR DWA RLE 计数非法')
  }

  const entries: DwaChannelEntry[] = header.channels.map((channel, index) => {
    const lastDot = channel.name.lastIndexOf('.')
    return {
      channel,
      index,
      prefix: lastDot >= 0 ? channel.name.slice(0, lastDot) : '',
      suffix: lastDot >= 0 ? channel.name.slice(lastDot + 1) : channel.name,
      compression: DWA_SCHEME_UNKNOWN,
    }
  })
  const prefixMap = new Map<string, [number, number, number]>()
  for (const entry of entries) {
    if (!prefixMap.has(entry.prefix)) prefixMap.set(entry.prefix, [-1, -1, -1])
    for (const rule of rules) {
      if (rule.type !== entry.channel.pixelType) continue
      const matched = rule.caseInsensitive
        ? entry.suffix.toLowerCase() === rule.suffix
        : entry.suffix === rule.suffix
      if (!matched) continue
      entry.compression = rule.scheme
      if (rule.cscIdx >= 0) prefixMap.get(entry.prefix)![rule.cscIdx] = entry.index
    }
  }
  const cscSets: Array<readonly [number, number, number]> = []
  for (const key of [...prefixMap.keys()].sort()) {
    const set = prefixMap.get(key)!
    const [r, g, b] = set
    if (r < 0 || g < 0 || b < 0) continue
    const rc = entries[r]!.channel
    const gc = entries[g]!.channel
    const bc = entries[b]!.channel
    if (
      rc.xSampling !== gc.xSampling ||
      rc.xSampling !== bc.xSampling ||
      gc.xSampling !== bc.xSampling ||
      rc.ySampling !== gc.ySampling ||
      rc.ySampling !== bc.ySampling ||
      gc.ySampling !== bc.ySampling
    ) {
      continue
    }
    cscSets.push(set)
  }

  const rowBytes = header.channels.reduce(
    (sum, channel) => sum + header.width * (channel.pixelType === 1 ? 2 : 4),
    0,
  )
  const channelRowOffsets: number[] = []
  let rowOffset = 0
  for (const channel of header.channels) {
    channelRowOffsets.push(rowOffset)
    rowOffset += header.width * (channel.pixelType === 1 ? 2 : 4)
  }
  const out = new Uint8Array(rows * rowBytes)
  const state = { acPos: 0, dcPos: 0 }
  const decoded = new Array<boolean>(channelCount).fill(false)
  for (const [r, g, b] of cscSets) {
    if (
      entries[r]!.compression !== DWA_SCHEME_DCT ||
      entries[g]!.compression !== DWA_SCHEME_DCT ||
      entries[b]!.compression !== DWA_SCHEME_DCT
    ) {
      throw new Error('EXR DWA CSC 通道压缩方式非法')
    }
    const planes = decodeDwaDctGroup(header.width, rows, 3, state, acWords, dcWords, [
      true,
      true,
      true,
    ])
    for (const [slot, ci] of [
      [0, r],
      [1, g],
      [2, b],
    ] as const) {
      writeDwaDctPlane(
        out,
        planes[slot]!,
        entries[ci]!.channel,
        header.width,
        rows,
        rowBytes,
        channelRowOffsets[ci]!,
      )
      decoded[ci] = true
    }
  }

  let unknownCursor = 0
  let rleCursor = 0
  for (let ci = 0; ci < channelCount; ci++) {
    if (decoded[ci]) continue
    const entry = entries[ci]!
    const channel = entry.channel
    const sampleSize = channel.pixelType === 1 ? 2 : 4
    const planeSize = header.width * rows
    const channelBytes = planeSize * sampleSize
    if (entry.compression === DWA_SCHEME_DCT) {
      const planes = decodeDwaDctGroup(header.width, rows, 1, state, acWords, dcWords, [
        !channel.pLinear,
      ])
      writeDwaDctPlane(
        out,
        planes[0]!,
        channel,
        header.width,
        rows,
        rowBytes,
        channelRowOffsets[ci]!,
      )
    } else if (entry.compression === DWA_SCHEME_RLE) {
      if (rleCursor + channelBytes > rleRaw.length) throw new Error('EXR DWA RLE 数据长度不足')
      const base = rleCursor
      for (let row = 0; row < rows; row++) {
        let target = row * rowBytes + channelRowOffsets[ci]!
        for (let x = 0; x < header.width; x++) {
          for (let byte = 0; byte < sampleSize; byte++) {
            out[target++] = rleRaw[base + byte * planeSize + row * header.width + x]!
          }
        }
      }
      rleCursor += channelBytes
    } else if (entry.compression === DWA_SCHEME_UNKNOWN) {
      if (unknownCursor + channelBytes > unknownRaw.length) {
        throw new Error('EXR DWA UNKNOWN 数据长度不足')
      }
      for (let row = 0; row < rows; row++) {
        const slice = row * header.width * sampleSize
        out.set(
          unknownRaw.subarray(
            unknownCursor + slice,
            unknownCursor + slice + header.width * sampleSize,
          ),
          row * rowBytes + channelRowOffsets[ci]!,
        )
      }
      unknownCursor += channelBytes
    } else {
      throw new Error('EXR DWA 通道压缩方式无效')
    }
    decoded[ci] = true
  }
  if (unknownCursor !== unknownRaw.length) throw new Error('EXR DWA UNKNOWN 数据未完全消费')
  if (rleCursor !== rleRaw.length) throw new Error('EXR DWA RLE 数据未完全消费')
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

function writeU32le(b: Uint8Array, o: number, v: number): void {
  b[o] = v & 0xff
  b[o + 1] = (v >>> 8) & 0xff
  b[o + 2] = (v >>> 16) & 0xff
  b[o + 3] = (v >>> 24) & 0xff
}

function isZstdExrMagic(b: Uint8Array): boolean {
  return (
    b.length >= 8 &&
    b[0] === 0x7a &&
    b[1] === 0x73 &&
    b[2] === 0x74 &&
    b[3] === 0x64 &&
    b[4] === 0x2d &&
    b[5] === 0x65 &&
    b[6] === 0x78 &&
    b[7] === 0x72
  )
}

function unshuffleExrSegment(
  src: Uint8Array,
  dst: Uint8Array,
  dstOffset: number,
  elementBytes: 2 | 4,
): void {
  if (src.length % elementBytes !== 0) throw new Error('EXR ZSTD 数据段长度无效')
  const elements = src.length / elementBytes
  for (let i = 0; i < elements; i++) {
    for (let byte = 0; byte < elementBytes; byte++) {
      dst[dstOffset + i * elementBytes + byte] = src[byte * elements + i] ?? 0
    }
  }
}

function deltaDecodeExrSorted(
  buf: Uint8Array,
  header: ExrHeader,
  rows: number,
  halfSplit: number,
): void {
  const channelCount = header.channels.length
  const bytesOf = (pixelType: number): number => (pixelType === 1 ? 2 : 4)
  let expectedSize = 0
  for (const channel of header.channels)
    expectedSize += header.width * bytesOf(channel.pixelType) * rows
  if (halfSplit > expectedSize) throw new Error('EXR ZSTD 半浮点区域超出块大小')
  let off = 0
  for (let row = 0; row < rows; row++) {
    for (let ci = 0; ci < channelCount; ci++) {
      const channel = header.channels[ci]!
      if (bytesOf(channel.pixelType) !== 2) continue
      for (let k = 1; k < header.width; k++) {
        const at = off + k * 2
        const value = (buf[at]! | (buf[at + 1]! << 8)) + (buf[at - 2]! | (buf[at - 1]! << 8))
        buf[at] = value & 0xff
        buf[at + 1] = (value >>> 8) & 0xff
      }
      off += header.width * 2
    }
  }
  if (off !== halfSplit) throw new Error('EXR ZSTD 半浮点通道布局不一致')
  for (let row = 0; row < rows; row++) {
    for (let ci = 0; ci < channelCount; ci++) {
      const channel = header.channels[ci]!
      if (bytesOf(channel.pixelType) !== 4) continue
      for (let k = 1; k < header.width; k++) {
        const at = off + k * 4
        writeU32le(buf, at, (u32le(buf, at) + u32le(buf, at - 4)) >>> 0)
      }
      off += header.width * 4
    }
  }
  if (off !== expectedSize) throw new Error('EXR ZSTD 单精度通道布局不一致')
}

function decodeZstdChunk(stored: Uint8Array, header: ExrHeader, rows: number): Uint8Array {
  const channelCount = header.channels.length
  const bytesOf = (pixelType: number): number => (pixelType === 1 ? 2 : 4)
  let rowBytes = 0
  for (const channel of header.channels) rowBytes += header.width * bytesOf(channel.pixelType)
  const expectedSize = rowBytes * rows
  if (!isZstdExrMagic(stored)) {
    if (stored.length === expectedSize) return stored.slice()
    throw new Error('EXR ZSTD 数据缺少 zstd-exr 帧头')
  }
  if (stored.length < 24) throw new Error('EXR ZSTD 帧头被截断')
  const format = u32le(stored, 8)
  const flags = u32le(stored, 12)
  const payloadSize = u64le(stored, 16)
  if (!((format === 1 && flags === 0) || (format === 2 && (flags & ~1) === 0))) {
    throw new Error('EXR ZSTD 帧头版本或标志无效')
  }
  if (payloadSize !== stored.length - 24) throw new Error('EXR ZSTD 帧长度与数据块不一致')
  const inner = decompressZstdBytes(stored.subarray(24))
  if (inner.length > expectedSize + 16) throw new Error('EXR ZSTD 解压结果超出块大小上限')
  const meta = new Uint32Array(rows * channelCount)
  let write = 0
  for (let row = 0; row < rows; row++) {
    for (let ci = 0; ci < channelCount; ci++) {
      if (bytesOf(header.channels[ci]!.pixelType) === 2) {
        meta[row * channelCount + ci] = write
        write += header.width * 2
      }
    }
  }
  const halfSplit = write
  for (let row = 0; row < rows; row++) {
    for (let ci = 0; ci < channelCount; ci++) {
      if (bytesOf(header.channels[ci]!.pixelType) === 4) {
        meta[row * channelCount + ci] = write
        write += header.width * 4
      }
    }
  }
  if (write !== expectedSize) throw new Error('EXR ZSTD 通道总长度不一致')
  const rest = expectedSize - halfSplit
  const segments: readonly (readonly [number, 2 | 4])[] =
    halfSplit > 0 && rest > 0
      ? [
          [halfSplit, 2],
          [rest, 4],
        ]
      : [[expectedSize, halfSplit === 0 ? 4 : 2]]
  const sorted = new Uint8Array(expectedSize)
  let q = 0
  let tgt = 0
  for (const [length, elementBytes] of segments) {
    if (q + 8 > inner.length) throw new Error('EXR ZSTD 内层流被截断')
    const innerLength = u64le(inner, q)
    q += 8
    if (innerLength !== length || q + innerLength > inner.length) {
      throw new Error('EXR ZSTD 内层数据段长度不一致')
    }
    unshuffleExrSegment(inner.subarray(q, q + innerLength), sorted, tgt, elementBytes)
    q += innerLength
    tgt += innerLength
  }
  if (q !== inner.length || tgt !== expectedSize) throw new Error('EXR ZSTD 内层流长度不匹配')
  if (format === 2 && (flags & 1) !== 0) {
    deltaDecodeExrSorted(sorted, header, rows, halfSplit)
  }
  const out = new Uint8Array(expectedSize)
  let dst = 0
  for (let row = 0; row < rows; row++) {
    for (let ci = 0; ci < channelCount; ci++) {
      const channel = header.channels[ci]!
      const length = header.width * bytesOf(channel.pixelType)
      const src = meta[row * channelCount + ci]!
      out.set(sorted.subarray(src, src + length), dst)
      dst += length
    }
  }
  return out
}

interface Lj2kNltTransform {
  readonly points: readonly number[]
  readonly dMin: number
  readonly dMax: number
}

function readU16be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0)
}

function readU32be(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  )
}

/**
 * OpenEXR 3.5+ LJ2K 的 NLT type 4（LUT + 二进制补码转符号幅值）是 OpenJPH 实验特性，
 * 浏览器里冻结版 OpenJPH 会直接拒绝 type 4；这里把 type 4 标记摘出，保留 type 3
 * （冻结版原生支持），等解码后再按 OpenEXR/OpenJPH 的同一逆变换还原为半精度/浮点位模式。
 */
function prepareLj2kCodestream(
  codestream: Uint8Array,
  bitDepth: number,
): { codestream: Uint8Array; transforms: Map<number, Lj2kNltTransform> } {
  const transforms = new Map<number, Lj2kNltTransform>()
  const kept: Uint8Array[] = []
  let last = 0
  let pos = 0
  let stripped = false
  while (pos + 1 < codestream.length) {
    if (codestream[pos] !== 0xff) break
    const marker = readU16be(codestream, pos)
    if (marker === 0xff4f || marker === 0xffd9 || (marker >= 0xffd0 && marker <= 0xffd7)) {
      pos += 2
      continue
    }
    if (marker === 0xff93) break
    if (pos + 4 > codestream.length) break
    const length = readU16be(codestream, pos + 2)
    const end = pos + 2 + length
    if (length < 2 || end > codestream.length) break
    if (marker === 0xff76 && pos + 19 <= end && codestream[pos + 7] === 4) {
      const component = readU16be(codestream, pos + 4)
      const pointCount = readU16be(codestream, pos + 8) + 1
      const dMin = readU32be(codestream, pos + 10) / 4294967295
      const dMax = readU32be(codestream, pos + 14) / 4294967295
      const precision = codestream[pos + 18] ?? 0
      const bytesPerPoint = precision <= 8 ? 1 : precision <= 16 ? 2 : 4
      const pointsStart = pos + 19
      if (
        pointCount >= 2 &&
        dMax > dMin &&
        pointsStart + bytesPerPoint * pointCount <= end
      ) {
        const points: number[] = []
        for (let i = 0; i < pointCount; i++) {
          const p = pointsStart + i * bytesPerPoint
          points.push(
            bytesPerPoint === 1
              ? (codestream[p] ?? 0)
              : bytesPerPoint === 2
                ? readU16be(codestream, p)
                : readU32be(codestream, p),
          )
        }
        transforms.set(component, { points, dMin, dMax })
        kept.push(codestream.subarray(last, pos))
        last = end
        stripped = true
      }
    }
    pos = end
  }
  if (!stripped || transforms.size === 0) return { codestream, transforms }
  kept.push(codestream.subarray(last))
  const total = kept.reduce((sum, part) => sum + part.length, 0)
  const merged = new Uint8Array(total)
  let offset = 0
  for (const part of kept) {
    merged.set(part, offset)
    offset += part.length
  }
  // bitDepth 仅用于调用方表达语义；NLT 点表归一化在逆变换阶段按实际位深处理。
  void bitDepth
  return { codestream: merged, transforms }
}

function inverseLj2kSample(transform: Lj2kNltTransform, raw: number, bitDepth: number): number {
  const scale = bitDepth === 32 ? 4294967296 : 65536
  const half = scale / 2
  const last = transform.points.length - 1
  const fdMin = transform.dMin
  const fdMax = transform.dMax
  const delta = (fdMax - fdMin) / last
  const invDelta = 1 / delta
  let t = raw / scale + 0.5
  if (t < fdMin) t = fdMin
  else if (t > fdMax) t = fdMax
  let k = Math.floor((t - fdMin) * invDelta)
  if (k < 0) k = 0
  else if (k > last - 1) k = last - 1
  const dK = fdMin + k * delta
  const tk = (transform.points[k] ?? 0) / scale
  const tk1 = (transform.points[k + 1] ?? 0) / scale
  const z = tk + (t - dK) * invDelta * (tk1 - tk)
  let value = Math.round(z * scale - half)
  if (value < 0) value = -value - (half + 1)
  return value
}

/**
 * 解码单个 EXR HTJ2K/HTJ2K32/LJ2K 扫描线块（compression 10/11/12）。
 * 块格式：MAGIC('HT' 或 LJ2K 的 'HL', 2 字节大端) + PLEN(4 字节大端) + 通道映射(NCH + CS_TO_F[]) + J2K 码流。
 * OpenJPH 输出按像素交错的解压样本，本函数按 CS_TO_F 重排回 EXR 逐扫描线逐通道布局。
 */
async function decodeHtj2kChunk(
  stored: Uint8Array,
  header: ExrHeader,
  rows: number,
): Promise<Uint8Array> {
  if (
    stored.length < 6 ||
    stored[0] !== 0x48 ||
    (stored[1] !== 0x54 && stored[1] !== 0x4c)
  ) {
    throw new Error('EXR HTJ2K 块缺少 HT 头')
  }
  const payloadLength =
    ((stored[2]! << 24) | (stored[3]! << 16) | (stored[4]! << 8) | stored[5]!) >>> 0
  if (payloadLength < 4 || 6 + payloadLength > stored.length) {
    throw new Error('EXR HTJ2K 块头长度无效')
  }
  const payload = stored.subarray(6, 6 + payloadLength)
  const channelCount = (payload[0]! << 8) | payload[1]!
  if (channelCount === 0 || channelCount !== header.channels.length) {
    throw new Error('EXR HTJ2K 通道数不匹配')
  }
  if (2 + channelCount * 2 > payload.length) throw new Error('EXR HTJ2K 通道映射被截断')
  const csToFile: number[] = []
  for (let i = 0; i < channelCount; i++) {
    const fileIndex = (payload[2 + i * 2]! << 8) | payload[3 + i * 2]!
    if (fileIndex >= channelCount) throw new Error('EXR HTJ2K 通道映射越界')
    csToFile.push(fileIndex)
  }
  const pixelType = header.channels[0]!.pixelType
  if (pixelType !== 1) {
    // 现有 OpenJPH WASM 包装层按 16 位写出样本，FLOAT 通道会把高 16 位丢掉并显示成色块；
    // 宁可明确报不支持返回元数据，也不输出错误像素。
    throw new Error('EXR HTJ2K/LJ2K 暂不支持 FLOAT 32 位像素')
  }
  if (header.channels.some((channel) => channel.pixelType !== pixelType)) {
    throw new Error('EXR HTJ2K 暂不支持混合位深通道')
  }
  const sampleSize = pixelType === 1 ? 2 : 4
  const sourceCodestream = stored.subarray(6 + payloadLength)
  if (sourceCodestream.length < 2) throw new Error('EXR HTJ2K 码流为空')
  if (header.compression === 12 && stored[1] !== 0x4c) {
    throw new Error('旧版 LJ2K（v3.5.0/v3.5.1）暂不支持像素解码')
  }
  const prepared =
    stored[1] === 0x4c
      ? prepareLj2kCodestream(sourceCodestream, sampleSize * 8)
      : { codestream: sourceCodestream, transforms: new Map<number, Lj2kNltTransform>() }
  const codestream = prepared.codestream
  if (!canUseOpenJphCodec()) throw new Error('当前环境无法加载 OpenJPH 解码器')
  const codec = await loadOpenJphCodec()
  const decoder = new codec.HTJ2KDecoder!()
  try {
    decoder.getEncodedBuffer(codestream.length).set(codestream)
    decoder.decode()
    const frame = decoder.getFrameInfo()
    if (
      !Number.isFinite(frame.width) ||
      !Number.isFinite(frame.height) ||
      frame.width < header.width ||
      frame.height < rows ||
      frame.componentCount !== channelCount ||
      frame.bitsPerSample !== sampleSize * 8
    ) {
      throw new Error('EXR HTJ2K 解码帧尺寸或位深与文件头不一致')
    }
    const decoded = decoder.getDecodedBuffer()
    const neededBytes = frame.width * frame.height * channelCount * sampleSize
    if (decoded.length < neededBytes) throw new Error('EXR HTJ2K 解码数据不完整')
    const rowBytes = header.channels.length * header.width * sampleSize
    const channelOffsets: number[] = []
    let cursor = 0
    for (let i = 0; i < header.channels.length; i++) {
      channelOffsets.push(cursor)
      cursor += header.width * sampleSize
    }
    const raw = new Uint8Array(rows * rowBytes)
    const decodedView =
      prepared.transforms.size > 0
        ? new DataView(decoded.buffer, decoded.byteOffset, decoded.byteLength)
        : null
    const outputView = prepared.transforms.size > 0 ? new DataView(raw.buffer) : null
    const bitDepth = sampleSize * 8
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < header.width; x++) {
        const pixelBase = (y * frame.width + x) * channelCount
        for (let cs = 0; cs < channelCount; cs++) {
          const src = (pixelBase + cs) * sampleSize
          const fileIndex = csToFile[cs]!
          const dst = y * rowBytes + channelOffsets[fileIndex]! + x * sampleSize
          const transform = prepared.transforms.get(cs)
          if (transform && decodedView && outputView) {
            const rawValue =
              sampleSize === 2 ? decodedView.getInt16(src, true) : decodedView.getInt32(src, true)
            const bits = inverseLj2kSample(transform, rawValue, bitDepth)
            if (sampleSize === 2) outputView.setUint16(dst, bits & 0xffff, true)
            else outputView.setUint32(dst, bits >>> 0, true)
            continue
          }
          for (let b = 0; b < sampleSize; b++) raw[dst + b] = decoded[src + b]!
        }
      }
    }
    return raw
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`EXR HTJ2K 解码失败：${message}`)
  } finally {
    decoder.delete()
  }
}

/**
 * 解码 OpenEXR 扫描线像素（支持 NO_COMPRESSION / RLE / ZIPS / ZIP / PIZ / PXR24 / B44 / B44A / DWAA / DWAB / HTJ2K / HTJ2K32 / LJ2K / ZSTD）。
 */
export async function decodeExrRgba(
  bytes: Uint8Array,
  header: ExrHeader,
): Promise<ExrDecodedImage | null> {
  if (header.compression < 0 || header.compression > 13) {
    return null
  }
  if (header.width * header.height > MAX_PIXELS) {
    throw new Error(`图像像素数超过安全上限（${MAX_PIXELS / 1_000_000} 百万像素）`)
  }
  if (header.channels.some((channel) => channel.xSampling !== 1 || channel.ySampling !== 1)) {
    return null
  }
  const linesPerChunk =
    header.compression === 9 || header.compression === 10 || header.compression === 12
      ? 256
      : header.compression === 4 ||
          header.compression === 6 ||
          header.compression === 7 ||
          header.compression === 8 ||
          header.compression === 11
        ? 32
        : header.compression === 3 || header.compression === 5
          ? 16
          : 1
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
    if (header.compression === 0) {
      if (dataSize < expectedSize) continue
      raw = stored.subarray(0, expectedSize)
    } else if (
      header.compression === 10 ||
      header.compression === 11 ||
      header.compression === 12
    ) {
      if (
        stored.length >= 2 &&
        stored[0] === 0x48 &&
        (stored[1] === 0x54 || stored[1] === 0x4c)
      ) {
        try {
          raw = await decodeHtj2kChunk(stored, header, rows)
        } catch {
          return null
        }
      } else if (dataSize >= expectedSize) {
        raw = stored.subarray(0, expectedSize)
      } else {
        return null
      }
    } else if (header.compression !== 13 && dataSize >= expectedSize) {
      raw = stored.subarray(0, expectedSize)
    } else if (header.compression === 1) {
      raw = decodeRlePixelData(stored, expectedSize)
    } else if (header.compression === 4) {
      raw = pizWordsToScanlines(decodePizChunk(stored, header, rows), header, rows)
    } else if (header.compression === 5) {
      raw = await decodePxr24Chunk(stored, header, rows)
    } else if (header.compression === 6 || header.compression === 7) {
      raw = decodeB44Chunk(stored, header, rows)
    } else if (header.compression === 8 || header.compression === 9) {
      raw = await decodeDwaChunk(stored, header, rows)
    } else if (header.compression === 13) {
      raw = decodeZstdChunk(stored, header, rows)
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
      [
        '无压缩',
        'RLE',
        'ZIPS (1 行)',
        'ZIP (16 行)',
        'PIZ (32 行)',
        'PXR24 (16 行)',
        'B44 (32 行)',
        'B44A (32 行)',
        'DWAA (32 行)',
        'DWAB (256 行)',
        'HTJ2K (256 行)',
        'HTJ2K (32 行)',
        'LJ2K',
        'ZSTD (1 行)',
      ][header.compression] ?? `#${header.compression}`,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
