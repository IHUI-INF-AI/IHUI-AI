// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 统一注册表公共端点（R1 / P1-07 / P1-08 / P1-11）。
 *
 * 挂载：`/api/agent-registry`。所有端点先过 requireAuth，再由服务层做
 * scope/owner/team 三档裁决；路由层不写业务判断，避免出现第二套权限口径。
 *
 * 本文件当前只放"定义 + 版本"面。删除预检/一次性审批/运行读取在后续切片补，
 * 但路径已经按 01 §4.2 固定，后补不会改前端契约。
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  AGENT_ROLE_VALUES,
  APPROVAL_STATUSES,
  DEFINITION_STATUSES,
  RUN_STATUSES,
  SCOPES,
  type AgentRegistryRole,
  type DefinitionStatus,
  type RunStatus,
  type Scope,
} from '@ihui/shared'
import { requireAuth } from '../plugins/require-permission.js'
import { AppError } from '../errors/AppError.js'
import { parseOrThrow, success, error } from '../utils/response.js'
import { notifyWechatApprovalPending } from '../services/wechat-hub/master-push.js'
import { logger } from '../utils/logger.js'
import {
  approveApproval,
  createDeleteApproval,
  createPurgeApproval,
  getApproval,
  listApprovals,
  precheckDelete,
  rejectApproval,
  restoreAgentDefinition,
} from '../services/agent-registry-approval-service.js'
import {
  cloneAgentDefinition,
  createAgentDefinition,
  getAgentDefinition,
  getAgentDefinitionVersion,
  listAgentDefinitionVersions,
  listAgentDefinitions,
  rollbackAgentDefinition,
  setAgentDefinitionEnabled,
  updateAgentDefinition,
  type AgentDefinitionView,
  type AgentRegistryActor,
  type CloneAgentDefinitionInput,
  type CreateAgentDefinitionInput,
  type UpdateAgentDefinitionInput,
} from '../services/agent-registry-service.js'
import { linkWorkspaceAgent, LinkError } from '../services/workspace-agent-link-service.js'
import {
  getAgentRun,
  getAgentRunStats,
  hideOwnerRuns,
  listAgentRunEvents,
  listDefinitionRuns,
  listOwnerRuns,
  listRunArtifacts,
  summarizeOwnerRuns,
  summarizeAgentHealth,
} from '../services/agent-registry-runs-service.js'
import { runIdempotent } from '../services/agent-registry-idempotency.js'
import {
  publishAgentRegistryChanged,
  snapshotVersionFromUpdatedAt,
} from '../services/agent-registry-invalidation.js'
import { findAgentsList } from '../db/agents-queries.js'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { agentDefinitions } from '@ihui/database'
import { db } from '../db/index.js'
import { listCustomRolesByOwner } from './subagents-extended-routes.js'

// =============================================================================
// 总管统一清单:三套智能体体系只读合并(注册表 / 工作台 / 子智能体角色)
// =============================================================================

export type UnifiedAgentSource = 'registry' | 'workspace' | 'subagent-role'

export interface UnifiedAgentItem {
  id: string
  source: UnifiedAgentSource
  sourceLabel: string
  name: string
  displayName: string
  description: string
  status: string
  role: string
  updatedAt: string
  tools: string[]
  actions: string[]
  /** 工作台项专用：是否已建对应 agent_definitions（总管可直接派活）。 */
  dispatchable?: boolean
  definitionName?: string | null
  /** 工作台项专用：对应定义的 id —— 前端「编辑提示词与模型」必须用它，不能拿 agentId 硬猜。 */
  definitionId?: string | null
  /** 注册表项专用：listAgentDefinitions 已算好的战绩，原样透传；没有就不出这个键。 */
  stats?: AgentDefinitionView['stats']
}

