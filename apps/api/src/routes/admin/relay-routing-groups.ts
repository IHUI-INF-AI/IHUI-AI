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
  copyRoutingGroup,
  createRoutingGroup,
  deleteRoutingGroup,
  isValidRoutingGroupSlug,
  listRoutingGroups,
  nextRoutingGroupRotateSeed,
  previewRoutingGroupPlan,
  resolveRoutingGroup,
  updateRoutingGroup,
} from '../../services/relay-routing-group.js'
import { EFFORT_LEVELS, ROUTING_GROUP_STAYS } from '../../services/relay-routing-group-rules.js'

const memberSchema = z.object({
  model: z.string().trim().min(1).max(200),
  weight: z.number().int().min(0).max(1000).optional(),
  priority: z.number().int().optional(),
  enabled: z.boolean().optional(),
})

/** 路由组规则（对标 Magpie routing group rules；字段含义见 relay-routing-group-rules.ts） */
const ruleSchema = z
  .object({
    use: z.string().trim().min(1).max(200).optional(),
    useEffort: z.enum(EFFORT_LEVELS).optional(),
    pause: z.string().trim().min(1).max(200).optional(),
    tokens: z.number().int().min(1).optional(),
    hasImage: z.boolean().optional(),
    reasoning: z.boolean().optional(),
    minEffort: z.enum(EFFORT_LEVELS).optional(),
    agents: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
    intent: z.string().trim().min(1).max(200).optional(),
    compact: z.boolean().optional(),
    folders: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
    exceptFolders: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
    time: z
      .string()
      .trim()
      .regex(/^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/, 'time 格式为 HH:MM-HH:MM')
      .optional(),
    days: z.array(z.string().trim().min(1).max(64)).max(14).optional(),
    when: z.array(z.string().trim().min(1).max(300)).max(10).optional(),
  })
  .refine((r) => Boolean(r.use || r.pause), {
    message: '每条规则至少要有 use（命中后置顶哪个模型）或 pause（本轮暂停哪个模型）',
  })

const createBodySchema = z.object({
  slug: z.string().trim().min(1).max(64),
  displayName: z.string().trim().max(128).nullable().optional(),
  strategy: z.enum(ROUTING_GROUP_STRATEGIES).optional(),
  remark: z.string().trim().max(500).nullable().optional(),
  members: z.array(memberSchema).max(100).optional(),
  stays: z.enum(ROUTING_GROUP_STAYS).optional(),
  classifier: z.string().trim().max(200).nullable().optional(),
  classifyPrompt: z.string().max(4000).nullable().optional(),
  classifyImage: z.boolean().optional(),
  classifyTimeout: z.number().int().min(1).max(60).optional(),
  rules: z.array(ruleSchema).max(50).optional(),
})

const updateBodySchema = createBodySchema.omit({ slug: true }).partial()

/** 复制路由组入参 */
const copyBodySchema = z.object({
  slug: z.string().trim().min(1).max(64),
  displayName: z.string().trim().max(128).nullable().optional(),
})

/** 路由实时预览入参：可带一轮 OpenAI 风格 messages 与请求事实（规则/轮次识别用） */
const planBodySchema = z.object({
  messages: z.array(z.unknown()).max(200).optional(),
  agent: z.string().trim().max(100).optional(),
  reasoningEffort: z.union([z.string().trim().max(32), z.number()]).optional(),
  cwd: z.string().trim().max(400).optional(),
  isSubagent: z.boolean().optional(),
})

function isUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505'
}

