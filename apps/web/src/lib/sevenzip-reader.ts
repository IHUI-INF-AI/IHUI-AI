// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 7z 归档只读目录解析(2026-12-27 第十批)。
 * 支持 7z header 的 PackInfo / UnpackInfo / SubStreamsInfo / FilesInfo 结构,
 * 可列出文件名、目录与解压后大小;未压缩(Copy coder)条目可直接读取,
 * LZMA/LZMA2 等压缩条目与现有 RAR 相同只做目录浏览并提示下载后解压。
 */
import type { ArchiveEntry, ArchiveListing } from './archive-reader'

const utf16 = new TextDecoder('utf-16le')

const SEVEN_ZIP_AES_CODER_ID = '06f10701'

interface SevenZipFolder {
  readonly coderIds: string[]
  readonly unpackSize: number
  readonly packStart: number
  readonly packSize: number
  readonly copy: boolean
  readonly encrypted: boolean
}

interface SevenZipRecord extends ArchiveEntry {
  readonly folderIndex: number
  readonly offsetInFolder: number
}

class Cursor {
  pos: number
  constructor(
    private readonly bytes: Uint8Array,
    start: number,
  ) {
    this.pos = start
  }
  eof(): boolean {
    return this.pos >= this.bytes.length
  }
  peek(): number {
    return this.bytes[this.pos] ?? 0
  }
  byte(): number {
    if (this.pos >= this.bytes.length) throw new Error('7z 头数据已截断')
    return this.bytes[this.pos++] ?? 0
  }
  u32(): number {
    const value =
      ((this.bytes[this.pos] ?? 0) |
        ((this.bytes[this.pos + 1] ?? 0) << 8) |
        ((this.bytes[this.pos + 2] ?? 0) << 16) |
        ((this.bytes[this.pos + 3] ?? 0) << 24)) >>>
      0
    this.pos += 4
    return value
  }
  /** 7z 变长 UINT64:首字节前缀 1 的个数决定后续字节数,值按小端拼接。 */
  number(): number {
    const first = this.byte()
    let mask = 0x80
    let value = 0
    for (let i = 0; i < 8; i++) {
      if ((first & mask) === 0) {
        const high = first & (mask - 1)
        return value + high * 2 ** (i * 8)
      }
      value += this.byte() * 2 ** (i * 8)
      mask >>= 1
    }
    return value
  }
  skip(count: number): void {
    this.pos += Math.max(0, count)
    if (this.pos > this.bytes.length) throw new Error('7z 头数据已截断')
  }
  take(count: number): Uint8Array {
    if (count < 0 || this.pos + count > this.bytes.length) throw new Error('7z 头数据已截断')
    const out = this.bytes.subarray(this.pos, this.pos + count)
    this.pos += count
    return out
  }
}

function readBitVector(c: Cursor, bitCount: number): boolean[] {
  const flags: boolean[] = []
  let byte = 0
  for (let i = 0; i < bitCount; i++) {
    if (i % 8 === 0) byte = c.byte()
    flags.push((byte & (0x80 >> (i % 8))) !== 0)
  }
  return flags
}

/** 跳过 7z CRC 表:首字节 allAreDefined,否则按位图读取定义项,每项 4 字节 CRC。 */
function skipCrcBlock(c: Cursor, itemCount: number): void {
  const allDefined = c.byte() !== 0
  let defined = itemCount
  if (!allDefined) {
    defined = 0
    let byte = 0
    for (let i = 0; i < itemCount; i++) {
      if (i % 8 === 0) byte = c.byte()
      if ((byte & (0x80 >> (i % 8))) !== 0) defined += 1
    }
  }
  c.skip(defined * 4)
}

function skipArchiveProperties(c: Cursor): void {
  for (;;) {
    const id = c.byte()
    if (id === 0) return
    const size = c.number()
    c.skip(size)
  }
}

interface StreamsInfo {
  folders: SevenZipFolder[]
  streamSizes: number[]
  subStreamCounts: number[]
  subStreamSizes: number[]
}

function parsePackInfo(c: Cursor, info: StreamsInfo): void {
  const packPos = c.number()
  const numPackStreams = c.number()
  const packSizes: number[] = []
  for (;;) {
    const id = c.byte()
    if (id === 0) break
    if (id === 0x09) {
      for (let i = 0; i < numPackStreams; i++) packSizes.push(c.number())
    } else if (id === 0x0a) {
      skipCrcBlock(c, numPackStreams)
    } else {
      throw new Error('7z PackInfo 含未知字段')
    }
  }
  info.streamSizes = packSizes
  info.folders = info.folders ?? []
  Object.defineProperty(info, 'packPos', { value: packPos, configurable: true })
}