export interface UnifiedWorkspaceAgentInput {
  agentId: string
  name: string
  description: string | null
  status: string
  updatedAt: Date | string
  /** 已接进派单面的工作台智能体：对应 agent_definitions 的机器名；未接则缺省。 */
  definitionName?: string | null
  /** 对应定义的 id（同 definitionName 一并给出，编辑入口两端口径一致）。 */
  definitionId?: string | null
  /**
   * 是否真的可派活（开关打开且定义在用）。
   * 2026-12-06：与 definitionId 分开给 —— 关掉开关后仍要能进编辑抽屉把它打开，
   * 所以 id 不能跟着摘，只让徽章灭。
   */
  dispatchable?: boolean
}

export interface UnifiedRoleInput {
  id: string
  ownerUserId: string
  role: string
  displayName: string
  recommendedTasks: string[]
  updatedAt: string
}

export interface UnifiedAgentCounts {
  registry: number
  workspace: number
  subagentRole: number
  total: number
}

export interface UnifiedAgentPayload {
  items: UnifiedAgentItem[]
  counts: UnifiedAgentCounts
}

/**
 * 每套体系只声明它真正能做的动作 —— 前端据此出按钮,不做"看起来都能点、
 * 点下去 404"的统一动作表。写动作仍回各自页面(见 MasterCreatedAgentsPanel 定档)。
 */
const UNIFIED_ACTIONS: Record<UnifiedAgentSource, string[]> = {
  registry: ['chat', 'edit', 'toggle', 'delete', 'restore'],
  // 工作台项 2026-12-06 起可删（面板确认弹层 + DELETE /api/agents/:id，服务端有结算检查）。
  workspace: ['open', 'delete'],
  'subagent-role': ['open', 'delete'],
}

const UNIFIED_SOURCE_LABELS: Record<UnifiedAgentSource, string> = {
  registry: '注册表',
  workspace: '工作台',
  'subagent-role': '子智能体角色',
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value
}

/** 纯函数:不碰数据库、不判权限,只做形状归一与排序(入参已由调用方按可见性收敛)。 */
export function assembleUnifiedAgents(input: {
  registry: AgentDefinitionView[]
  workspace: UnifiedWorkspaceAgentInput[]
  roles: UnifiedRoleInput[]
}): UnifiedAgentPayload {
  // 工作台列表按归属取，不带状态条件；软删（status=deleted）的智能体
  // 不能继续出现在「现在能用的」统一清单里——否则用户点了删除、刷新还在。
  const workspaceRows = input.workspace.filter((row) => row.status !== 'deleted')
  const items: UnifiedAgentItem[] = [
    ...input.registry.map((row) => ({
      id: row.id,
      source: 'registry' as const,
      sourceLabel: UNIFIED_SOURCE_LABELS.registry,
      name: row.name,
      displayName: row.displayName,
      description: row.description ?? '',
      status: row.status,
      role: row.role,
      updatedAt: row.updatedAt,
      tools: Array.isArray(row.tools) ? row.tools : [],
      actions: UNIFIED_ACTIONS.registry,
      // 2026-12-06：战绩早已算好却漏装车，前端只能显示「派过 N 次」。有则原样带，
      // 无则不造键（前端据 'stats' in item 判断「还没跑过」）。
      ...(row.stats ? { stats: row.stats } : {}),
    })),
    ...workspaceRows.map((row) => ({
      id: row.agentId,
      source: 'workspace' as const,
      sourceLabel: UNIFIED_SOURCE_LABELS.workspace,
      name: row.name,
      displayName: row.name,
      description: row.description ?? '',
      status: row.status,
      role: '',
      updatedAt: toIsoString(row.updatedAt),
      tools: [],
      actions: UNIFIED_ACTIONS.workspace,
      ...(row.definitionId
        ? {
            definitionName: row.definitionName ?? null,
            definitionId: row.definitionId ?? null,
            // 2026-12-06：徽章跟着开关走。此前只要绑过定义就恒亮，用户关掉
            // 「接进总管调度」后清单仍显示“已接调度”，与内部派单面的判据
            // （workspace-agents-internal 读 isDispatchable）不一致。
            dispatchable: row.dispatchable === true,
          }
        : {}),
    })),
    ...input.roles.map((row) => ({
      id: row.id,
      source: 'subagent-role' as const,
      sourceLabel: UNIFIED_SOURCE_LABELS['subagent-role'],
      name: row.role,
      displayName: row.displayName,
      description: row.recommendedTasks.join('、'),
      status: 'active',
      role: row.role,
      updatedAt: row.updatedAt,
      tools: [],
      actions: UNIFIED_ACTIONS['subagent-role'],
    })),
  ]

  // ISO 时间串的字典序即时间序;三源混排,最近改动的排前面。
  items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))

  const counts: UnifiedAgentCounts = {
    registry: input.registry.length,
    workspace: workspaceRows.length,
    subagentRole: input.roles.length,
    total: items.length,
  }
  return { items, counts }
}

