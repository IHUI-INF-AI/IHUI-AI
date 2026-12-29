// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 压缩包只读目录/解包核心(ZIP / KMZ / TAR / TAR.GZ / GZ / RAR4 / RAR5)。
 * 只做"列目录 + 按条目取字节",不写盘、不解压到磁盘;ZIP 走项目已有 jszip,
 * TAR 自解析 512 字节头(支持 ustar prefix / pax path / GNU 长文件名),GZIP 走浏览器原生 DecompressionStream,
 * RAR4/RAR5 自解析目录头并支持未压缩(store)条目直读;压缩条目会给出明确提示。
 * 预览组件 `archive-preview.tsx` 只负责呈现,不再写第二套归档解析。
 */

import JSZip from 'jszip'
import { normalizeArchivePath } from './archive-path'
import {
  canUseWasmArchiveEngine,
  decodeArchiveWithWasm,
  listArchiveWithWasm,
  type WasmArchiveListingData,
} from './archive-7z-wasm'
import { build7zListing, sevenZipHeaderEncrypted } from './sevenzip-reader'
import { decompressBzip2Bytes, decompressXzBytes, decompressZstdBytes } from './stream-decompress'
import { parseZipDirectory, readZipDirectoryEntry, type ZipDirectoryEntry } from './zip-crypto'

export { normalizeArchivePath } from './archive-path'

export type ArchiveKind =
  | 'zip'
  | 'tar'
  | 'tgz'
  | 'gz'
  | 'rar'
  | 'iso'
  | 'cab'
  | 'cpio'
  | 'ar'
  | '7z'
  | 'xz'
  | 'bz2'
  | 'zst'
  | 'rpm'
  | 'dmg'

export interface ArchiveEntry {
  /** 归档内路径(展示与选择用,已去掉开头的 ./ 与 /) */
  readonly path: string
  /** 解压后大小(字节) */
  readonly size: number
  readonly dir: boolean
  /** ZIP 条目是否带密码（ZipCrypto / WinZip AES） */
  readonly encrypted?: boolean
}

export interface ArchiveListing {
  readonly entries: readonly ArchiveEntry[]
  readonly totalBytes: number
  /** 可选的解析说明(7z 压缩方案/RPM 载荷等),展示在归档头部 */
  readonly note?: string
  /** ZIP/7z/RAR 是否包含加密条目：ArchivePreview 据此展示密码输入框 */
  readonly hasEncryptedEntries?: boolean
  /** 目录头自身已加密（如加密 7z/RAR 头）：需要先输入密码重新读取目录后才能看到条目 */
  readonly needsPassword?: boolean
  read(path: string, password?: string): Promise<Uint8Array>
}

const textDecoder = new TextDecoder('utf-8')

/**
 * 保守判断一段字节是否像 UTF-8 纯文本。
 * 只用于归档内"完全无后缀"的条目(GZ 还原出的裸文件名等)在扩展名无法判型时的兜底;
 * 含 NUL 或非法 UTF-8 的二进制一律返回 false,继续走下载出口。
 */
export function looksLikeUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return true
  const sample = bytes.length > 65536 ? bytes.subarray(0, 65536) : bytes
  if (sample.includes(0)) return false
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(sample, { stream: true })
    return true
  } catch {
    return false
  }
}

function readCString(bytes: Uint8Array, start: number, length: number): string {
  let end = start
  const limit = Math.min(bytes.length, start + length)
  while (end < limit && bytes[end] !== 0) end++
  return textDecoder.decode(bytes.subarray(start, end))
}

function parseOctal(bytes: Uint8Array, start: number, length: number): number {
  const first = bytes[start] ?? 0
  if (first & 0x80) {
    // GNU base-256 大文件长度字段
    let value = first & 0x7f
    for (let i = start + 1; i < start + length; i++) value = value * 256 + (bytes[i] ?? 0)
    return value
  }
  const raw = readCString(bytes, start, length).trim()
  if (!raw) return 0
  const parsed = Number.parseInt(raw, 8)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

function parsePaxRecords(bytes: Uint8Array, start: number, size: number): Map<string, string> {
  const map = new Map<string, string>()
  let pos = start
  const end = Math.min(bytes.length, start + size)
  while (pos < end) {
    let space = pos
    while (space < end && bytes[space] !== 0x20) space++
    if (space >= end) break
    const length = Number.parseInt(textDecoder.decode(bytes.subarray(pos, space)), 10)
    if (!Number.isFinite(length) || length <= 0 || pos + length > end) break
    const record = textDecoder.decode(bytes.subarray(space + 1, pos + length)).replace(/\n$/, '')
    const eq = record.indexOf('=')
    if (eq > 0) map.set(record.slice(0, eq), record.slice(eq + 1))
    pos += length
  }
  return map
}

interface TarRecord extends ArchiveEntry {
  readonly offset: number
}

function parseTar(bytes: Uint8Array): TarRecord[] {
  const records: TarRecord[] = []
  let pos = 0
  let longName: string | null = null
  let pax: Map<string, string> | null = null
  while (pos + 512 <= bytes.length) {
    // 全零块 = 归档结束
    let allZero = true
    for (let i = 0; i < 512 && allZero; i++) {
      if (bytes[pos + i] !== 0) allZero = false
    }
    if (allZero) break
    const rawName = readCString(bytes, pos, 100)
    const size = parseOctal(bytes, pos + 124, 12)
    const type = String.fromCharCode(bytes[pos + 156] || 0x30)
    const prefix = readCString(bytes, pos + 345, 155)
    const dataStart = pos + 512
    const dataSize = Math.min(size, Math.max(0, bytes.length - dataStart))
    const padded = Math.ceil(size / 512) * 512
    if (type === 'L') {
      longName = readCString(bytes, dataStart, dataSize)
    } else if (type === 'x') {
      pax = parsePaxRecords(bytes, dataStart, dataSize)
    } else if (type === 'g') {
      // 全局 pax 头对单文件预览无意义,跳过
    } else {
      let name = rawName
      if (prefix && !rawName.startsWith(`${prefix}/`)) name = `${prefix}/${rawName}`
      if (longName) name = longName
      const paxPath = pax?.get('path')
      if (paxPath) name = paxPath
      longName = null
      pax = null
      const normalized = normalizeArchivePath(name)
      if (normalized && type !== '9') {
        records.push({
          path: normalized,
          size,
          dir: type === '5' || name.endsWith('/'),
          offset: dataStart,
        })
      }
    }
    pos = dataStart + padded
  }
  return records
}

/** gzip 解压单一实现:归档预览与 SVGZ 图片预览共用(浏览器原生 DecompressionStream)。 */
export async function gunzipBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('当前环境不支持 DecompressionStream,gzip 解压不可用')
  }
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function buildTarListing(bytes: Uint8Array): ArchiveListing {
  const records = parseTar(bytes)
  const byPath = new Map(records.map((r) => [r.path, r]))
  const entries: ArchiveEntry[] = records.map(({ path, size, dir }) => ({
    path,
    size,
    dir,
  }))
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    async read(path: string) {
      const hit = byPath.get(normalizeArchivePath(path))
      if (!hit) throw new Error(`归档内不存在条目:${path}`)
      return bytes.slice(
        hit.offset,
        hit.offset + Math.min(hit.size, Math.max(0, bytes.length - hit.offset)),
      )
    },
  }
}

