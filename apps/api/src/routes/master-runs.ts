// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管运行控制转发（2026-12-09 立）。
 *
 * 背景(实测,不是推测)：Web 控制面板、RN 与小程序「我的任务」的暂停/继续/停止按钮
 * 都请求 `/api/master/runs/{runId}/{action}`，但这条路由此前从未在 Node 落过 ——
 * 本地与生产实测均 404（`Route POST:/api/master/runs/... not found`）。
 * 生产 `/api/*` 由 Cloudflare 直接送 Fastify，ai-service 的
 * `/api/v1/ai/master/runs/*` 又不在 Next 边缘白名单里，三端控制按钮等于死链。
 *
 * 本文件把它补成「同源转发腿」：鉴权、属主校验、pause/resume/talk/stop 的执行语义
 * 全部留在 ai-service 的 `master_runs.py`（单一真相源），这里只做三件事：
 * 1. 校验动作名与任务编号形态，避免把任意路径拼到上游；
 * 2. 透传身份（Bearer 由 aiServiceFetch 透传；Web 只有 cookie，需显式转发 Cookie 头）；
 * 3. 上游状态码与响应体原样回传，不翻译、不吞掉 detail.code。
 */

import { finiteNumberOrNull as numberOrNull } from '@ihui/shared/utils/number-guard'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import { requireAuth } from '../plugins/require-permission.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { error, success } from '../utils/response.js'
import { buildForwardHeaders } from '../utils/master-forward-headers.js'

/** 与 ai-service `master_runs.py` 的端点逐字对齐；pause/resume/stop/talk/cancel 多一个都会在源头 404。 */
const ALLOWED_ACTIONS = new Set(['pause', 'resume', 'stop', 'talk', 'cancel', 'retry'])
const UPSTREAM_RUNS_PATH = '/api/v1/ai/master/runs'
/** runId 由 agent_ops 账本生成，形态是字母数字下划线短横；只做防拼接的最小校验。 */
const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/

/**
 * 总管操作记录的类别 → 注册表审计链里的动作白名单。
 * 每条智能体定义变更都经 writeRegistryAudit 落到 audit_logs_chain（resource_type=agent_definition），
 * 这里只按当前登录用户过滤，绝不把别人的操作串进来。
 */
const AUDIT_CATEGORY_ACTIONS: Record<string, readonly string[]> = {
  create: ['agent.definition.created'],
  update: ['agent.definition.updated'],
  toggle: ['agent.definition.enabled', 'agent.definition.disabled'],
  delete: [
    'agent.definition.delete_requested',
    'agent.definition.delete_rejected',
    'agent.definition.deleted',
    'agent.definition.purge_requested',
    'agent.definition.purged',
  ],
  rollback: [
    'agent.definition.restored',
    'agent.definition.rollback_requested',
    'agent.definition.rolled_back',
  ],
}

const AUDIT_RESOURCE_TYPE = 'agent_definition'
const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  category: z.enum(['all', 'create', 'update', 'toggle', 'delete', 'rollback']).default('all'),
})

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** 审计链原行 → 前端可安全展示的字段（不吐 IP / UA / requestId / traceId）。 */
function toMasterAuditView(row: {
  id: string
  action: string
  result: string | null
  timestamp: string
  metadata: Record<string, unknown> | null
}) {
  const meta = row.metadata ?? {}
  return {
    id: row.id,
    action: row.action,
    result: row.result ?? 'success',
    timestamp: row.timestamp,
    agentName: textOrNull(meta.name),
    version: numberOrNull(meta.version),
    changeSummary: textOrNull(meta.changeSummary) ?? textOrNull(meta.reason),
    fromVersion: numberOrNull(meta.fromVersion),
    toVersion: numberOrNull(meta.toVersion) ?? numberOrNull(meta.newVersion),
  }
}

/**
 * 出站头。
 *
 * ai-service 的 `require_request_user_id` 优先读 `Authorization: Bearer`，
 * 兜底读 HttpOnly cookie 的 `auth_token`（`jwt_auth.py` 195-201）。RN/小程序带 Bearer，
 * 浏览器只带 cookie —— 而 fetch 不会自动带 Cookie 头，必须在这里显式转过去。
 */