const uuidSchema = z.string().uuid('必须是 UUID')
const nameSchema = z.string().min(1).max(64)
const displayNameSchema = z.string().min(1).max(100)
const descriptionSchema = z.string().max(4000)
const jsonObjectSchema = z.record(z.string(), z.unknown())
const roleSchema = z.enum(AGENT_ROLE_VALUES)
const scopeSchema = z.enum(SCOPES)
const definitionStatusSchema = z.enum(DEFINITION_STATUSES)

const createDefinitionSchema = z.object({
  scope: scopeSchema,
  name: nameSchema,
  displayName: displayNameSchema,
  description: descriptionSchema.optional(),
  role: roleSchema.optional(),
  systemPrompt: z.string().max(32768).optional(),
  model: z.string().max(100).nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(200000).nullable().optional(),
  tools: z.array(z.string().max(80)).max(64).optional(),
  skills: z.array(z.string().max(80)).max(64).optional(),
  permissions: jsonObjectSchema.optional(),
  memoryPolicy: jsonObjectSchema.optional(),
  budget: jsonObjectSchema.optional(),
  concurrencyLimit: z.number().int().min(1).max(8).optional(),
  isDispatchable: z.boolean().optional(),
  marketAgentId: uuidSchema.nullable().optional(),
  metadata: jsonObjectSchema.optional(),
  teamId: uuidSchema.nullable().optional(),
  reason: z.string().max(300).optional(),
})

const updateDefinitionSchema = z
  .object({
    ifVersion: z.number().int().positive(),
    name: nameSchema.optional(),
    displayName: displayNameSchema.optional(),
    description: descriptionSchema.optional(),
    role: roleSchema.optional(),
    systemPrompt: z.string().max(32768).optional(),
    model: z.string().max(100).nullable().optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().int().min(1).max(200000).nullable().optional(),
    tools: z.array(z.string().max(80)).max(64).optional(),
    skills: z.array(z.string().max(80)).max(64).optional(),
    permissions: jsonObjectSchema.optional(),
    memoryPolicy: jsonObjectSchema.optional(),
    budget: jsonObjectSchema.optional(),
    concurrencyLimit: z.number().int().min(1).max(8).optional(),
    isDispatchable: z.boolean().optional(),
    marketAgentId: uuidSchema.nullable().optional(),
    metadata: jsonObjectSchema.optional(),
    changeSummary: z.string().max(300).optional(),
    reason: z.string().max(300).optional(),
  })
  .strict()

const cloneDefinitionSchema = z
  .object({
    name: nameSchema.optional(),
    displayName: displayNameSchema.optional(),
    scope: scopeSchema.optional(),
    teamId: uuidSchema.nullable().optional(),
    reason: z.string().max(300).optional(),
  })
  .strict()