/** 路由组服务层校验错误的统一翻译（返回 true = 已回复）。 */
function replyRoutingGroupServiceError(
  e: unknown,
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
): boolean {
  if (!(e instanceof Error)) return false
  if (e.message === 'INVALID_SLUG') {
    reply.status(400).send(error(400, 'slug 不合法'))
    return true
  }
  if (e.message === 'ROUTING_GROUP_SELF_REFERENCE') {
    reply.status(400).send(error(400, '路由组不能把自己当成员'))
    return true
  }
  if (e.message === 'ROUTING_GROUP_CYCLE') {
    reply.status(400).send(error(400, '成员引用形成了循环（例如 A 包含 B、B 又包含 A）'))
    return true
  }
  if (e.message === 'ROUTING_GROUP_TOO_DEEP') {
    reply.status(400).send(error(400, '路由组嵌套最多 8 层'))
    return true
  }
  if (e.message === 'ROUTING_GROUP_MIXED_MODELS') {
    reply.status(400).send(error(400, '决策模型与对话模型不能混在同一路由组'))
    return true
  }
  if (e.message.startsWith('ROUTING_GROUP_DECISION_RESTRICTED:')) {
    const feature = e.message.slice('ROUTING_GROUP_DECISION_RESTRICTED:'.length)
    const detail =
      feature === 'rules'
        ? '不能配置规则（patterns/rules/effort）'
        : feature === 'classifier'
          ? '不能配置意图判断模型'
          : feature === 'strategy'
            ? '只能按顺序（order）尝试成员'
            : '不支持该配置'
    reply.status(400).send(error(400, `只含决策模型的路由组${detail}`))
    return true
  }
  if (e.message.startsWith('ROUTING_GROUP_IN_USE:')) {
    const slugs = e.message.slice('ROUTING_GROUP_IN_USE:'.length)
    reply
      .status(409)
      .send(error(409, `该路由组被其它路由组引用为成员（${slugs}），先把它移出成员再删`))
    return true
  }
  return false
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
      if (replyRoutingGroupServiceError(e, reply)) return
      if (isUniqueViolation(e)) return reply.status(409).send(error(409, 'slug 已存在'))
      throw e
    }
  })

  // 2b. 复制路由组（2026-12-21，对标 Magpie group copy：规则/会话保持/判断模型/成员全部照抄）
  server.post('/admin/relay/routing-groups/:slug/copy', async (request, reply) => {
    const params = request.params as { slug?: string }
    const sourceSlug = typeof params.slug === 'string' ? params.slug.trim() : ''
    if (!isValidRoutingGroupSlug(sourceSlug))
      return reply.status(400).send(error(400, 'slug 不合法'))
    const b = copyBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    if (!isValidRoutingGroupSlug(b.data.slug)) {
      return reply
        .status(400)
        .send(error(400, 'slug 仅允许小写字母/数字/./_/-，以字母或数字开头，最长 64'))
    }
    if (b.data.slug === sourceSlug) {
      return reply.status(400).send(error(400, '新 slug 不能和源路由组相同'))
    }
    try {
      const created = await copyRoutingGroup(sourceSlug, b.data.slug, b.data.displayName ?? null)
      if (!created) return reply.status(404).send(error(404, '源路由组不存在'))
      return reply.status(201).send(success(created))
    } catch (e) {
      if (replyRoutingGroupServiceError(e, reply)) return
      if (isUniqueViolation(e)) return reply.status(409).send(error(409, 'slug 已存在'))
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
      if (replyRoutingGroupServiceError(e, reply)) return
      if (isUniqueViolation(e)) return reply.status(409).send(error(409, 'slug 已存在'))
      throw e
    }
  })

  // 4. 删除
  server.delete('/admin/relay/routing-groups/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const deleted = await deleteRoutingGroup(p.data.id)
      if (!deleted) return reply.status(404).send(error(404, '路由组不存在'))
      return reply.send(success({ id: p.data.id, deleted: true }))
    } catch (e) {
      if (replyRoutingGroupServiceError(e, reply)) return
      throw e
    }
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
      ...(b.data.agent !== undefined ? { agent: b.data.agent } : {}),
      ...(b.data.reasoningEffort !== undefined ? { reasoningEffort: b.data.reasoningEffort } : {}),
      ...(b.data.cwd !== undefined ? { cwd: b.data.cwd } : {}),
      ...(b.data.isSubagent !== undefined ? { isSubagent: b.data.isSubagent } : {}),
    })
    return reply.send(success(preview))
  })
}

export default relayRoutingGroupsRoutes
