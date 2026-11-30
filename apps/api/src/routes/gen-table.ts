// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代码生成器路由。
 *
 * 表结构:
 *   gen_table(table_id, table_name, table_comment, class_name, module_name, business_name, ...)
 *   gen_table_column(column_id, table_id, column_name, column_comment, column_type, is_pk, ...)
 *
 * 能力:
 *   POST /gen-table/import      从 information_schema 读取表列结构,写入 gen_table + gen_table_column
 *   GET  /gen-table/tables      已导入表列表(分页)
 *   GET  /gen-table/tables/:id  详情(含列)
 *   POST /gen-table/tables/:id/generate  生成 TypeScript CRUD 路由模板
 *   DELETE /gen-table/tables/:id 删除导入记录(含列)
 *
 * 注意:本路由已注册到 routes/index.ts(prefix=/api/gen-table,commit 6af51bed3b)。
 */
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, desc, sql, and, or } from 'drizzle-orm'
import { db } from '../db/index.js'
import { auditLogs, genTable, genTableColumn, sysDictData, users } from '@ihui/database'
import { success, paginatedSuccess, error, parseOrThrow } from '../utils/response.js'
import { requireAdmin } from '../plugins/require-permission.js'

const importSchema = z.object({
  tableName: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/),
  tableComment: z.string().max(500).optional(),
})

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

const tableNameParamSchema = z.object({
  tableName: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .transform((value) => value.toLowerCase()),
})

const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

const tableOptionsPatchSchema = z.object({
  readOnly: z.boolean(),
})

/** 解析 gen_table.options（历史数据可能是 null / 非法 JSON），只读保护由 readOnly=true 控制。 */
function parseTableOptions(options: string | null): Record<string, unknown> {
  if (!options) return {}
  try {
    const parsed: unknown = JSON.parse(options)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

function isReadOnly(options: string | null): boolean {
  return parseTableOptions(options).readOnly === true
}

const columnParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  columnId: z.coerce.number().int().positive(),
})

/**
 * 列级元数据补丁。
 *
 * 只允许改「生成器读得到、且不需要迁移」的字段：字典类型、注释、列表/表单/筛选可见性，
 * 以及原有 htmlType/queryType。表结构本身（列名、类型、主键）仍由数据库导入决定，
 * 避免管理台把生成元数据和真实 DDL 改岔。
 */
const columnPatchSchema = z
  .object({
    dictType: z.string().trim().max(200).optional(),
    columnComment: z.string().trim().max(1000).optional(),
    isList: z.enum(['0', '1']).optional(),
    isEdit: z.enum(['0', '1']).optional(),
    isQuery: z.enum(['0', '1']).optional(),
    htmlType: z.string().trim().max(200).optional(),
    queryType: z.string().trim().max(200).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: '至少需要提供一个要修改的字段',
  })

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

/** information_schema.columns 行结构 */
interface InformationSchemaColumn {
  column_name: string
  data_type: string
  is_nullable: string
  column_default: string | null
  column_comment: string | null
}

// ─────────────────────────────────────────────────────────────
// 命名转换
// ─────────────────────────────────────────────────────────────

function snakeToPascal(input: string): string {
  return input
    .split('_')
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
}

function snakeToCamel(input: string): string {
  const pascal = snakeToPascal(input)
  return pascal.charAt(0).toLowerCase() + pascal.slice(1)
}

function resolveNames(tableName: string): {
  className: string
  moduleName: string
  businessName: string
} {
  const segments = tableName.split('_').filter(Boolean)
  const className = snakeToPascal(tableName)
  const moduleName = segments.length > 1 ? (segments[0] ?? 'system') : 'system'
  const businessRaw = segments.length > 1 ? segments.slice(1).join('_') : tableName
  return { className, moduleName, businessName: snakeToCamel(businessRaw) }
}

// ─────────────────────────────────────────────────────────────
// 类型映射
// ─────────────────────────────────────────────────────────────

const SHORT_TYPE: Record<string, string> = {
  'character varying': 'varchar',
  character: 'char',
  'timestamp with time zone': 'timestamptz',
  'timestamp without time zone': 'timestamp',
  integer: 'int4',
  bigint: 'int8',
  smallint: 'int2',
  numeric: 'numeric',
  'double precision': 'float8',
  real: 'float4',
  boolean: 'bool',
  jsonb: 'jsonb',
  json: 'json',
  uuid: 'uuid',
  text: 'text',
  date: 'date',
  'time without time zone': 'time',
}