const listQuerySchema = z.object({
  scope: scopeSchema.optional(),
  status: definitionStatusSchema.optional(),
  role: roleSchema.optional(),
  q: z.string().max(100).optional(),
  teamId: uuidSchema.optional(),
  mine: z.coerce.number().int().min(0).max(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  cursor: z.string().max(200).optional(),
})

const enableSchema = z
  .object({ ifVersion: z.number().int().positive(), reason: z.string().max(300).optional() })
  .strict()
const rollbackSchema = z
  .object({
    targetVersion: z.number().int().positive(),
    ifVersion: z.number().int().positive(),
    reason: z.string().max(300).optional(),
  })
  .strict()

const deleteApprovalSchema = z
  .object({
    precheckToken: z.string().min(20).max(4096),
    reason: z.string().max(300).optional(),
  })
  .strict()

const purgeApprovalSchema = z
  .object({
    confirmName: z.string().min(1).max(32),
    reason: z.string().max(300).optional(),
  })
  .strict()

const approveSchema = z
  .object({
    typedName: z.string().min(1).max(100),
    reason: z.string().max(300).optional(),
  })
  .strict()

const rejectSchema = z.object({ reason: z.string().max(300).optional() }).strict()

const approvalListQuerySchema = z.object({
  status: z.enum(APPROVAL_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  cursor: z.string().max(200).optional(),
})

const definitionRunsQuerySchema = z.object({
  status: z.enum(RUN_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  cursor: z.string().max(200).optional(),
})

/** 我的运行列表:总管右侧按本次对话 sessionId 收口,只列自己派出去的智能体。 */
const ownerRunsQuerySchema = z.object({
  sessionId: z.string().min(1).max(64).optional(),
  status: z.enum(RUN_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  excludeHidden: z.enum(['1', '0']).optional(),
})

/** 我的运行汇总:窗口天数(默认 7、最多 90),可按会话或某个智能体定义收口。 */
const ownerRunsSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  sessionId: z.string().min(1).max(64).optional(),
  definitionId: uuidSchema.optional(),
})

/** 巡检窗口：默认 7 天，最多 90 天（与 runs/summary 同口径）。 */
const ownerRunsHealthQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
})

const runLogsQuerySchema = z.object({
  afterSeq: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})

function actorOf(request: FastifyRequest): AgentRegistryActor {
  const userId = request.userId
  if (!userId) {
    throw Object.assign(new Error('Authentication required'), { statusCode: 401 })
  }
  return {
    userId,
    roleId: request.jwtPayload?.roleId ?? request.internalUserRoleId ?? 0,
    requestId: request.id,
    traceId: (request.headers['x-trace-id'] as string | undefined) ?? undefined,
    ip: request.ip,
    userAgent: request.headers['user-agent'],
  }
}

function withRequestId<T>(request: FastifyRequest, data: T): T & { requestId: string } {
  return { ...data, requestId: request.id }
}

async function notifyRegistryChanged(
  request: FastifyRequest,
  action: string,
  data: unknown,
): Promise<void> {
  const record = data !== null && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  const id = typeof record.id === 'string' ? record.id : undefined
  await publishAgentRegistryChanged(request.server, {
    version: snapshotVersionFromUpdatedAt(record.updatedAt),
    ids: id ? [id] : [],
    action,
  })
}

/**
 * 审批创建后把「待确认」提醒推到申请人的总管微信会话（2026-12-20 立）。
 * 微信里回复「确认 <编号>」/「拒绝 <编号>」即可处理；推送失败只记日志，不影响审批创建。
 */
async function pushApprovalPendingToWechat(
  actor: AgentRegistryActor,
  approvalId: string,
  action: 'delete' | 'purge',
  definitionId: string,
): Promise<void> {
  try {
    const view = await getApproval(actor, approvalId)
    await notifyWechatApprovalPending(actor.userId, {
      approvalId,
      action,
      definitionName: view.definitionName,
    })
  } catch (e) {
    logger.warn('[agent-registry] 总管审批微信提醒推送失败', {
      approvalId,
      definitionId,
      error: e instanceof Error ? e.message : String(e),
    })
  }
}

/**
 * 灰度开关（01 §11.1）。默认开启，只有显式 `false` 才关闭：
 * 这不是 rollout 默认，而是本仓已经上线服务的 kill switch 口径 ——
 * 开关名必须能在一分钟内把写面打回只读，同时不改变开发/测试的默认可用性。
 */
