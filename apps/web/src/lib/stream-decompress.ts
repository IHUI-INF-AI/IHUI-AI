// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 压缩流解压单一入口(2026-12-27 第十批)。
 * xz 走 xz-decompress(WASM 内嵌,浏览器可用),zstd 走 fzstd(纯 JS),
 * bzip2 为项目内纯 TypeScript 解码器(不依赖 Node Buffer,浏览器与单测同源)。
 * 只负责把单个压缩流还原为字节,归档目录解析仍归 archive-reader.ts。
 */
import { decompress as zstdDecompress } from 'fzstd'
import { XzReadableStream } from 'xz-decompress'

export async function decompressDeflateBytes(
  bytes: Uint8Array,
  format: 'deflate' | 'deflate-raw' = 'deflate',
): Promise<Uint8Array> {
  const copy = bytes.slice()
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream(format))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function decompressXzBytes(bytes: Uint8Array): Promise<Uint8Array> {
  try {
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const source = new Blob([copy.buffer]).stream()
    const stream = new XzReadableStream(source)
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    throw new Error('XZ 解压失败:文件损坏或不是有效的 xz 压缩流')
  }
}

export function decompressZstdBytes(bytes: Uint8Array): Uint8Array {
  try {
    return zstdDecompress(bytes)
  } catch {
    throw new Error('Zstandard 解压失败:文件损坏或不是有效的 zst 压缩流')
  }
}

const MAX_HUFCODE_BITS = 20
const MIN_GROUPS = 2
const MAX_GROUPS = 6
const GROUP_SIZE = 50

interface Bz2HuffGroup {
  readonly minLen: number
  readonly maxLen: number
  readonly limit: Int32Array
  readonly base: Int32Array
  readonly permute: Uint16Array
}

/**
 * bzip2 纯 TS 解码器:完整还原霍夫曼 + MTF + RLE2 + BWT + RLE1。
 * 与 bzip2 1.0.x 的 BZh1-BZh9 流兼容;随机化(1996 年前)旧流明确报错。
 */