function buildEncryptedZipListing(
  bytes: Uint8Array,
  directory: readonly ZipDirectoryEntry[],
): ArchiveListing {
  const entries: ArchiveEntry[] = []
  const byPath = new Map<string, ZipDirectoryEntry>()
  let totalBytes = 0
  let encryptedCount = 0
  for (const raw of directory) {
    const path = normalizeArchivePath(raw.name)
    if (!path) continue
    const size = raw.dir ? 0 : Math.max(0, raw.uncompressedSize)
    if (!raw.dir) totalBytes += size
    if (raw.encrypted) encryptedCount += 1
    byPath.set(path, raw)
    entries.push({ path, size, dir: raw.dir, ...(raw.encrypted ? { encrypted: true } : {}) })
  }
  return {
    entries,
    totalBytes,
    hasEncryptedEntries: encryptedCount > 0,
    note:
      encryptedCount > 0
        ? `包含 ${encryptedCount} 个加密条目，输入密码后可在内存中解密预览或解压全部（支持 ZipCrypto 与 WinZip AES-128/192/256）。`
        : undefined,
    async read(path: string, password?: string) {
      const key = normalizeArchivePath(path)
      const hit = byPath.get(key) ?? byPath.get(path)
      if (!hit) throw new Error(`压缩包内不存在条目:${path}`)
      return readZipDirectoryEntry(bytes, hit, password)
    },
  }
}

async function buildZipListing(bytes: Uint8Array): Promise<ArchiveListing> {
  let directory: ZipDirectoryEntry[] | null = null
  try {
    directory = parseZipDirectory(bytes)
  } catch {
    directory = null
  }
  if (directory?.some((entry) => entry.encrypted)) {
    return buildEncryptedZipListing(bytes, directory)
  }
  try {
    const zip = await JSZip.loadAsync(bytes)
    const files = Object.values(zip.files)
    const entries: ArchiveEntry[] = []
    let totalBytes = 0
    for (const file of files) {
      const path = normalizeArchivePath(file.name)
      if (!path) continue
      const dir = file.dir
      const meta = (file as unknown as { _data?: { uncompressedSize?: number } })._data
      const size = dir ? 0 : Math.max(0, meta?.uncompressedSize ?? 0)
      if (!dir) totalBytes += size
      entries.push({ path, size, dir })
    }
    return {
      entries,
      totalBytes,
      async read(path: string) {
        const hit = zip.file(normalizeArchivePath(path)) ?? zip.file(path)
        if (!hit) throw new Error(`压缩包内不存在条目:${path}`)
        return hit.async('uint8array')
      },
    }
  } catch (error) {
    // JSZip 对加密 ZIP 会直接报错；已解析出中央目录时统一走自研加密读取链路。
    if (directory && /encrypt|password|密码|加密/i.test(String(error))) {
      return buildEncryptedZipListing(bytes, directory)
    }
    throw error
  }
}

function looksLikeTar(bytes: Uint8Array): boolean {
  return bytes.length >= 512 && asciiAt(bytes, 257, 5) === 'ustar'
}

function buildGzipListing(
  decompressed: Uint8Array,
  sourceName: string,
  suffix = '.gz',
): ArchiveListing {
  if (looksLikeTar(decompressed)) return buildTarListing(decompressed)
  const base = normalizeArchivePath(sourceName).split('/').pop() || 'decompressed'
  const lower = base.toLowerCase()
  let inner = `${base}.out`
  for (const candidate of [suffix, '.tgz', '.tbz2', '.tbz', '.txz', '.tzst']) {
    if (candidate && lower.endsWith(candidate) && base.length > candidate.length) {
      inner = base.slice(0, -candidate.length)
      break
    }
  }
  if (inner === base) inner = `${base}.out`
  const entry: ArchiveEntry = {
    path: inner,
    size: decompressed.byteLength,
    dir: false,
  }
  return {
    entries: [entry],
    totalBytes: decompressed.byteLength,
    note: '已还原压缩流内容',
    async read() {
      return decompressed
    },
  }
}

