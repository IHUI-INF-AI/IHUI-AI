// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 列式/行式数据集只读解析(2026-12-27 第十批)。
 * - Parquet:复用项目已有依赖 hyparquet 读 footer 与对象行;
 * - Avro OCF:自解析对象容器头/元数据/数据块(null、deflate 编码);
 * - ORC:自解析 PostScript/Footer Protobuf,列出列结构与总行数(行数据列式解码不在本轮范围)。
 * 所有解析均在内存中完成,不写盘、不执行任何脚本。
 */
import { parquetMetadataAsync, parquetReadObjects, parquetSchema } from 'hyparquet'
import type { AsyncBuffer, FileMetaData } from 'hyparquet'

export type DatasetCell = string | number | boolean | null | Uint8Array

export interface DatasetTable {
  readonly columns: string[]
  readonly rows: DatasetCell[][]
  readonly truncated: boolean
  readonly note?: string
  /** ORC 没有解出行数据时返回 true,预览组件显示列结构与总行数信息卡 */
  readonly metadataOnly?: boolean
  readonly totalRows?: number
}

export function datasetKindOf(ext: string): 'parquet' | 'avro' | 'orc' | null {
  if (ext === 'parquet') return 'parquet'
  if (ext === 'avro') return 'avro'
  if (ext === 'orc') return 'orc'
  return null
}

function toCell(value: unknown): DatasetCell {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return value
  if (typeof value === 'bigint') return value.toString()
  if (value instanceof Uint8Array) return value
  if (value instanceof Date) return value.toISOString()
  try {
    return JSON.stringify(value, (_key, val: unknown) =>
      typeof val === 'bigint' ? val.toString() : val,
    )
  } catch {
    return String(value)
  }
}

/** Parquet:hyparquet 读元数据与前 200 行对象,列名取自 schema 顶层字段。 */
export async function readParquetTable(bytes: Uint8Array, maxRows = 200): Promise<DatasetTable> {
  if (
    bytes.length < 12 ||
    bytes[bytes.length - 4] !== 0x50 ||
    bytes[bytes.length - 3] !== 0x41 ||
    bytes[bytes.length - 2] !== 0x52 ||
    bytes[bytes.length - 1] !== 0x31
  ) {
    throw new Error('不是有效的 Parquet 文件(缺少 PAR1 文件尾)')
  }
  const copy = bytes.slice()
  const asyncBuffer: AsyncBuffer = {
    byteLength: copy.byteLength,
    slice(start: number, end?: number): ArrayBuffer {
      const boundedEnd = end === undefined ? copy.byteLength : Math.min(end, copy.byteLength)
      const sliced = copy.subarray(Math.max(0, start), Math.max(0, boundedEnd))
      const buffer = new ArrayBuffer(sliced.byteLength)
      new Uint8Array(buffer).set(sliced)
      return buffer
    },
  }
  const metadata: FileMetaData = await parquetMetadataAsync(asyncBuffer)
  const schema = parquetSchema(metadata)
  const columns = schema.children.map((child) => child.path.join('.') || child.element.name)
  const totalRows = Number(metadata.num_rows)
  const limit = Math.max(0, Math.min(maxRows, totalRows))
  const objects = await parquetReadObjects({
    file: asyncBuffer,
    metadata,
    rowEnd: limit,
  })
  const rows = (objects as Record<string, unknown>[]).slice(0, limit).map((row) =>
    columns.map((column) => {
      if (column in row) return toCell(row[column])
      const leaf = column.split('.').pop() ?? column
      return toCell(row[leaf])
    }),
  )
  return {
    columns,
    rows,
    truncated: totalRows > rows.length,
    totalRows,
    note: `Parquet v${metadata.version} · ${metadata.row_groups.length} 个行组${metadata.created_by ? ` · ${metadata.created_by}` : ''}`,
  }
}

interface AvroNamed {
  type?: string | AvroNamed | readonly (string | AvroNamed)[]
  name?: string
  namespace?: string
  fields?: readonly { name: string; type: AvroFieldType }[]
  symbols?: readonly string[]
  items?: AvroFieldType
  values?: AvroFieldType
  size?: number
}
type AvroFieldType = string | AvroNamed | readonly AvroFieldType[]

function isAvroArray(value: unknown): value is readonly AvroFieldType[] {
  return Array.isArray(value)
}

