// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 通用数据接口的 SQL 构造（纯函数，不碰 db）
 *
 * 抽出来的目的：这段逻辑最容易出安全问题（标识符拼接、类型强转、筛选列越权），
 * 必须能脱离 Fastify 与数据库单独测。gen-data.ts 只负责取元数据与发响应。
 */

import { sql, type SQL } from 'drizzle-orm'

export const TABLE_NAME = /^[a-z][a-z0-9_]{0,62}$/
export const COLUMN_NAME = /^[a-z][a-z0-9_]{0,62}$/

export interface ColumnMeta {
  name: string
  type: string
  isPk: boolean
  required: boolean
  insertable: boolean
  editable: boolean
  listable: boolean
  queryable: boolean
  queryType: string
  /** information_schema 里该列是否有 DEFAULT；有默认值时缺省/空值交给数据库填 */
  hasDefault?: boolean
}

export interface TableContext {
  tableName: string
  columns: ColumnMeta[]
  pk: ColumnMeta | null
  /** gen_table.options.readOnly=true 时，POST/PATCH/DELETE 统一 403（GET 不受影响） */
  readOnly?: boolean
}

/** sql.identifier 返回的是 Name 片段（不是 SQL），所以这里不标注返回类型，交给推断 */
export function quoteIdent(name: string) {
  if (!COLUMN_NAME.test(name)) throw new Error(`非法标识符 ${name}`)
  return sql.identifier(name)
}

/** 按列类型把 JSON 值转成数据库能接受的值；类型不符直接抛，交给上层转 400 */
export function coerceValue(column: ColumnMeta, raw: unknown): unknown {
  if (raw === null || raw === undefined) return null
  const type = column.type.toLowerCase()
  if (type.includes('bool')) {
    if (typeof raw === 'boolean') return raw
    if (raw === 'true' || raw === '1' || raw === 1) return true
    if (raw === 'false' || raw === '0' || raw === 0) return false
    throw new Error(`列 ${column.name} 需要布尔值`)
  }
  if (/int|numeric|decimal|float|double|real/.test(type)) {
    const value = typeof raw === 'number' ? raw : Number(raw)
    if (!Number.isFinite(value)) throw new Error(`列 ${column.name} 需要数字`)
    return value
  }
  if (type.includes('json')) return typeof raw === 'string' ? raw : JSON.stringify(raw)
  // 纯 time/timetz 不是日期：Date.parse('08:30:00') 在 V8 里是 NaN，
  // 不能和 timestamp/date 共用日期校验，否则 time 控件永远保存失败。
  if (type.includes('time') && !type.includes('timestamp')) {
    const value = String(raw).trim()
    if (!/^\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:[+-]\d{2}(?::?\d{2})?)?$/.test(value)) {
      throw new Error(`列 ${column.name} 需要时间字符串（HH:mm[:ss]）`)
    }
    return value
  }
  if (/timestamp|date/.test(type)) {
    const value = String(raw)
    if (Number.isNaN(Date.parse(value))) throw new Error(`列 ${column.name} 需要时间字符串`)
    return value
  }
  return String(raw)
}

export function selectColumns(context: TableContext) {
  const names = context.columns
    .filter((column) => column.listable || column.isPk)
    .map((column) => column.name)
  const list = names.length > 0 ? names : context.columns.map((column) => column.name)
  return sql.join(list.map(quoteIdent), sql`, `)
}

/**
 * 新建时该列是否应跳过、交给数据库 DEFAULT。
 * 只有“有默认值 + 空值”才跳过；无默认值的 NOT NULL 列仍由后面的必填校验拦住。
 */
export function shouldSkipInsert(column: ColumnMeta, raw: unknown): boolean {
  const blank = raw === undefined || raw === null || raw === ''
  return blank && column.hasDefault === true
}

export function buildWhere(
  context: TableContext,
  query: Record<string, unknown>,
): SQL | null {
  const conditions: SQL[] = []
  for (const [key, raw] of Object.entries(query)) {
    if (key === 'page' || key === 'pageSize') continue
    if (raw === undefined || raw === null || raw === '') continue
    const column = context.columns.find((item) => item.name === key && item.queryable)
    if (!column) continue
    const value = String(raw)
    const fuzzy =
      column.queryType === 'LIKE' || /char|text/.test(column.type.toLowerCase())
    conditions.push(
      fuzzy
        ? sql`${quoteIdent(column.name)}::text ILIKE ${`%${value}%`}`
        : sql`${quoteIdent(column.name)}::text = ${value}`,
    )
  }
  if (conditions.length === 0) return null
  return sql`WHERE ${sql.join(conditions, sql` AND `)}`
}

export function orderBy(context: TableContext): SQL {
  const sortColumn = context.columns.find(
    (column) => /sort|order|weight|priority/.test(column.name) && /int|numeric/.test(column.type),
  )
  if (sortColumn) return sql`ORDER BY ${quoteIdent(sortColumn.name)} ASC`
  if (context.pk) return sql`ORDER BY ${quoteIdent(context.pk.name)} DESC`
  return sql``
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
