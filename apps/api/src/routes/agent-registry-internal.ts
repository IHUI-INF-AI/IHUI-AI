// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 内部注册表只读面（R1 / 01 §4.5）。
 *
 * 只给第一方服务（ai-service / 调度器）用票据访问：
 * - `GET /snapshot`：定义全量快照（含墓碑，含完整提示词），用于 R2 的本地缓存校准；
 * - `GET /definitions/resolve`：按 id 或 name 解析，再做一次与公开 API 相同的可见性裁切。
 *
 * 写入型内部端点（runs / events / ops）留给 R2：那边要定义运行状态机的 CAS 规则，
 * 在 R1 里先造一套会逼 R2 兼容两套语义。
 */

import { randomUUID } from 'node:crypto'

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import { AppError, isAppError } from '../errors/AppError.js'
import {
  cloneAgentDefinition,
  createAgentDefinition,
  getAgentDefinition,
  listAgentDefinitionVersions,
  listAgentDefinitions,
  resolveAgentDefinitionForInternal,
  rollbackAgentDefinition,
  setAgentDefinitionEnabled,
  snapshotAgentDefinitionsForInternal,
  updateAgentDefinition,
  type AgentRegistryActor,
  type CreateAgentDefinitionInput,
  type UpdateAgentDefinitionInput,
} from '../services/agent-registry-service.js'
import {
  createDeleteApproval,
  discardDefinitionForUndo,
  precheckDelete,
  restoreAgentDefinition,
} from '../services/agent-registry-approval-service.js'
import {
  getAgentRun,
  getAgentRunStats,
  listAgentRunEvents,
  listDefinitionRuns,
  listOwnerRuns,
  listRunArtifacts,
  summarizeOwnerRuns,
} from '../services/agent-registry-runs-service.js'
import {
  publishAgentRegistryChanged,
  snapshotVersionFromUpdatedAt,
} from '../services/agent-registry-invalidation.js'
import {
  appendRunEvent,
  createOrUpdateRun,
  recordInternalAgentAudit,
  updateRun,
  type CreateRunInput,
  type UpdateRunInput,
} from '../services/agent-registry-run-write-service.js'
import { parseOrThrow, success } from '../utils/response.js'

function withRequestId<T>(request: { id: string }, data: T): T & { requestId: string } {
  return { ...data, requestId: request.id }
}

const scopeSchema = z.enum(['personal', 'team', 'system'])
const uuidSchema = z.string().uuid()

const snapshotQuerySchema = z.object({
  updatedAfter: z.iso.datetime().optional(),
  includeDeleted: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((value) => (typeof value === 'boolean' ? value : value === 'true'))
    .optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
})

const resolveQuerySchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(32).optional(),
    scope: scopeSchema.optional(),
    teamId: z.string().uuid().optional(),
    ownerUserId: z.string().uuid().optional(),
  })
  .refine((value) => value.id !== undefined || value.name !== undefined, {
    message: '必须提供 id 或 name',
  })

function actorOf(request: Parameters<typeof checkInternalServiceToken>[0]): AgentRegistryActor {
  return {
    userId: request.userId ?? '',
    roleId: request.internalUserRoleId ?? 0,
    requestId: request.id,
  }
}

const runModeSchema = z.enum([
  'single',
  'parallel',
  'pipeline',
  'debate',
  'vote',
  'critique',
  'decomposed',
  'team',
  'recursive',
])

const runStatusSchema = z.enum([
  'queued',
  'running',
  'paused',
  'succeeded',
  'failed',
  'canceled',
  'timeout',
  'blocked',
])

const eventTypeSchema = z.enum([
  'status',
  'step',
  'tool',
  'error',
  'artifact',
  'steer',
  'checkpoint',
  'approval',
  'note',
])