function parseFolder(
  c: Cursor,
): Omit<SevenZipFolder, 'unpackSize' | 'packStart' | 'packSize' | 'encrypted'> {
  const numCoders = c.number()
  const coderIds: string[] = []
  let totalIn = 0
  let totalOut = 0
  for (let i = 0; i < numCoders; i++) {
    const flags = c.byte()
    const idSize = flags & 0x0f
    // 标志位 0x10 = 复杂编码器(需读取多输入/多输出流数量);未置位为单入单出
    const isSimple = (flags & 0x10) === 0
    const hasAttrs = (flags & 0x20) !== 0
    if (idSize === 0) throw new Error('7z coder 标识为空')
    const idBytes = c.take(idSize)
    coderIds.push(Array.from(idBytes, (b) => b.toString(16).padStart(2, '0')).join(''))
    if (isSimple) {
      totalIn += 1
      totalOut += 1
    } else {
      totalIn += c.number()
      totalOut += c.number()
    }
    if (hasAttrs) {
      const propsSize = c.number()
      c.skip(propsSize)
    }
  }
  if (totalOut < 1) throw new Error('7z 文件夹没有输出流')
  for (let i = 0; i < totalOut - 1; i++) {
    c.number()
    c.number()
  }
  const packStreamCount = totalIn - (totalOut - 1)
  if (packStreamCount < 1) throw new Error('7z 文件夹缺少输入流')
  if (packStreamCount > 1) {
    for (let i = 0; i < packStreamCount; i++) c.number()
  }
  return { coderIds, copy: numCoders === 1 && coderIds[0] === '00' }
}

function parseUnpackInfo(c: Cursor, info: StreamsInfo): void {
  const id = c.byte()
  if (id !== 0x0b) throw new Error('7z 缺少文件夹定义')
  const numFolders = c.number()
  const external = c.byte()
  if (external !== 0) throw new Error('7z 不支持外部文件夹定义')
  const folders: Omit<SevenZipFolder, 'unpackSize' | 'packStart' | 'packSize' | 'encrypted'>[] = []
  for (let i = 0; i < numFolders; i++) folders.push(parseFolder(c))
  const next = c.byte()
  if (next !== 0x0c) throw new Error('7z 缺少解压尺寸表')
  const unpackSizes: number[] = []
  for (let i = 0; i < numFolders; i++) {
    const coderCount = folders[i]!.coderIds.length
    let size = 0
    for (let k = 0; k < coderCount; k++) size = c.number()
    unpackSizes.push(size)
  }
  for (;;) {
    const field = c.byte()
    if (field === 0) break
    if (field === 0x0a) skipCrcBlock(c, numFolders)
    else throw new Error('7z UnpackInfo 含未知字段')
  }
  const packPos = (info as unknown as { readonly packPos?: number }).packPos ?? 0
  // packPos 相对 32 字节签名头之后的首字节计数
  let packOffset = 32 + packPos
  let packIndex = 0
  info.folders = folders.map((folder, index) => {
    const packSize = info.streamSizes[packIndex++] ?? 0
    const folderInfo: SevenZipFolder = {
      ...folder,
      unpackSize: unpackSizes[index] ?? 0,
      packStart: packOffset,
      packSize,
      encrypted: folder.coderIds.includes(SEVEN_ZIP_AES_CODER_ID),
    }
    packOffset += packSize
    return folderInfo
  })
}