const RAR4_SIGNATURE = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00]
const RAR5_SIGNATURE = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]

interface RarRecord extends ArchiveEntry {
  readonly offset: number
  readonly packSize: number
  readonly stored: boolean
  readonly encrypted: boolean
}

function startsWithBytes(bytes: Uint8Array, signature: readonly number[]): boolean {
  if (bytes.length < signature.length) return false
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) return false
  }
  return true
}

function readVint(bytes: Uint8Array, start: number): readonly [number, number] {
  let value = 0
  let multiplier = 1
  let cursor = start
  for (let i = 0; i < 6; i++) {
    if (cursor >= bytes.length) throw new Error('RAR 文件头损坏')
    const byte = bytes[cursor] ?? 0
    cursor += 1
    value += (byte & 0x7f) * multiplier
    if ((byte & 0x80) === 0) return [value, cursor]
    multiplier *= 128
  }
  throw new Error('RAR 文件头损坏')
}

function rarUnsupportedMessage(record: RarRecord): string {
  if (record.encrypted) return '该条目已加密，当前仅支持目录浏览，请下载原文件后解压'
  return '该条目使用压缩算法，当前仅支持目录浏览与未压缩条目预览，请下载原文件后解压'
}

function parseRar4(bytes: Uint8Array): RarRecord[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const records: RarRecord[] = []
  let pos = 7
  while (pos + 7 <= bytes.length) {
    const type = bytes[pos + 2] ?? 0
    const flags = view.getUint16(pos + 3, true)
    const headSize = view.getUint16(pos + 5, true)
    if (headSize < 7 || pos + headSize > bytes.length) break
    if (type === 0x7b) break
    if (type === 0x74) {
      if (headSize < 32) throw new Error('RAR 文件头损坏')
      const packSize = view.getUint32(pos + 7, true)
      const unpackSize = view.getUint32(pos + 11, true)
      const method = bytes[pos + 25] ?? 0
      const nameSize = view.getUint16(pos + 26, true)
      const large = (flags & 0x0100) !== 0
      const packHigh = large ? view.getUint32(pos + 32, true) : 0
      const unpackHigh = large ? view.getUint32(pos + 36, true) : 0
      const nameStart = pos + (large ? 40 : 32)
      if (nameStart + nameSize > pos + headSize) throw new Error('RAR 文件头损坏')
      const rawName = textDecoder.decode(bytes.subarray(nameStart, nameStart + nameSize))
      const path = normalizeArchivePath(rawName)
      const dataStart = pos + headSize
      const totalPack = packHigh * 4294967296 + packSize
      const totalUnpack = unpackHigh * 4294967296 + unpackSize
      const isDir = (flags & 0xe0) === 0xe0 || path.endsWith('/')
      if (path) {
        records.push({
          path,
          size: isDir ? 0 : totalUnpack,
          dir: isDir,
          offset: dataStart,
          packSize: totalPack,
          stored: method === 0x30 && (flags & 0x0004) === 0,
          encrypted: (flags & 0x0004) !== 0,
        })
      }
      pos = dataStart + totalPack
    } else {
      pos += headSize
    }
  }
  if (records.length === 0 && bytes.length > 7) {
    // 空归档(只有主头与结束头)也是合法 RAR;只有连主头都没有才判损坏。
    if ((bytes[7 + 2] ?? 0) !== 0x73) throw new Error('RAR 文件头损坏')
  }
  return records
}

function parseRar5(bytes: Uint8Array): RarRecord[] {
  const records: RarRecord[] = []
  let pos = 8
  while (pos + 8 <= bytes.length) {
    if (pos + 4 > bytes.length) break
    const headerSize = readVint(bytes, pos + 4)
    const headerStart = headerSize[1]
    const headerEnd = headerStart + headerSize[0]
    if (headerEnd > bytes.length) throw new Error('RAR 文件头损坏')
    let cursor = headerStart
    const typeField = readVint(bytes, cursor)
    cursor = typeField[1]
    const flagsField = readVint(bytes, cursor)
    cursor = flagsField[1]
    const flags = flagsField[0]
    let extraSize = 0
    let dataSize = 0
    if ((flags & 0x0001) !== 0) {
      const extraField = readVint(bytes, cursor)
      extraSize = extraField[0]
      cursor = extraField[1]
    }
    if ((flags & 0x0002) !== 0) {
      const dataField = readVint(bytes, cursor)
      dataSize = dataField[0]
      cursor = dataField[1]
    }
    const type = typeField[0]
    if (type === 4) throw new Error('RAR 已加密，当前仅支持未加密归档预览')
    if (type === 2) {
      const fileFlagsField = readVint(bytes, cursor)
      cursor = fileFlagsField[1]
      const fileFlags = fileFlagsField[0]
      const unpackField = readVint(bytes, cursor)
      cursor = unpackField[1]
      const unpackedSize = unpackField[0]
      const attrField = readVint(bytes, cursor)
      cursor = attrField[1]
      if ((fileFlags & 0x0002) !== 0) {
        const mtimeField = readVint(bytes, cursor)
        cursor = mtimeField[1]
      }
      if ((fileFlags & 0x0004) !== 0) {
        if (cursor + 4 > headerEnd) throw new Error('RAR 文件头损坏')
        cursor += 4
      }
      const compressionField = readVint(bytes, cursor)
      cursor = compressionField[1]
      const compression = compressionField[0]
      const hostField = readVint(bytes, cursor)
      cursor = hostField[1]
      const nameLengthField = readVint(bytes, cursor)
      cursor = nameLengthField[1]
      const nameLength = nameLengthField[0]
      if (cursor + nameLength > headerEnd) throw new Error('RAR 文件头损坏')
      const rawName = textDecoder.decode(bytes.subarray(cursor, cursor + nameLength))
      const path = normalizeArchivePath(rawName)
      const isDir = (fileFlags & 0x0001) !== 0 || path.endsWith('/')
      const method = (compression >> 7) & 0x07
      const encrypted = (fileFlags & 0x0400) !== 0
      if (path) {
        records.push({
          path,
          size: isDir ? 0 : unpackedSize,
          dir: isDir,
          offset: headerEnd,
          packSize: dataSize,
          stored: method === 0 && !encrypted,
          encrypted,
        })
      }
      pos = headerEnd + dataSize
    } else {
      if (extraSize > headerEnd - cursor) throw new Error('RAR 文件头损坏')
      if (type === 5) break
      pos = headerEnd + dataSize
    }
  }
  return records
}