const createRunSchema = z
  .object({
    runId: z.string().uuid().nullish(),
    definitionId: z.string().uuid(),
    definitionVersion: z.number().int().min(1),
    definitionName: z.string().min(1).max(100),
    ownerUserId: z.string().uuid().nullish(),
    teamId: z.string().uuid().nullish(),
    parentRunId: z.string().uuid().nullish(),
    dispatchId: z.string().min(1).max(64).nullish(),
    sessionId: z.string().min(1).max(64).nullish(),
    mode: runModeSchema,
    goal: z.string().min(1).max(20_000),
    traceId: z.string().min(1).max(64),
    status: runStatusSchema.optional(),
    startedAt: z.iso.datetime().nullish(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()

const updateRunSchema = z
  .object({
    status: runStatusSchema.optional(),
    inputTokens: z.number().int().min(0).optional(),
    outputTokens: z.number().int().min(0).optional(),
    costPoints: z
      .string()
      .regex(/^\d{1,12}(\.\d{1,4})?$/, 'costPoints 必须是 12,4 精度内的小数')
      .optional(),
    errorCode: z.string().max(64).nullish(),
    errorMessage: z.string().max(2000).nullish(),
    artifactCount: z.number().int().min(0).optional(),
    startedAt: z.iso.datetime().nullish(),
    endedAt: z.iso.datetime().nullish(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()

const appendEventSchema = z
  .object({
    seq: z.number().int().min(1),
    type: eventTypeSchema,
    payload: z.record(z.string(), z.unknown()).default({}),
  })
  .strict()

const internalAuditSchema = z
  .object({
    action: z.string().min(8).max(96),
    resourceType: z.string().min(1).max(64),
    resourceId: z.string().uuid().nullish(),
    result: z.enum(['success', 'failure']).default('success'),
    metadata: z.record(z.string(), z.unknown()).optional(),
    ip: z.string().max(64).nullish(),
    userAgent: z.string().max(512).nullish(),
  })
  .strict()

const registryOpsSchema = z
  .object({
    action: z.enum([
      'list',
      'inspect',
      'create',
      'update',
      'clone',
      'disable',
      'enable',
      'rollback',
      'precheck_delete',
      'delete',
      'restore',
      'discard',
      'run_list',
      'run_get',
      'run_logs',
      'run_artifacts',
      'run_stats',
      'run_summary',
      'health',
    ]),
    id: z.string().uuid().optional(),
    runId: z.string().uuid().optional(),
    definitionId: z.string().uuid().optional(),
    name: z.string().min(1).max(64).optional(),
    displayName: z.string().min(1).max(100).optional(),
    description: z.string().max(4000).optional(),
    scope: scopeSchema.optional(),
    teamId: z.string().uuid().nullish(),
    role: z.string().max(32).optional(),
    systemPrompt: z.string().max(32768).optional(),
    model: z.string().max(100).nullish(),
    // 2026-12-12：模型常把数字传成字符串（"0.7" / "4000"），严格 z.number() 会把它判成
    // VALIDATION_FAILED，而且错误只回「操作失败,请稍后重试」。coerce 让这一档直接可用，
    // 真正越界的值仍被 min/max 挡住。
    temperature: z.coerce.number().min(0).max(2).optional(),
    maxTokens: z.coerce.number().int().min(1).max(200000).nullish(),
    tools: z.array(z.string().max(80)).max(64).optional(),
    skills: z.array(z.string().max(80)).max(64).optional(),
    permissions: z.record(z.string(), z.unknown()).optional(),
    memoryPolicy: z.record(z.string(), z.unknown()).optional(),
    budget: z.record(z.string(), z.unknown()).optional(),
    concurrencyLimit: z.coerce.number().int().min(1).max(8).optional(),
    isDispatchable: z.boolean().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    ifVersion: z.coerce.number().int().positive().optional(),
    targetVersion: z.coerce.number().int().positive().optional(),
    precheckToken: z.string().min(20).max(4096).optional(),
    reason: z.string().max(500).optional(),
    query: z.string().max(80).optional(),
    status: z.enum(['active', 'disabled', 'deleted']).optional(),
    mine: z.boolean().optional(),
    runStatus: z
      .enum([
        'queued',
        'running',
        'paused',
        'succeeded',
        'failed',
        'canceled',
        'timeout',
        'blocked',
      ])
      .optional(),
    afterSeq: z.number().int().min(0).optional(),
    /** run_summary 统计窗口天数；不传按 7 天，最多 90 天。 */
    days: z.number().int().min(1).max(90).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    /** 只列某次总管会话派出去的 run；不传就是该账号全部任务。 */
    sessionId: z.string().min(1).max(64).optional(),
    offset: z.number().int().min(0).max(10000).optional(),
    cursor: z.string().max(256).optional(),
    includeVersions: z.boolean().default(false),
  })
  .strict()

const AGENT_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 与注册表内置 11 类角色对齐；认不出的角色按 custom 处理，不阻断创建。 */
const AGENT_ROLE_VALUES = new Set([
  'frontend-dev',
  'backend-dev',
  'devops',
  'architect',
  'researcher',
  'reviewer',
  'security-auditor',
  'coder',
  'test-engineer',
  'debugger',
  'custom',
])

/**
 * create 只认这一组字段。实测（2026-12-12）模型会把 update/list 的 ifVersion、query、
 * 空 teamId 一并塞进 create，严格 schema 逐条判「参数 xxx 不合法」，用户说一句"帮我建个…"
 * 连试三轮都建不成 —— 黑名单堵不完，改成白名单：不认识的字段直接丢掉再校验。
 */
const CREATE_ALLOWED_KEYS = new Set([
  'action',
  'name',
  'displayName',
  'description',
  'scope',
  'teamId',
  'role',
  'systemPrompt',
  'model',
  'temperature',
  'maxTokens',
  'tools',
  'skills',
  'permissions',
  'memoryPolicy',
  'budget',
  'concurrencyLimit',
  'isDispatchable',
  'metadata',
  'reason',
])

/**
 * create 的必填四项就地补全（2026-12-12）。
 *
 * 实测病灶：用户在总管里说「帮我建一个智能体『打卡小助手』」，模型把中文塞进 name（机器名）、
 * 又漏了 scope / systemPrompt，注册表整条拒绝，界面只回「操作失败,请稍后重试」——
 * 用户的原话是「新增」，功能等于没有。补全只兜缺省与明显错位：给了合法值一律不动。
 */
export function normalizeCreateBody(body: Record<string, unknown>): Record<string, unknown> {
  const out = { ...body }
  // teamId 只接受真 uuid：模型给的空串 / "personal" 会让 z.uuid() 判死，personal 场景直接丢掉。
  if (typeof out.teamId !== 'string' || !UUID_PATTERN.test(out.teamId)) delete out.teamId
  const originalName = typeof out.name === 'string' ? out.name.trim() : ''
  let display = typeof out.displayName === 'string' ? out.displayName.trim() : ''
  let name = originalName
  if (name && !AGENT_NAME_PATTERN.test(name)) {
    if (!display) display = name.slice(0, 100)
    name = ''
  }
  if (!name) {
    const ascii = display
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    name = ascii ? ascii.slice(0, 32).replace(/-+$/, '') : `agent-${randomUUID().slice(0, 8)}`
  }
  if (!display) display = name
  out.name = name
  out.displayName = String(display).slice(0, 100)
  if (out.scope === undefined || out.scope === null) out.scope = 'personal'
  const prompt = typeof out.systemPrompt === 'string' ? out.systemPrompt.trim() : ''
  if (!prompt) {
    const description = typeof out.description === 'string' ? out.description.trim() : ''
    out.systemPrompt = `你是${out.displayName}。${
      description || '按用户的要求完成分内工作：先给结论，再给必要的过程；不确定时先问一句。'
    }`
  }
  // 布尔字段同样会以字符串到达（"true" / "false"）：能无歧义还原的还原，其余按未设置处理。
  if (typeof out.isDispatchable === 'string') {
    const text = out.isDispatchable.trim().toLowerCase()
    if (['true', '1', 'yes', 'on'].includes(text)) out.isDispatchable = true
    else if (['false', '0', 'no', 'off'].includes(text)) out.isDispatchable = false
    else delete out.isDispatchable
  } else if (out.isDispatchable !== undefined && typeof out.isDispatchable !== 'boolean') {
    delete out.isDispatchable
  }
  if (out.isDispatchable === undefined || out.isDispatchable === null) out.isDispatchable = true
  // 值类型兜底：模型会把 role 写成中文、tools 写成单个字符串、metadata 写成数组。
  // 认不出的值直接丢掉，让字段回到「未设置」由服务层默认值接管 —— 不阻断创建。
  if (
    out.role !== undefined &&
    (typeof out.role !== 'string' || !AGENT_ROLE_VALUES.has(out.role))
  ) {
    delete out.role
  }
  for (const key of ['tools', 'skills'] as const) {
    if (out[key] !== undefined && !Array.isArray(out[key])) delete out[key]
  }
  for (const key of ['permissions', 'memoryPolicy', 'budget', 'metadata'] as const) {
    const value = out[key]
    if (
      value !== undefined &&
      (typeof value !== 'object' || value === null || Array.isArray(value))
    ) {
      delete out[key]
    }
  }
  return out
}

/**
 * 校验之前先把 create 的入参整理干净（2026-12-12）。
 *
 * 顺序很关键：`parseOrThrow` 一旦先跑到，非法 teamId / 多余 ifVersion 会**当场** 400，
 * 后面的补全根本没机会执行 —— 这也是前几轮"补全写了却一直报同一个字段"的原因。
 */
export function prepareCreateInput(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const record = raw as Record<string, unknown>
  if (record.action !== 'create') return raw
  const filtered: Record<string, unknown> = {}
  for (const key of Object.keys(record)) {
    if (CREATE_ALLOWED_KEYS.has(key)) filtered[key] = record[key]
  }
  return normalizeCreateBody(filtered)
}

function requireField<T>(value: T | undefined | null, name: string): T {
  if (value === undefined || value === null) {
    throw new AppError(`action 缺少字段 ${name}`, 400, 'AGENT_ACTION_INVALID')
  }
  return value
}

/**
 * 2026-12-12：总管列表不再把 UUID 回给模型（模型会把它抄进答复），
 * 用户说「打开前端开发专家的配置」时改为按中文名解析成 id。
 *
 * 2026-12-13：真实对话里模型仍会自己拼英文别名（frontend-developer），
 * 而机器名是 frontend-dev，精确比较全落空。这里补一层归一化：
 * 去掉空白与连接符、developer→dev，只在归一化后唯一命中时采用；
 * 多义（例如只写 dev 命中前后端两个）仍然报错，不替用户猜。
 */
function normalizeAgentRef(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_\-—–·.、，,/\\]+/g, '')
    .replace(/developer/g, 'dev')
}

function scoreAgentRef(
  item: { name: string; displayName: string },
  target: string,
  targetNormalized: string,
): number {
  const full = item.displayName.trim()
  const short = (full.split(/[:：]/)[0] ?? '').trim()
  const names = [item.name, full, short]
  if (names.some((name) => name.trim().toLowerCase() === target)) return 100
  if (names.some((name) => normalizeAgentRef(name) === targetNormalized)) return 90
  return 0
}

async function resolveDefinitionByHumanName(
  actor: AgentRegistryActor,
  ref: string,
): Promise<Awaited<ReturnType<typeof getAgentDefinition>>> {
  const target = ref.trim().toLowerCase()
  const targetNormalized = normalizeAgentRef(ref)
  if (!targetNormalized) throw new AppError('智能体名字不能为空', 400, 'AGENT_ACTION_INVALID')

  const pick = (list: Array<{ id: string; name: string; displayName: string }>) => {
    const scored = list
      .map((item) => ({ item, score: scoreAgentRef(item, target, targetNormalized) }))
      .filter((entry) => entry.score > 0)
    if (scored.length === 0) return null
    const topScore = Math.max(...scored.map((entry) => entry.score))
    const top = scored.filter((entry) => entry.score === topScore)
    if (top.length > 1) {
      const names = top.map((entry) => `「${entry.item.displayName}」`).join('、')
      throw new AppError(`找到多个匹配的智能体：${names}，请说得更具体`, 409, 'AGENT_AMBIGUOUS')
    }
    return top[0]?.item ?? null
  }

  const searched = await listAgentDefinitions(actor, { search: ref.trim(), limit: 50 })
  let matched = pick(searched.list)
  if (!matched) {
    // 搜索没命中英文别名时再列一遍；注册表量级很小，多这一次只发生在失败路径。
    const all = await listAgentDefinitions(actor, { limit: 100 })
    matched = pick(all.list)
  }
  if (!matched) throw new AppError(`没有找到「${ref}」这个智能体`, 404, 'AGENT_NOT_FOUND')
  return getAgentDefinition(actor, matched.id)
}

export async function agentRegistryInternalRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkInternalServiceToken(request, reply, { scope: 'agent-registry' })
    if (!ok) return reply
  })

  server.get('/snapshot', async (request, reply) => {
    const query = parseOrThrow(snapshotQuerySchema, request.query)
    const updatedAfter = query.updatedAfter ? new Date(query.updatedAfter) : undefined
    const items = await snapshotAgentDefinitionsForInternal({
      updatedAfter,
      includeDeleted: query.includeDeleted ?? true,
      limit: query.limit,
    })
    const version = items.reduce((max, item) => {
      const parsed = Date.parse(item.updatedAt)
      return Number.isFinite(parsed) ? Math.max(max, parsed) : max
    }, 0)
    return reply.send(
      withRequestId(
        request,
        success({
          items,
          version,
          serverTime: new Date().toISOString(),
          updatedAfter: query.updatedAfter ?? null,
        }),
      ),
    )
  })

  server.get('/definitions/resolve', async (request, reply) => {
    const query = parseOrThrow(resolveQuerySchema, request.query)
    const resolved = await resolveAgentDefinitionForInternal(actorOf(request), {
      id: query.id,
      name: query.name,
      scope: query.scope,
      teamId: query.teamId,
      ownerUserId: query.ownerUserId,
    })
    return reply.send(
      withRequestId(
        request,
        success({
          definition: resolved,
          resolvedBy: {
            userId: request.userId ?? null,
            requestId: request.id,
          },
        }),
      ),
    )
  })

  server.post('/runs', async (request, reply) => {
    const body = parseOrThrow(createRunSchema, request.body)
    const result = await createOrUpdateRun(actorOf(request), body as CreateRunInput)
    return reply.status(result.created ? 201 : 200).send(withRequestId(request, success(result)))
  })

  server.patch('/runs/:id', async (request, reply) => {
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const patch = parseOrThrow(updateRunSchema, request.body)
    const run = await updateRun(actorOf(request), params.id, patch as UpdateRunInput)
    return reply.send(withRequestId(request, success({ run })))
  })

  server.post('/runs/:id/events', async (request, reply) => {
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(appendEventSchema, request.body)
    const result = await appendRunEvent(actorOf(request), params.id, body)
    return reply.status(result.duplicate ? 200 : 201).send(withRequestId(request, success(result)))
  })

  server.post('/audit', async (request, reply) => {
    const body = parseOrThrow(internalAuditSchema, request.body)
    const auditId = await recordInternalAgentAudit(actorOf(request), body)
    return reply.status(201).send(withRequestId(request, success({ auditId })))
  })

  /**
   * 给总管工具的注册表 action 面（P3-04）。只暴露定义域动作；
   * `purge` 永远不在这里，模型不能彻底删除。删除/回滚仍只创建审批，
   * 不代替用户在卡片上确认。
   */
  server.post('/ops', async (request, reply) => {
    const body = parseOrThrow(registryOpsSchema, prepareCreateInput(request.body))
    const actor = actorOf(request)
    let result: unknown

    switch (body.action) {
      case 'list':
        result = await listAgentDefinitions(actor, {
          status: body.status,
          search: body.query,
          mine: body.mine,
          limit: body.limit,
          cursor: body.cursor,
        })
        break
      case 'inspect': {
        const humanName = body.displayName ?? body.name
        let definition: Awaited<ReturnType<typeof getAgentDefinition>>
        if (body.id) {
          try {
            definition = await getAgentDefinition(actor, body.id)
          } catch (error) {
            // 2026-12-12 实测：模型会带一个过期/编造的 UUID，同时又给了正确中文名。
            // UUID 查不到就回落到中文名解析，不让一个假 id 把整次查看打死。
            if (!isAppError(error) || error.errorCode !== 'AGENT_NOT_FOUND' || !humanName)
              throw error
            definition = await resolveDefinitionByHumanName(actor, humanName)
          }
        } else {
          definition = await resolveDefinitionByHumanName(
            actor,
            requireField(humanName, 'displayName 或 name'),
          )
        }
        result = body.includeVersions
          ? {
              definition,
              versions: await listAgentDefinitionVersions(actor, definition.id, 50),
            }
          : definition
        break
      }
      case 'create':
        result = await createAgentDefinition(actor, {
          scope: requireField(body.scope, 'scope') as 'personal' | 'team' | 'system',
          name: requireField(body.name, 'name'),
          displayName: requireField(body.displayName, 'displayName'),
          description: body.description,
          role: body.role,
          systemPrompt: requireField(body.systemPrompt, 'systemPrompt'),
          model: body.model,
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          tools: body.tools,
          skills: body.skills,
          permissions: body.permissions,
          memoryPolicy: body.memoryPolicy,
          budget: body.budget,
          concurrencyLimit: body.concurrencyLimit,
          isDispatchable: body.isDispatchable,
          metadata: body.metadata,
          teamId: body.teamId,
          reason: body.reason,
        } as CreateAgentDefinitionInput)
        break
      case 'update':
        result = await updateAgentDefinition(actor, requireField(body.id, 'id'), {
          ifVersion: requireField(body.ifVersion, 'ifVersion'),
          name: body.name,
          displayName: body.displayName,
          description: body.description,
          role: body.role,
          systemPrompt: body.systemPrompt,
          model: body.model,
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          tools: body.tools,
          skills: body.skills,
          permissions: body.permissions,
          memoryPolicy: body.memoryPolicy,
          budget: body.budget,
          concurrencyLimit: body.concurrencyLimit,
          isDispatchable: body.isDispatchable,
          metadata: body.metadata,
          reason: body.reason,
        } as UpdateAgentDefinitionInput)
        break
      case 'clone':
        result = await cloneAgentDefinition(actor, requireField(body.id, 'id'), {
          name: requireField(body.name, 'name'),
          displayName: body.displayName,
          scope: body.scope as 'personal' | 'team' | 'system' | undefined,
          teamId: body.teamId,
          reason: body.reason,
        })
        break
      case 'disable':
        result = await setAgentDefinitionEnabled(
          actor,
          requireField(body.id, 'id'),
          false,
          requireField(body.ifVersion, 'ifVersion'),
        )
        break
      case 'enable':
        result = await setAgentDefinitionEnabled(
          actor,
          requireField(body.id, 'id'),
          true,
          requireField(body.ifVersion, 'ifVersion'),
        )
        break
      case 'rollback':
        result = await rollbackAgentDefinition(
          actor,
          requireField(body.id, 'id'),
          requireField(body.targetVersion, 'targetVersion'),
          requireField(body.ifVersion, 'ifVersion'),
        )
        break
      case 'precheck_delete':
        result = await precheckDelete(actor, requireField(body.id, 'id'))
        break
      case 'delete':
        result = await createDeleteApproval(
          actor,
          requireField(body.id, 'id'),
          requireField(body.precheckToken, 'precheckToken'),
          body.reason,
        )
        break
      case 'restore':
        result = await restoreAgentDefinition(actor, requireField(body.id, 'id'))
        break
      case 'discard':
        // 只给总管撤回台账的逆操作用：软删刚新建/克隆/恢复的定义，仍需版本与阻断项校验。
        result = await discardDefinitionForUndo(
          actor,
          requireField(body.id, 'id'),
          body.ifVersion,
        )
        break
      case 'run_list':
        // 两种口径：给了 definitionId 就按那个智能体列（注册表控制台用）；
        // 没给就按当前 owner 列「我的任务」——移动端任务屏走这条，
        // 因为它没有 definition 上下文，只有"我派出去的事"。
        result = body.definitionId
          ? await listDefinitionRuns(actor, requireField(body.definitionId, 'definitionId'), {
              status: body.runStatus,
              limit: body.limit,
              offset: body.offset,
            })
          : await listOwnerRuns(actor, {
              sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
              status: body.runStatus,
              limit: body.limit,
              offset: body.offset,
              excludeHidden: true,
            })
        break
      case 'run_get':
        result = await getAgentRun(actor, requireField(body.runId, 'runId'))
        break
      case 'run_logs':
        result = await listAgentRunEvents(actor, requireField(body.runId, 'runId'), {
          afterSeq: body.afterSeq,
          limit: body.limit,
        })
        break
      case 'run_artifacts':
        result = await listRunArtifacts(actor, requireField(body.runId, 'runId'))
        break
      case 'run_stats':
        result = await getAgentRunStats(actor, requireField(body.runId, 'runId'))
        break
      case 'run_summary':
        result = await summarizeOwnerRuns(actor, {
          days: body.days,
          definitionId: body.definitionId,
          sessionId: body.sessionId,
        })
        break
      case 'health':
        result = {
          ok: true,
          service: 'agent-registry',
          serverTime: new Date().toISOString(),
        }
        break
      default:
        throw new AppError(`未知 action ${String(body.action)}`, 400, 'AGENT_ACTION_INVALID')
    }

    const mutating =
      ![
        'list',
        'inspect',
        'precheck_delete',
        'delete',
        'run_list',
        'run_get',
        'run_logs',
        'run_artifacts',
        'run_stats',
        'health',
      ].includes(body.action) &&
      !(typeof result === 'object' && result !== null && 'requiresApproval' in result)
    if (mutating) {
      const record =
        result !== null && typeof result === 'object' ? (result as Record<string, unknown>) : {}
      await publishAgentRegistryChanged(request.server, {
        version: snapshotVersionFromUpdatedAt(record.updatedAt),
        ids: typeof record.id === 'string' ? [record.id] : [],
        action: `internal.${body.action}`,
      })
    }

    return reply.send(withRequestId(request, success({ action: body.action, result })))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
