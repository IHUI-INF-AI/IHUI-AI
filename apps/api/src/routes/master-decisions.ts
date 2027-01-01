// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管「今日待你拍板」统一队列（Y1-Q2-01，2027-01-01）。
 *
 * 把散在三处的待确认聚合成一个只读列表 + 显式动作代理：
 * 1. 智能体注册表审批单（删除/彻底清除/回滚，DB）
 * 2. 总管两段式预检待办（记忆改写/遗忘、取消定时、删除智能体/团队/角色，ai-service）
 * 3. 运行中引擎待决策（工具审批/权限/补充信息，ai-service 只读，需去对话处理）
 *
 * 统一队列只做「读模型 + 跳转地址」，不复制任何执行判据：
 * - 审批单批准仍打既有 `/api/agent-registry/approvals/:id/approve`（typedName + 重跑预检）；
 * - 总管预检确认打本源 `pending-decisions/tool/:id/confirm` → ai-service 重跑预检摘要一致后
 *   用受限令牌执行原参数；
 * - 任一来源失败只降级该来源，不拖垮其余队列。
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'

import { requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { buildForwardHeaders } from '../utils/master-forward-headers.js'
import { listApprovals } from '../services/agent-registry-approval-service.js'
import type { AgentRegistryActor } from '../services/agent-registry-service.js'

type PendingKind =
  | 'registry_approval'
  | 'agent_delete'
  | 'team_dissolve'
  | 'role_delete'
  | 'memory_update'
  | 'memory_forget'
  | 'schedule_cancel'
  | 'tool_approval'
  | 'permissions'
  | 'elicitation'

interface PendingDecisionItem {
  id: string
  kind: PendingKind
  source: 'registry' | 'master' | 'runtime'
  title: string
  summary: string
  detail: string
  createdAt: string | null
  expiresAt: string | null
  confirmable: boolean
  confirmEndpoint?: string
  confirmBody?: Record<string, unknown>
  rejectEndpoint?: string
  rejectBody?: Record<string, unknown>
  sessionId?: string
  definitionName?: string
}

interface MasterConfirmation {
  id: string
  kind: string
  tool: string
  action: string
  sessionId: string
  title: string
  summary: string
  detail: string
  createdAt: string
  expiresAt: string
}

interface RuntimeDecision {
  id: string
  threadId: string | null
  type: string
  summary: string
  createdAt: string | null
}

const CONFIRMATION_ID_PATTERN = /^mc_[a-f0-9]{20}$/
const RUNTIME_TITLES: Record<string, string> = {
  tool_approval: '工具调用待审批',
  permissions: '待授权权限',
  elicitation: '待补充信息',
}

function actorOf(request: FastifyRequest): AgentRegistryActor {
  return {
    userId: request.userId ?? '',
    roleId: request.jwtPayload?.roleId ?? request.internalUserRoleId ?? 0,
    requestId: request.id,
    traceId: (request.headers['x-trace-id'] as string | undefined) ?? undefined,
    ip: request.ip,
    userAgent: request.headers['user-agent'],
  }
}

function registryTitle(action: string | undefined, name: string): string {
  if (action === 'purge') return `彻底清除智能体「${name}」`
  if (action === 'rollback') return `回滚智能体「${name}」`
  return `删除智能体「${name}」`
}

function registrySummary(impactSnapshot: unknown): string {
  const snapshot = (impactSnapshot ?? {}) as { findings?: Array<Record<string, unknown>> }
  const parts = (snapshot.findings ?? [])
    .map((finding) => {
      const domain = typeof finding.domain === 'string' ? finding.domain : ''
      const count = typeof finding.count === 'number' ? `${finding.count} 项` : ''
      return [domain, count].filter(Boolean).join(' ')
    })
    .filter(Boolean)
  if (parts.length > 0) return parts.join(' · ')
  return '审批通过后才会执行，执行前会重新校验影响范围。'
}

function runtimeTitle(type: string): string {
  return RUNTIME_TITLES[type] ?? '待你回复'
}

async function fetchMasterConfirmations(request: FastifyRequest): Promise<MasterConfirmation[]> {
  try {
    const upstream = await aiServiceFetch(request, '/api/v1/ai/master/confirmations', {
      method: 'GET',
      headers: buildForwardHeaders(request),
      timeoutMs: 1500,
    })
    if (!upstream.ok) return []
    const payload = (await upstream.json()) as {
      data?: { items?: MasterConfirmation[] }
    }
    return Array.isArray(payload.data?.items) ? payload.data.items : []
  } catch (err) {
    request.log.warn({ err }, 'pending decisions: master confirmations unavailable')
    return []
  }
}

async function fetchRuntimeDecisions(request: FastifyRequest): Promise<RuntimeDecision[]> {
  try {
    const upstream = await aiServiceFetch(request, '/api/agent/decisions/pending', {
      method: 'GET',
      headers: buildForwardHeaders(request),
      timeoutMs: 1500,
    })
    if (!upstream.ok) return []
    const payload = (await upstream.json()) as {
      data?: { items?: RuntimeDecision[] }
    }
    return Array.isArray(payload.data?.items) ? payload.data.items : []
  } catch (err) {
    request.log.warn({ err }, 'pending decisions: runtime decisions unavailable')
    return []
  }
}

async function proxyConfirmationAction(
  request: FastifyRequest,
  id: string,
  action: 'confirm' | 'reject',
): Promise<{ status: number; body: unknown }> {
  try {
    const upstream = await aiServiceFetch(
      request,
      `/api/v1/ai/master/confirmations/${encodeURIComponent(id)}/${action}`,
      {
        method: 'POST',
        headers: buildForwardHeaders(request),
        body: JSON.stringify({}),
        timeoutMs: 20_000,
      },
    )
    const text = await upstream.text()
    let body: unknown = { code: 0, message: 'ok', data: {} }
    if (text) {
      try {
        body = JSON.parse(text)
      } catch {
        body = { code: upstream.status, message: '上游返回了无法解析的内容', data: null }
      }
    }
    return { status: upstream.status, body }
  } catch (err) {
    request.log.warn({ err, action }, 'pending decisions: confirmation action failed')
    return { status: 502, body: error(502, '总管待确认服务暂时不可达，请稍后再试') }
  }
}

export const masterDecisionsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request, reply) => {
    await requireAuth(request, reply)
    if (reply.sent) return reply
  })

  server.get('/pending-decisions', async (request, reply) => {
    const query = (request.query ?? {}) as { limit?: string }
    const rawLimit = Number(query.limit)
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20

    const actor = actorOf(request)
    const [registryResult, masterItems, runtimeItems] = await Promise.all([
      listApprovals(actor, 'pending', limit, 0).catch((err) => {
        request.log.warn({ err }, 'pending decisions: registry approvals unavailable')
        return { items: [], total: 0 }
      }),
      fetchMasterConfirmations(request),
      fetchRuntimeDecisions(request),
    ])

    const items: PendingDecisionItem[] = []

    for (const approval of registryResult.items) {
      const definitionName = String(approval.definitionName ?? '未命名智能体')
      items.push({
        id: `registry:${approval.id}`,
        kind: 'registry_approval',
        source: 'registry',
        title: registryTitle(approval.action, definitionName),
        summary: registrySummary(approval.impactSnapshot),
        detail: approval.reason ?? '',
        createdAt: approval.requestedAt ?? null,
        expiresAt: approval.expiresAt ?? null,
        confirmable: true,
        confirmEndpoint: `/api/agent-registry/approvals/${encodeURIComponent(approval.id)}/approve`,
        confirmBody: {
          typedName: approval.definitionName,
          reason: approval.action === 'purge' ? '待拍板队列批准彻底清除' : '待拍板队列批准',
        },
        rejectEndpoint: `/api/agent-registry/approvals/${encodeURIComponent(approval.id)}/reject`,
        rejectBody: { reason: '待拍板队列驳回' },
        definitionName,
      })
    }

    for (const item of masterItems) {
      const kind = (item.kind || 'confirm') as PendingKind
      items.push({
        id: `tool:${item.id}`,
        kind,
        source: 'master',
        title: item.title || '待确认操作',
        summary: item.summary || '按预检内容执行这次操作。',
        detail: item.detail || '',
        createdAt: item.createdAt ?? null,
        expiresAt: item.expiresAt ?? null,
        confirmable: true,
        confirmEndpoint: `/api/master/pending-decisions/tool/${encodeURIComponent(item.id)}/confirm`,
        confirmBody: {},
        rejectEndpoint: `/api/master/pending-decisions/tool/${encodeURIComponent(item.id)}/reject`,
        rejectBody: {},
        sessionId: item.sessionId,
      })
    }

    for (const decision of runtimeItems) {
      items.push({
        id: `runtime:${decision.type}:${decision.id}`,
        kind: (decision.type as PendingKind) || 'tool_approval',
        source: 'runtime',
        title: runtimeTitle(decision.type),
        summary: decision.summary || '有任务停下来等你回应，点开去对话里处理。',
        detail: '',
        createdAt: decision.createdAt ?? null,
        expiresAt: null,
        confirmable: false,
        sessionId: decision.threadId ?? undefined,
      })
    }

    const rank = (item: PendingDecisionItem): number => (item.confirmable ? 0 : 1)
    items.sort((a, b) => {
      if (rank(a) !== rank(b)) return rank(a) - rank(b)
      return String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))
    })

    const counts = {
      registry: registryResult.total,
      master: masterItems.length,
      runtime: runtimeItems.length,
    }
    const total = counts.registry + counts.master + counts.runtime
    return reply.send(
      success({
        total,
        items: items.slice(0, limit),
        counts,
      }),
    )
  })

  server.post('/pending-decisions/tool/:id/confirm', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '')
    if (!CONFIRMATION_ID_PATTERN.test(id)) {
      return reply.status(400).send(error(400, '待确认编号不合法'))
    }
    const result = await proxyConfirmationAction(request, id, 'confirm')
    reply.status(result.status)
    return reply.send(result.body)
  })

  server.post('/pending-decisions/tool/:id/reject', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '')
    if (!CONFIRMATION_ID_PATTERN.test(id)) {
      return reply.status(400).send(error(400, '待确认编号不合法'))
    }
    const result = await proxyConfirmationAction(request, id, 'reject')
    reply.status(result.status)
    return reply.send(result.body)
  })
}