function assertRegistryWriteEnabled(request: FastifyRequest): void {
  const path = request.url.split('?')[0] ?? request.url
  const method = request.method
  if (method === 'GET' || method === 'HEAD') return
  if (method === 'POST' && path.endsWith('/precheck-delete')) return

  if (process.env.AGENT_REGISTRY_WRITE === 'false') {
    throw new AppError('注册表写面已关闭（AGENT_REGISTRY_WRITE=false）', 503, 'FEATURE_DISABLED')
  }

  const destructive =
    method === 'DELETE' ||
    path.endsWith('/purge') ||
    path.endsWith('/restore') ||
    path.includes('/approvals/')
  if (destructive && process.env.AGENT_REGISTRY_DELETE === 'false') {
    throw new AppError('注册表删除面已关闭（AGENT_REGISTRY_DELETE=false）', 503, 'FEATURE_DISABLED')
  }
}

export const agentRegistryRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)
  server.addHook('preHandler', async (request) => assertRegistryWriteEnabled(request))

  // 总管统一清单:只读合并三套体系,任一源取不到就降级点名,不整体失败。
  // 注册表取"当前账号可见集"(system + 自己的个人 + 所在团队),而不是只看自己做过的 ——
  // 总管要回答的是"我能用/能管哪些",不是"我创建过哪些"。
  server.get('/unified', async (request, reply) => {
    const actor = actorOf(request)
    const degraded: string[] = []

    const [registryResult, workspaceResult, rolesResult] = await Promise.allSettled([
      listAgentDefinitions(actor, { limit: 200 }),
      findAgentsList({ userId: actor.userId, pageSize: 200 }),
      Promise.resolve(listCustomRolesByOwner(actor.userId)),
    ])

    let registry: AgentDefinitionView[] = []
    if (registryResult.status === 'fulfilled') {
      // 非 mine 查询不会替我们排除回收站,统一清单是"现在能用的",软删项留到回收站页看。
      registry = registryResult.value.list.filter((row) => row.status !== 'deleted')
    } else {
      degraded.push('registry')
    }

    let workspace: UnifiedWorkspaceAgentInput[] = []
    if (workspaceResult.status === 'fulfilled') {
      const rows = workspaceResult.value.list
      // 2026-12-06：把“已接进派单面”一次性标出来（按 marketAgentId 批量查一条定义），
      // 前端据此显示徽章，用户不用再逐条去问总管。
      const defByAgent = new Map<string, { id: string; name: string; dispatchable: boolean }>()
      if (rows.length) {
        const defs = await db
          .select({
            id: agentDefinitions.id,
            marketAgentId: agentDefinitions.marketAgentId,
            name: agentDefinitions.name,
            isDispatchable: agentDefinitions.isDispatchable,
            status: agentDefinitions.status,
          })
          .from(agentDefinitions)
          .where(
            and(
              inArray(
                agentDefinitions.marketAgentId,
                rows.map((row) => row.agentId),
              ),
              eq(agentDefinitions.ownerUserId, actor.userId),
              ne(agentDefinitions.status, 'deleted'),
            ),
          )
        for (const row of defs) {
          if (row.marketAgentId) {
            defByAgent.set(String(row.marketAgentId), {
              id: row.id,
              name: row.name,
              // 与派单面同源：开关打开且在用的定义才算可派活。
              dispatchable: row.isDispatchable === true && row.status === 'active',
            })
          }
        }
      }
      workspace = rows.map((row) => {
        const def = defByAgent.get(row.agentId)
        return {
          agentId: row.agentId,
          name: row.name,
          description: row.description ?? null,
          status: row.status,
          updatedAt: row.updatedAt,
          definitionName: def?.name ?? null,
          definitionId: def?.id ?? null,
          dispatchable: def?.dispatchable === true,
        }
      })
    } else {
      degraded.push('workspace')
    }

    let roles: UnifiedRoleInput[] = []
    if (rolesResult.status === 'fulfilled') {
      roles = rolesResult.value.map((row) => ({
        id: row.id,
        ownerUserId: row.ownerUserId,
        role: row.role,
        displayName: row.displayName,
        recommendedTasks: row.recommendedTasks,
        updatedAt: row.updatedAt,
      }))
    } else {
      degraded.push('subagent-role')
    }

    const { items, counts } = assembleUnifiedAgents({ registry, workspace, roles })
    return reply.send(
      withRequestId(
        request,
        success({
          items,
          counts,
          degraded,
          note: '三套体系只读合并;每项只列该源真正能做的动作,写操作回各自页面。',
        }),
      ),
    )
  })

  server.get('/definitions', async (request, reply) => {
    const actor = actorOf(request)
    const query = parseOrThrow(listQuerySchema, request.query)
    const result = await listAgentDefinitions(actor, {
      scope: query.scope as Scope | undefined,
      status: query.status as DefinitionStatus | undefined,
      role: query.role as AgentRegistryRole | undefined,
      teamId: query.teamId,
      search: query.q,
      mine: query.mine === 1,
      limit: query.limit,
      offset: query.offset,
      cursor: query.cursor,
    })
    return reply.send(
      withRequestId(
        request,
        success({
          items: result.list,
          total: result.total,
          nextCursor: result.nextCursor,
          limit: result.limit,
          offset: result.offset,
        }),
      ),
    )
  })

  server.post('/definitions', async (request, reply) => {
    const actor = actorOf(request)
    const body = parseOrThrow(createDefinitionSchema, request.body)
    return runIdempotent(request.server, request, reply, 'definitions.create', async () => {
      const created = await createAgentDefinition(actor, body as CreateAgentDefinitionInput)
      await notifyRegistryChanged(request, 'definition.created', created)
      return {
        statusCode: 201,
        body: withRequestId(request, success(created)),
      }
    })
  })

  /**
   * 工作台智能体 → 总管派单面（网页/客户端公共入口，2026-12-12）。
   *
   * 内部工具面早有同名能力，但网页端没有出口：用户只能在对话里说"把 XX 接进调度"。
   * 这里复用同一条幂等服务，返回 `created` 让前端区分"新接上"与"早就接上了"。
   */
  server.post('/workspace-agents/:id/link', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    try {
      const linked = await linkWorkspaceAgent(actor, params.id)
      await notifyRegistryChanged(request, 'definition.linked', {
        id: linked.definitionId,
        updatedAt: new Date().toISOString(),
      })
      return reply.send(withRequestId(request, success(linked)))
    } catch (err) {
      if (err instanceof LinkError) {
        return reply.status(err.statusCode).send(error(err.statusCode, err.message, err.code))
      }
      throw err
    }
  })

  server.get('/definitions/:id', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const definition = await getAgentDefinition(actor, params.id)
    return reply.send(withRequestId(request, success(definition)))
  })

  server.patch('/definitions/:id', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(updateDefinitionSchema, request.body)
    const updated = await updateAgentDefinition(
      actor,
      params.id,
      body as UpdateAgentDefinitionInput,
    )
    await notifyRegistryChanged(request, 'definition.updated', updated)
    return reply.send(withRequestId(request, success(updated)))
  })

  server.post('/definitions/:id/clone', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(cloneDefinitionSchema, request.body ?? {})
    return runIdempotent(request.server, request, reply, 'definitions.clone', async () => {
      const cloned = await cloneAgentDefinition(actor, params.id, body as CloneAgentDefinitionInput)
      await notifyRegistryChanged(request, 'definition.cloned', cloned)
      return {
        statusCode: 201,
        body: withRequestId(request, success(cloned)),
      }
    })
  })

  server.post('/definitions/:id/enable', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(enableSchema, request.body)
    return runIdempotent(request.server, request, reply, 'definitions.enable', async () => {
      const updated = await setAgentDefinitionEnabled(actor, params.id, true, body.ifVersion)
      await notifyRegistryChanged(request, 'definition.enabled', updated)
      return { statusCode: 200, body: withRequestId(request, success(updated)) }
    })
  })

  server.post('/definitions/:id/disable', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(enableSchema, request.body)
    return runIdempotent(request.server, request, reply, 'definitions.disable', async () => {
      const updated = await setAgentDefinitionEnabled(actor, params.id, false, body.ifVersion)
      await notifyRegistryChanged(request, 'definition.disabled', updated)
      return { statusCode: 200, body: withRequestId(request, success(updated)) }
    })
  })

  server.get('/definitions/:id/versions', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const query = parseOrThrow(
      z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) }),
      request.query,
    )
    const versions = await listAgentDefinitionVersions(actor, params.id, query.limit)
    return reply.send(withRequestId(request, success({ items: versions })))
  })

  server.get('/definitions/:id/versions/:version', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(
      z.object({ id: uuidSchema, version: z.coerce.number().int().positive() }),
      request.params,
    )
    const version = await getAgentDefinitionVersion(actor, params.id, params.version)
    return reply.send(withRequestId(request, success(version)))
  })

  server.post('/definitions/:id/rollback', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(rollbackSchema, request.body)
    return runIdempotent(request.server, request, reply, 'definitions.rollback', async () => {
      const result = await rollbackAgentDefinition(
        actor,
        params.id,
        body.targetVersion,
        body.ifVersion,
      )
      if ('requiresApproval' in result) {
        return { statusCode: 428, body: withRequestId(request, success(result)) }
      }
      await notifyRegistryChanged(request, 'definition.rolled_back', result)
      return { statusCode: 200, body: withRequestId(request, success(result)) }
    })
  })

  server.post('/definitions/:id/precheck-delete', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const report = await precheckDelete(actor, params.id)
    return reply.send(withRequestId(request, success(report)))
  })

  server.delete('/definitions/:id', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(deleteApprovalSchema, request.body)
    return runIdempotent(request.server, request, reply, 'definitions.delete', async () => {
      const approval = await createDeleteApproval(actor, params.id, body.precheckToken, body.reason)
      void pushApprovalPendingToWechat(actor, approval.approvalId, 'delete', params.id)
      return { statusCode: 202, body: withRequestId(request, success(approval)) }
    })
  })

  server.post('/definitions/:id/purge', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(purgeApprovalSchema, request.body)
    return runIdempotent(request.server, request, reply, 'definitions.purge', async () => {
      const approval = await createPurgeApproval(actor, params.id, body.confirmName, body.reason)
      void pushApprovalPendingToWechat(actor, approval.approvalId, 'purge', params.id)
      return { statusCode: 202, body: withRequestId(request, success(approval)) }
    })
  })

  server.post('/definitions/:id/restore', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    return runIdempotent(request.server, request, reply, 'definitions.restore', async () => {
      const restored = await restoreAgentDefinition(actor, params.id)
      await notifyRegistryChanged(request, 'definition.restored', restored)
      return { statusCode: 200, body: withRequestId(request, success(restored)) }
    })
  })

  server.get('/approvals', async (request, reply) => {
    const actor = actorOf(request)
    const query = parseOrThrow(approvalListQuerySchema, request.query)
    const result = await listApprovals(actor, query.status, query.limit, query.offset)
    return reply.send(
      withRequestId(
        request,
        success({ items: result.items, total: result.total, nextCursor: null }),
      ),
    )
  })

  server.get('/approvals/:id', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const approval = await getApproval(actor, params.id)
    return reply.send(withRequestId(request, success(approval)))
  })

  server.post('/approvals/:id/approve', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(approveSchema, request.body)
    return runIdempotent(request.server, request, reply, 'approvals.approve', async () => {
      const result = await approveApproval(actor, params.id, body.typedName, body.reason)
      await notifyRegistryChanged(request, 'approval.approved', result)
      return { statusCode: 200, body: withRequestId(request, success(result)) }
    })
  })

  server.post('/approvals/:id/reject', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const body = parseOrThrow(rejectSchema, request.body)
    return runIdempotent(request.server, request, reply, 'approvals.reject', async () => {
      const approval = await rejectApproval(actor, params.id, body.reason)
      return { statusCode: 200, body: withRequestId(request, success(approval)) }
    })
  })

  server.get('/definitions/:id/runs', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ id: uuidSchema }), request.params)
    const query = parseOrThrow(definitionRunsQuerySchema, request.query)
    const result = await listDefinitionRuns(actor, params.id, {
      status: query.status as RunStatus | undefined,
      limit: query.limit,
      offset: query.offset,
    })
    return reply.send(
      withRequestId(
        request,
        success({ items: result.items, total: result.total, nextCursor: null }),
      ),
    )
  })

  /**
   * 总管右侧「智能体」的真实数据面(2026-11-28):
   * 不是注册表模板,而是"这次对话里总管派出去、已经跑起来/跑完的智能体"。
   * 前端传当前总管 chat 的 sessionId,后端按 owner + session 收口。
   */
  server.get('/runs', async (request, reply) => {
    const actor = actorOf(request)
    const query = parseOrThrow(ownerRunsQuerySchema, request.query)
    const result = await listOwnerRuns(actor, {
      sessionId: query.sessionId,
      status: query.status as RunStatus | undefined,
      limit: query.limit,
      offset: query.offset,
      excludeHidden: query.excludeHidden === '1',
    })
    return reply.send(
      withRequestId(
        request,
        success({ items: result.items, total: result.total, nextCursor: null }),
      ),
    )
  })

  /**
   * 全员巡检（2026-12-14）：驾驶舱「一键巡检」的唯一数据面。
   * 按定义聚合红黄绿，结论由后端给（verdict + reason），前端不再二次推断。
   * 必须排在 `/runs/:runId` 之前：那是 uuid 校验，静态段优先匹配但排在前面更稳。
   */
  server.get('/runs/health', async (request, reply) => {
    const actor = actorOf(request)
    const query = parseOrThrow(ownerRunsHealthQuerySchema, request.query)
    const result = await summarizeAgentHealth(actor, { days: query.days })
    return reply.send(withRequestId(request, success(result)))
  })

  server.get('/runs/summary', async (request, reply) => {
    const actor = actorOf(request)
    const query = parseOrThrow(ownerRunsSummaryQuerySchema, request.query)
    const result = await summarizeOwnerRuns(actor, {
      days: query.days,
      definitionId: query.definitionId,
      sessionId: query.sessionId,
    })
    return reply.send(withRequestId(request, success(result)))
  })

  server.get('/runs/:runId', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ runId: uuidSchema }), request.params)
    const run = await getAgentRun(actor, params.runId)
    return reply.send(withRequestId(request, success(run)))
  })

  server.post('/runs/hide', async (request, reply) => {
    const actor = actorOf(request)
    const body = parseOrThrow(
      z.object({ runIds: z.array(uuidSchema).min(1).max(100) }),
      request.body,
    )
    const result = await hideOwnerRuns(actor, body.runIds)
    return reply.send(withRequestId(request, success(result)))
  })

  server.get('/runs/:runId/logs', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ runId: uuidSchema }), request.params)
    const query = parseOrThrow(runLogsQuerySchema, request.query)
    const result = await listAgentRunEvents(actor, params.runId, query)
    return reply.send(withRequestId(request, success(result)))
  })

  server.get('/runs/:runId/artifacts', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ runId: uuidSchema }), request.params)
    const result = await listRunArtifacts(actor, params.runId)
    return reply.send(withRequestId(request, success(result)))
  })

  server.get('/runs/:runId/stats', async (request, reply) => {
    const actor = actorOf(request)
    const params = parseOrThrow(z.object({ runId: uuidSchema }), request.params)
    const stats = await getAgentRunStats(actor, params.runId)
    return reply.send(withRequestId(request, success(stats)))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
