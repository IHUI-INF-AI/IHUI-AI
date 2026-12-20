// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/routing-groups 路由组管理（2026-12-20 立，对标 Magpie routing group）。
 *
 * 端点：
 * 1. GET    /admin/relay/routing-groups       — 列表（含成员）
 * 2. POST   /admin/relay/routing-groups       — 新建 { slug, displayName?, strategy?, remark?, members? }
 * 3. PUT    /admin/relay/routing-groups/:id   — 更新（字段 + 可选 members 整组替换）
 * 4. DELETE /admin/relay/routing-groups/:id   — 删除（成员级联）
 *
 * 对外调用把 model 写成 `group/<slug>` 即可按策略在组内成员间 failover。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { idParamSchema } from './_shared.js'
import {
  ROUTING_GROUP_STRATEGIES,
  createRoutingGroup,
  deleteRoutingGroup,
  isValidRoutingGroupSlug,
  listRoutingGroups,
  nextRoutingGroupRotateSeed,
  previewRoutingGroupPlan,
  resolveRoutingGroup,
  updateRoutingGroup,
} from '../../services/relay-routing-group.js'

const memberSchema = z.object({
  model: z.string().trim().min(1).max(200),
  weight: z.number().int().min(0).max(1000).optional(),
  priority: z.number().int().optional(),
  enabled: z.boolean().optional(),
})

const createBodySchema = z.object({
  slug: z.string().trim().min(1).max(64),
  displayName: z.string().trim().max(128).nullable().optional(),
  strategy: z.enum(ROUTING_GROUP_STRATEGIES).optional(),
  remark: z.string().trim().max(500).nullable().optional(),
  members: z.array(memberSchema).max(100).optional(),
})

const updateBodySchema = createBodySchema.omit({ slug: true }).partial()

/** 路由实时预览入参：可带一轮 OpenAI 风格 messages（intent 策略据此判复杂度） */
const planBodySchema = z.object({
  messages: z.array(z.unknown()).max(200).optional(),
})

function isUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505'
}

const relayRoutingGroupsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // 1. 列表（含成员）
  server.get('/admin/relay/routing-groups', async (_request, reply) => {
    const list = await listRoutingGroups()
    return reply.send(success({ list }))
  })

  // 2. 新建
  server.post('/admin/relay/routing-groups', async (request, reply) => {
    const b = createBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    if (!isValidRoutingGroupSlug(b.data.slug)) {
      return reply
        .status(400)
        .send(error(400, 'slug 仅允许小写字母/数字/./_/-，以字母或数字开头，最长 64'))
    }
    try {
      const created = await createRoutingGroup(b.data)
      return reply.status(201).send(success(created))
    } catch (e) {
      if (isUniqueViolation(e)) return reply.status(409).send(error(409, 'slug 已存在'))
      if (e instanceof Error && e.message === 'INVALID_SLUG')
        return reply.status(400).send(error(400, 'slug 不合法'))
      throw e
    }
  })

  // 3. 更新
  server.put('/admin/relay/routing-groups/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const b = updateBodySchema.safeParse(request.body)
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const updated = await updateRoutingGroup(p.data.id, b.data)
      if (!updated) return reply.status(404).send(error(404, '路由组不存在'))
      return reply.send(success(updated))
    } catch (e) {
      if (isUniqueViolation(e)) return reply.status(409).send(error(409, 'slug 已存在'))
      throw e
    }
  })

  // 4. 删除
  server.delete('/admin/relay/routing-groups/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const deleted = await deleteRoutingGroup(p.data.id)
    if (!deleted) return reply.status(404).send(error(404, '路由组不存在'))
    return reply.send(success({ id: p.data.id, deleted: true }))
  })

  // 5. 路由实时预览（2026-12-20，对标 Magpie 路由实时视图）
  // 按当前真实指标（与转发同一份缓存）与可选 messages 算出本次请求的最终尝试顺序与每个成员打分，不发上游请求。
  server.post('/admin/relay/routing-groups/:slug/plan', async (request, reply) => {
    const params = request.params as { slug?: string }
    const slug = typeof params.slug === 'string' ? params.slug.trim() : ''
    if (!isValidRoutingGroupSlug(slug)) return reply.status(400).send(error(400, 'slug 不合法'))
    const b = planBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const group = await resolveRoutingGroup(slug)
    if (!group) return reply.status(404).send(error(404, '路由组不存在'))
    const preview = await previewRoutingGroupPlan(group, {
      rotateSeed: nextRoutingGroupRotateSeed(slug),
      messages: b.data.messages,
    })
    return reply.send(success(preview))
  })
}

export default relayRoutingGroupsRoutes