export const masterRunsRoutes: FastifyPluginAsync = async (server) => {
  /**
   * GET /audit：当前登录用户在总管里对智能体做过的服务端操作记录。
   * 数据源是审计链 audit_logs_chain（只读副本），不另建第二套日志表；
   * 仅返回本人、仅返回脱敏后的展示字段，筛选白名单由后端固定。
   */
  server.get('/audit', async (request, reply) => {
    await requireAuth(request, reply)
    if (reply.sent) return
    const parsed = auditQuerySchema.safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '查询参数不合法'))
    }
    const { page, pageSize, category } = parsed.data
    try {
      const { queryAuditLogs } = await import('../services/audit-log-service.js')
      const result = await queryAuditLogs(
        {
          userId: request.userId!,
          resourceType: AUDIT_RESOURCE_TYPE,
          actions: category === 'all' ? undefined : [...AUDIT_CATEGORY_ACTIONS[category]!],
        },
        page,
        pageSize,
      )
      return reply.send(
        success({
          list: result.list.map(toMasterAuditView),
          total: result.total,
          page,
          pageSize,
        }),
      )
    } catch (err) {
      request.log.warn({ err }, 'master audit query failed')
      const statusCode =
        (err as Error & { statusCode?: number }).statusCode &&
        (err as Error & { statusCode?: number }).statusCode! >= 500
          ? (err as Error & { statusCode?: number }).statusCode!
          : 503
      return reply
        .status(statusCode)
        .send(error(statusCode, '操作记录暂时读不到，审计链查询未完成'))
    }
  })

  const forwardRunRequest = async (
    request: FastifyRequest,
    reply: FastifyReply,
    upstreamPath: string,
    body?: string,
  ) => {
    try {
      const upstream = await aiServiceFetch(request, upstreamPath, {
        method: 'POST',
        headers: buildForwardHeaders(request),
        body,
        timeoutMs: 20_000,
      })
      const text = await upstream.text()
      reply.status(upstream.status)
      if (!text) return reply.send({ code: 0, message: 'ok', data: {} })
      try {
        return reply.send(JSON.parse(text))
      } catch {
        // 上游极端情况下返回非 JSON（如网关错误页）：原样回传，前端会按 HTTP 状态判失败。
        return reply.type('text/plain').send(text)
      }
    } catch (err) {
      request.log.warn({ err, upstreamPath }, 'master run control forward failed')
      return reply.status(502).send({ code: 502, message: '总管控制面暂时不可达', data: null })
    }
  }

  server.post('/runs/dispatch', async (request, reply) => {
    const parsed = z
      .object({
        goal: z.string().trim().min(1).max(8000),
        definitionId: z.string().trim().min(1).max(64).optional(),
        name: z.string().trim().min(1).max(80).optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply
        .status(400)
        .send({ code: 400, message: parsed.error.issues[0]?.message ?? '派发参数不合法', data: null })
    }
    return forwardRunRequest(
      request,
      reply,
      `${UPSTREAM_RUNS_PATH}/dispatch`,
      JSON.stringify(parsed.data),
    )
  })

  server.post('/runs/:runId/:action', async (request, reply) => {
    const params = request.params as { runId?: string; action?: string }
    const runId = String(params.runId ?? '')
    const action = String(params.action ?? '')

    if (!ALLOWED_ACTIONS.has(action)) {
      return reply.status(404).send({ code: 404, message: '控制动作不存在', data: null })
    }
    if (!RUN_ID_PATTERN.test(runId)) {
      return reply.status(400).send({ code: 400, message: '任务编号不合法', data: null })
    }

    // talk 透传中途提示正文；retry 只透传白名单里的可选 reassignTo；其余动作不带请求体。
    let body: string | undefined
    if (action === 'talk') {
      body = JSON.stringify(request.body ?? {})
    } else if (action === 'retry') {
      const parsed = z
        .object({ reassignTo: z.string().trim().min(1).max(128).optional() })
        .safeParse(request.body ?? {})
      if (!parsed.success) {
        return reply.status(400).send({
          code: 400,
          message: parsed.error.issues[0]?.message ?? '重试参数不合法',
          data: null,
        })
      }
      body = parsed.data.reassignTo
        ? JSON.stringify({ reassignTo: parsed.data.reassignTo })
        : undefined
    }
    return forwardRunRequest(
      request,
      reply,
      `${UPSTREAM_RUNS_PATH}/${encodeURIComponent(runId)}/${action}`,
      body,
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