class AvroReader {
  pos: number
  constructor(
    private readonly data: Uint8Array,
    start = 0,
  ) {
    this.pos = start
  }
  byte(): number {
    if (this.pos >= this.data.length) throw new Error('Avro 数据意外结束')
    return this.data[this.pos++]!
  }
  long(): number {
    let value = 0n
    let shift = 0n
    for (let i = 0; i < 10; i++) {
      const byte = this.byte()
      value |= BigInt(byte & 0x7f) << shift
      if ((byte & 0x80) === 0) break
      shift += 7n
    }
    const signed = (value >> 1n) ^ -(value & 1n)
    return Number(signed)
  }
  bytes(): Uint8Array {
    const length = this.long()
    if (length < 0 || this.pos + length > this.data.length) throw new Error('Avro 字节长度越界')
    const out = this.data.subarray(this.pos, this.pos + length)
    this.pos += length
    return out
  }
  string(): string {
    return new TextDecoder('utf-8').decode(this.bytes())
  }
  float(): number {
    if (this.pos + 4 > this.data.length) throw new Error('Avro float 数据意外结束')
    const view = new DataView(this.data.buffer, this.data.byteOffset + this.pos, 4)
    this.pos += 4
    return view.getFloat32(0, true)
  }
  double(): number {
    if (this.pos + 8 > this.data.length) throw new Error('Avro double 数据意外结束')
    const view = new DataView(this.data.buffer, this.data.byteOffset + this.pos, 8)
    this.pos += 8
    return view.getFloat64(0, true)
  }
}

function collectAvroNames(schema: AvroFieldType, names: Map<string, AvroNamed>): void {
  if (!schema || typeof schema === 'string') return
  if (isAvroArray(schema)) {
    for (const item of schema) collectAvroNames(item, names)
    return
  }
  if (schema.type && typeof schema.type === 'object') collectAvroNames(schema.type, names)
  const named = schema as AvroNamed
  if (named.name) {
    names.set(named.name, named)
    if (named.namespace) names.set(`${named.namespace}.${named.name}`, named)
  }
  if (named.fields) for (const field of named.fields) collectAvroNames(field.type, names)
  if (named.items) collectAvroNames(named.items, names)
  if (named.values) collectAvroNames(named.values, names)
}

