// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 远端只读接口（2026-12-21 第 174 批，对标 Magpie `/v1/magpie/limit`、
 * `/v1/magpie/accounts`、`/v1/magpie/quotas` 与 `/v1/magpie/quotas/cards`）。
 *
 * 使用平台既有 API Key 鉴权（requireApiKeyAuth，支持 Bearer 组合凭据 ihui_xxx.sk_yyy），
 * 全部返回 `Cache-Control: no-store`，只输出标识/模型/配额，绝不输出账号 Token 或 Key 密文。
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { basename } from 'node:path'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MagpieGatewayApiError,
  assertMagpieFullAccess,
  createMagpieRoutingGroupForCaller,
  deleteMagpieRoutingGroupForCaller,
  getMagpieLimitStatus,
  getMagpieStatuslineForCaller,
  isMagpieCallerFullAccess,
  listMagpieAccountsForCaller,
  listMagpieQuotaProvidersForCaller,
  listMagpieQuotasForCaller,
  listMagpieRoutingGroupsForCaller,
  recordMagpieQuotaHistoryForCaller,
  updateMagpieRoutingGroupForCaller,
  quotaRefreshDecision,
  resetCodexQuotaForCaller,
  type MagpieGatewayCaller,
} from '../services/relay-magpie-remote-serving.js'
import { hasBrowserHeaders } from '../services/relay-magpie-admin-auth.js'
import {
  queryMagpieQuotaHistory,
  quotaHistorySince,
  recordMagpieQuotaHistory,
} from '../services/relay-magpie-quota-history.js'
import { recordMagpieBalanceHistory } from '../services/relay-magpie-balance-history.js'
import {
  getMagpieUsageRequestsForCaller,
  getMagpieUsageSummaryForCaller,
  usageSseFrame,
  type UsageRequestQuery,
} from '../services/relay-magpie-usage.js'
import {
  appendReportedUsageBatchForCaller,
  MagpieUsageRecordError,
} from '../services/relay-magpie-usage-extras.js'
import {
  inspectMagpieUpdateInstall,
  MagpieUpdateVerifyError,
} from '../services/relay-magpie-update-verify.js'
import {
  applyMagpieUpdatePush,
  fetchMagpieReleaseManifest,
  MagpieUpdateInstallError,
  requestMagpieProcessRestart,
} from '../services/relay-magpie-update-install.js'
import { snapshotMagpieConcurrency } from '../services/relay-magpie-concurrency.js'
import {
  getMagpieRouteEventsAfter,
  snapshotMagpieRouteEvents,
  subscribeMagpieRouteEvents,
  type MagpieRouteChange,
} from '../services/relay-magpie-route-events.js'
import { waitForMagpieSessionRoute } from '../services/relay-magpie-route-state.js'
import {
  AgentConfigRequestError,
  REMOTE_AGENT_IDS,
  buildAgentConfigFiles,
  normalizeGatewayUrl,
  normalizeKeyEnv,
  type RemoteAgentId,
} from '../services/relay-agent-config-files.js'

interface ApiKeyLike {
  id: string
  userId: string
  key: string
  permissions: string[]
  allowedModels?: string[] | null
}

function callerOf(request: FastifyRequest, reply: FastifyReply): MagpieGatewayCaller | null {
  const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
  if (!apiKey?.id) {
    reply.status(401).send({ code: 401, error: 'gateway_key_required', message: '需要网关 Key' })
    return null
  }
  return {
    id: apiKey.id,
    userId: apiKey.userId,
    key: apiKey.key,
    permissions: Array.isArray(apiKey.permissions) ? apiKey.permissions : [],
    allowedModels: apiKey.allowedModels ?? null,
  }
}

function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof MagpieGatewayApiError) {
    return reply.status(err.statusCode).send({
      code: err.statusCode,
      error: err.code,
      errorCode: err.code,
      message: err.message,
    })
  }
  return reply.status(500).send({
    code: 500,
    error: 'magpie_remote_api_failed',
    message: err instanceof Error ? err.message : 'Magpie 远端接口失败',
  })
}