function buildRarListing(bytes: Uint8Array): ArchiveListing {
  const rar5 = startsWithBytes(bytes, RAR5_SIGNATURE)
  const rar4 = startsWithBytes(bytes, RAR4_SIGNATURE)
  if (!rar4 && !rar5) throw new Error('不是有效的 RAR 压缩包')
  if (bytes.length < (rar5 ? 8 : 7)) throw new Error('RAR 文件头损坏')
  const records = rar5 ? parseRar5(bytes) : parseRar4(bytes)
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
    ...(encryptedCount > 0
      ? {
          hasEncryptedEntries: true,
          note: `包含 ${encryptedCount} 个加密条目，输入密码后可在内存中解锁预览或解压全部。`,
        }
      : {}),
    async read(path: string) {
      const hit = byPath.get(normalizeArchivePath(path))
      if (!hit) throw new Error(`压缩包内不存在条目:${path}`)
      if (hit.encrypted || !hit.stored) throw new Error(rarUnsupportedMessage(hit))
      const available = Math.max(0, bytes.length - hit.offset)
      const length = Math.min(hit.packSize, available)
      if (length <= 0 && hit.size > 0) throw new Error('RAR 条目数据已截断')
      return bytes.slice(hit.offset, hit.offset + length)
    },
  }
}

function asciiAt(bytes: Uint8Array, start: number, length: number): string {
  let out = ''
  for (let i = 0; i < length && start + i < bytes.length; i++) {
    out += String.fromCharCode(bytes[start + i] ?? 0)
  }
  return out
}

function u16leAt(bytes: Uint8Array, start: number): number {
  return (bytes[start] ?? 0) | ((bytes[start + 1] ?? 0) << 8)
}

function u32leAt(bytes: Uint8Array, start: number): number {
  return (
    ((bytes[start] ?? 0) |
      ((bytes[start + 1] ?? 0) << 8) |
      ((bytes[start + 2] ?? 0) << 16) |
      ((bytes[start + 3] ?? 0) << 24)) >>>
    0
  )
}

/** CAB MSZIP 使用 deflate-raw 块;统一走浏览器/运行时原生 DecompressionStream。 */
async function inflateRawBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('当前环境不支持 DecompressionStream,MSZIP 解压不可用')
  }
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const stream = new Blob([copy.buffer])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

interface IsoRecord extends ArchiveEntry {
  readonly offset: number
  readonly length: number
}

function isoNameOf(raw: Uint8Array, joliet: boolean): string {
  let name = joliet ? new TextDecoder('utf-16be').decode(raw) : textDecoder.decode(raw)
  name = name.replace(/;1$/, '').replace(/\.$/, '')
  return name
}

/** 读取 Rock Ridge SUSP 中的 NM 长文件名(支持 CE 续接区)。 */
function readRockRidgeName(
  bytes: Uint8Array,
  start: number,
  end: number,
  blockSize: number,
  depth = 0,
): string | null {
  if (depth > 4) return null
  let result = ''
  let found = false
  let pos = start
  const limit = Math.min(end, bytes.length)
  while (pos + 4 <= limit) {
    const length = bytes[pos] ?? 0
    if (length < 4 || pos + length > limit) break
    const sig = asciiAt(bytes, pos + 1, 2)
    if (sig === 'NM' && length >= 5) {
      found = true
      result += textDecoder.decode(bytes.subarray(pos + 5, pos + length))
    } else if (sig === 'CE' && length >= 28) {
      const block = u32leAt(bytes, pos + 4)
      const offset = u32leAt(bytes, pos + 12)
      const len = u32leAt(bytes, pos + 20)
      const ceStart = block * blockSize + offset
      const ceEnd = Math.min(bytes.length, ceStart + len)
      if (ceStart >= 0 && ceStart < bytes.length && ceEnd > ceStart) {
        const continued = readRockRidgeName(bytes, ceStart, ceEnd, blockSize, depth + 1)
        if (continued !== null) {
          found = true
          result += continued
        }
      }
    }
    pos += length
  }
  return found ? result : null
}

