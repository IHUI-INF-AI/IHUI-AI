// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `/v1/systemone` 与 `/v1/decisions`（2026-12-22 第 178 批，对标 Magpie System One）。
 *
 * 使用平台网关 Key 鉴权；按请求 model 走渠道路由拿到 Provider 与 Key，再调用
 * Provider 的 System One 决策接口（优先 `systemOneUrl`，否则从 baseUrl 推导）；
 * 候选失败自动切换到下一个可用渠道；响应不缓存、不记录 Key。
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import { selectChannelCandidates } from '../services/relay-channel-router.js'
import {
  getProviderFirstDecisionModel,
  getProviderSystemOneUrl,
} from '../services/relay-magpie-admin-providers.js'
import {
  detectDecisionModel,
  normalizeDecisionModelAlias,
} from '../services/relay-decision-models.js'
import {
  SystemOneError,
  buildDecisionsPayload,
  buildSystemOnePayload,
  buildSystemOneToDecisionsPayload,
  callOpenAIDecisions,
  callSystemOne,
  convertDecisionsToSystemOne,
  convertSystemOneToDecisions,
  isOpenAIDecisionsShapeRequest,
  resolveOpenAIDecisionsUrl,
  resolveSystemOneUrl,
} from '../services/relay-systemone.js'

interface ApiKeyLike {
  id: string
  userId: string
  key: string
  allowedModels?: string[] | null
}

function sendError(reply: FastifyReply, status: number, code: string, message: string) {
  return reply.status(status).send({ code: status, error: code, errorCode: code, message })
}

function callerOf(request: FastifyRequest, reply: FastifyReply): ApiKeyLike | null {
  const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyLike }).apiKey
  if (!apiKey?.id) {
    sendError(reply, 401, 'gateway_key_required', '需要网关 Key')
    return null
  }
  return apiKey
}

async function resolveRequestedModel(model: string): Promise<string> {
  if (model.includes('/')) return model
  const first = await getProviderFirstDecisionModel(model)
  return first || model
}

async function handleDecisions(
  reply: FastifyReply,
  apiKey: ApiKeyLike,
  raw: unknown,
  model: string,
): Promise<unknown> {
  try {
    buildDecisionsPayload(raw, model)
  } catch (err) {
    if (err instanceof SystemOneError)
      return sendError(reply, err.statusCode, err.code, err.message)
    return sendError(reply, 400, 'invalid_decisions_request', 'Decisions 请求参数错误')
  }
  const allowed = Array.isArray(apiKey.allowedModels) ? apiKey.allowedModels : []
  if (allowed.length > 0 && !allowed.includes('*') && !allowed.includes(model)) {
    return sendError(reply, 403, 'gateway_key_held', '该网关 Key 无权使用此模型')
  }
  const resolvedModel = await resolveRequestedModel(model)
  const candidates = await selectChannelCandidates(resolvedModel, apiKey.userId, apiKey.id, 3)
  if (candidates.length === 0) {
    return sendError(reply, 404, 'model_not_found', `没有可用的渠道提供模型 ${model}`)
  }
  let lastError: unknown = null
  for (const candidate of candidates) {
    try {
      const upstreamModel = normalizeDecisionModelAlias(candidate.upstreamModel || resolvedModel)
      const systemOneUrl = await getProviderSystemOneUrl(candidate.providerCode)
      if (detectDecisionModel(upstreamModel)) {
        const conversion = buildDecisionsPayload(raw, upstreamModel)
        const url = resolveSystemOneUrl(systemOneUrl, candidate.baseUrl)
        const result = await callSystemOne({
          url,
          apiKey: candidate.apiKey,
          body: conversion.payload,
        })
        return reply.send(convertSystemOneToDecisions(result, conversion.questions, upstreamModel))
      }
      const url = resolveOpenAIDecisionsUrl(candidate.baseUrl, systemOneUrl)
      const body = { ...(raw as Record<string, unknown>), model: upstreamModel }
      const result = await callOpenAIDecisions({ url, apiKey: candidate.apiKey, body })
      return reply.send(result)
    } catch (err) {
      lastError = err
    }
  }
  if (lastError instanceof SystemOneError) {
    return sendError(reply, lastError.statusCode, lastError.code, lastError.message)
  }
  return sendError(reply, 502, 'decisions_upstream_failed', 'Decisions 上游调用失败')
}