function parseSubStreamsInfo(c: Cursor, info: StreamsInfo): void {
  const folderCount = info.folders.length
  const counts = new Array<number>(folderCount).fill(1)
  const sizes: number[] = []
  let nextField = c.peek()
  if (nextField === 0x0d) {
    c.byte()
    for (let i = 0; i < folderCount; i++) counts[i] = c.number()
    nextField = c.peek()
  }
  if (nextField === 0x09) {
    c.byte()
    for (let i = 0; i < folderCount; i++) {
      const count = counts[i] ?? 1
      let sum = 0
      for (let k = 0; k < count - 1; k++) {
        const size = c.number()
        sizes.push(size)
        sum += size
      }
      if (count === 1) {
        sizes.push(info.folders[i]?.unpackSize ?? 0)
      } else {
        const last = Math.max(0, (info.folders[i]?.unpackSize ?? 0) - sum)
        sizes.push(last)
      }
    }
    nextField = c.peek()
  } else {
    for (let i = 0; i < folderCount; i++) {
      const count = counts[i] ?? 1
      for (let k = 0; k < count; k++) {
        sizes.push(k === count - 1 ? (info.folders[i]?.unpackSize ?? 0) : 0)
      }
    }
  }
  const totalSubStreams = counts.reduce((sum, n) => sum + n, 0)
  for (;;) {
    if (c.peek() === 0x0a) {
      c.byte()
      skipCrcBlock(c, totalSubStreams)
      continue
    }
    if (c.peek() === 0) {
      c.byte()
      break
    }
    break
  }
  info.subStreamCounts = counts
  info.subStreamSizes = sizes
}

function parseStreamsInfo(c: Cursor, info: StreamsInfo): void {
  for (;;) {
    if (c.eof()) break
    const id = c.peek()
    if (id === 0x06) {
      c.byte()
      parsePackInfo(c, info)
    } else if (id === 0x07) {
      c.byte()
      parseUnpackInfo(c, info)
    } else if (id === 0x08) {
      c.byte()
      parseSubStreamsInfo(c, info)
    } else if (id === 0) {
      c.byte()
      break
    } else if (id === 0x0a) {
      c.byte()
      const count = c.number()
      c.skip(count * 4)
    } else {
      throw new Error('7z StreamsInfo 含未知字段')
    }
  }
}

function parseFilesInfo(
  c: Cursor,
  info: StreamsInfo,
): { names: string[]; emptyStream: boolean[]; emptyFile: boolean[] } {
  const numFiles = c.number()
  const names: string[] = []
  let emptyStream: boolean[] = []
  let emptyFile: boolean[] = []
  for (;;) {
    const propType = c.byte()
    if (propType === 0) break
    const propSize = c.number()
    const end = c.pos + propSize
    if (end > c.pos + propSize || end > c.pos + 10_000_000) throw new Error('7z 文件属性损坏')
    if (propType === 0x11) {
      const external = c.byte()
      if (external !== 0) throw new Error('7z 不支持外部文件名表')
      const raw = c.take(end - c.pos)
      let start = 0
      for (let i = 0; i < numFiles; i++) {
        let stop = start
        while (stop + 1 < raw.length && !(raw[stop] === 0 && raw[stop + 1] === 0)) stop += 2
        names.push(utf16.decode(raw.subarray(start, stop)).replace(/\0+$/, ''))
        start = Math.min(raw.length, stop + 2)
      }
      c.pos = end
    } else if (propType === 0x0e) {
      emptyStream = readBitVector(c, numFiles)
      c.pos = end
    } else if (propType === 0x0f) {
      const emptyCount = emptyStream.filter(Boolean).length
      emptyFile = readBitVector(c, emptyCount)
      c.pos = end
    } else {
      c.pos = end
    }
  }
  void info
  return { names, emptyStream, emptyFile }
}

function normalizeEntryPath(raw: string): string {
  return raw
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '')
}

export function isSevenZip(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 32 &&
    bytes[0] === 0x37 &&
    bytes[1] === 0x7a &&
    bytes[2] === 0xbc &&
    bytes[3] === 0xaf &&
    bytes[4] === 0x27 &&
    bytes[5] === 0x1c
  )
}

/** 判断 7z 的编码头(0x17 EncodedHeader)是否用 AES 加密——此时未输入密码看不到文件名。 */
export function sevenZipHeaderEncrypted(bytes: Uint8Array): boolean {
  if (!isSevenZip(bytes)) return false
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const nextOffset = Number(view.getBigUint64(12, true))
    const nextSize = Number(view.getBigUint64(20, true))
    if (nextOffset < 0 || nextSize <= 0 || 32 + nextOffset + nextSize > bytes.length) return false
    const c = new Cursor(bytes, 32 + nextOffset)
    if (c.byte() !== 0x17) return false
    const info: StreamsInfo = {
      folders: [],
      streamSizes: [],
      subStreamCounts: [],
      subStreamSizes: [],
    }
    parseStreamsInfo(c, info)
    return info.folders.some((folder) => folder.coderIds.includes(SEVEN_ZIP_AES_CODER_ID))
  } catch {
    return false
  }
}