function shortType(dataType: string): string {
  return SHORT_TYPE[dataType] ?? dataType
}

function javaType(dataType: string): string {
  const t = dataType.toLowerCase()
  if (t.includes('varchar') || t.includes('char') || t.includes('text') || t === 'uuid')
    return 'String'
  if (t.includes('int8') || t.includes('bigint')) return 'Long'
  if (t.includes('int') || t.includes('smallint')) return 'Integer'
  if (t.includes('numeric') || t.includes('decimal')) return 'BigDecimal'
  if (t.includes('double') || t.includes('real') || t.includes('float')) return 'Double'
  if (t.includes('bool')) return 'Boolean'
  if (t.includes('timestamp') || t.includes('date') || t.includes('time')) return 'Date'
  if (t.includes('json')) return 'Object'
  return 'String'
}

function htmlType(dataType: string): string {
  const t = dataType.toLowerCase()
  if (t.includes('timestamp') || t.includes('date') || t.includes('time')) return 'datetime'
  if (t.includes('text') || t.includes('json')) return 'textarea'
  if (
    t.includes('int') ||
    t.includes('numeric') ||
    t.includes('decimal') ||
    t.includes('real') ||
    t.includes('double') ||
    t.includes('float')
  )
    return 'number'
  if (t.includes('bool')) return 'checkbox'
  return 'input'
}

// ─────────────────────────────────────────────────────────────
// 详情增强：DB 默认值 + 字典候选
// ─────────────────────────────────────────────────────────────

interface ColumnFactRow {
  column_name: string
  column_default: string | null
  is_nullable: string
  data_type: string
  character_maximum_length: number | null
  numeric_precision: number | null
  numeric_scale: number | null
}

interface ColumnFact {
  columnDefault: string | null
  isNullable: boolean
  dataType: string
  characterMaximumLength: number | null
  numericPrecision: number | null
  numericScale: number | null
}

interface DictionaryRow {
  dictType: string
  dictValue: string
  dictLabel: string
}

interface DictionaryOption {
  value: string
  label: string
}

/** gen_table_column 只存导入时的结构，不存默认值/长度/精度；详情按表名回查真实列事实 */
async function loadColumnFacts(tableName: string): Promise<Map<string, ColumnFact>> {
  const rows = (await db.execute(sql`
    SELECT column_name, column_default, is_nullable, data_type,
           character_maximum_length, numeric_precision, numeric_scale
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${tableName}
  `)) as unknown as ColumnFactRow[]
  return new Map(
    rows.map((row) => [
      row.column_name,
      {
        columnDefault: row.column_default,
        isNullable: row.is_nullable === 'YES',
        dataType: row.data_type,
        characterMaximumLength:
          row.character_maximum_length === null ? null : Number(row.character_maximum_length),
        numericPrecision: row.numeric_precision === null ? null : Number(row.numeric_precision),
        numericScale: row.numeric_scale === null ? null : Number(row.numeric_scale),
      },
    ]),
  )
}

interface DictionaryCandidate {
  type: string
  /** 仅凭列名猜测的全局字典，必须与列默认值匹配才采用，避免把 sys_* 的 0/1 status 映射成别的字典 */
  requireDefaultMatch: boolean
}

/**
 * 字典候选：显式 dict_type > 注释里的「字典:xxx」 > 表名_列名 > 列名。
 * 列名是最弱的一档：只有字典里真的存在该值、且列默认值能对上时才采用。
 */
function dictionaryCandidates(tableName: string, column: {
  columnName: string
  columnComment?: string | null
  dictType?: string | null
}): DictionaryCandidate[] {
  const candidates: DictionaryCandidate[] = []
  const explicit = column.dictType?.trim()
  if (explicit) candidates.push({ type: explicit.toLowerCase(), requireDefaultMatch: false })
  const comment = column.columnComment ?? ''
  const match = /(?:字典|dict)\s*[：:]\s*([A-Za-z0-9_]+)/i.exec(comment)
  if (match?.[1]) candidates.push({ type: match[1].toLowerCase(), requireDefaultMatch: false })
  if (tableName && column.columnName) {
    candidates.push({
      type: `${tableName}_${column.columnName}`.toLowerCase(),
      requireDefaultMatch: false,
    })
  }
  if (column.columnName) {
    candidates.push({ type: column.columnName.toLowerCase(), requireDefaultMatch: true })
  }
  const seen = new Set<string>()
  return candidates.filter((candidate) => {
    if (seen.has(candidate.type)) return false
    seen.add(candidate.type)
    return true
  })
}

