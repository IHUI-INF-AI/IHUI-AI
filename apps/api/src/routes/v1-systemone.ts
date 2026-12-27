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
import { recordCall } from '../services/relay-billing-service.js'
import {
  recordChannelResult,
  selectChannelCandidates,
  type SelectedChannelKey,
} from '../services/relay-channel-router.js'
import {
  parseRoutingGroupModel,
  resolveDecisionRoutingGroup,
} from '../services/relay-routing-group.js'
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
  normalizeSystemOneUsage,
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

interface SystemOneRouteAttempt {
  candidate: SelectedChannelKey
  sourceModel: string
}

/**
 * 仅决策模型路由组（2026-12-22 第 233 批，对标 Magpie decision-only groups）：
 * 按组成员 priority 顺序展开每个模型的全部可用 Key/账号，跨成员去重后逐个尝试。
 */
async function collectDecisionGroupAttempts(
  apiKey: ApiKeyLike,
  model: string,
): Promise<SystemOneRouteAttempt[]> {
  const group = await resolveDecisionRoutingGroup(model)
  if (!group) return []
  const attempts: SystemOneRouteAttempt[] = []
  const seen = new Set<string>()
  for (const member of group.members) {
    const sourceModel = await resolveRequestedModel(member.model)
    const candidates = await selectChannelCandidates(
      sourceModel,
      apiKey.userId,
      apiKey.id,
      Number.MAX_SAFE_INTEGER,
    )
    for (const candidate of candidates) {
      const dedupeKey = [
        candidate.keyPoolId,
        candidate.baseUrl,
        candidate.providerCode,
        candidate.upstreamModel ?? '',
      ].join('|')
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      attempts.push({ candidate, sourceModel })
    }
  }
  return attempts
}

async function resolveSystemOneAttempts(
  apiKey: ApiKeyLike,
  model: string,
): Promise<SystemOneRouteAttempt[]> {
  if (parseRoutingGroupModel(model)) return collectDecisionGroupAttempts(apiKey, model)
  const resolvedModel = await resolveRequestedModel(model)
  const direct = await selectChannelCandidates(resolvedModel, apiKey.userId, apiKey.id, 3)
  if (direct.length > 0) {
    return direct.map((candidate) => ({ candidate, sourceModel: resolvedModel }))
  }
  // 允许直接以路由组 id / 展示名调用（对标 Magpie：组 id 或 name 也可作为决策模型名）。
  return collectDecisionGroupAttempts(apiKey, model)
}

/**
 * System One / Decisions 调用也进入既有调用账本（对标 Magpie「System One calls use the same attribution」）：
 * 成功按上游返回 usage 计 token，失败记 error 且零计费；模型取实际上游模型，metadata 保留请求模型/组成员。
 * 请求与响应正文不写入账本，避免把决策输入内容扩散到调用日志。
 */
function logSystemOneCall(input: {
  apiKey: ApiKeyLike
  endpoint: 'systemone' | 'decisions'
  requestedModel: string
  sourceModel: string
  upstreamModel: string
  candidate: SelectedChannelKey
  startedAt: number
  result?: unknown
  error?: unknown
}): void {
  const { apiKey, endpoint, requestedModel, sourceModel, upstreamModel, candidate, startedAt } =
    input
  const failed = input.error !== undefined
  const usage = failed ? undefined : normalizeSystemOneUsage(input.result)
  const promptTokens = Math.max(0, Math.trunc(usage?.input_tokens ?? 0))
  const completionTokens = Math.max(0, Math.trunc(usage?.output_tokens ?? 0))
  const totalTokens = Math.max(
    0,
    Math.trunc(usage?.total_tokens ?? promptTokens + completionTokens),
  )
  const error = input.error
  const errorMessage =
    error instanceof Error ? error.message : error === undefined ? null : String(error)
  void recordCall({
    apiKeyId: apiKey.id,
    userId: apiKey.userId,
    model: upstreamModel,
    prompt: '',
    response: null,
    promptTokens,
    completionTokens,
    totalTokens,
    latencyMs: Math.max(0, Date.now() - startedAt),
    status: failed ? 'error' : 'success',
    errorMessage,
    metadata: {
      systemone: true,
      systemone_endpoint: endpoint,
      requested_model: requestedModel,
      upstream_model: upstreamModel,
      ...(sourceModel !== requestedModel ? { group_member: sourceModel } : {}),
      ...(error instanceof SystemOneError ? { error_code: error.code } : {}),
    },
    providerCode: candidate.providerCode,
    configId: candidate.configId,
    keyPoolId: candidate.keyPoolId,
    httpStatus: failed
      ? error instanceof SystemOneError
        ? error.statusCode
        : 502
      : 200,
  })
}