export function build7zListing(bytes: Uint8Array): ArchiveListing {
  if (!isSevenZip(bytes)) throw new Error('不是有效的 7z 压缩包')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const nextOffset = Number(view.getBigUint64(12, true))
  const nextSize = Number(view.getBigUint64(20, true))
  if (nextOffset < 0 || nextSize <= 0 || 32 + nextOffset + nextSize > bytes.length) {
    throw new Error('7z 头部信息不完整')
  }
  const c = new Cursor(bytes, 32 + nextOffset)
  const headerId = c.byte()
  if (headerId === 0x17) {
    throw new Error(
      '该 7z 使用压缩头部编码(LZMA/LZMA2),当前仅支持明文头部 7z 的目录预览,请下载后用 7-Zip/WinRAR 解压',
    )
  }
  if (headerId !== 0x01) throw new Error('7z 头标识无效')
  const info: StreamsInfo = {
    folders: [],
    streamSizes: [],
    subStreamCounts: [],
    subStreamSizes: [],
  }
  let names: string[] = []
  let emptyStream: boolean[] = []
  let emptyFile: boolean[] = []
  for (;;) {
    if (c.eof()) break
    const id = c.peek()
    if (id === 0x02) {
      c.byte()
      skipArchiveProperties(c)
    } else if (id === 0x03) {
      c.byte()
      parseStreamsInfo(c, info)
    } else if (id === 0x04) {
      c.byte()
      parseStreamsInfo(c, info)
    } else if (id === 0x05) {
      c.byte()
      const parsed = parseFilesInfo(c, info)
      names = parsed.names
      emptyStream = parsed.emptyStream
      emptyFile = parsed.emptyFile
    } else if (id === 0) {
      break
    } else {
      throw new Error('7z 头包含无法识别的区块')
    }
  }
  if (names.length === 0) throw new Error('7z 未找到文件列表')

  const records: SevenZipRecord[] = []
  const streamEntries: { folderIndex: number; offset: number; size: number }[] = []
  let flatStream = 0
  for (let folderIndex = 0; folderIndex < info.folders.length; folderIndex++) {
    const count = info.subStreamCounts[folderIndex] ?? 1
    let offset = 0
    for (let k = 0; k < count; k++) {
      const size = info.subStreamSizes[flatStream++] ?? 0
      streamEntries.push({ folderIndex, offset, size })
      offset += size
    }
  }
  let streamCursor = 0
  let emptyCursor = 0
  for (let i = 0; i < names.length; i++) {
    const path = normalizeEntryPath(names[i] ?? '')
    if (!path) continue
    if (emptyStream[i]) {
      const isFile = emptyFile[emptyCursor++] ?? false
      records.push({ path, size: 0, dir: !isFile, folderIndex: -1, offsetInFolder: 0 })
    } else {
      const stream = streamEntries[streamCursor++] ?? { folderIndex: 0, offset: 0, size: 0 }
      const encrypted = info.folders[stream.folderIndex]?.encrypted === true
      records.push({
        path,
        size: stream.size,
        dir: false,
        ...(encrypted ? { encrypted: true } : {}),
        folderIndex: stream.folderIndex,
        offsetInFolder: stream.offset,
      })
    }
  }
  const byPath = new Map(records.map((r) => [r.path, r]))
  const entries: ArchiveEntry[] = records.map(({ path, size, dir, encrypted }) => ({
    path,
    size,
    dir,
    ...(encrypted ? { encrypted: true } : {}),
  }))
  const encryptedCount = entries.filter((entry) => entry.encrypted).length
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    hasEncryptedEntries: encryptedCount > 0,
    note: `7z · ${info.folders.length} 个压缩文件夹${
      encryptedCount > 0 ? ` · 含 ${encryptedCount} 个加密条目` : ''
    } · 支持解压到本地`,
    async read(path: string) {
      const hit = byPath.get(normalizeEntryPath(path))
      if (!hit) throw new Error(`7z 内不存在条目:${path}`)
      if (hit.dir) return new Uint8Array(0)
      const folder = info.folders[hit.folderIndex]
      if (!folder) throw new Error('7z 文件夹索引无效')
      if (!folder.copy) {
        throw new Error('该 7z 条目使用 LZMA/LZMA2 压缩,当前支持目录浏览,请下载原文件后解压')
      }
      const start = folder.packStart + hit.offsetInFolder
      const end = start + hit.size
      if (start < 0 || end > bytes.length) throw new Error('7z 条目数据已截断')
      return bytes.slice(start, end)
    },
  }
}