function buildIsoListing(bytes: Uint8Array): ArchiveListing {
  if (bytes.length < 17 * 2048) throw new Error('ISO 镜像头不完整')
  let pvdOffset = -1
  let jolietRoot: { extent: number; length: number } | null = null
  for (let sector = 16; sector < Math.min(32, Math.floor(bytes.length / 2048)); sector++) {
    const off = sector * 2048
    if (asciiAt(bytes, off + 1, 5) !== 'CD001') {
      if (sector === 16) throw new Error('不是有效的 ISO9660 镜像')
      break
    }
    const type = bytes[off] ?? 0
    if (type === 255) break
    if (type === 1 && pvdOffset < 0) pvdOffset = off
    if (type === 2) {
      const escape = asciiAt(bytes, off + 88, 3)
      if (escape === '%/@' || escape === '%/C' || escape === '%/E') {
        jolietRoot = {
          extent: u32leAt(bytes, off + 156 + 2),
          length: u32leAt(bytes, off + 156 + 10),
        }
      }
    }
  }
  if (pvdOffset < 0) throw new Error('ISO9660 主卷描述符缺失')
  const blockSize = u32leAt(bytes, pvdOffset + 128) || 2048
  if (blockSize < 512 || blockSize > 4096) throw new Error('ISO9660 逻辑块大小异常')
  const rootExtent = u32leAt(bytes, pvdOffset + 156 + 2)
  const rootLength = u32leAt(bytes, pvdOffset + 156 + 10)
  if (rootExtent <= 0 || rootLength <= 0) throw new Error('ISO9660 根目录无效')

  const records: IsoRecord[] = []
  const visited = new Set<string>()
  const walk = (extent: number, length: number, prefix: string, joliet: boolean): void => {
    const key = `${extent}:${length}:${joliet ? 1 : 0}`
    if (visited.has(key)) return
    visited.add(key)
    const dirStart = extent * blockSize
    const dirEnd = Math.min(bytes.length, dirStart + length)
    if (dirStart < 0 || dirStart >= bytes.length) return
    let pos = dirStart
    while (pos + 33 <= dirEnd) {
      const recLen = bytes[pos] ?? 0
      if (recLen === 0) {
        const next = (Math.floor(pos / blockSize) + 1) * blockSize
        if (next <= pos) break
        pos = next
        continue
      }
      if (recLen < 33 || pos + recLen > dirEnd) break
      const extentLba = u32leAt(bytes, pos + 2)
      const dataLen = u32leAt(bytes, pos + 10)
      const flags = bytes[pos + 25] ?? 0
      const nameLen = bytes[pos + 32] ?? 0
      const nameStart = pos + 33
      if (nameStart + nameLen > pos + recLen) break
      const rawName = bytes.subarray(nameStart, nameStart + nameLen)
      const isDot = nameLen === 1 && (rawName[0] === 0 || rawName[0] === 1)
      if (!isDot) {
        const suStart = nameStart + nameLen + (nameLen % 2 === 0 ? 1 : 0)
        const rrName = joliet ? null : readRockRidgeName(bytes, suStart, pos + recLen, blockSize)
        let name = rrName ?? isoNameOf(rawName, joliet)
        name = normalizeArchivePath(name)
        const isDir = (flags & 0x02) !== 0
        if (name) {
          const full = prefix ? `${prefix}/${name}` : name
          const offset = extentLba * blockSize
          const fileLen = isDir ? 0 : dataLen
          if (!isDir) {
            if (offset >= 0 && offset <= bytes.length) {
              records.push({ path: full, size: fileLen, dir: false, offset, length: fileLen })
            }
          } else {
            records.push({ path: full, size: 0, dir: true, offset, length: 0 })
            walk(extentLba, dataLen, full, joliet)
          }
        }
      }
      pos += recLen
    }
  }

  walk(rootExtent, rootLength, '', false)
  const hasRrNames = records.some(
    (r) => !/[A-Z0-9_]{1,8}(\.[A-Z0-9_]{1,3})?$/.test(r.path.split('/').pop() ?? ''),
  )
  if (!hasRrNames && jolietRoot) {
    records.length = 0
    visited.clear()
    walk(jolietRoot.extent, jolietRoot.length, '', true)
  }
  const byPath = new Map(records.map((r) => [r.path, r]))
  const entries: ArchiveEntry[] = records.map(({ path, size, dir }) => ({ path, size, dir }))
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    async read(path: string) {
      const hit = byPath.get(normalizeArchivePath(path))
      if (!hit) throw new Error(`ISO 内不存在条目:${path}`)
      if (hit.dir) return new Uint8Array(0)
      return bytes.slice(
        hit.offset,
        hit.offset + Math.min(hit.length, Math.max(0, bytes.length - hit.offset)),
      )
    },
  }
}

interface CabFolder {
  readonly dataStart: number
  readonly dataBlocks: number
  readonly compression: number
}

interface CabRecord extends ArchiveEntry {
  readonly folder: number
  readonly offset: number
}