/** 从列默认值里取一个字面量，只用于和字典候选值对齐；不做完整 SQL 解析 */
function defaultLiteral(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  let value = raw.trim()
  value = value.replace(/\s*::\s*[A-Za-z_][A-Za-z0-9_ ]*(?:\s*\[\s*\])?(?:\s*\([^)]*\))?\s*$/, '').trim()
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    value = value.slice(1, -1).replace(/''/g, "'")
  }
  return value || undefined
}

/** 给详情接口补上 columnDefault 与命中字典；不写回 gen_table_column */
async function enrichTableDetail(
  tableName: string,
  columns: Array<Record<string, unknown>>,
): Promise<{ columns: Array<Record<string, unknown>>; dictionaries: Record<string, DictionaryOption[]> }> {
  const facts = await loadColumnFacts(tableName)
  const dictRows = (await db
    .select({
      dictType: sysDictData.dictType,
      dictValue: sysDictData.dictValue,
      dictLabel: sysDictData.dictLabel,
    })
    .from(sysDictData)
    .where(eq(sysDictData.status, '0'))
    .orderBy(sysDictData.dictSort, sysDictData.dictCode)) as unknown as DictionaryRow[]

  const byType = new Map<string, DictionaryOption[]>()
  for (const row of dictRows) {
    const type = row.dictType?.toLowerCase()
    if (!type || !row.dictValue) continue
    const list = byType.get(type) ?? []
    list.push({ value: row.dictValue, label: row.dictLabel || row.dictValue })
    byType.set(type, list)
  }

  const dictionaries: Record<string, DictionaryOption[]> = {}
  const enriched = columns.map((column) => {
    const columnName = String(column.columnName ?? '')
    const fact = facts.get(columnName)
    const columnDefault = fact?.columnDefault ?? null
    const factPatch = {
      columnDefault,
      isNullable: fact?.isNullable ?? null,
      actualDataType: fact?.dataType ?? null,
      characterMaximumLength: fact?.characterMaximumLength ?? null,
      numericPrecision: fact?.numericPrecision ?? null,
      numericScale: fact?.numericScale ?? null,
    }
    const defaultValue = defaultLiteral(columnDefault)?.toLowerCase()
    const candidates = dictionaryCandidates(tableName, {
      columnName,
      columnComment: column.columnComment as string | null | undefined,
      dictType: column.dictType as string | null | undefined,
    })
    const hit = candidates.find((candidate) => {
      const options = byType.get(candidate.type)
      if (!options?.length) return false
      if (!candidate.requireDefaultMatch) return true
      return Boolean(defaultValue && options.some((option) => option.value.toLowerCase() === defaultValue))
    })?.type
    if (hit) {
      dictionaries[hit] = byType.get(hit)!
      return {
        ...column,
        ...factPatch,
        dictType: hit,
      }
    }
    return { ...column, ...factPatch }
  })

  return { columns: enriched, dictionaries }
}

// ─────────────────────────────────────────────────────────────
// 生成代码模板({{TOKEN}} 占位,避免与模板字面量插值冲突)
// ─────────────────────────────────────────────────────────────

