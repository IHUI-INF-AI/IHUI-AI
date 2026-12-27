// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * SQLite 数据库只读浏览核心(2026-12-27 第十批)。
 * 纯 TypeScript 解析 SQLite 3 文件头、sqlite_master 与表 B-Tree,支持溢出页、
 * 常见整数/浮点/文本/二进制列;单表默认最多读取 200 行,不写盘、不依赖 WASM。
 */

export type SqliteValue = string | number | null | Uint8Array

export interface SqliteTableInfo {
  readonly type: 'table' | 'view' | 'index' | 'trigger'
  readonly name: string
  readonly tableName: string
  readonly rootPage: number
  readonly sql: string
}

export interface SqliteTableData {
  readonly columns: string[]
  readonly rows: SqliteValue[][]
  readonly truncated: boolean
}

export interface SqliteDatabase {
  readonly pageSize: number
  readonly pageCount: number
  readonly encoding: 'UTF-8' | 'UTF-16le' | 'UTF-16be'
  readonly tables: SqliteTableInfo[]
  readTable(name: string, maxRows?: number): SqliteTableData
}

const MAGIC = 'SQLite format 3\0'

/** SQLite 变长整数:支持 1-9 字节,返回数值与下一偏移。 */
function varintAt(bytes: Uint8Array, start: number): readonly [number, number] {
  let value = 0n
  let pos = start
  for (let i = 0; i < 9; i++) {
    const byte = bytes[pos]
    if (byte === undefined) throw new Error('SQLite 变长整数被截断')
    pos += 1
    if (i === 8) {
      value = (value << 8n) | BigInt(byte)
      break
    }
    value = (value << 7n) | BigInt(byte & 0x7f)
    if ((byte & 0x80) === 0) break
  }
  return [Number(BigInt.asIntN(64, value)), pos]
}

function u16be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0)
}

function u32be(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  )
}

function decodeText(raw: Uint8Array, encoding: SqliteDatabase['encoding']): string {
  if (encoding === 'UTF-8') return new TextDecoder('utf-8').decode(raw)
  return new TextDecoder(encoding === 'UTF-16le' ? 'utf-16le' : 'utf-16be').decode(raw)
}

function readSerial(
  bytes: Uint8Array,
  offset: number,
  serial: number,
  encoding: SqliteDatabase['encoding'],
): SqliteValue {
  if (serial === 0) return null
  if (serial === 8) return 0
  if (serial === 9) return 1
  if (serial >= 1 && serial <= 6) {
    let value = 0n
    const length = [0, 1, 2, 3, 4, 6, 8][serial] ?? 0
    for (let i = 0; i < length; i++) value = (value << 8n) | BigInt(bytes[offset + i] ?? 0)
    const signed = BigInt.asIntN(length * 8, value)
    return Number(signed)
  }
  if (serial === 7) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8)
    return view.getFloat64(0, false)
  }
  if (serial >= 12 && serial % 2 === 0) {
    const length = (serial - 12) / 2
    return bytes.slice(offset, offset + length)
  }
  if (serial >= 13 && serial % 2 === 1) {
    const length = (serial - 13) / 2
    return decodeText(bytes.subarray(offset, offset + length), encoding)
  }
  throw new Error(`SQLite 未知字段类型 ${serial}`)
}

function serialLength(serial: number): number {
  if (serial === 0 || serial === 8 || serial === 9) return 0
  if (serial === 1) return 1
  if (serial === 2) return 2
  if (serial === 3) return 3
  if (serial === 4) return 4
  if (serial === 5) return 6
  if (serial === 6 || serial === 7) return 8
  if (serial >= 12) return Math.floor((serial - (serial % 2 === 0 ? 12 : 13)) / 2)
  return 0
}

/**
 * 解析 SQLite 文件为可读数据库对象。
 * 解析失败(非 SQLite/损坏)直接抛错,由预览组件显示错误卡。
 */
