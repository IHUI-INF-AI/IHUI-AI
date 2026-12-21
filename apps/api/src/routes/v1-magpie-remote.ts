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
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MagpieGatewayApiError,
  assertMagpieFullAccess,
  getMagpieLimitStatus,
  getMagpieStatuslineForCaller,
  listMagpieAccountsForCaller,
  listMagpieQuotasForCaller,
  listMagpieRoutingGroupsForCaller,
  quotaRefreshDecision,
  resetCodexQuotaForCaller,
  type MagpieGatewayCaller,
} from '../services/relay-magpie-remote-serving.js'
import { hasBrowserHeaders } from '../services/relay-magpie-admin-auth.js'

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
      return reply.send(await listMagpieQuotasForCaller(caller, 'entries'))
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
        return reply.send(await listMagpieQuotasForCaller(caller, 'cards'))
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
      const payload = await getMagpieStatuslineForCaller(caller, { only })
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

  // 自动更新接口（对标 Magpie `/v1/magpie/update` 与 `/v1/magpie/update-push`）：
  // 本服务从源码仓库运行，不提供原地自更新，如实回答 unsupported/source；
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
      return reply.send({ code: 'unsupported', why: 'source' })
    } catch (err) {
      return sendError(reply, err)
    }
  }
  server.post('/v1/magpie/update', { preHandler: [requireApiKeyAuth] }, handleUpdateAsk)
  server.post('/v1/magpie/update-push', { preHandler: [requireApiKeyAuth] }, handleUpdateAsk)
}

export default v1MagpieRemoteRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