const CRUD_TEMPLATE = `// 由代码生成器生成 — {{functionName}} CRUD 路由模板
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, desc, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { success, error, paginatedSuccess, parseOrThrow } from '../utils/response.js'
import { requireAdmin } from '../plugins/require-permission.js'

// TODO: 引入实际表对应的 drizzle schema
// 例如: import { {{businessName}}Table } from '@ihui/database'

// {{functionName}} 创建/更新 zod schema(占位,按需调整字段类型与必填)
const createSchema = z.object({
{{columnZodLines}}
})
const updateSchema = createSchema.partial()

const {{businessName}}Routes: FastifyPluginAsync = async (server: FastifyInstance) => {
  // 列表(分页)
  server.get('/', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return
    const { page = 1, pageSize = 20 } = (req.query ?? {}) as { page?: number; pageSize?: number }
    const offset = (page - 1) * pageSize
    // TODO: 将 {{businessName}}Table 替换为实际表
    const [countRows, list] = await Promise.all([
      db.select({ count: sql<number>\`count(*)::int\` }).from({{businessName}}Table),
      db.select().from({{businessName}}Table).orderBy(desc({{businessName}}Table.createdAt)).limit(pageSize).offset(offset),
    ])
    return reply.send(paginatedSuccess(list, countRows[0]?.count ?? 0, { page, pageSize }))
  })

  // 详情
  server.get('/:id', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return
    const { id } = req.params as { id: string }
    const [row] = await db.select().from({{businessName}}Table).where(eq({{businessName}}Table.id, id)).limit(1)
    if (!row) return reply.status(404).send(error(404, '记录不存在'))
    return reply.send(success(row))
  })

  // 新增
  server.post('/', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return
    const body = parseOrThrow(createSchema, req.body)
    const [row] = await db.insert({{businessName}}Table).values(body).returning()
    return reply.status(201).send(success(row))
  })

  // 更新
  server.patch('/:id', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return
    const { id } = req.params as { id: string }
    const body = parseOrThrow(updateSchema, req.body)
    const [row] = await db
      .update({{businessName}}Table)
      .set({ ...body, updatedAt: new Date() })
      .where(eq({{businessName}}Table.id, id))
      .returning()
    if (!row) return reply.status(404).send(error(404, '记录不存在'))
    return reply.send(success(row))
  })

  // 删除
  server.delete('/:id', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return
    const { id } = req.params as { id: string }
    const removed = await db
      .delete({{businessName}}Table)
      .where(eq({{businessName}}Table.id, id))
      .returning({ id: {{businessName}}Table.id })
    return reply.send(success({ deleted: removed.length > 0 }))
  })
}

export default {{businessName}}Routes
`

function buildCode(
  input: {
    tableName: string
    tableComment: string
    className: string
    moduleName: string
    businessName: string
    functionName: string
  },
  columns: Array<{ javaField: string; columnComment: string }>,
): string {
  const columnZodLines = columns
    .map((c) => `  ${c.javaField}: z.string().optional(), // ${c.columnComment || c.javaField}`)
    .join('\n')
  return CRUD_TEMPLATE.replaceAll('{{tableName}}', input.tableName)
    .replaceAll('{{functionName}}', input.functionName)
    .replaceAll('{{businessName}}', input.businessName)
    .replaceAll('{{moduleName}}', input.moduleName)
    .replace('{{columnZodLines}}', columnZodLines)
}

const genTableRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  // 导入表结构:从 information_schema 读取列,写入 gen_table + gen_table_column
  server.post('/import', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const body = parseOrThrow(importSchema, req.body)
    const tableName = body.tableName.toLowerCase()

    const existing = await db
      .select()
      .from(genTable)
      .where(eq(genTable.tableName, tableName))
      .limit(1)
    if (existing[0]) return reply.status(409).send(error(409, `表 ${tableName} 已导入`))

    const rows = (await db.execute(sql`
      SELECT column_name, data_type, is_nullable, column_default,
             col_description(('public.' || table_name)::regclass, ordinal_position) AS column_comment
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ${tableName}
      ORDER BY ordinal_position
    `)) as unknown as InformationSchemaColumn[]
    if (rows.length === 0)
      return reply.status(404).send(error(404, `表 ${tableName} 不存在或没有列`))

    // 主键不能只看列名是不是 id：sys_config 的主键是 config_id。这里查真实的 PK 约束。
    const pkRows = (await db.execute(sql`
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON kcu.constraint_name = tc.constraint_name
       AND kcu.table_schema = tc.table_schema
       AND kcu.table_name = tc.table_name
      WHERE tc.table_schema = 'public'
        AND tc.table_name = ${tableName}
        AND tc.constraint_type = 'PRIMARY KEY'
    `)) as unknown as Array<{ column_name: string }>
    const primaryKeys = new Set(pkRows.map((row) => row.column_name))

    const names = resolveNames(tableName)
    const functionName = body.tableComment?.trim() || names.className
    const [genTableRow] = await db
      .insert(genTable)
      .values({
        tableName,
        tableComment: body.tableComment?.trim() || tableName,
        className: names.className,
        tplCategory: 'crud',
        tplWebType: 'tailwind',
        packageName: `com.ihui.${names.moduleName}`,
        moduleName: names.moduleName,
        businessName: names.businessName,
        functionName,
        functionAuthor: 'ihui',
        genType: '0',
        createBy: 'system',
        updateBy: 'system',
      })
      .returning()
    if (!genTableRow) return reply.status(500).send(error(500, '导入记录创建失败'))

    const columnValues = rows.map((r, index) => ({
      tableId: genTableRow.tableId,
      columnName: r.column_name,
      columnComment: r.column_comment || r.column_name,
      columnType: shortType(r.data_type),
      javaType: javaType(r.data_type),
      javaField: snakeToCamel(r.column_name),
      isPk: primaryKeys.has(r.column_name) ? '1' : '0',
      isIncrement: r.column_name === 'id' ? '1' : '0',
      // NOT NULL + DEFAULT 的列（created_at/status/score）不应在表单里强制用户填写：
      // 缺省交给数据库默认值。只有既 NOT NULL 又无 DEFAULT 的列才是真必填。
      isRequired: r.is_nullable === 'NO' && !r.column_default ? '1' : '0',
      isInsert: '1',
      isEdit: '1',
      isList: '1',
      isQuery: '0',
      queryType: 'EQ',
      htmlType: htmlType(r.data_type),
      dictType: '',
      sort: index + 1,
      createBy: 'system',
      updateBy: 'system',
    }))
    await db.insert(genTableColumn).values(columnValues)

    return reply.send(
      success({ tableId: genTableRow.tableId, tableName, columnCount: columnValues.length }),
    )
  })

  // 已导入表列表(分页)
  server.get('/tables', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { page, pageSize } = parseOrThrow(pageSchema, req.query)
    const offset = (page - 1) * pageSize
    const [countRows, list] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(genTable),
      db.select().from(genTable).orderBy(desc(genTable.createTime)).limit(pageSize).offset(offset),
    ])
    const total = countRows[0]?.count ?? 0
    return reply.send(paginatedSuccess(list, total, { page, pageSize }))
  })

  // 按表名取详情：AI 页/管理台按名查表，避免扫前 100 张列表
  server.get('/tables/by-name/:tableName', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { tableName } = parseOrThrow(tableNameParamSchema, req.params)
    const [tableRow] = await db
      .select()
      .from(genTable)
      .where(eq(genTable.tableName, tableName))
      .limit(1)
    if (!tableRow) return reply.status(404).send(error(404, `表 ${tableName} 未导入`))

    const columns = await db
      .select()
      .from(genTableColumn)
      .where(eq(genTableColumn.tableId, tableRow.tableId))
      .orderBy(genTableColumn.sort)
    const detail = await enrichTableDetail(tableRow.tableName, columns as unknown as Array<Record<string, unknown>>)
    return reply.send(success({ table: tableRow, ...detail }))
  })

  // 某张已导入表的最近写操作（复用全局 audit_logs，不另造审计表）
  // 全局 plugins/audit.ts 记录 resourceType='gen-data'，url 形如 /api/gen-data/<table>[/<id>]；
  // 这里按 URL 精确前缀归因，避免 gen-data 语义下把所有表混在一起。
  server.get('/tables/:id/audit', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { id } = parseOrThrow(idParamSchema, req.params)
    const { limit } = parseOrThrow(auditQuerySchema, req.query)
    const [tableRow] = await db.select().from(genTable).where(eq(genTable.tableId, id)).limit(1)
    if (!tableRow) return reply.status(404).send(error(404, '导入记录不存在'))

    const baseUrl = `/api/gen-data/${tableRow.tableName}`
    const rows = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        resourceId: auditLogs.resourceId,
        userId: auditLogs.userId,
        username: users.username,
        nickname: users.nickname,
        details: auditLogs.details,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(
        and(
          eq(auditLogs.resourceType, 'gen-data'),
          or(
            sql`${auditLogs.details}->>'url' = ${baseUrl}`,
            sql`${auditLogs.details}->>'url' LIKE ${`${baseUrl}/%`}`,
          ),
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)

    const list = rows.map((row) => {
      const details =
        row.details && typeof row.details === 'object'
          ? (row.details as Record<string, unknown>)
          : {}
      const params =
        details.params && typeof details.params === 'object'
          ? (details.params as Record<string, unknown>)
          : {}
      const changedFields = Object.keys(params)
        .filter((key) => key !== '_note')
        .slice(0, 20)
      return {
        id: row.id,
        action: row.action,
        resourceId: row.resourceId,
        userId: row.userId,
        actor: row.nickname || row.username || row.userId || '系统',
        statusCode:
          typeof details.statusCode === 'number' ? details.statusCode : null,
        url: typeof details.url === 'string' ? details.url : null,
        changedFields,
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      }
    })

    return reply.send(success({ tableName: tableRow.tableName, list }))
  })

  // 详情(含列)
  server.get('/tables/:id', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { id } = parseOrThrow(idParamSchema, req.params)
    const [tableRow] = await db.select().from(genTable).where(eq(genTable.tableId, id)).limit(1)
    if (!tableRow) return reply.status(404).send(error(404, '导入记录不存在'))

    const columns = await db
      .select()
      .from(genTableColumn)
      .where(eq(genTableColumn.tableId, id))
      .orderBy(genTableColumn.sort)
    const detail = await enrichTableDetail(tableRow.tableName, columns as unknown as Array<Record<string, unknown>>)
    return reply.send(
      success({
        table: tableRow,
        ...detail,
        readOnly: isReadOnly(tableRow.options),
      }),
    )
  })

  // 只读保护开关：写进 gen_table.options，不新增列/迁移；gen-data 写接口读取同一份标记。
  server.patch('/tables/:id/options', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { id } = parseOrThrow(idParamSchema, req.params)
    const { readOnly } = parseOrThrow(tableOptionsPatchSchema, req.body)
    const [tableRow] = await db.select().from(genTable).where(eq(genTable.tableId, id)).limit(1)
    if (!tableRow) return reply.status(404).send(error(404, '导入记录不存在'))

    const nextOptions = JSON.stringify({ ...parseTableOptions(tableRow.options), readOnly })
    await db
      .update(genTable)
      .set({ options: nextOptions, updateBy: 'system', updateTime: new Date() })
      .where(eq(genTable.tableId, id))

    return reply.send(
      success({
        tableId: id,
        tableName: tableRow.tableName,
        readOnly,
      }),
    )
  })

  // 更新单列生成元数据（字典、可见性、控件提示）
  server.patch('/tables/:id/columns/:columnId', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { id, columnId } = parseOrThrow(columnParamSchema, req.params)
    const patch = parseOrThrow(columnPatchSchema, req.body)

    const [column] = await db
      .select()
      .from(genTableColumn)
      .where(and(eq(genTableColumn.tableId, id), eq(genTableColumn.columnId, columnId)))
      .limit(1)
    if (!column) return reply.status(404).send(error(404, '字段不存在或不属于该表'))

    const [updated] = await db
      .update(genTableColumn)
      .set({ ...patch, updateBy: 'system', updateTime: new Date() })
      .where(and(eq(genTableColumn.tableId, id), eq(genTableColumn.columnId, columnId)))
      .returning()

    return reply.send(success({ column: updated }))
  })

  // 生成代码
  server.post('/tables/:id/generate', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { id } = parseOrThrow(idParamSchema, req.params)
    const [tableRow] = await db.select().from(genTable).where(eq(genTable.tableId, id)).limit(1)
    if (!tableRow) return reply.status(404).send(error(404, '导入记录不存在'))

    const columns = await db
      .select()
      .from(genTableColumn)
      .where(eq(genTableColumn.tableId, id))
      .orderBy(genTableColumn.sort)
    const code = buildCode(
      {
        tableName: tableRow.tableName,
        tableComment: tableRow.tableComment,
        className: tableRow.className,
        moduleName: tableRow.moduleName,
        businessName: tableRow.businessName,
        functionName: tableRow.functionName,
      },
      columns,
    )
    return reply.send(
      success({
        code,
        language: 'typescript',
        filename: `${tableRow.moduleName}/${tableRow.businessName}.routes.ts`,
      }),
    )
  })

  // 删除导入记录(含列)
  server.delete('/tables/:id', async (req, reply) => {
    await requireAdmin(req, reply)
    if (reply.sent) return

    const { id } = parseOrThrow(idParamSchema, req.params)
    await db.delete(genTableColumn).where(eq(genTableColumn.tableId, id))
    const removed = await db
      .delete(genTable)
      .where(eq(genTable.tableId, id))
      .returning({ tableId: genTable.tableId })
    return reply.send(success({ deleted: removed.length > 0 }))
  })
}

export { genTableRoutes }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