export function readSqliteDatabase(bytes: Uint8Array): SqliteDatabase {
  if (bytes.length < 100) throw new Error('SQLite 文件过短')
  const magic = new TextDecoder('ascii').decode(bytes.subarray(0, 16))
  if (magic !== MAGIC) throw new Error('不是有效的 SQLite 3 数据库文件')
  const rawPageSize = u16be(bytes, 16)
  const pageSize = rawPageSize === 1 ? 65536 : rawPageSize
  if (pageSize < 512 || (pageSize & (pageSize - 1)) !== 0) {
    throw new Error('SQLite 页大小无效')
  }
  const reserved = bytes[20] ?? 0
  const usable = pageSize - reserved
  if (usable < 480) throw new Error('SQLite 可用页空间异常')
  const declaredPages = u32be(bytes, 28)
  const pageCount = declaredPages || Math.floor(bytes.length / pageSize)
  if (pageCount === 0 || (pageCount - 1) * pageSize + 100 > bytes.length) {
    throw new Error('SQLite 页数量超出文件长度')
  }
  const encodingCode = u32be(bytes, 56)
  const encoding: SqliteDatabase['encoding'] =
    encodingCode === 2 ? 'UTF-16le' : encodingCode === 3 ? 'UTF-16be' : 'UTF-8'

  const pageOffset = (pageNo: number): number => {
    if (pageNo < 1 || pageNo > pageCount) throw new Error('SQLite 页号越界')
    return (pageNo - 1) * pageSize
  }

  const collectPayload = (
    start: number,
    payloadSize: number,
    localSize: number,
    pageEnd: number,
  ): Uint8Array => {
    const out = new Uint8Array(payloadSize)
    const direct = Math.min(localSize, Math.max(0, pageEnd - start))
    const first = bytes.subarray(start, start + direct)
    out.set(first, 0)
    let written = first.length
    if (written >= payloadSize) return out
    if (localSize + 4 > start + localSize + 4 && start + localSize + 4 > bytes.length) {
      throw new Error('SQLite 溢出页指针被截断')
    }
    let nextPage = u32be(bytes, start + localSize)
    let guard = 0
    while (written < payloadSize && nextPage !== 0) {
      guard += 1
      if (guard > pageCount) throw new Error('SQLite 溢出页循环')
      const off = pageOffset(nextPage)
      const chunk = bytes.subarray(off + 4, off + usable)
      const need = Math.min(chunk.length, payloadSize - written)
      out.set(chunk.subarray(0, need), written)
      written += need
      nextPage = u32be(bytes, off)
    }
    if (written < payloadSize) throw new Error('SQLite 溢出页数据不完整')
    return out
  }

  const decodeRecord = (payload: Uint8Array): SqliteValue[] => {
    const [headerSize, headerStart] = varintAt(payload, 0)
    const serials: number[] = []
    let pos = headerStart
    while (pos < headerSize && pos < payload.length) {
      const [serial, next] = varintAt(payload, pos)
      serials.push(serial)
      pos = next
    }
    let dataPos = headerSize
    return serials.map((serial) => {
      const length = serialLength(serial)
      const value = readSerial(payload, dataPos, serial, encoding)
      dataPos += length
      return value
    })
  }

  interface RawRow {
    rowid: number
    values: SqliteValue[]
  }

  const readTree = (rootPage: number, limit: number): { rows: RawRow[]; truncated: boolean } => {
    const rows: RawRow[] = []
    let truncated = false
    const stack: number[] = [rootPage]
    const visited = new Set<number>()
    const maxLocal = usable - 35
    const minLocal = Math.floor(((usable - 12) * 32) / 255) - 23
    while (stack.length > 0) {
      const pageNo = stack.pop()!
      if (visited.has(pageNo)) throw new Error('SQLite B-Tree 循环引用')
      visited.add(pageNo)
      const off = pageOffset(pageNo)
      let headerOff = off
      if (pageNo === 1) headerOff = off + 100
      const pageType = bytes[headerOff] ?? 0
      const cellCount = u16be(bytes, headerOff + 3)
      if (cellCount === 0 && pageType === 0x0d) continue
      const interior = pageType === 0x05
      const rightMost = u32be(bytes, headerOff + 8)
      const cellPtrBase = headerOff + (interior ? 12 : 8)
      if (pageType !== 0x0d && pageType !== 0x05) {
        throw new Error(`暂不支持 SQLite 页类型 0x${pageType.toString(16)}`)
      }
      if (interior && cellCount === 0) continue
      // 内部页:先处理右子页再压入左子页,让行按主键顺序输出
      if (interior) {
        if (rightMost) stack.push(rightMost)
        for (let i = cellCount - 1; i >= 0; i--) {
          const ptr = u16be(bytes, cellPtrBase + i * 2)
          const cell = off + ptr
          const child = u32be(bytes, cell)
          if (child) stack.push(child)
        }
        continue
      }
      for (let i = 0; i < cellCount; i++) {
        if (rows.length >= limit) {
          truncated = true
          return { rows, truncated }
        }
        const ptr = u16be(bytes, cellPtrBase + i * 2)
        const cell = off + ptr
        const [payloadSize, afterSize] = varintAt(bytes, cell)
        const [rowid] = varintAt(bytes, afterSize)
        let local = payloadSize
        if (payloadSize > maxLocal) {
          const k = minLocal + ((payloadSize - minLocal) % (usable - 4))
          local = k <= maxLocal ? k : minLocal
        }
        const payload = collectPayload(
          varintAt(bytes, afterSize)[1],
          payloadSize,
          local,
          off + usable,
        )
        if (payload.length >= payloadSize) rows.push({ rowid, values: decodeRecord(payload) })
      }
    }
    return { rows, truncated }
  }

  // sqlite_master 自身就在第 1 页的表叶子/内部页中,固定字段:[type,name,tbl_name,rootpage,sql]
  const masterRows = readTree(1, 2000).rows
  const tables: SqliteTableInfo[] = []
  for (const row of masterRows) {
    const type = String(row.values[0] ?? '')
    const name = String(row.values[1] ?? '')
    const tableName = String(row.values[2] ?? '')
    const rootPage = Number(row.values[3] ?? 0)
    const sql = row.values[4] === null || row.values[4] === undefined ? '' : String(row.values[4])
    if ((type === 'table' || type === 'view') && name) {
      tables.push({ type, name, tableName, rootPage, sql })
    }
  }
  if (tables.length === 0) throw new Error('SQLite 数据库中没有可浏览的表')

  return {
    pageSize,
    pageCount,
    encoding,
    tables,
    readTable(name: string, maxRows = 200): SqliteTableData {
      const info = tables.find((t) => t.name === name)
      if (!info) throw new Error(`SQLite 表不存在:${name}`)
      if (info.type === 'view' || info.rootPage <= 0) {
        return {
          columns: ['说明'],
          rows: [['视图定义无法直接扫描,可查看下方 SQL 语句']],
          truncated: false,
        }
      }
      const { rows, truncated } = readTree(info.rootPage, Math.max(1, maxRows))
      const parsedColumns = parseTableColumns(info.sql)
      const columnNames = parsedColumns.names
      const width = Math.max(columnNames.length, ...rows.map((r) => r.values.length), 0)
      const columns = Array.from({ length: width }, (_, i) => columnNames[i] ?? `列 ${i + 1}`)
      const rowidAlias = parsedColumns.rowidAlias
      const values = rows.map((row) => {
        if (rowidAlias < 0) return row.values
        const out = row.values.slice()
        // INTEGER PRIMARY KEY 列在 SQLite 记录里存为 NULL,真实值来自 B-Tree 行号 rowid
        while (out.length <= rowidAlias) out.push(null)
        if (out[rowidAlias] === null || out[rowidAlias] === undefined) out[rowidAlias] = row.rowid
        return out
      })
      return { columns, rows: values, truncated }
    },
  }
}

