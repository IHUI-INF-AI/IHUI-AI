// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 压缩包只读目录/解包核心(ZIP / TAR / TAR.GZ / GZ)。
 * 只做"列目录 + 按条目取字节",不写盘、不解压到磁盘;ZIP 走项目已有 jszip,
 * TAR 自解析 512 字节头(支持 ustar prefix / pax path / GNU 长文件名),GZIP 走浏览器原生 DecompressionStream。
 * 预览组件 `archive-preview.tsx` 只负责呈现,不再写第二套归档解析。
 */

import JSZip from 'jszip'

export type ArchiveKind = 'zip' | 'tar' | 'tgz' | 'gz'

export interface ArchiveEntry {
  /** 归档内路径(展示与选择用,已去掉开头的 ./ 与 /) */
  readonly path: string
  /** 解压后大小(字节) */
  readonly size: number
  readonly dir: boolean
}

export interface ArchiveListing {
  readonly entries: readonly ArchiveEntry[]
  readonly totalBytes: number
  read(path: string): Promise<Uint8Array>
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

function normalizePath(raw: string): string {
  return raw
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '')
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
      const normalized = normalizePath(name)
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
  const entries: ArchiveEntry[] = records.map(({ path, size, dir }) => ({ path, size, dir }))
  return {
    entries,
    totalBytes: entries.reduce((sum, e) => sum + (e.dir ? 0 : e.size), 0),
    async read(path: string) {
      const hit = byPath.get(normalizePath(path))
      if (!hit) throw new Error(`归档内不存在条目:${path}`)
      return bytes.slice(
        hit.offset,
        hit.offset + Math.min(hit.size, Math.max(0, bytes.length - hit.offset)),
      )
    },
  }
}

async function buildZipListing(bytes: Uint8Array): Promise<ArchiveListing> {
  const zip = await JSZip.loadAsync(bytes)
  const files = Object.values(zip.files)
  const entries: ArchiveEntry[] = []
  let totalBytes = 0
  for (const file of files) {
    const path = normalizePath(file.name)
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
      const hit = zip.file(normalizePath(path)) ?? zip.file(path)
      if (!hit) throw new Error(`压缩包内不存在条目:${path}`)
      return hit.async('uint8array')
    },
  }
}

function buildGzipListing(decompressed: Uint8Array, sourceName: string): ArchiveListing {
  const base = normalizePath(sourceName).split('/').pop() || 'decompressed'
  const inner = base.toLowerCase().endsWith('.gz')
    ? base.slice(0, -3) || `${base}.out`
    : `${base}.out`
  const entry: ArchiveEntry = { path: inner, size: decompressed.byteLength, dir: false }
  return {
    entries: [entry],
    totalBytes: decompressed.byteLength,
    async read() {
      return decompressed
    },
  }
}

/**
 * 打开归档为只读目录。
 * @param kind 归档类型(zip / tar / tgz / gz)
 * @param bytes 原始文件字节
 * @param sourceName 源文件名(gz 用于还原内部文件名)
 */
export async function openArchive(
  kind: ArchiveKind,
  bytes: Uint8Array,
  sourceName = 'archive',
): Promise<ArchiveListing> {
  if (kind === 'zip') return buildZipListing(bytes)
  if (kind === 'tar') return buildTarListing(bytes)
  if (kind === 'tgz') return buildTarListing(await gunzipBytes(bytes))
  const decompressed = await gunzipBytes(bytes)
  return buildGzipListing(decompressed, sourceName)
}