function buildCabListing(bytes: Uint8Array): ArchiveListing {
  if (bytes.length < 36 || asciiAt(bytes, 0, 4) !== 'MSCF') throw new Error('不是有效的 CAB 压缩包')
  const coffFiles = u32leAt(bytes, 16)
  const cFolders = u16leAt(bytes, 26)
  const cFiles = u16leAt(bytes, 28)
  const folderBase = 36
  if (folderBase + cFolders * 8 > bytes.length) throw new Error('CAB 文件夹表损坏')
  const folders: CabFolder[] = []
  for (let i = 0; i < cFolders; i++) {
    const off = folderBase + i * 8
    folders.push({
      dataStart: u32leAt(bytes, off),
      dataBlocks: u16leAt(bytes, off + 4),
      compression: u16leAt(bytes, off + 6),
    })
  }
  const records: CabRecord[] = []
  let pos = coffFiles
  for (let i = 0; i < cFiles && pos + 16 <= bytes.length; i++) {
    const size = u32leAt(bytes, pos)
    const offset = u32leAt(bytes, pos + 4)
    const folder = u16leAt(bytes, pos + 8)
    const attribs = u16leAt(bytes, pos + 14)
    let nameEnd = pos + 16
    while (nameEnd < bytes.length && bytes[nameEnd] !== 0) nameEnd++
    if (nameEnd >= bytes.length) break
    const rawName = bytes.subarray(pos + 16, nameEnd)
    let name = textDecoder.decode(rawName)
    if (name.includes('\ufffd')) name = Array.from(rawName, (b) => String.fromCharCode(b)).join('')
    const path = normalizeArchivePath(name)
    const isDir = (attribs & 0x10) !== 0 || path.endsWith('/')
    if (path && folder < folders.length) {
      records.push({ path, size: isDir ? 0 : size, dir: isDir, folder, offset })
    }
    pos = nameEnd + 1
  }
  const folderCache = new Map<number, Promise<Uint8Array>>()
  const readFolder = (index: number): Promise<Uint8Array> => {
    const existing = folderCache.get(index)
    if (existing) return existing
    const promise = (async () => {
      const folder = folders[index]
      if (!folder) throw new Error('CAB 文件夹索引无效')
      const type = folder.compression & 0x000f
      if (type !== 0 && type !== 1) {
        throw new Error(
          '该 CAB 使用了不支持的压缩算法,当前仅支持未压缩与 MSZIP 条目预览,请下载原文件后解压',
        )
      }
      const chunks: Uint8Array[] = []
      let cursor = folder.dataStart
      for (let b = 0; b < folder.dataBlocks; b++) {
        if (cursor + 8 > bytes.length) throw new Error('CAB 数据块损坏')
        const cbData = u16leAt(bytes, cursor + 4)
        const cbUncomp = u16leAt(bytes, cursor + 6)
        const dataStart = cursor + 8
        const dataEnd = dataStart + cbData
        if (dataEnd > bytes.length) throw new Error('CAB 数据块损坏')
        const block = bytes.subarray(dataStart, dataEnd)
        if (type === 0) {
          chunks.push(block.slice(0, cbUncomp || block.length))
        } else {
          if (block.length < 2 || asciiAt(block, 0, 2) !== 'CK') throw new Error('CAB MSZIP 块损坏')
          const inflated = await inflateRawBytes(block.subarray(2))
          chunks.push(inflated)
        }
        cursor = dataEnd
      }
      let total = 0
      for (const c of chunks) total += c.length
      const out = new Uint8Array(total)
      let at = 0
      for (const c of chunks) {
        out.set(c, at)
        at += c.length
      }
      return out
    })()
    folderCache.set(index, promise)
    return promise
  }
  const byPath = new Map(records.map((r) => [r.path, r]))
  const entries: ArchiveEntry[] = records.map(({ path, size, dir }) => ({ path, size, dir }))
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    async read(path: string) {
      const hit = byPath.get(normalizeArchivePath(path))
      if (!hit) throw new Error(`CAB 内不存在条目:${path}`)
      if (hit.dir) return new Uint8Array(0)
      const data = await readFolder(hit.folder)
      if (hit.offset + hit.size > data.length) throw new Error('CAB 条目数据已截断')
      return data.slice(hit.offset, hit.offset + hit.size)
    },
  }
}

function buildCpioListing(bytes: Uint8Array): ArchiveListing {
  const records: (Omit<IsoRecord, 'path'> & { path: string })[] = []
  let pos = 0
  let sawHeader = false
  while (pos + 110 <= bytes.length) {
    const magic = asciiAt(bytes, pos, 6)
    if (magic !== '070701' && magic !== '070702') {
      if (!sawHeader) throw new Error('不是有效的 newc/crc CPIO 归档')
      break
    }
    sawHeader = true
    const mode = Number.parseInt(asciiAt(bytes, pos + 14, 8), 16)
    const fileSize = Number.parseInt(asciiAt(bytes, pos + 54, 8), 16)
    const nameSize = Number.parseInt(asciiAt(bytes, pos + 94, 8), 16)
    if (!Number.isFinite(fileSize) || !Number.isFinite(nameSize) || nameSize <= 0) {
      throw new Error('CPIO 文件头损坏')
    }
    const nameStart = pos + 110
    const nameEnd = nameStart + nameSize
    if (nameEnd > bytes.length) throw new Error('CPIO 文件头损坏')
    let name = textDecoder.decode(bytes.subarray(nameStart, nameEnd)).replace(/\0+$/, '')
    const dataStart = Math.ceil(nameEnd / 4) * 4
    const dataEnd = dataStart + fileSize
    if (dataStart > bytes.length || dataEnd > bytes.length) throw new Error('CPIO 条目数据已截断')
    if (name === 'TRAILER!!!') break
    name = normalizeArchivePath(name)
    const isDir = (mode & 0xf000) === 0x4000 || name.endsWith('/')
    if (name) {
      records.push({
        path: name,
        size: isDir ? 0 : fileSize,
        dir: isDir,
        offset: dataStart,
        length: isDir ? 0 : fileSize,
      })
    }
    pos = Math.ceil(dataEnd / 4) * 4
  }
  if (!sawHeader) throw new Error('不是有效的 CPIO 归档')
  const byPath = new Map(records.map((r) => [r.path, r]))
  const entries: ArchiveEntry[] = records.map(({ path, size, dir }) => ({ path, size, dir }))
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    async read(path: string) {
      const hit = byPath.get(normalizeArchivePath(path))
      if (!hit) throw new Error(`CPIO 内不存在条目:${path}`)
      if (hit.dir) return new Uint8Array(0)
      return bytes.slice(hit.offset, hit.offset + hit.length)
    },
  }
}

