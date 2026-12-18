// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 通用数据接口（POC）：给「spec 驱动页面」提供一套与表无关的 CRUD。
 *
 * 为什么需要它：生成式页面不能每张表都写一遍后端路由，否则只是把前端代码搬到后端。
 * 这里的做法是把「表名」当成参数，行为完全由 gen_table / gen_table_column 的元数据决定：
 *   - 哪些列能读  → is_list
 *   - 哪些列能写  → is_insert / is_edit
 *   - 哪些列能筛  → is_query + query_type
 *
 * 安全边界（缺一不可）：
 *   1. 仅 requireAdmin 可访问；
 *   2. 表名必须已导入 gen_table（不在白名单一律 404，不做「任意表」查询）；
 *   3. 表名/列名一律来自 gen_table_column，并额外过标识符正则；
 *   4. 所有值走参数绑定，标识符走 sql.identifier，绝不拼字符串。
 *
 * SQL 构造已抽到 gen-data-core.ts（纯函数），本文件只做取元数据与发响应。
 *
 * 已接线：
 *   - 写操作由全局 audit_logs 留痕，管理台可按表读取「最近写入」；
 *   - 表级只读保护：gen_table.options.readOnly 为 true 时，POST/PATCH/DELETE 一律 403，
 *     GET（列表/详情）不受影响。
 *
 * 未接线部分（正式化之前必须补）：
 *   - 每张表的独立权限点（当前只有 admin 总闸 + 表级只读）；
 *   - 软删除 / 租户隔离（本接口只做最朴素的物理 CRUD）。
 */

import type {
  FastifyInstance,
  FastifyPluginAsync,
  FastifyReply,
  FastifyRequest,
} from 'fastify'
import { z } from 'zod'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { genTable, genTableColumn } from '@ihui/database'
import { success, paginatedSuccess, error } from '../utils/response.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { checkSpecDrift } from '@ihui/shared/spec/gen-ui-drift'
import { loadTablePayload } from '../services/gen-ui-drift-patrol.js'
import {
  SPEC_TOKEN_HEADER,
  loadPublishedSpec,
  verifySpecToken,
} from './gen-ui-spec-token.js'
import {
  buildWhere,
  coerceValue,
  orderBy,
  quoteIdent,
  shouldSkipInsert,
  selectColumns,
  TABLE_NAME,
  COLUMN_NAME,
  type ColumnMeta,
  type TableContext,
} from './gen-data-core.js'

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

/** 兼容 pg QueryResult({rows}) 与 neon-http RowList(数组) 两种返回形态 */
function rowsOf<T extends Record<string, unknown>>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[]
  const withRows = result as { rows?: T[] }
  return withRows.rows ?? []
}

/** gen_table.options 里 readOnly=true 时，写接口统一 403；解析失败按可写处理，避免误伤旧数据。 */
function isReadOnly(options: string | null): boolean {
  if (!options) return false
  try {
    const parsed: unknown = JSON.parse(options)
    return Boolean(
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed as Record<string, unknown>).readOnly === true,
    )
  } catch {
    return false
  }
}

async function loadTable(tableName: string): Promise<TableContext | null> {
  if (!TABLE_NAME.test(tableName)) return null
  const [tableRow] = await db
    .select()
    .from(genTable)
    .where(eq(genTable.tableName, tableName))
    .limit(1)
  if (!tableRow) return null

  const columnRows = await db
    .select()
    .from(genTableColumn)
    .where(eq(genTableColumn.tableId, tableRow.tableId))
    .orderBy(genTableColumn.sort)

  const columns: ColumnMeta[] = columnRows
    .filter((row) => COLUMN_NAME.test(row.columnName))
    .map((row) => ({
      name: row.columnName,
      type: row.columnType,
      isPk: row.isPk === '1',
      required: row.isRequired === '1',
      insertable: row.isInsert === '1',
      editable: row.isEdit === '1',
      listable: row.isList === '1',
      queryable: row.isQuery === '1',
      queryType: row.queryType || 'EQ',
    }))

  if (columns.length === 0) return null

  // gen_table 的 is_required 只记录 NOT NULL，不记录 DEFAULT；created_at/status 这类
  // NOT NULL + DEFAULT 的列会被误判成必填。这里读真实默认值，写接口据此把空值交给数据库。
  const defaultRows = rowsOf<{ column_name: string; column_default: string | null }>(
    await db.execute(sql`
      SELECT column_name, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ${tableName}
    `),
  )
  const defaultMap = new Map(defaultRows.map((row) => [row.column_name, row.column_default]))
  for (const column of columns) {
    column.hasDefault = (defaultMap.get(column.name) ?? null) !== null
  }

  return {
    tableName,
    columns,
    pk: columns.find((column) => column.isPk) ?? null,
    readOnly: isReadOnly(tableRow.options),
  }
}