function queryText(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function isRecordBody(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

const quotaRefreshedAt = new Map<string, number>()

export async function v1MagpieRemoteRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store')
  })

  server.get('/v1/magpie/limit', { preHandler: [requireApiKeyAuth] }, async (request, reply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    try {
      return reply.send(await getMagpieLimitStatus(caller))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.get('/v1/magpie/accounts', { preHandler: [requireApiKeyAuth] }, async (request, reply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    const q = (request.query ?? {}) as Record<string, unknown>
    const models = queryText(q.models, 10)
    try {
      const rows = await listMagpieAccountsForCaller(caller, {
        provider: queryText(q.provider, 80) || undefined,
        includeModels: models === '1' || models === 'full',
      })
      return reply.send(rows)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.get('/v1/magpie/quotas', { preHandler: [requireApiKeyAuth] }, async (request, reply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    try {
      const data = await listMagpieQuotasForCaller(caller, 'entries')
      void Promise.resolve(recordMagpieQuotaHistoryForCaller(caller)).catch(() => {})
      return reply.send(data)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  server.get(
    '/v1/magpie/quotas/cards',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        const data = await listMagpieQuotasForCaller(caller, 'cards')
        void Promise.resolve(recordMagpieQuotaHistoryForCaller(caller)).catch(() => {})
        return reply.send(data)
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  server.post(
    '/v1/magpie/quotas/refresh',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        const q = (request.query ?? {}) as Record<string, unknown>
        const body =
          request.body && typeof request.body === 'object' && !Array.isArray(request.body)
            ? (request.body as Record<string, unknown>)
            : {}
        const rawNames = q.card ?? q.id ?? q.cards ?? body.card ?? body.id ?? body.cards
        const names = (
          Array.isArray(rawNames)
            ? rawNames.filter((v): v is string => typeof v === 'string')
            : typeof rawNames === 'string'
              ? rawNames.split(',')
              : []
        )
          .map((s) => s.trim())
          .filter(Boolean)
        const wanted = new Set(names)
        const cards = await listMagpieQuotasForCaller(caller, 'cards')
        void Promise.resolve(recordMagpieQuotaHistoryForCaller(caller)).catch(() => {})
        const chosen =
          wanted.size > 0
            ? (() => {
                const ids = new Set(cards.map((card) => String(card.id ?? '')))
                if (Array.from(wanted).some((name) => !ids.has(name))) {
                  throw new MagpieGatewayApiError(
                    '该网关 Key 无权刷新未被告知的配额卡片',
                    403,
                    'gateway_key_held',
                  )
                }
                return cards.filter((card) => wanted.has(String(card.id ?? '')))
              })()
            : cards
        const now = Date.now()
        let refreshedAny = false
        let throttledAny = false
        for (const card of chosen) {
          const cardKey = `${caller.id}:${String(card.id ?? '')}`
          const decision = quotaRefreshDecision(quotaRefreshedAt.get(cardKey), now)
          if (decision === 'throttled') {
            throttledAny = true
            continue
          }
          quotaRefreshedAt.set(cardKey, now)
          refreshedAny = true
        }
        return reply.send({
          refreshed: refreshedAny,
          ...(throttledAny ? { throttled: true } : {}),
          cards: chosen,
        })
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  // 配额历史（2026-12-22 第 259 批，对标 Magpie GET /v1/magpie/quotas/history）：
  // 按 provider / user / days 过滤账号窗口时间点，只返回该 Key 配额可见范围内的账号。
  server.get(
    '/v1/magpie/quotas/history',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        const providers = await listMagpieQuotaProvidersForCaller(caller)
        try {
          await Promise.all([
            recordMagpieQuotaHistory(providers),
            recordMagpieBalanceHistory(providers),
          ])
        } catch {
          // 历史落盘失败不影响已读到的配额查询结果。
        }
        const q = (request.query ?? {}) as Record<string, unknown>
        const data = await queryMagpieQuotaHistory({
          sinceMs: quotaHistorySince(q.days, Date.now()),
          provider: queryText(q.provider, 80) || undefined,
          user: queryText(q.user, 200) || undefined,
          allowedProviders: providers.map((p) => p.id),
        })
        return reply.send({ data })
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  // Codex 账号限流重置（不可撤销，只接受完整权限网关 Key；无名账号 400，并发 409）。
  server.post(
    '/v1/magpie/quotas/codex-reset',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        const q = (request.query ?? {}) as Record<string, unknown>
        const body =
          request.body && typeof request.body === 'object' && !Array.isArray(request.body)
            ? (request.body as Record<string, unknown>)
            : {}
        const user = queryText(q.user ?? body.user, 200)
        const credit = queryText(q.credit ?? body.credit, 200)
        return reply.send(await resetCodexQuotaForCaller(caller, user, credit || undefined))
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  // 远端 Agent 配置文件生成（2026-12-22，第 256 批，对标 Magpie POST /v1/magpie/agent-config）：
  // 只接受完整权限网关 Key，拒绝任何浏览器页面（Origin / Sec-Fetch-*），不落 Key 明文、不写服务器本机目录。
  server.post(
    '/v1/magpie/agent-config',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      if (hasBrowserHeaders(request.headers as Record<string, unknown>)) {
        return reply.status(403).send({
          code: 403,
          error: 'agent_config_forbidden',
          message: '浏览器页面不能调用 Agent 配置生成接口',
        })
      }
      try {
        await assertMagpieFullAccess(caller)
        const body = isRecordBody(request.body) ? request.body : {}
        const rawAgent = typeof body.agent === 'string' ? body.agent.trim() : ''
        if (!REMOTE_AGENT_IDS.includes(rawAgent as RemoteAgentId)) {
          return reply.status(422).send({
            code: 422,
            error: 'agent_config_unsupported',
            message: '该 Agent 暂不支持生成远端配置',
            available: [...REMOTE_AGENT_IDS],
          })
        }
        const models = Array.isArray(body.models)
          ? body.models.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          : []
        const model =
          typeof body.model === 'string' && body.model.trim() ? body.model.trim() : models[0] || ''
        const gateway = normalizeGatewayUrl(body.gateway)
        const keyEnv = normalizeKeyEnv(body.key_env ?? body.keyEnv)
        const result = buildAgentConfigFiles({
          agent: rawAgent as RemoteAgentId,
          gateway,
          keyEnv,
          model,
        })
        return reply.send(result)
      } catch (err) {
        if (err instanceof AgentConfigRequestError) {
          return reply.status(err.statusCode).send({
            code: err.statusCode,
            error: err.statusCode === 400 ? 'bad_request' : 'agent_config_failed',
            message: err.message,
          })
        }
        return sendError(reply, err)
      }
    },
  )

  // 状态栏接口（对标 Magpie GET/POST /v1/magpie/statusline）：默认返回纯文本，?format=json 返回结构化结果。
  const handleStatusline = async (request: FastifyRequest, reply: FastifyReply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    try {
      const q = (request.query ?? {}) as Record<string, unknown>
      const body =
        request.body && typeof request.body === 'object' && !Array.isArray(request.body)
          ? (request.body as Record<string, unknown>)
          : {}
      const only: string[] = []
      for (const source of [q.only, body.only]) {
        if (Array.isArray(source)) {
          for (const item of source) {
            if (typeof item === 'string' && item.trim()) only.push(item.trim())
          }
        } else if (typeof source === 'string') {
          for (const item of source.split(',')) {
            if (item.trim()) only.push(item.trim())
          }
        }
      }
      const opts: { only: string[]; model?: unknown; session?: unknown } = { only }
      const model = body.model ?? q.model
      if (model !== undefined) opts.model = model
      if (body.session !== undefined) opts.session = body.session
      const payload = await getMagpieStatuslineForCaller(caller, opts)
      const format = queryText(q.format ?? body.format, 20).toLowerCase()
      if (format === 'json') return reply.send(payload)
      return reply.type('text/plain; charset=utf-8').send(`${payload.text}\n`)
    } catch (err) {
      return sendError(reply, err)
    }
  }
  server.get('/v1/magpie/statusline', { preHandler: [requireApiKeyAuth] }, handleStatusline)
  server.post('/v1/magpie/statusline', { preHandler: [requireApiKeyAuth] }, handleStatusline)

  server.get(
    '/v1/magpie/routing-groups',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        return reply.send(await listMagpieRoutingGroupsForCaller(caller))
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  // 远端路由组增删改（第 193 批）：完整权限 Key 可在远端编辑策略与成员并同步回本地。
  server.post(
    '/v1/magpie/routing-groups',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        return reply.status(201).send(await createMagpieRoutingGroupForCaller(caller, request.body))
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  server.patch(
    '/v1/magpie/routing-groups/:slug',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        const slug = String((request.params as { slug?: string }).slug ?? '').trim()
        return reply.send(await updateMagpieRoutingGroupForCaller(caller, slug, request.body))
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  server.delete(
    '/v1/magpie/routing-groups/:slug',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        const slug = String((request.params as { slug?: string }).slug ?? '').trim()
        return reply.send(await deleteMagpieRoutingGroupForCaller(caller, slug))
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  // 自动更新接口（对标 Magpie `/v1/magpie/update` 与 `/v1/magpie/update-push`）：
  // `/update` 按当前安装形态如实回答；`/update-push` 在源码/容器/包管理器/不可写形态拒绝，
  // 只有发布包形态才执行真正的清单拉取、签名与哈希校验、替换安装和空闲后重启。
  // 仍按 Magpie 规则要求完整权限的网关 Key，且永不回答浏览器页面。
  const handleUpdateAsk = async (request: FastifyRequest, reply: FastifyReply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    if (hasBrowserHeaders((request.headers ?? {}) as Record<string, unknown>)) {
      return sendError(
        reply,
        new MagpieGatewayApiError('更新接口不接受浏览器请求', 403, 'browser_forbidden'),
      )
    }
    try {
      await assertMagpieFullAccess(caller)
      const install = inspectMagpieUpdateInstall()
      return reply.send({
        code: 'unsupported',
        why: install.why ?? 'source',
        ...(install.manager ? { manager: install.manager } : {}),
        ...(install.command ? { command: install.command } : {}),
      })
    } catch (err) {
      return sendError(reply, err)
    }
  }
  const handleUpdatePush = async (request: FastifyRequest, reply: FastifyReply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    if (hasBrowserHeaders((request.headers ?? {}) as Record<string, unknown>)) {
      return sendError(
        reply,
        new MagpieGatewayApiError('更新接口不接受浏览器请求', 403, 'browser_forbidden'),
      )
    }
    try {
      await assertMagpieFullAccess(caller)
      const install = inspectMagpieUpdateInstall()
      if (!install.supported) {
        return reply.send({
          code: 'unsupported',
          why: install.why ?? 'source',
          ...(install.manager ? { manager: install.manager } : {}),
          ...(install.command ? { command: install.command } : {}),
        })
      }
      const body =
        request.body && typeof request.body === 'object' && !Array.isArray(request.body)
          ? (request.body as Record<string, unknown>)
          : {}
      const env = process.env
      const publicKey = String(env.MAGPIE_UPDATE_PUBLIC_KEY ?? '').trim()
      if (!publicKey) {
        throw new MagpieUpdateVerifyError('缺少更新验签公钥', 'update_public_key_required')
      }
      const version = queryText(body.version ?? env.MAGPIE_UPDATE_VERSION, 80)
      const file = queryText(body.file ?? env.MAGPIE_UPDATE_FILE, 200) || basename(process.execPath)
      const currentVersion = queryText(
        body.currentVersion ?? env.MAGPIE_VERSION ?? env.npm_package_version,
        80,
      )
      if (!currentVersion) {
        throw new MagpieUpdateInstallError('缺少当前版本号', 'update_current_version_required', 400)
      }
      if (!version) {
        throw new MagpieUpdateInstallError('缺少发布版本号', 'update_version_required', 400)
      }
      const releaseBaseUrl = queryText(
        body.releaseBaseUrl ?? body.baseUrl ?? env.MAGPIE_UPDATE_RELEASE_BASE_URL,
        2000,
      )
      let checksums = typeof body.checksums === 'string' ? body.checksums.slice(0, 2_000_000) : ''
      let signature = queryText(body.signature, 4096)
      let artifactUrl = queryText(
        body.artifactUrl ?? body.downloadUrl ?? body.url ?? env.MAGPIE_UPDATE_ARTIFACT_URL,
        2000,
      )
      if ((!checksums || !signature) && releaseBaseUrl) {
        const manifest = await fetchMagpieReleaseManifest({ baseUrl: releaseBaseUrl })
        if (!checksums) checksums = manifest.checksums
        if (!signature) signature = manifest.signature
      }
      if (!artifactUrl) {
        if (!releaseBaseUrl) {
          throw new MagpieUpdateInstallError(
            '缺少更新产物下载地址',
            'update_artifact_url_required',
            400,
          )
        }
        artifactUrl = `${releaseBaseUrl.replace(/\/+$/, '')}/${encodeURIComponent(file)}`
      }
      const waitRaw = body.waitForIdle
      const waitForIdle = !(waitRaw === false || waitRaw === 'false' || waitRaw === 0)
      const result = await applyMagpieUpdatePush({
        appDir: process.cwd(),
        currentVersion,
        version,
        checksums,
        signature,
        publicKey,
        file,
        artifactUrl,
        waitForIdle,
        restart: requestMagpieProcessRestart,
        env,
      })
      return reply.send({
        code: 'updated',
        version: result.version,
        file: result.file,
        sha256: result.sha256,
        bytes: result.bytes,
        restart: result.restart,
        ...(result.restartStatus ? { idleAfterMs: result.restartStatus.idleAfterMs } : {}),
      })
    } catch (err) {
      if (err instanceof MagpieUpdateInstallError || err instanceof MagpieUpdateVerifyError) {
        return reply.status(err.statusCode).send({
          code: err.statusCode,
          error: err.code,
          errorCode: err.code,
          message: err.message,
        })
      }
      return sendError(reply, err)
    }
  }
  server.post('/v1/magpie/update', { preHandler: [requireApiKeyAuth] }, handleUpdateAsk)
  server.post('/v1/magpie/update-push', { preHandler: [requireApiKeyAuth] }, handleUpdatePush)

  // 会话路由状态（第 239 批，对标 Magpie `GET /v1/magpie/route?session=<id>`）：
  // 返回该会话最近一轮请求的路由状态；after=<seq>&wait=<秒，最大 60> 长轮询等待变化。
  // 受限 Key 只能读到自己的会话；别的 Key 的会话返回 route: null。
  server.get('/v1/magpie/route', { preHandler: [requireApiKeyAuth] }, async (request, reply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    const q = (request.query ?? {}) as Record<string, unknown>
    const session = queryText(q.session, 200)
    if (!session) {
      return reply.status(400).send({
        code: 400,
        error: 'session_required',
        errorCode: 'session_required',
        message: '需要 session 参数',
      })
    }
    try {
      const full = await isMagpieCallerFullAccess(caller).catch(() => false)
      const afterRaw = Array.isArray(q.after) ? q.after[0] : q.after
      let after: number | undefined
      if (afterRaw !== undefined && afterRaw !== '') {
        const n = Number(afterRaw)
        if (Number.isFinite(n) && n >= 0) after = Math.floor(n)
      }
      const waitRaw = Array.isArray(q.wait) ? q.wait[0] : q.wait
      const waitNum = waitRaw !== undefined && waitRaw !== '' ? Number(waitRaw) : 0
      const waitSeconds = Number.isFinite(waitNum) ? Math.max(0, Math.min(60, waitNum)) : 0
      const route = await waitForMagpieSessionRoute({
        session,
        callerId: caller.id,
        full,
        ...(after !== undefined ? { after } : {}),
        waitSeconds,
      })
      reply.header('Cache-Control', 'no-store')
      return reply.send({ route })
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // 路由实时事件（第 203 批，对标 Magpie `/v1/magpie/route-events/snapshot` 与
  // `/v1/magpie/route-events?after=<cursor>`）：只读、完整权限 Key；快照给出游标与
  // 在途路由；SSE 每个变化一条 `route` 事件（id=游标，kind=变化类型，route=当前路由）。
  const routeEventFrame = (change: MagpieRouteChange): string =>
    `event: route\nid: ${change.cursor}\ndata: ${JSON.stringify(change)}\n\n`

  server.get(
    '/v1/magpie/route-events/snapshot',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        await assertMagpieFullAccess(caller)
        return reply.send(snapshotMagpieRouteEvents())
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  server.get(
    '/v1/magpie/route-events',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        await assertMagpieFullAccess(caller)
      } catch (err) {
        return sendError(reply, err)
      }
      const q = (request.query ?? {}) as Record<string, unknown>
      const afterRaw = Array.isArray(q.after) ? q.after[0] : q.after
      const initial = getMagpieRouteEventsAfter(afterRaw)
      if (!initial.ok || !initial.events) {
        return reply.code(409).send({
          code: 409,
          error: 'snapshot_required',
          errorCode: 'snapshot_required',
          message: '路由事件游标不可续读，请重新获取快照',
        })
      }
      const once = String(q.once ?? '').trim() === '1'
      reply.hijack()
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })
      let lastCursor = Number(afterRaw)
      const writeChange = (change: MagpieRouteChange) => {
        if (change.cursor <= lastCursor) return
        lastCursor = change.cursor
        try {
          reply.raw.write(routeEventFrame(change))
        } catch {}
      }
      for (const change of initial.events) writeChange(change)
      if (!once && (initial.cursor ?? lastCursor) > lastCursor) lastCursor = initial.cursor ?? lastCursor
      if (once) {
        reply.raw.end()
        return reply
      }
      let active = true
      const unsubscribe = subscribeMagpieRouteEvents(writeChange)
      const heartbeat = setInterval(() => {
        if (!active) return
        try {
          reply.raw.write(`event: heartbeat\ndata: {"at":"${new Date().toISOString()}"}\n\n`)
        } catch {}
      }, 15_000)
      const cleanup = () => {
        if (!active) return
        active = false
        clearInterval(heartbeat)
        unsubscribe()
      }
      request.raw.on('close', cleanup)
      reply.raw.on('close', cleanup)
      return reply
    },
  )

  // 网关用量汇总（对标 Magpie GET /v1/magpie/usage）：只读、脱敏、不含对话原文。
  server.get('/v1/magpie/usage', { preHandler: [requireApiKeyAuth] }, async (request, reply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    try {
      const q = (request.query ?? {}) as Record<string, unknown>
      return reply.send(await getMagpieUsageSummaryForCaller(caller, { period: q.period }))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // 上报用量（对标 Magpie `POST /v1/magpie/usage/requests`，保留 `/usage/reported` 别名）：
  // 单条或 ≤5000 条数组、≤32MiB；必填 t/agent/provider/model/rid，整批原子校验，
  // 任一记录非法整批 400（error.index/error.param/error.message），不写入任何记录；
  // 已上报 rid（跨 Key、跨重启）跳过并计入 skipped；成功回 {accepted,skipped,records}。
  const reportUsageHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const caller = callerOf(request, reply)
    if (!caller) return reply
    try {
      const body = request.body ?? {}
      const result = await appendReportedUsageBatchForCaller(caller, body)
      return reply.send(result)
    } catch (err) {
      if (err instanceof MagpieUsageRecordError) {
        return reply.code(400).send({
          code: 400,
          error: {
            code: err.code,
            message: err.message,
            index: err.index,
            param: err.param,
          },
          errorCode: err.code,
          message: err.message,
        })
      }
      return sendError(reply, err)
    }
  }
  const reportUsageRouteOptions = {
    preHandler: [requireApiKeyAuth],
    bodyLimit: 32 * 1024 * 1024,
  }
  server.post('/v1/magpie/usage/requests', reportUsageRouteOptions, reportUsageHandler)
  server.post('/v1/magpie/usage/reported', reportUsageRouteOptions, reportUsageHandler)

  // 完整请求账本（对标 Magpie GET /v1/magpie/usage/requests）：
  // offset/limit 分页、cursor=start|now|next_cursor 增量、Accept: text/event-stream 或 stream=1 实时推送。
  server.get(
    '/v1/magpie/usage/requests',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      const q = (request.query ?? {}) as Record<string, unknown>
      const headers = (request.headers ?? {}) as Record<string, unknown>
      const headerText = (name: string) => {
        const v = headers[name]
        return Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : ''
      }
      const wantsStream =
        String(q.stream ?? '').trim() === '1' ||
        String(q.stream ?? '')
          .trim()
          .toLowerCase() === 'true' ||
        headerText('accept').toLowerCase().includes('text/event-stream')
      const cursorParam =
        queryText(q.cursor, 4000) || queryText(headerText('last-event-id'), 4000) || 'now'

      if (!wantsStream) {
        try {
          return reply.send(await getMagpieUsageRequestsForCaller(caller, q as UsageRequestQuery))
        } catch (err) {
          return sendError(reply, err)
        }
      }

      let page: Awaited<ReturnType<typeof getMagpieUsageRequestsForCaller>>
      try {
        page = await getMagpieUsageRequestsForCaller(caller, {
          ...(q as UsageRequestQuery),
          cursor: cursorParam,
        })
      } catch (err) {
        return sendError(reply, err)
      }
      const once = String(q.once ?? '').trim() === '1'
      reply.hijack()
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })
      reply.raw.write(usageSseFrame('rows', page, page.next_cursor))
      if (once) {
        reply.raw.end()
        return reply
      }

      let active = true
      let heartbeat: ReturnType<typeof setInterval> | null = null
      let poller: ReturnType<typeof setInterval> | null = null
      let cursor = page.next_cursor ?? ''
      let polling = false
      const cleanup = () => {
        if (!active) return
        active = false
        if (heartbeat) clearInterval(heartbeat)
        if (poller) clearInterval(poller)
      }
      request.raw.on('close', cleanup)
      heartbeat = setInterval(() => {
        if (active) reply.raw.write(usageSseFrame('heartbeat', { at: new Date().toISOString() }))
      }, 15_000)
      poller = setInterval(async () => {
        if (!active || polling || !cursor) return
        polling = true
        try {
          const next = await getMagpieUsageRequestsForCaller(caller, {
            ...(q as UsageRequestQuery),
            cursor,
          })
          if (!active) return
          if (next.rows.length > 0) {
            reply.raw.write(usageSseFrame('rows', next, next.next_cursor))
            if (next.next_cursor) cursor = next.next_cursor
          } else if (next.next_cursor) {
            cursor = next.next_cursor
          }
        } catch (err) {
          if (!active) return
          const code = err instanceof MagpieGatewayApiError ? err.code : 'cursor_invalid'
          reply.raw.write(usageSseFrame('reset', { error: code }))
          cleanup()
          reply.raw.end()
        } finally {
          polling = false
        }
      }, 2_000)
      return reply
    },
  )

  // 在途并发快照（对标 Magpie GET /v1/magpie/concurrency）：只读、不打上游、受限 Key 一律拒绝。
  server.get(
    '/v1/magpie/concurrency',
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const caller = callerOf(request, reply)
      if (!caller) return reply
      try {
        await assertMagpieFullAccess(caller)
        return reply.send(snapshotMagpieConcurrency())
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )
}

export default v1MagpieRemoteRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