function buildArListing(bytes: Uint8Array): ArchiveListing {
  if (bytes.length < 8 || asciiAt(bytes, 0, 8) !== '!<arch>\n') {
    throw new Error('不是有效的 ar/deb 归档')
  }
  const records: IsoRecord[] = []
  let gnuNames = ''
  let pos = 8
  while (pos + 60 <= bytes.length) {
    const rawName = asciiAt(bytes, pos, 16).trim()
    const sizeText = asciiAt(bytes, pos + 48, 10).trim()
    if (asciiAt(bytes, pos + 58, 2) !== '`\n') throw new Error('ar 成员头损坏')
    const size = Number.parseInt(sizeText, 10)
    if (!Number.isFinite(size) || size < 0) throw new Error('ar 成员长度损坏')
    let dataStart = pos + 60
    const dataEnd = Math.min(bytes.length, dataStart + size)
    if (rawName === '//') {
      gnuNames = textDecoder.decode(bytes.subarray(dataStart, dataEnd))
      pos = dataStart + size + (size % 2)
      continue
    }
    if (rawName === '/' || rawName === '/SYM64/') {
      pos = dataStart + size + (size % 2)
      continue
    }
    let name = ''
    if (rawName.startsWith('#1/')) {
      const nameLen = Number.parseInt(rawName.slice(3), 10)
      if (!Number.isFinite(nameLen) || nameLen < 0 || dataStart + nameLen > dataEnd) {
        throw new Error('ar 长文件名损坏')
      }
      name = textDecoder.decode(bytes.subarray(dataStart, dataStart + nameLen)).replace(/\0+$/, '')
      dataStart += nameLen
    } else if (/^\/\d+$/.test(rawName)) {
      const offset = Number.parseInt(rawName.slice(1), 10)
      const end = gnuNames.indexOf('/\n', offset)
      name = end >= 0 ? gnuNames.slice(offset, end) : gnuNames.slice(offset).replace(/\n$/, '')
    } else {
      name = rawName.replace(/\/$/, '')
    }
    const path = normalizeArchivePath(name)
    if (path && path !== '/') {
      records.push({
        path,
        size: Math.max(0, dataEnd - dataStart),
        dir: false,
        offset: dataStart,
        length: Math.max(0, dataEnd - dataStart),
      })
    }
    pos = pos + 60 + size + (size % 2)
  }
  const byPath = new Map(records.map((r) => [r.path, r]))
  const entries: ArchiveEntry[] = records.map(({ path, size, dir }) => ({ path, size, dir }))
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    async read(path: string) {
      const hit = byPath.get(normalizeArchivePath(path))
      if (!hit) throw new Error(`归档内不存在条目:${path}`)
      return bytes.slice(hit.offset, hit.offset + hit.length)
    },
  }
}

function u32beAt(bytes: Uint8Array, start: number): number {
  return (
    (((bytes[start] ?? 0) << 24) |
      ((bytes[start + 1] ?? 0) << 16) |
      ((bytes[start + 2] ?? 0) << 8) |
      (bytes[start + 3] ?? 0)) >>>
    0
  )
}

function isRpmHeaderAt(bytes: Uint8Array, offset: number): boolean {
  return (
    offset + 16 <= bytes.length &&
    bytes[offset] === 0x8e &&
    bytes[offset + 1] === 0xad &&
    bytes[offset + 2] === 0xe8 &&
    bytes[offset + 3] === 0x01
  )
}

async function buildRpmListing(bytes: Uint8Array): Promise<ArchiveListing> {
  if (
    bytes.length < 112 ||
    bytes[0] !== 0xed ||
    bytes[1] !== 0xab ||
    bytes[2] !== 0xee ||
    bytes[3] !== 0xdb
  ) {
    throw new Error('不是有效的 RPM 软件包')
  }
  if (!isRpmHeaderAt(bytes, 96)) throw new Error('RPM 签名头损坏')
  const sigIndex = u32beAt(bytes, 96 + 8)
  const sigSize = u32beAt(bytes, 96 + 12)
  const mainStart = Math.ceil((96 + 16 + sigIndex * 16 + sigSize) / 8) * 8
  if (mainStart + 16 > bytes.length || !isRpmHeaderAt(bytes, mainStart)) {
    throw new Error('RPM 主头部损坏')
  }
  const mainIndex = u32beAt(bytes, mainStart + 8)
  const mainSize = u32beAt(bytes, mainStart + 12)
  const payloadStart = Math.ceil((mainStart + 16 + mainIndex * 16 + mainSize) / 8) * 8
  if (payloadStart >= bytes.length) throw new Error('RPM 缺少软件包载荷')
  const payload = bytes.subarray(payloadStart)
  let cpioBytes: Uint8Array
  if (payload[0] === 0x1f && payload[1] === 0x8b) cpioBytes = await gunzipBytes(payload)
  else if (payload[0] === 0xfd && asciiAt(payload, 1, 5) === '7zXZ\0')
    cpioBytes = await decompressXzBytes(payload)
  else if (payload[0] === 0x28 && payload[1] === 0xb5 && payload[2] === 0x2f && payload[3] === 0xfd)
    cpioBytes = decompressZstdBytes(payload)
  else if (payload[0] === 0x42 && payload[1] === 0x5a && payload[2] === 0x68)
    cpioBytes = decompressBzip2Bytes(payload)
  else cpioBytes = payload
  const listing = buildCpioListing(cpioBytes)
  return {
    ...listing,
    note: 'RPM 软件包 · 已解压载荷并列出 CPIO 载荷目录',
  }
}