function rejectReadOnly(context: TableContext, reply: FastifyReply): boolean {
  if (!context.readOnly) return false
  void reply
    .status(403)
    .send(error(403, `表 ${context.tableName} 已开启只读保护，禁止新建、编辑或删除`))
  return true
}

/**
 * 写闸：POST/PATCH/DELETE 必须携带“本页面 spec 的写票据”。
 * 票据绑定 specId、来源表、内容 sha 与登录主体；缺一不可，且旧 x-gen-spec-id
 * 与任何降级开关都不再被识别（历史开关只保留在回归测试里证明 fail-closed）。
 */
async function requireSpecWriteToken(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const header = request.headers[SPEC_TOKEN_HEADER]
  const raw = Array.isArray(header) ? header[0] : header
  if (typeof raw !== 'string' || raw.trim() === '') {
    void reply
      .status(403)
      .send(error(403, '缺少写页令牌，请携带 x-gen-spec-token', 'GEN_SPEC_TOKEN_REQUIRED'))
    return
  }

  const verified = await verifySpecToken(raw)
  if (!verified.ok) {
    void reply
      .status(403)
      .send(error(403, '写页令牌无效或已过期', 'GEN_SPEC_TOKEN_INVALID'))
    return
  }

  const actor = request.userId ?? request.jwtPayload?.userId
  if (!actor || actor !== verified.claims.userId) {
    void reply
      .status(403)
      .send(error(403, '写页令牌不属于当前登录主体', 'GEN_SPEC_TOKEN_SUBJECT_MISMATCH'))
    return
  }

  const params = request.params as { table?: string }
  if (!params.table || params.table !== verified.claims.rootTable) {
    void reply
      .status(403)
      .send(error(403, '写页令牌与目标表不匹配', 'GEN_SPEC_TOKEN_TABLE_MISMATCH'))
    return
  }

  const published = await loadPublishedSpec(verified.claims.specId)
  if (!published.ok || published.specSha !== verified.claims.specSha) {
    void reply
      .status(403)
      .send(error(403, '页面 spec 已变更，请重新签发写页令牌', 'GEN_SPEC_TOKEN_STALE'))
    return
  }

  // 令牌只证明“身份与 spec 版本一致”，真正写之前还要再核一次表结构。
  // spec 是按发布时的列生成的；实时表若已漂移，盲目写入会把数据写进错列/丢字段。
  const payload = await loadTablePayload(verified.claims.rootTable)
  const drift = checkSpecDrift(published.spec, payload)
  if (drift.blocking) {
    const detail = drift.errors.length > 0 ? `：${drift.errors.join('；')}` : ''
    void reply
      .status(409)
      .send(error(409, `表结构阻断，写页 spec 已过期${detail}`, 'GEN_SPEC_DRIFT_BLOCKED'))
    return
  }
}

const genDataRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', requireAdmin)

  // 列表（分页 + 元数据驱动的筛选）
  server.get('/:table', async (request, reply) => {
    const { table } = request.params as { table: string }
    const parsed = pageSchema.safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '分页参数不合法'))
    }
    const { page, pageSize } = parsed.data

    const context = await loadTable(table)
    if (!context) return reply.status(404).send(error(404, `表 ${table} 未导入或不存在`))

    try {
      const where = buildWhere(context, request.query as Record<string, unknown>)
      const countResult = await db.execute(
        sql`SELECT count(*)::int AS n FROM ${sql.identifier(context.tableName)} ${where ?? sql``}`,
      )
      const total = Number(rowsOf<{ n?: number }>(countResult)[0]?.n ?? 0)

      const offset = (page - 1) * pageSize
      const listResult = await db.execute(
        sql`SELECT ${selectColumns(context)} FROM ${sql.identifier(context.tableName)} ${
          where ?? sql``
        } ${orderBy(context)} LIMIT ${pageSize} OFFSET ${offset}`,
      )
      const list = rowsOf<Record<string, unknown>>(listResult)
      return reply.send(paginatedSuccess(list, total, { page, pageSize }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, `读取表 ${table} 失败`))
    }
  })

  // 新建
  server.post('/:table', { preHandler: requireSpecWriteToken }, async (request, reply) => {
    const { table } = request.params as { table: string }
    const context = await loadTable(table)
    if (!context) return reply.status(404).send(error(404, `表 ${table} 未导入或不存在`))
    if (rejectReadOnly(context, reply)) return

    const body = (request.body ?? {}) as Record<string, unknown>
    const insertColumns = context.columns.filter((column) => column.insertable && !column.isPk)

    try {
      const names: Array<ReturnType<typeof quoteIdent>> = []
      const values: Array<ReturnType<typeof sql>> = []
      for (const column of insertColumns) {
        const raw = body[column.name]
        if (shouldSkipInsert(column, raw)) continue
        if (raw === undefined) {
          if (column.required) {
            return reply.status(400).send(error(400, `缺少必填字段 ${column.name}`))
          }
          continue
        }
        names.push(quoteIdent(column.name))
        values.push(sql`${coerceValue(column, raw)}`)
      }
      if (names.length === 0) {
        return reply.status(400).send(error(400, '没有可写入的字段'))
      }

      const result = await db.execute(
        sql`INSERT INTO ${sql.identifier(context.tableName)} (${sql.join(names, sql`, `)}) VALUES (${sql.join(
          values,
          sql`, `,
        )}) RETURNING ${selectColumns(context)}`,
      )
      const [row] = rowsOf<Record<string, unknown>>(result)
      return reply.status(201).send(success(row ?? null))
    } catch (e) {
      request.log.error(e)
      const message = e instanceof Error ? e.message : '写入失败'
      return reply.status(400).send(error(400, message))
    }
  })

  // 更新
  server.patch(
    '/:table/:id',
    { preHandler: requireSpecWriteToken },
    async (request, reply) => {
    const { table, id } = request.params as { table: string; id: string }
    const context = await loadTable(table)
    if (!context) return reply.status(404).send(error(404, `表 ${table} 未导入或不存在`))
    if (rejectReadOnly(context, reply)) return
    if (!context.pk)
      return reply.status(400).send(error(400, `表 ${table} 没有主键，无法按 id 更新`))

    const body = (request.body ?? {}) as Record<string, unknown>
    const editColumns = context.columns.filter((column) => column.editable && !column.isPk)

    try {
      const sets: Array<ReturnType<typeof sql>> = []
      for (const column of editColumns) {
        const raw = body[column.name]
        if (raw === undefined) continue
        sets.push(sql`${quoteIdent(column.name)} = ${coerceValue(column, raw)}`)
      }
      if (sets.length === 0) {
        return reply.status(400).send(error(400, '没有可更新的字段'))
      }

      const pkValue = coerceValue(context.pk, id)
      const result = await db.execute(
        sql`UPDATE ${sql.identifier(context.tableName)} SET ${sql.join(sets, sql`, `)} WHERE ${quoteIdent(
          context.pk.name,
        )} = ${pkValue} RETURNING ${selectColumns(context)}`,
      )
      const [row] = rowsOf<Record<string, unknown>>(result)
      if (!row) return reply.status(404).send(error(404, '记录不存在'))
      return reply.send(success(row))
    } catch (e) {
      request.log.error(e)
      const message = e instanceof Error ? e.message : '更新失败'
      return reply.status(400).send(error(400, message))
    }
  })

  // 删除
  server.delete(
    '/:table/:id',
    { preHandler: requireSpecWriteToken },
    async (request, reply) => {
    const { table, id } = request.params as { table: string; id: string }
    const context = await loadTable(table)
    if (!context) return reply.status(404).send(error(404, `表 ${table} 未导入或不存在`))
    if (rejectReadOnly(context, reply)) return
    if (!context.pk)
      return reply.status(400).send(error(400, `表 ${table} 没有主键，无法按 id 删除`))

    try {
      const pkValue = coerceValue(context.pk, id)
      const result = await db.execute(
        sql`DELETE FROM ${sql.identifier(context.tableName)} WHERE ${quoteIdent(context.pk.name)} = ${pkValue} RETURNING ${quoteIdent(
          context.pk.name,
        )}`,
      )
      const removed = rowsOf<Record<string, unknown>>(result)
      return reply.send(success({ deleted: removed.length > 0 }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, `删除表 ${table} 记录失败`))
    }
  })
}

export { genDataRoutes }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