async function handleSystemOne(
  request: FastifyRequest,
  reply: FastifyReply,
  endpoint: 'systemone' | 'decisions' = 'systemone',
) {
  const apiKey = callerOf(request, reply)
  if (!apiKey) return reply
  reply.header('Cache-Control', 'no-store')
  const raw = request.body
  const model =
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    typeof (raw as Record<string, unknown>).model === 'string'
      ? String((raw as Record<string, unknown>).model).trim()
      : ''
  if (!model) return sendError(reply, 400, 'model_required', '缺少 model')
  if (endpoint === 'decisions' && isOpenAIDecisionsShapeRequest(raw)) {
    return handleDecisions(reply, apiKey, raw, model)
  }
  try {
    buildSystemOnePayload(raw, model)
  } catch (err) {
    if (err instanceof SystemOneError)
      return sendError(reply, err.statusCode, err.code, err.message)
    return sendError(reply, 400, 'invalid_systemone_request', 'System One 请求参数错误')
  }
  const allowed = Array.isArray(apiKey.allowedModels) ? apiKey.allowedModels : []
  if (allowed.length > 0 && !allowed.includes('*') && !allowed.includes(model)) {
    return sendError(reply, 403, 'gateway_key_held', '该网关 Key 无权使用此模型')
  }
  const resolvedModel = await resolveRequestedModel(model)
  const candidates = await selectChannelCandidates(resolvedModel, apiKey.userId, apiKey.id, 3)
  if (candidates.length === 0) {
    return sendError(reply, 404, 'model_not_found', `没有可用的渠道提供模型 ${model}`)
  }
  let lastError: unknown = null
  for (const candidate of candidates) {
    let url = ''
    try {
      const systemOneUrl = await getProviderSystemOneUrl(candidate.providerCode)
      const upstreamModel = normalizeDecisionModelAlias(candidate.upstreamModel || resolvedModel)
      // 仅 Decisions API 提供的模型（如 OpenAI/Azure 的 gpt-6-luna）走 Decisions 直通并转回 System One 回答。
      if (!systemOneUrl.trim() && !detectDecisionModel(upstreamModel)) {
        let decisionsUrl = ''
        try {
          decisionsUrl = resolveOpenAIDecisionsUrl(candidate.baseUrl)
        } catch (err) {
          if (!(err instanceof SystemOneError)) throw err
        }
        if (decisionsUrl) {
          const conversion = buildSystemOneToDecisionsPayload(raw, upstreamModel)
          const result = await callOpenAIDecisions({
            url: decisionsUrl,
            apiKey: candidate.apiKey,
            body: conversion.payload,
          })
          return reply.send(convertDecisionsToSystemOne(result, conversion.questions))
        }
      }
      url = resolveSystemOneUrl(systemOneUrl, candidate.baseUrl)
      const payload = buildSystemOnePayload(raw, upstreamModel)
      const result = await callSystemOne({ url, apiKey: candidate.apiKey, body: payload })
      return reply.send(result)
    } catch (err) {
      lastError = err
    }
  }
  if (lastError instanceof SystemOneError) {
    return sendError(reply, lastError.statusCode, lastError.code, lastError.message)
  }
  return sendError(reply, 502, 'systemone_upstream_failed', 'System One 上游调用失败')
}

export async function v1SystemOneRoutes(server: FastifyInstance): Promise<void> {
  const preHandler = [requireApiKeyAuth]
  server.post('/v1/systemone', { preHandler }, (request, reply) =>
    handleSystemOne(request, reply, 'systemone'),
  )
  server.post('/v1/decisions', { preHandler }, (request, reply) =>
    handleSystemOne(request, reply, 'decisions'),
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