function lockedArchiveListing(note: string): ArchiveListing {
  return {
    entries: [],
    totalBytes: 0,
    hasEncryptedEntries: true,
    needsPassword: true,
    note,
    async read(path: string) {
      throw new Error(`压缩包目录已加密，请先输入密码解锁后再读取：${path}`)
    },
  }
}

function listingFromWasm(
  data: WasmArchiveListingData,
  bytes: Uint8Array,
  sourceName: string,
  password?: string,
): ArchiveListing {
  return {
    entries: data.entries,
    totalBytes: data.totalBytes,
    hasEncryptedEntries: data.hasEncryptedEntries,
    note: data.note,
    async read(path: string) {
      const decoded = await decodeArchiveWithWasm(bytes, sourceName, password)
      const key = normalizeArchivePath(path)
      const exact = decoded.get(key)
      if (exact) return exact
      const folded = key.toLowerCase()
      for (const [entryPath, content] of decoded) {
        if (normalizeArchivePath(entryPath).toLowerCase() === folded) return content
      }
      throw new Error(`压缩包内不存在条目：${path}`)
    },
  }
}

/**
 * 打开归档为只读目录。
 * @param kind 归档类型(zip / tar / tgz / gz / rar / iso / cab / cpio / ar / 7z / xz / bz2 / zst / rpm)
 * @param bytes 原始文件字节
 * @param sourceName 源文件名(gz/xz/bz2/zst 用于还原内部文件名)
 * @param password 加密压缩包密码（ZIP / 7z / RAR；只在本次调用内存中使用）
 */
export async function openArchive(
  kind: ArchiveKind,
  bytes: Uint8Array,
  sourceName = 'archive',
  password?: string,
): Promise<ArchiveListing> {
  if (kind === 'zip') return buildZipListing(bytes)
  if (kind === 'tar') return buildTarListing(bytes)
  if (kind === 'tgz') return buildTarListing(await gunzipBytes(bytes))
  if (kind === 'rar') {
    try {
      return buildRarListing(bytes)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ''
      if (!/已加密/.test(message) || !canUseWasmArchiveEngine()) throw error
      if (!password) {
        return lockedArchiveListing(
          'RAR 压缩包目录已加密，请输入密码后点击「解锁」读取文件列表，再预览或解压全部。',
        )
      }
      const data = await listArchiveWithWasm(bytes, sourceName, password)
      return listingFromWasm(data, bytes, sourceName, password)
    }
  }
  if (kind === 'iso') return buildIsoListing(bytes)
  if (kind === 'dmg') {
    if (!canUseWasmArchiveEngine()) {
      throw new Error('当前环境不支持加载 DMG 解包引擎（需要浏览器/桌面端环境）')
    }
    const source = sourceName && /\.[a-z0-9]+$/i.test(sourceName) ? sourceName : `${sourceName || 'disk'}.dmg`
    const data = await listArchiveWithWasm(bytes, source)
    return listingFromWasm(data, bytes, source)
  }
  if (kind === 'cab') return buildCabListing(bytes)
  if (kind === 'cpio') return buildCpioListing(bytes)
  if (kind === 'ar') return buildArListing(bytes)
  if (kind === '7z') {
    if (!password && sevenZipHeaderEncrypted(bytes)) {
      return lockedArchiveListing(
        '7z 压缩包目录已加密（文件名列表已加密），请输入密码后点击「解锁」读取文件列表。',
      )
    }
    if (password) {
      if (!canUseWasmArchiveEngine()) throw new Error('当前环境不支持加载 7z 解压引擎')
      const data = await listArchiveWithWasm(bytes, sourceName, password)
      return listingFromWasm(data, bytes, sourceName, password)
    }
    try {
      return build7zListing(bytes)
    } catch (jsError: unknown) {
      if (!canUseWasmArchiveEngine()) throw jsError
      try {
        // 压缩头(0x17 EncodedHeader)无法由轻量 JS 解析器展开，改由随站 7zz WASM 读取目录。
        const data = await listArchiveWithWasm(bytes, sourceName)
        return listingFromWasm(data, bytes, sourceName)
      } catch (wasmError: unknown) {
        const wasmMessage = wasmError instanceof Error ? wasmError.message : ''
        if (/^解压引擎|^当前环境不支持加载解压引擎/.test(wasmMessage)) throw jsError
        throw wasmError
      }
    }
  }
  if (kind === 'rpm') return buildRpmListing(bytes)
  if (kind === 'xz') {
    const decompressed = await decompressXzBytes(bytes)
    return buildGzipListing(decompressed, sourceName, '.xz')
  }
  if (kind === 'bz2') {
    const decompressed = decompressBzip2Bytes(bytes)
    return buildGzipListing(decompressed, sourceName, '.bz2')
  }
  if (kind === 'zst') {
    const decompressed = decompressZstdBytes(bytes)
    return buildGzipListing(decompressed, sourceName, '.zst')
  }
  const decompressed = await gunzipBytes(bytes)
  return buildGzipListing(decompressed, sourceName)
}