export function decompressBzip2Bytes(input: Uint8Array): Uint8Array {
  if (input.length < 4 || input[0] !== 0x42 || input[1] !== 0x5a || input[2] !== 0x68) {
    throw new Error('不是有效的 bzip2 压缩流(缺少 BZh 文件头)')
  }
  const level = input[3]! - 0x30
  if (level < 1 || level > 9) throw new Error('bzip2 块大小参数超出 1-9 范围')
  const blockLimit = 100000 * level
  let bytePos = 4
  let bitPos = 0

  const readBit = (): number => {
    if (bytePos >= input.length) throw new Error('bzip2 数据意外结束')
    const bit = (input[bytePos]! >> (7 - bitPos)) & 1
    bitPos += 1
    if (bitPos === 8) {
      bitPos = 0
      bytePos += 1
    }
    return bit
  }
  const readBits = (count: number): number => {
    let value = 0
    for (let i = 0; i < count; i++) value = value * 2 + readBit()
    return value
  }
  const readMagic = (): string => {
    let text = ''
    for (let i = 0; i < 6; i++) text += readBits(8).toString(16).padStart(2, '0')
    return text
  }
  const mtf = (table: Uint8Array, index: number): number => {
    const picked = table[index]!
    for (let i = index; i > 0; i--) table[i] = table[i - 1]!
    table[0] = picked
    return picked
  }

  const outputChunks: Uint8Array[] = []
  let totalOut = 0

  for (;;) {
    const magic = readMagic()
    if (magic === '177245385090') {
      readBits(32)
      const merged = new Uint8Array(totalOut)
      let offset = 0
      for (const chunk of outputChunks) {
        merged.set(chunk, offset)
        offset += chunk.length
      }
      return merged
    }
    if (magic !== '314159265359') throw new Error('bzip2 块头签名无效,文件可能已损坏')
    readBits(32) // 块 CRC;输出完整性由上层预览错误卡兜底
    if (readBits(1)) throw new Error('不支持早期的 bzip2 随机化压缩块')
    const origPtr = readBits(24)

    const inUse16 = readBits(16)
    const seqToUnseq: number[] = []
    for (let i = 0; i < 16; i++) {
      if (inUse16 & (1 << (15 - i))) {
        const map = readBits(16)
        for (let j = 0; j < 16; j++) {
          if (map & (1 << (15 - j))) seqToUnseq.push(i * 16 + j)
        }
      }
    }
    const symTotal = seqToUnseq.length
    if (symTotal === 0) throw new Error('bzip2 字符表为空')
    const alphaSize = symTotal + 2
    const groupCount = readBits(3)
    if (groupCount < MIN_GROUPS || groupCount > MAX_GROUPS) {
      throw new Error('bzip2 霍夫曼组数量异常')
    }
    const selectorCount = readBits(15)
    if (selectorCount === 0) throw new Error('bzip2 选择器表为空')

    const selectorMtf = Array.from({ length: groupCount }, (_, i) => i)
    const selectors = new Uint8Array(selectorCount)
    for (let i = 0; i < selectorCount; i++) {
      let j = 0
      while (readBit()) {
        j += 1
        if (j >= groupCount) throw new Error('bzip2 选择器序号越界')
      }
      const picked = selectorMtf[j]!
      for (let k = j; k > 0; k--) selectorMtf[k] = selectorMtf[k - 1]!
      selectorMtf[0] = picked
      selectors[i] = picked
    }

    const groups: Bz2HuffGroup[] = []
    for (let g = 0; g < groupCount; g++) {
      const length = new Uint8Array(alphaSize)
      let current = readBits(5)
      for (let s = 0; s < alphaSize; s++) {
        for (;;) {
          if (current < 1 || current > MAX_HUFCODE_BITS) throw new Error('bzip2 码长异常')
          if (!readBit()) break
          current += readBit() ? -1 : 1
        }
        length[s] = current
      }
      let minLen = length[0]!
      let maxLen = length[0]!
      for (let s = 1; s < alphaSize; s++) {
        if (length[s]! > maxLen) maxLen = length[s]!
        if (length[s]! < minLen) minLen = length[s]!
      }
      const limit = new Int32Array(MAX_HUFCODE_BITS + 3)
      const base = new Int32Array(MAX_HUFCODE_BITS + 2)
      const permute = new Uint16Array(alphaSize)
      const counts = new Int32Array(MAX_HUFCODE_BITS + 1)
      let pp = 0
      for (let len = minLen; len <= maxLen; len++) {
        for (let s = 0; s < alphaSize; s++) if (length[s] === len) permute[pp++] = s
      }
      for (let s = 0; s < alphaSize; s++) counts[length[s]!]! += 1
      pp = 0
      let cumulative = 0
      for (let len = minLen; len < maxLen; len++) {
        pp += counts[len]!
        limit[len] = pp - 1
        pp *= 2
        cumulative += counts[len]!
        base[len + 1] = pp - cumulative
      }
      limit[maxLen + 1] = 0x7fffffff
      limit[maxLen] = pp + counts[maxLen]! - 1
      base[minLen] = 0
      groups.push({ minLen, maxLen, limit, base, permute })
    }

    const mtfSymbol = new Uint8Array(256)
    for (let i = 0; i < 256; i++) mtfSymbol[i] = i
    const byteCount = new Uint32Array(256)
    const dbuf = new Uint32Array(blockLimit)
    let dbufCount = 0
    let runPos = 0
    let runTotal = 0
    let selectorIndex = 0
    let groupLeft = 0
    let group = groups[0]!

    for (;;) {
      if (groupLeft === 0) {
        groupLeft = GROUP_SIZE
        if (selectorIndex >= selectorCount) throw new Error('bzip2 选择器耗尽')
        group = groups[selectors[selectorIndex++]!]!
      }
      groupLeft -= 1
      let code = readBits(group.minLen)
      let len = group.minLen
      while (code > group.limit[len]!) {
        len += 1
        if (len > group.maxLen) throw new Error('bzip2 霍夫曼解码越界')
        code = (code << 1) | readBit()
      }
      const index = code - group.base[len]!
      if (index < 0 || index >= alphaSize) throw new Error('bzip2 符号索引越界')
      const nextSym = group.permute[index]!
      if (nextSym === 0 || nextSym === 1) {
        if (!runPos) {
          runPos = 1
          runTotal = 0
        }
        runTotal += nextSym === 0 ? runPos : runPos * 2
        runPos <<= 1
        if (runTotal > blockLimit) throw new Error('bzip2 重复游程越界')
        continue
      }
      if (runPos) {
        runPos = 0
        if (dbufCount + runTotal > blockLimit) throw new Error('bzip2 块内容超出上限')
        const uc = seqToUnseq[mtfSymbol[0]!]!
        byteCount[uc]! += runTotal
        for (let k = 0; k < runTotal; k++) dbuf[dbufCount++] = uc
      }
      if (nextSym > symTotal) break
      if (dbufCount >= blockLimit) throw new Error('bzip2 块内容超出上限')
      const picked = mtf(mtfSymbol, nextSym - 1)
      const uc = seqToUnseq[picked]!
      byteCount[uc]! += 1
      dbuf[dbufCount++] = uc
    }

    if (origPtr < 0 || origPtr >= dbufCount) throw new Error('bzip2 BWT 初始指针越界')
    if (dbufCount === 0) continue

    let cumulative = 0
    for (let i = 0; i < 256; i++) {
      const count = cumulative + byteCount[i]!
      byteCount[i] = cumulative
      cumulative = count
    }
    for (let i = 0; i < dbufCount; i++) {
      const uc = dbuf[i]! & 0xff
      const target = byteCount[uc]!
      byteCount[uc] = target + 1
      // in-place BWT 链:低 8 位必须保留原 L 列字节,高 24 位写入下一个行号
      dbuf[target] = (dbuf[target]! & 0xff) | (i << 8)
    }

    const blockOut: number[] = []
    let pos = dbuf[origPtr]!
    let current = pos & 0xff
    pos >>= 8
    let run = -1
    let remaining = dbufCount
    while (remaining > 0) {
      remaining -= 1
      const previous = current
      pos = dbuf[pos]!
      current = pos & 0xff
      pos >>= 8
      let copies = 1
      let outByte = current
      if (run++ === 3) {
        copies = current
        outByte = previous
        current = -1
      }
      for (let k = 0; k < copies; k++) blockOut.push(outByte)
      if (current !== previous) run = 0
    }
    if (blockOut.length > 0) {
      outputChunks.push(Uint8Array.from(blockOut))
      totalOut += blockOut.length
    }
  }
}
