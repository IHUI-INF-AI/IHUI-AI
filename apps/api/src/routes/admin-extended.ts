// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import {
  createExamine,
  approveExamine,
  rejectExamine,
  findExamineList,
  findExamineById,
  updateExamine,
  deleteExamine,
} from '../db/agents-queries.js'

const menuSchema = z.object({
  name: z.string().min(1, '菜单名称不能为空').max(64),
  icon: z.string().max(128).optional(),
  path: z.string().max(256).optional(),
  sort: z.number().int().default(0),
  parentId: z.uuid().optional().nullable(),
  visible: z.boolean().default(true),
})

export const adminExtendedRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  const idParam = z.object({ id: z.string() })
  const onlineUsersQuery = z.object({
    keyword: z.string().optional(),
    page: z.coerce.number().optional().default(1),
    // P1 修复(2026-08-06): 分页 pageSize 补上限
    pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
  })

  // ===========================================================================
  // 菜单管理 — /admin/menu
  // 2026-12-29: 旧实现查的 admin_menus 表在生产库从未建过(每次请求 500 PG 42P01)。
  // 改为落在真实存在的 sys_menu 表(sys_menu 是 RuoYi 风格菜单/权限树,与 /sys-menu 同源),
  // 输出按管理页契约转成 camelCase(name/sort/parentId/visible:boolean)。
  // ===========================================================================
  const menuListQuery = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    keyword: z.string().optional(),
  })
  const menuIdParam = z.object({ id: z.uuid() })
  function normalizeMenuRow(row: Record<string, unknown>) {
    return {
      ...row,
      icon: row.icon ?? '',
      path: row.path ?? '',
      sort: Number(row.sort ?? 0),
      parentId: row.parentId ?? null,
      visible: row.visible === true,
    }
  }

  server.get('/menu', async (request, reply) => {
    const q = menuListQuery.parse(request.query)
    const kw = q.keyword?.trim() ?? ''
    const where = kw
      ? sql`WHERE (menu_name ILIKE ${'%' + kw + '%'} OR path ILIKE ${'%' + kw + '%'})`
      : sql``
    const offset = (q.page - 1) * q.pageSize
    const rows = await db.execute(sql`
      SELECT id, menu_name AS name, icon, path, order_num AS sort, parent_id AS "parentId",
             (visible = '0') AS visible, created_at AS "createdAt", updated_at AS "updatedAt"
      FROM sys_menu ${where}
      ORDER BY order_num ASC, created_at ASC
      LIMIT ${q.pageSize} OFFSET ${offset}
    `)
    const countRows = await db.execute(sql`SELECT COUNT(*)::int AS total FROM sys_menu ${where}`)
    const total = Number((countRows as Record<string, unknown>[])?.[0]?.total ?? 0)
    const list = ((rows as Record<string, unknown>[]) ?? []).map(normalizeMenuRow)
    return reply.send(success({ list, total, page: q.page, pageSize: q.pageSize }))
  })

  server.get('/menu/:id', async (request, reply) => {
    const { id } = menuIdParam.parse(request.params)
    const [row] = await db.execute(sql`
      SELECT id, menu_name AS name, icon, path, order_num AS sort, parent_id AS "parentId",
             (visible = '0') AS visible, created_at AS "createdAt", updated_at AS "updatedAt"
      FROM sys_menu WHERE id = ${id}
    `)
    if (!row) return reply.status(404).send(error(404, '菜单不存在'))
    return reply.send(success(normalizeMenuRow(row as Record<string, unknown>)))
  })

  server.post('/menu', async (request, reply) => {
    const parsed = menuSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { name, icon, path, sort, parentId, visible } = parsed.data
    const [row] = await db.execute(sql`
      INSERT INTO sys_menu (menu_name, icon, path, order_num, parent_id, visible, menu_type, created_at, updated_at)
      VALUES (${name}, ${icon ?? null}, ${path ?? null}, ${sort}, ${parentId ?? null}, ${visible ? '0' : '1'}, 'C', NOW(), NOW())
      RETURNING id, menu_name AS name, icon, path, order_num AS sort, parent_id AS "parentId",
                (visible = '0') AS visible, created_at AS "createdAt", updated_at AS "updatedAt"
    `)
    return reply.send(
      success(row ? normalizeMenuRow(row as Record<string, unknown>) : {}),
    )
  })

  server.put('/menu/:id', async (request, reply) => {
    const { id } = menuIdParam.parse(request.params)
    const parsed = menuSchema.partial().safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { name, icon, path, sort, parentId, visible } = parsed.data
    const visibleValue = visible === undefined ? null : visible ? '0' : '1'
    const [row] = await db.execute(sql`
      UPDATE sys_menu SET
        menu_name = COALESCE(${name ?? null}, menu_name),
        icon = COALESCE(${icon ?? null}, icon),
        path = COALESCE(${path ?? null}, path),
        order_num = COALESCE(${sort ?? null}, order_num),
        parent_id = COALESCE(${parentId ?? null}, parent_id),
        visible = COALESCE(${visibleValue}, visible),
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING id, menu_name AS name, icon, path, order_num AS sort, parent_id AS "parentId",
                (visible = '0') AS visible, created_at AS "createdAt", updated_at AS "updatedAt"
    `)
    if (!row) return reply.status(404).send(error(404, '菜单不存在'))
    return reply.send(success(normalizeMenuRow(row as Record<string, unknown>)))
  })

  server.delete('/menu/:id', async (request, reply) => {
    const { id } = menuIdParam.parse(request.params)
    // sys_role_menu 里对菜单的授权行一并清掉,避免孤儿授权(与 /sys-menu 删除同义)。
    await db.execute(sql`DELETE FROM sys_role_menu WHERE menu_id = ${id}`)
    const removed = await db.execute(sql`DELETE FROM sys_menu WHERE id = ${id} RETURNING id`)
    const rows = (removed as Record<string, unknown>[]) ?? []
    return reply.send(success({ deleted: rows.length > 0 }))
  })

  // ===========================================================================
  // 在线用户 — /admin/online-users
  // 2026-12-29: 旧实现查的 online_users 表在生产库不存在(必 500);在线会话的
  // 单一真相源是 refresh_tokens 活跃会话(与 /api/admin/online/list 同一口径:
  // revoked_at IS NULL AND expires_at > NOW()),这里复用它并按管理页契约换字段名。
  // ===========================================================================
  server.get('/online-users', async (request, reply) => {
    const query = onlineUsersQuery.parse(request.query)
    const page = query.page
    const pageSize = query.pageSize
    const offset = (page - 1) * pageSize
    const kw = query.keyword?.trim() ?? ''
    const keywordFilter = kw ? sql`AND u.username ILIKE ${'%' + kw + '%'}` : sql``
    const rows = await db.execute(sql`
      SELECT t.id AS id, u.username AS username, '' AS ip,
             t.created_at AS "loginAt", t.created_at AS "lastActiveAt",
             '' AS device, NULL::text AS location
      FROM refresh_tokens t
      JOIN users u ON t.user_id = u.id
      WHERE t.revoked_at IS NULL AND t.expires_at > NOW() ${keywordFilter}
      ORDER BY t.created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `)
    const countResult = await db.execute(sql`
      SELECT COUNT(*)::int AS total
      FROM refresh_tokens t
      JOIN users u ON t.user_id = u.id
      WHERE t.revoked_at IS NULL AND t.expires_at > NOW() ${keywordFilter}
    `)
    const total = Number((countResult as Record<string, unknown>[])?.[0]?.total ?? 0)
    return reply.send(
      success({ list: (rows as Record<string, unknown>[]) ?? [], total, page, pageSize }),
    )
  })

  server.post('/online-users/:id/force-logout', async (request, reply) => {
    const { id } = idParam.parse(request.params)
    const [row] = await db.execute(sql`
      UPDATE refresh_tokens SET revoked_at = NOW()
      WHERE id = ${id} AND revoked_at IS NULL
      RETURNING id, user_id
    `)
    if (!row) return reply.status(404).send(error(404, '用户不存在'))
    try {
      await request.server.redis.del('admin:online:list')
    } catch {
      /* 缓存清不掉不影响强制下线 */
    }
    return reply.send(success({ ...row, message: '已强制下线' }))
  })

  // ===========================================================================
  // Agent 审核别名 — /admin/examine/*（兼容前端旧路径）
  // ===========================================================================
  server.post('/examine', async (request, reply) => {
    const body = z
      .object({
        agentId: z.string().optional(),
        reason: z.string().nullable().optional(),
        status: z.string().optional(),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    if (!body.data.agentId) {
      return reply.status(400).send(error(400, 'agentId 为必填项'))
    }
    const record = await createExamine({
      agentId: body.data.agentId,
      userId: request.userId,
      status: body.data.status ?? 'pending',
      reason: body.data.reason,
    })
    return reply.send(success(record))
  })

  // GET /examine — 列表(分页 + 搜索)
  server.get('/examine', async (request, reply) => {
    const q = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        agentId: z.string().optional(),
        agentName: z.string().optional(),
        status: z.string().optional(),
      })
      .safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const result = await findExamineList({
      page: q.data.page,
      pageSize: q.data.pageSize,
      agentId: q.data.agentId,
      status: q.data.status,
    })
    return reply.send(success(result))
  })

  // GET /examine/:id — 详情
  server.get('/examine/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const record = await findExamineById(id)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // PUT /examine/:id — 更新
  server.put('/examine/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const body = z
      .object({
        agentId: z.string().nullable().optional(),
        userId: z.string().nullable().optional(),
        status: z.string().optional(),
        reason: z.string().nullable().optional(),
      })
      .safeParse(request.body)
    if (!body.success) return reply.status(400).send(error(400, '参数错误'))
    const record = await updateExamine(id, body.data)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // DELETE /examine/:id — 删除
  server.delete('/examine/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    // 本插件 preHandler 已挂 requireAdmin(roleId >= 1),管理员删任意是显式声明的分支;
    // 属主闸口径见 db/agents-queries.ts deleteExamine 头注。
    const record = await deleteExamine(id, { isAdmin: true })
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success({ deleted: true }))
  })

  // PUT /examine/:id/pass — 通过
  server.put('/examine/:id/pass', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const record = await approveExamine(id, request.userId!)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })

  // PUT /examine/:id/reject — 拒绝
  server.put('/examine/:id/reject', async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params)
    const body = z.object({ reason: z.string().optional() }).safeParse(request.body)
    if (!body.success || !body.data.reason) {
      return reply.status(400).send(error(400, 'reason 为必填项'))
    }
    const record = await rejectExamine(id, request.userId!, body.data.reason)
    if (!record) return reply.status(404).send(error(404, '审核记录不存在'))
    return reply.send(success(record))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