/**
 * 决策上游调用同样记入渠道熔断：失败 Key 休息后，后续请求与同组下一成员自动跳过它。
 * 4xx 请求参数类错误不冤枉 Key，只有 5xx/网络异常等上游故障才记失败。
 */
async function callWithChannelHealth<T>(
  candidate: SelectedChannelKey,
  invoke: () => Promise<T>,
): Promise<T> {
  const startedAt = Date.now()
  try {
    const result = await invoke()
    await recordChannelResult(candidate.keyPoolId, true, Date.now() - startedAt)
    return result
  } catch (err) {
    if (!(err instanceof SystemOneError) || err.statusCode >= 500) {
      await recordChannelResult(candidate.keyPoolId, false, Date.now() - startedAt)
    }
    throw err
  }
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
  const attempts = await resolveSystemOneAttempts(apiKey, model)
  if (attempts.length === 0) {
    return sendError(reply, 404, 'model_not_found', `没有可用的渠道提供模型 ${model}`)
  }
  let lastError: unknown = null
  for (const { candidate, sourceModel } of attempts) {
    const startedAt = Date.now()
    const upstreamModel = normalizeDecisionModelAlias(candidate.upstreamModel || sourceModel)
    try {
      const systemOneUrl = await getProviderSystemOneUrl(candidate.providerCode)
      if (detectDecisionModel(upstreamModel)) {
        const conversion = buildDecisionsPayload(raw, upstreamModel)
        const url = resolveSystemOneUrl(systemOneUrl, candidate.baseUrl)
        const result = await callWithChannelHealth(candidate, () =>
          callSystemOne({
            url,
            apiKey: candidate.apiKey,
            body: conversion.payload,
          }),
        )
        logSystemOneCall({
          apiKey,
          endpoint: 'decisions',
          requestedModel: model,
          sourceModel,
          upstreamModel,
          candidate,
          startedAt,
          result,
        })
        return reply.send(convertSystemOneToDecisions(result, conversion.questions, upstreamModel))
      }
      const url = resolveOpenAIDecisionsUrl(candidate.baseUrl, systemOneUrl)
      const body = { ...(raw as Record<string, unknown>), model: upstreamModel }
      const result = await callWithChannelHealth(candidate, () =>
        callOpenAIDecisions({ url, apiKey: candidate.apiKey, body }),
      )
      logSystemOneCall({
        apiKey,
        endpoint: 'decisions',
        requestedModel: model,
        sourceModel,
        upstreamModel,
        candidate,
        startedAt,
        result,
      })
      return reply.send(result)
    } catch (err) {
      lastError = err
      logSystemOneCall({
        apiKey,
        endpoint: 'decisions',
        requestedModel: model,
        sourceModel,
        upstreamModel,
        candidate,
        startedAt,
        error: err,
      })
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
  const attempts = await resolveSystemOneAttempts(apiKey, model)
  if (attempts.length === 0) {
    return sendError(reply, 404, 'model_not_found', `没有可用的渠道提供模型 ${model}`)
  }
  let lastError: unknown = null
  for (const { candidate, sourceModel } of attempts) {
    let url = ''
    const startedAt = Date.now()
    const upstreamModel = normalizeDecisionModelAlias(candidate.upstreamModel || sourceModel)
    try {
      const systemOneUrl = await getProviderSystemOneUrl(candidate.providerCode)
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
          const result = await callWithChannelHealth(candidate, () =>
            callOpenAIDecisions({
              url: decisionsUrl,
              apiKey: candidate.apiKey,
              body: conversion.payload,
            }),
          )
          logSystemOneCall({
            apiKey,
            endpoint,
            requestedModel: model,
            sourceModel,
            upstreamModel,
            candidate,
            startedAt,
            result,
          })
          return reply.send(convertDecisionsToSystemOne(result, conversion.questions))
        }
      }
      url = resolveSystemOneUrl(systemOneUrl, candidate.baseUrl)
      const payload = buildSystemOnePayload(raw, upstreamModel)
      const result = await callWithChannelHealth(candidate, () =>
        callSystemOne({ url, apiKey: candidate.apiKey, body: payload }),
      )
      logSystemOneCall({
        apiKey,
        endpoint,
        requestedModel: model,
        sourceModel,
        upstreamModel,
        candidate,
        startedAt,
        result,
      })
      return reply.send(result)
    } catch (err) {
      lastError = err
      logSystemOneCall({
        apiKey,
        endpoint,
        requestedModel: model,
        sourceModel,
        upstreamModel,
        candidate,
        startedAt,
        error: err,
      })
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