function decodeAvroValue(
  schema: AvroFieldType,
  reader: AvroReader,
  names: Map<string, AvroNamed>,
): unknown {
  if (typeof schema === 'string') {
    const named = names.get(schema)
    if (named) return decodeAvroValue(named, reader, names)
    switch (schema) {
      case 'null':
        return null
      case 'boolean':
        return reader.byte() !== 0
      case 'int':
      case 'long':
        return reader.long()
      case 'float':
        return reader.float()
      case 'double':
        return reader.double()
      case 'bytes':
        return reader.bytes()
      case 'string':
        return reader.string()
      default:
        throw new Error(`Avro 未知基础类型:${schema}`)
    }
  }
  if (Array.isArray(schema)) {
    const branch = reader.long()
    if (branch < 0 || branch >= schema.length) throw new Error('Avro union 分支越界')
    return decodeAvroValue(schema[branch]!, reader, names)
  }
  const object = schema as AvroNamed
  if (typeof object.type === 'string') {
    switch (object.type) {
      case 'record': {
        const record: Record<string, unknown> = {}
        for (const field of object.fields ?? []) {
          record[field.name] = decodeAvroValue(field.type, reader, names)
        }
        return record
      }
      case 'enum': {
        const index = reader.long()
        return object.symbols?.[index] ?? `enum#${index}`
      }
      case 'fixed':
        return reader.bytes()
      case 'array': {
        const result: unknown[] = []
        for (;;) {
          const count = reader.long()
          if (count === 0) break
          if (count < 0) {
            reader.long() // 负块长度
          }
          const items = Math.abs(count)
          for (let i = 0; i < items; i++)
            result.push(decodeAvroValue(object.items ?? 'null', reader, names))
        }
        return result
      }
      case 'map': {
        const result: Record<string, unknown> = {}
        for (;;) {
          const count = reader.long()
          if (count === 0) break
          if (count < 0) reader.long()
          const items = Math.abs(count)
          for (let i = 0; i < items; i++) {
            const key = reader.string()
            result[key] = decodeAvroValue(object.values ?? 'null', reader, names)
          }
        }
        return result
      }
      default:
        return decodeAvroValue(object.type, reader, names)
    }
  }
  return decodeAvroValue(object.type as AvroFieldType, reader, names)
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const copy = data.slice()
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Avro OCF:解析元数据、数据块(支持 null 与 deflate 编码)并展开为表格行。 */
export async function readAvroTable(bytes: Uint8Array, maxRows = 200): Promise<DatasetTable> {
  if (
    bytes.length < 4 ||
    bytes[0] !== 0x4f ||
    bytes[1] !== 0x62 ||
    bytes[2] !== 0x6a ||
    bytes[3] !== 0x01
  ) {
    throw new Error('不是有效的 Avro 对象容器文件(缺少 Obj\\x01 文件头)')
  }
  const reader = new AvroReader(bytes, 4)
  const meta = new Map<string, Uint8Array>()
  for (;;) {
    const count = reader.long()
    if (count === 0) break
    if (count < 0) reader.long()
    for (let i = 0; i < Math.abs(count); i++) {
      const key = reader.string()
      const value = reader.bytes()
      meta.set(key, value.slice())
    }
  }
  const sync = bytes.subarray(reader.pos, reader.pos + 16)
  if (sync.length !== 16) throw new Error('Avro 同步标记缺失')
  reader.pos += 16
  const schemaBytes = meta.get('avro.schema')
  if (!schemaBytes) throw new Error('Avro 缺少 avro.schema 元数据')
  const schemaText = new TextDecoder('utf-8').decode(schemaBytes)
  let schema: AvroFieldType
  try {
    schema = JSON.parse(schemaText) as AvroFieldType
  } catch {
    throw new Error('Avro schema JSON 解析失败')
  }
  const codec = new TextDecoder('utf-8').decode(
    meta.get('avro.codec') ?? new Uint8Array([0x6e, 0x75, 0x6c, 0x6c]),
  )
  if (codec !== 'null' && codec !== 'deflate') {
    throw new Error(`Avro 数据块使用 ${codec} 编码,当前仅支持 null 与 deflate 编码`)
  }
  const names = new Map<string, AvroNamed>()
  collectAvroNames(schema, names)
  const root = typeof schema === 'object' && !Array.isArray(schema) ? (schema as AvroNamed) : null
  const isRecord = root?.type === 'record'
  const columns = isRecord ? (root.fields ?? []).map((f) => f.name) : ['value']
  const rows: DatasetCell[][] = []
  let truncated = false
  while (reader.pos < bytes.length - 16) {
    const count = reader.long()
    const blockSize = reader.long()
    if (count <= 0 || blockSize < 0 || reader.pos + blockSize > bytes.length)
      throw new Error('Avro 数据块头损坏')
    const rawBlock = bytes.subarray(reader.pos, reader.pos + blockSize)
    reader.pos += blockSize
    const blockBytes = codec === 'deflate' ? await inflateRaw(rawBlock) : rawBlock
    const blockReader = new AvroReader(blockBytes)
    for (let i = 0; i < count; i++) {
      if (rows.length >= maxRows) {
        truncated = true
        break
      }
      const value = decodeAvroValue(schema, blockReader, names)
      if (
        isRecord &&
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        !(value instanceof Uint8Array)
      ) {
        const record = value as Record<string, unknown>
        rows.push(columns.map((column) => toCell(record[column])))
      } else {
        rows.push([toCell(value)])
      }
    }
    const blockSync = bytes.subarray(reader.pos, reader.pos + 16)
    if (blockSync.length === 16) {
      let same = true
      for (let i = 0; i < 16; i++) if (blockSync[i] !== sync[i]) same = false
      if (!same) throw new Error('Avro 数据块同步标记不匹配')
    }
    reader.pos += 16
    if (truncated) break
  }
  return {
    columns,
    rows,
    truncated,
    totalRows: rows.length,
    note: `Avro OCF · 编码 ${codec} · 字段 ${columns.length} 个`,
  }
}

function readProtoVarint(bytes: Uint8Array, start: number): readonly [number, number] {
  let value = 0
  let pos = start
  let shift = 0
  for (let i = 0; i < 10; i++) {
    const byte = bytes[pos]
    if (byte === undefined) throw new Error('ORC Protobuf 数据截断')
    pos += 1
    value += (byte & 0x7f) * 2 ** shift
    if ((byte & 0x80) === 0) break
    shift += 7
  }
  return [value, pos]
}

interface ProtoField {
  readonly field: number
  readonly wire: number
  readonly varint?: number
  readonly data?: Uint8Array
}

function parseProto(bytes: Uint8Array): ProtoField[] {
  const fields: ProtoField[] = []
  let pos = 0
  while (pos < bytes.length) {
    let tag: number
    ;[tag, pos] = readProtoVarint(bytes, pos)
    if (tag === 0) break
    const field = Math.floor(tag / 8)
    const wire = tag % 8
    if (wire === 0) {
      let value: number
      ;[value, pos] = readProtoVarint(bytes, pos)
      fields.push({ field, wire, varint: value })
    } else if (wire === 2) {
      let length: number
      ;[length, pos] = readProtoVarint(bytes, pos)
      if (pos + length > bytes.length) throw new Error('ORC Protobuf 长度越界')
      fields.push({ field, wire, data: bytes.subarray(pos, pos + length) })
      pos += length
    } else if (wire === 5) {
      fields.push({ field, wire, data: bytes.subarray(pos, pos + 4) })
      pos += 4
    } else if (wire === 1) {
      fields.push({ field, wire, data: bytes.subarray(pos, pos + 8) })
      pos += 8
    } else {
      throw new Error('ORC Protobuf 含未知编码')
    }
  }
  return fields
}

async function inflateZlib(data: Uint8Array): Promise<Uint8Array> {
  const copy = data.slice()
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** ORC:解析 PostScript 与 Footer,返回列结构与总行数元数据卡。 */
export async function readOrcMetadata(bytes: Uint8Array): Promise<DatasetTable> {
  if (bytes.length < 16 || bytes[0] !== 0x4f || bytes[1] !== 0x52 || bytes[2] !== 0x43) {
    throw new Error('不是有效的 ORC 文件(缺少 ORC 文件头)')
  }
  const postscriptLength = bytes[bytes.length - 1] ?? 0
  if (postscriptLength <= 0 || postscriptLength > 512 || postscriptLength + 1 > bytes.length) {
    throw new Error('ORC PostScript 长度无效')
  }
  const postscriptStart = bytes.length - 1 - postscriptLength
  const psFields = parseProto(bytes.subarray(postscriptStart, bytes.length - 1))
  const footerLength = psFields.find((f) => f.field === 1)?.varint ?? 0
  const compression = psFields.find((f) => f.field === 2)?.varint ?? 0
  const metadataLength = psFields.find((f) => f.field === 5)?.varint ?? 0
  if (footerLength <= 0) throw new Error('ORC Footer 长度缺失')
  const footerStart = postscriptStart - footerLength
  if (footerStart < 3) throw new Error('ORC Footer 超出文件范围')
  let footerBytes = bytes.subarray(footerStart, postscriptStart)
  if (compression === 1) footerBytes = await inflateZlib(footerBytes)
  else if (compression === 5) {
    const { decompress } = await import('fzstd')
    footerBytes = decompress(footerBytes)
  } else if (compression !== 0) {
    throw new Error(`ORC Footer 使用压缩编码 ${compression},当前仅支持 NONE/ZLIB/ZSTD`)
  }
  const footerFields = parseProto(footerBytes)
  const numberOfRows = footerFields.find((f) => f.field === 6)?.varint ?? 0
  const typeFields = footerFields.filter((f) => f.field === 4 && f.data)
  let columnNames: string[] = []
  if (typeFields.length > 0) {
    // 第一个 Type 是根 struct,其 fieldNames(字段 3)列出所有列名
    const rootType = parseProto(typeFields[0]!.data!)
    columnNames = rootType
      .filter((f) => f.field === 3 && f.data)
      .map((f) => new TextDecoder('utf-8').decode(f.data!))
  }
  if (columnNames.length === 0) columnNames = ['说明']
  return {
    columns: columnNames,
    rows: [],
    truncated: false,
    metadataOnly: true,
    totalRows: numberOfRows,
    note: `ORC 列式文件 · ${numberOfRows} 行 · ${columnNames.length} 列 · Footer ${footerLength} 字节${metadataLength ? ` · 元数据 ${metadataLength} 字节` : ''} · 当前仅展示列结构与行数`,
  }
}
