// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import { sql, type SQL } from 'drizzle-orm'
import {
  buildWhere,
  coerceValue,
  orderBy,
  quoteIdent,
  selectColumns,
  shouldSkipInsert,
  type ColumnMeta,
  type TableContext,
} from '../gen-data-core'

const dialect = new PgDialect()
const toQuery = (chunk: SQL) => dialect.sqlToQuery(chunk)

const pk: ColumnMeta = {
  name: 'config_id',
  type: 'int4',
  isPk: true,
  required: true,
  insertable: false,
  editable: false,
  listable: true,
  queryable: false,
  queryType: 'EQ',
}

const secret: ColumnMeta = {
  name: 'config_value',
  type: 'varchar',
  isPk: false,
  required: false,
  insertable: true,
  editable: true,
  listable: false,
  queryable: false,
  queryType: 'EQ',
}

const name: ColumnMeta = {
  name: 'config_name',
  type: 'varchar',
  isPk: false,
  required: true,
  insertable: true,
  editable: true,
  listable: true,
  queryable: true,
  queryType: 'LIKE',
}

const remark: ColumnMeta = {
  name: 'remark',
  type: 'varchar',
  isPk: false,
  required: false,
  insertable: true,
  editable: true,
  listable: true,
  queryable: true,
  queryType: 'EQ',
}

const sortOrder: ColumnMeta = {
  name: 'sort_order',
  type: 'int4',
  isPk: false,
  required: false,
  insertable: true,
  editable: true,
  listable: true,
  queryable: true,
  queryType: 'EQ',
}

const context: TableContext = {
  tableName: 'sys_config',
  columns: [pk, secret, name, remark, sortOrder],
  pk,
}

describe('gen-data-core：类型强转', () => {
  it('数字列接受字符串数字，拒绝非数字', () => {
    expect(coerceValue(pk, '12')).toBe(12)
    expect(() => coerceValue(pk, 'abc')).toThrow('需要数字')
  })

  it('布尔列只接受 true/false/1/0', () => {
    const flag: ColumnMeta = { ...pk, name: 'enabled', type: 'bool' }
    expect(coerceValue(flag, 'true')).toBe(true)
    expect(coerceValue(flag, 0)).toBe(false)
    expect(() => coerceValue(flag, 'yes')).toThrow('需要布尔值')
  })

  it('JSON 对象序列化成字符串，timestamp 拒绝非法日期，纯 time 按时钟校验', () => {
    const json: ColumnMeta = { ...pk, name: 'meta', type: 'jsonb' }
    expect(coerceValue(json, { a: 1 })).toBe('{"a":1}')

    const timestamp: ColumnMeta = { ...pk, name: 'start_at', type: 'timestamptz' }
    expect(coerceValue(timestamp, '2026-11-27T00:00:00Z')).toBe('2026-11-27T00:00:00Z')
    expect(() => coerceValue(timestamp, 'not-a-date')).toThrow('需要时间字符串')

    const clock: ColumnMeta = { ...pk, name: 'start_time', type: 'time without time zone' }
    expect(coerceValue(clock, '08:30:00')).toBe('08:30:00')
    expect(coerceValue(clock, '08:30')).toBe('08:30')
    expect(() => coerceValue(clock, '8:30')).toThrow('需要时间字符串（HH:mm[:ss]）')
    expect(() => coerceValue(clock, 'not-a-time')).toThrow('需要时间字符串（HH:mm[:ss]）')

    const zonedClock: ColumnMeta = { ...pk, name: 'start_time_tz', type: 'time with time zone' }
    expect(coerceValue(zonedClock, '08:30:00+08')).toBe('08:30:00+08')
  })
})

describe('gen-data-core：列与筛选', () => {
  it('查询列只包含 is_list（或主键），敏感列不进 SQL', () => {
    const query = toQuery(selectColumns(context))
    expect(query.sql).toContain('"config_id"')
    expect(query.sql).toContain('"config_name"')
    expect(query.sql).not.toContain('"config_value"')
  })

  it('只有 is_query 的列能生成条件，其余参数被忽略', () => {
    expect(buildWhere(context, { config_value: 'x' })).toBeNull()
    expect(buildWhere(context, { page: 1 })).toBeNull()

    const fuzzy = toQuery(buildWhere(context, { config_name: 'mail' })!)
    expect(fuzzy.sql).toContain('"config_name"::text ILIKE')
    expect(fuzzy.params).toEqual(['%mail%'])

    // 字符列默认按"包含"匹配（搜索框语义）；数值列按等值
    const remarkQuery = toQuery(buildWhere(context, { remark: 'hello' })!)
    expect(remarkQuery.sql).toContain('"remark"::text ILIKE')
    expect(remarkQuery.params).toEqual(['%hello%'])

    const exact = toQuery(buildWhere(context, { sort_order: '3' })!)
    expect(exact.sql).toContain('"sort_order"::text =')
    expect(exact.params).toEqual(['3'])
  })

  it('多个条件用 AND 连接', () => {
    const both = toQuery(buildWhere(context, { config_name: 'mail', remark: 'x' })!)
    expect(both.sql).toContain(' AND ')
    expect(both.params).toEqual(['%mail%', '%x%'])
  })

  it('排序优先排序列，其次主键倒序', () => {
    expect(toQuery(orderBy(context)).sql).toContain('"sort_order" ASC')

    const noSort: TableContext = {
      ...context,
      columns: [pk, secret, name, remark],
    }
    expect(toQuery(orderBy(noSort)).sql).toContain('"config_id" DESC')
  })

  it('有 DEFAULT 的列遇到空值交给数据库，无 DEFAULT 的空值不跳过', () => {
    const created: ColumnMeta = {
      ...remark,
      name: 'created_at',
      type: 'timestamptz',
      required: true,
      hasDefault: true,
    }
    expect(shouldSkipInsert(created, undefined)).toBe(true)
    expect(shouldSkipInsert(created, null)).toBe(true)
    expect(shouldSkipInsert(created, '')).toBe(true)

    const requiredNoDefault: ColumnMeta = { ...created, hasDefault: false }
    expect(shouldSkipInsert(requiredNoDefault, undefined)).toBe(false)

    const optionalWithDefault: ColumnMeta = { ...created, required: false }
    expect(shouldSkipInsert(optionalWithDefault, '2026-01-01')).toBe(false)
  })
})

describe('gen-data-core：标识符防御', () => {
  it('非法列名直接抛错，不会拼进 SQL', () => {
    expect(() => quoteIdent('bad-name')).toThrow('非法标识符')
    expect(() => quoteIdent('bad name')).toThrow('非法标识符')
    expect(() => quoteIdent('a"b')).toThrow('非法标识符')
    expect(toQuery(sql`${quoteIdent('config_name')}`).sql).toBe('"config_name"')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