/** 去掉列名两侧的引号或方括号,保留内部原文。 */
function unquoteIdentifier(raw: string): string {
  const text = raw.trim()
  const first = text[0]
  if ((first === '"' || first === '`' || first === "'") && text.endsWith(first)) {
    return text
      .slice(1, -1)
      .replace(new RegExp(first + first, 'g'), first)
      .trim()
  }
  if (first === '[' && text.endsWith(']')) return text.slice(1, -1).trim()
  return text
}

interface ParsedTableColumns {
  readonly names: string[]
  /** INTEGER PRIMARY KEY 列下标(-1 表示无);该列在记录内为 NULL,真实值取自 rowid。 */
  readonly rowidAlias: number
}

/** 从 CREATE TABLE 语句提取列名,并识别 SQLite 的 INTEGER PRIMARY KEY rowid 别名列。 */
function parseTableColumns(sql: string): ParsedTableColumns {
  const open = sql.indexOf('(')
  const close = sql.lastIndexOf(')')
  if (open < 0 || close <= open) return { names: [], rowidAlias: -1 }
  const body = sql.slice(open + 1, close)
  const parts: string[] = []
  let depth = 0
  let current = ''
  let quote: string | null = null
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!
    if (quote) {
      current += ch
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      current += ch
      continue
    }
    if (ch === '(') depth += 1
    if (ch === ')') depth -= 1
    if (ch === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  if (current.trim()) parts.push(current.trim())

  const names: string[] = []
  const types: string[] = []
  const inlinePrimaryKey: boolean[] = []
  const descendingPk: boolean[] = []
  let tablePkColumn: string | null = null
  for (const part of parts) {
    const trimmed = part.trim()
    if (!trimmed) continue
    if (/^primary\s+key\s*\(/i.test(trimmed)) {
      const inner = trimmed.slice(trimmed.indexOf('(') + 1)
      const end = inner.indexOf(')')
      const spec = end >= 0 ? inner.slice(0, end) : inner
      const columnToken = spec.split(',')[0]?.trim() ?? ''
      tablePkColumn = unquoteIdentifier(columnToken.replace(/\s+(asc|desc)\b.*$/i, ''))
      continue
    }
    if (/^(unique|check|foreign|constraint)\b/i.test(trimmed)) continue
    const quoted = trimmed.match(/^["`\[]([^"`\]]+)["`\]]?/)
    let name = ''
    let rest = ''
    if (quoted?.[1]) {
      name = quoted[1].trim()
      rest = trimmed.slice(quoted[0].length)
    } else {
      const bare = trimmed.match(/^([^\s(]+)/)
      if (!bare?.[1]) continue
      name = bare[1].trim()
      rest = trimmed.slice(bare[1].length)
    }
    const typeToken = rest.trim().split(/\s+/)[0]?.toUpperCase() ?? ''
    names.push(name)
    types.push(typeToken)
    inlinePrimaryKey.push(/\bprimary\s+key\b/i.test(rest))
    descendingPk.push(/\bprimary\s+key\s+desc\b/i.test(rest))
  }
  let rowidAlias = -1
  for (let i = 0; i < names.length; i++) {
    if (types[i] === 'INTEGER' && inlinePrimaryKey[i] && !descendingPk[i]) {
      rowidAlias = i
      break
    }
  }
  if (rowidAlias < 0 && tablePkColumn) {
    const index = names.findIndex((name) => name.toLowerCase() === tablePkColumn!.toLowerCase())
    if (index >= 0 && types[index] === 'INTEGER') rowidAlias = index
  }
  return { names, rowidAlias }
}
