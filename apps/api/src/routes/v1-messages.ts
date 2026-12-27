// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * POST /v1/anthropic/messages — Anthropic Messages 原生格式端点(2026-07-31 立,P0-6)。
 *
 * 让 Claude SDK(anthropic-sdk-python / @anthropic-ai/sdk)用户设
 * 外部用户设 ANTHROPIC_BASE_URL 指向 IHUI 网关即可接入。
 * 内部走现有 relay 调用链(ai-service /api/llm/complete[/stream])+
 * relay-billing-service 计费,与 /v1/chat/completions 共享同一上游与计费逻辑。
 *
 * 流程:
 * 1. preHandler:requireApiKeyAuth + requireCapability('chat:write') + requireApiKeyQuota
 * 2. Zod 校验 Anthropic Messages 请求体
 * 3. checkQuota 预检余额
 * 4. anthropicRequestToOpenAI 转 OpenAI 格式
 * 5. 调 ai-service 上游(/api/llm/complete 或 /api/llm/complete/stream)
 * 6. recordCall 计费(透传 model/promptTokens/completionTokens)
 * 7. stream:每个上游 SSE 行 → parseUpstreamLineToOpenAIChunk → openAIStreamChunkToAnthropicEvents → SSE 写出
 *    非流式:openAIResponseToAnthropic 转 Anthropic 响应
 *
 * 设计参考 v1-public.ts 的 streamChatCompletion + /chat/completions handler,
 * 不修改 v1-public.ts(其他 subagent 在改),内部独立实现转换+调用。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireApiKeyAuth, requireApiKeyQuota } from '../plugins/api-key-auth.js'
import { requireCapability } from '../utils/capability-guard.js'
import {
  checkQuota,
  recordCall,
  isByokCall,
  modelToProviderCode,
} from '../services/relay-billing-service.js'
// P0-20b 参数覆盖系统转发层集成(2026-08-01 立):转发前应用 applyParamOps
import { applyParamOpsToBody } from '../services/relay-param-ops-config.js'
import { error } from '../utils/response.js'
import { paidChannelDeniedResponse } from '../services/ai-paid-channel-policy.js'
// /v1 网关专用:ai-service 调用注入系统 access token(2026-09-13 修 jwt_auth 401)
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
// 格②(2026-09-26):耗时一律走单调钟出口,落库形态经唯一适配器投影
import { startStopwatch, type ElapsedSample, type Stopwatch } from '../utils/elapsed-ms.js'
import { persistableLatency } from '../utils/latency-persistence.js'
// 隐私脱敏占位符(2026-12-20,对标 Magpie privacy mask)
import {
  createPrivacyMaskSession,
  createPrivacyStreamUnmasker,
  isPrivacyMaskEnabled,
  privacyMaskSummary,
  privacyMaskMeta,
  type PrivacyMaskSession,
  type PrivacyStreamUnmasker,
} from '../services/relay-privacy-mask.js'
// 插件 JS 中间件 onEvent(2026-12-20,对标 Magpie 网关中间件)
import {
  isRelayPluginMiddlewareEnabled,
  runEventMiddleware,
} from '../services/relay-plugin-middleware.js'
import { forwardToPiProvider } from '../services/relay-pi-provider-forward.js'
import { normalizeServedServiceTier, resolveFastModePlan } from '../services/relay-fast-mode.js'
import { recordContextRequest } from '../services/relay-context-breakdown.js'
import { deriveGatewayUsageMetadata } from '../services/relay-magpie-usage.js'
import {
  forwardToChannel,
  type RelayForwardAttempt,
  type UpstreamForwardRequest,
} from '../services/relay-upstream-forwarder.js'
import { callerFromHeaders, routeSessionOf } from '../utils/relay-caller-context.js'
import {
  completeMagpieSessionRoute,
  setMagpieSessionRouteTryFail,
  setMagpieSessionRouteTryTierServed,
  touchMagpieSessionRoute,
} from '../services/relay-magpie-route-state.js'
import {
  anthropicRequestToOpenAI,
  openAIResponseToAnthropic,
  openAIStreamChunkToAnthropicEvents,
  createStreamState,
  countAnthropicInputTokens,
  serializeAnthropicSSEEvent,
  parseUpstreamLineToOpenAIChunk,
  type AnthropicMessagesRequest,
  type OpenAIChatChunk,
  type OpenAIChatRequest,
  type OpenAIChatResponse,
} from '../services/anthropic-adapter.js'

/** 鉴权后注入 request 的 API Key 上下文(与 AuthenticatedApiKey 结构一致) */
interface ApiKeyContext {
  id: string
  userId: string
  name?: string
  key: string
  permissions: string[]
  rateLimit: number
}

function paidConsentHeaderOf(request: FastifyRequest): string | undefined {
  const raw = request.headers['x-ihui-paid-consent']
  return Array.isArray(raw) ? raw[0] : raw
}

function channelRelayBody(
  openaiBody: Record<string, unknown>,
  model: string,
  stream: boolean,
): Record<string, unknown> {
  // metadata 是给 ai-service 的协议标记（userId/byokMode），账号池会原样并进上游 body，
  // 部分渠道（如 Trae）收到非标准 metadata 会直接 400；转发腿剔除、ai-service 回落腿保留。
  const relayBody: Record<string, unknown> = { ...openaiBody }
  delete relayBody.metadata
  return { ...relayBody, model, stream }
}

function messagesRouteTries(
  model: string,
  sentTier?: unknown,
): Array<{
  provider: string
  model: string
  wire: string
  tier?: string
}> {
  const tier = typeof sentTier === 'string' ? sentTier.trim() : ''
  return [
    {
      provider: modelToProviderCode(model),
      model,
      wire: model,
      ...(tier ? { tier } : {}),
    },
  ]
}

const errorResponseSchema = {
  type: 'object' as const,
  properties: {
    code: { type: 'number' as const },
    message: { type: 'string' as const },
  },
}

// =============================================================================
// Zod schema:Anthropic Messages 请求体
// =============================================================================

const contentBlockSchema = z.union([
  z.object({ type: z.literal('text'), text: z.string() }),
  z.object({
    type: z.literal('tool_use'),
    id: z.string(),
    name: z.string(),
    input: z.unknown(),
  }),
  z.object({
    type: z.literal('tool_result'),
    tool_use_id: z.string(),
    content: z.union([
      z.string(),
      z.array(z.object({ type: z.literal('text'), text: z.string() })),
    ]),
  }),
  // 允许透传 image 等其他 block(api 层不解析,留给上游;转 OpenAI 时会被忽略)
  z.looseObject({ type: z.string() }),
])

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.union([z.string(), z.array(contentBlockSchema)]),
})

const toolSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  input_schema: z.record(z.string(), z.unknown()),
})

const toolChoiceSchema = z.object({
  type: z.enum(['auto', 'any', 'tool']),
  name: z.string().optional(),
})

const anthropicMessagesSchema = z.object({
  model: z.string().min(1),
  messages: z.array(messageSchema).min(1),
  system: z
    .union([z.string(), z.array(z.object({ type: z.string(), text: z.string() }))])
    .optional(),
  max_tokens: z.number().int().positive(),
  tools: z.array(toolSchema).optional(),
  tool_choice: toolChoiceSchema.optional(),
  stream: z.boolean().optional().default(false),
  temperature: z.number().optional(),
  top_p: z.number().optional(),
  stop_sequences: z.array(z.string()).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

// =============================================================================
// 上游结束原因(非流式)
// =============================================================================

/** 上游非流式响应里可能携带结束原因的那两种形状 */
interface UpstreamFinishReasonCarrier {
  finish_reason?: string | null
  choices?: Array<{ finish_reason?: string | null }>
}

/**
 * 如实读出上游给的结束原因;读不到就返回 `null`(= 上游真没发)。
 *
 * 立因(2026-09-28 现读复核):本路由的非流式分支此前**无条件**写 `finish_reason: 'stop'`,
 * 从不看上游给的是什么 —— 于是 `length`(输出达 max_tokens 被截断)会在这里被洗成 `stop`,
 * 经 FINISH_REASON_MAP 变成对外 `stop_reason: 'end_turn'`,即"我正常说完了"。Anthropic SDK
 * 用户据此既不会续写也不会重试,截断信号被静默抹掉(取证见 `apps/api/tests/v1-messages-finish-reason.test.ts`
 * 的①:改前实测拿到 `end_turn`)。
 *
 * 认两形:ai-service `/api/llm/complete` 是摊平字典(`finish_reason` 在顶层),而 OpenAI 兼容
 * 上游把它放在 `choices[0]`;两形都按"非空串才算发过"处理 —— **空串不是结论,是没发**,
 * 兜底 'stop' 只活在这一格(与本文件流式那条"若上游未发 finish_reason,补一个 stop 收尾"同一条语义)。
 *
 * 刻意不做的事:不改响应键名、不改状态码、不新增字段(既有键集由 v1-latency-persistence 用例当契约钉着)。
 *
 * @param data 上游 JSON(只取结束原因两形,其余字段不在此判)
 */
function upstreamFinishReason(data: UpstreamFinishReasonCarrier): string | null {
  const flat = typeof data.finish_reason === 'string' ? data.finish_reason.trim() : ''
  if (flat) return flat
  const nested = data.choices?.[0]?.finish_reason
  const fromChoices = typeof nested === 'string' ? nested.trim() : ''
  return fromChoices || null
}

// =============================================================================
// 流式 Anthropic Messages 输出
// =============================================================================

/** 把 Anthropic → OpenAI 后的请求体包成 pi Provider 转发器需要的形状（bodyOverride 已含全部参数）。 */
function toPiForwardRequest(
  openaiBody: Record<string, unknown>,
  model: string,
  stream: boolean,
  userId?: string,
  caller?: UpstreamForwardRequest['caller'],
): UpstreamForwardRequest {
  return {
    endpoint: 'chat',
    model,
    stream,
    ...(userId ? { userId } : {}),
    ...(caller ? { caller } : {}),
    messages: Array.isArray(openaiBody['messages']) ? openaiBody['messages'] : [],
    bodyOverride: openaiBody,
  } as unknown as UpstreamForwardRequest
}

/**
 * 流式调用 ai-service 上游,逐行解析并转为 Anthropic SSE 事件写出。
 * 模仿 v1-public.ts 的 streamChatCompletion,但输出 Anthropic SSE 格式。
 */
async function streamAnthropicMessages(
  request: FastifyRequest,
  reply: FastifyReply,
  opts: {
    openaiBody: Record<string, unknown>
    model: string
    apiKeyId?: string
    userId?: string
    promptText: string
    /** 格②(2026-09-26):由 handler 起表后传入的单调钟(替代原墙钟 epoch startTime) */
    sw: Stopwatch
    mode: 'relay' | 'byok'
    /** P0 网关造血能力批次(2026-08-01):审计字段透传 */
    providerCode?: string
    clientIp?: string
    /** 隐私脱敏会话(2026-12-20):开启时流内占位符按字段跨帧还原 */
    privacySession?: PrivacyMaskSession
    /** pi 插件 Provider（`pi/<provider>/<model>`）直转；存在时不经过 ai-service */
    piForward?: UpstreamForwardRequest
    /** Magpie 用量行附加字段(请求侧 asked_effort / request_type),写入调用日志 metadata */
    magpieUsageMeta?: Record<string, unknown>
    /** Magpie 会话路由状态:session 标识与受限调用者 key */
    routeSession?: string
    routeCallerId?: string
  },
): Promise<void> {
  reply.hijack()
  const privacyStream: PrivacyStreamUnmasker | null = opts.privacySession
    ? createPrivacyStreamUnmasker(opts.privacySession)
    : null
  const raw = reply.raw
  raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  // 第三十八轮：工具参数分片策略。严格客户端（批量跑 agent、要求"要么参数完整要么别发"）
  // 传 `x-ihui-tool-args-mode: buffered`，把所有工具参数缓冲到收尾、校验通过再发；
  // 默认 incremental —— 第一个工具边到边发，保住实时感，并行的后续工具排队。
  const toolArgsHeader = request.headers['x-ihui-tool-args-mode']
  const toolArgsMode =
    typeof toolArgsHeader === 'string' && toolArgsHeader.toLowerCase() === 'buffered'
      ? 'buffered'
      : 'incremental'
  const state = createStreamState(opts.model, { toolArgsMode })
  /** 累计响应文本用于估算 token(P0-5 流式无准确 usage) */
  let responseText = ''
  /** F-89:只累计真实产出的文本(不含 `[error] ...` 文案),用于判 partial/error 与计费 */
  let billableCompletionChars = 0
  let streamError: string | null = null
  /**
   * F-726(2026-11-15):上游真 usage 的捕获位。解析器现在会把 done 帧 / OpenAI 收尾帧里的
   * `usage` 透传出来(`parseUpstreamLineToOpenAIChunk` 的 makeUsageFinishChunk),此处按
   * "后写覆盖、非数值不写"累加。收尾计费**优先用真值**,缺失字段再回退字符估算 —— 与
   * 非流式分支(`:618 safeInt(data.usage?.x, …)`)同一"有真值用真值、缺失再估"口径,
   * 不再像旧代码那样无条件按 `ceil(chars/4)` 估算(中文/tool 输出系统性少计 3~6 倍)。
   */
  let upstreamUsage: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
    prompt_tokens_details?: { cached_tokens?: number }
    cache_creation_input_tokens?: number
  } = {}
  /** P0 网关造血能力批次(2026-08-01):TTFT + 上游 HTTP 状态码 */
  /** 格②(2026-09-26):首 token 时刻再取一次样本(不再拿两个墙钟读数相减) */
  let ttftSample: ElapsedSample | null = null
  let upstreamHttpStatus: number | null = null
  /** 渠道转发（账号池/渠道路由）与 ai-service 回落腿累计的真实尝试顺序，写入 otel_attempts 供 handed_on 拆行 */
  const channelAttempts: RelayForwardAttempt[] = []
  /** 渠道路由成功的实际服务方，用于会话路由与计费行 providerCode */
  let relayServedChannel: { providerCode: string; model: string } | null = null
  /** 上游流内声明的实际服务档位（service_tier/serviceTier，已忽略空值/auto/default） */
  let relayTierServed: string | null = null
  const captureTierFromLine = (line: string): void => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) return
    try {
      const raw = JSON.parse(trimmed.slice(5).trim()) as Record<string, unknown>
      const tier = normalizeServedServiceTier(raw['service_tier'] ?? raw['serviceTier'])
      if (tier) relayTierServed = tier
    } catch {
      /* 非 JSON 行忽略 */
    }
  }

  const writeEvents = (
    events: ReturnType<typeof openAIStreamChunkToAnthropicEvents>,
    countTowardBilling = true,
    usage?: OpenAIChatChunk['usage'],
  ) => {
    if (usage) upstreamUsage = { ...upstreamUsage, ...usage }
    for (const ev of events) {
      raw.write(serializeAnthropicSSEEvent(ev))
      // 累计 text_delta 文本用于计费估算
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
        // P0 网关造血能力批次(2026-08-01):记录首 token 时间用于 TTFT
        // 格②(2026-09-26):改为在首 token 处 stop 一次,与总耗时各自独立成样本
        if (ttftSample === null) ttftSample = opts.sw.stop()
        responseText += ev.delta.text
        // F-89:错误文案不计 token(否则上游 500 零产出也会被当成"已产出"而计费)
        if (countTowardBilling) billableCompletionChars += ev.delta.text.length
      }
      // F-726③(2026-11-16):thinking(reasoning)与 tool args 内容也计入输出 token 估算兜底
      if (ev.type === 'content_block_delta' && ev.delta.type === 'thinking_delta') {
        if (countTowardBilling) billableCompletionChars += ev.delta.thinking.length
      }
      if (ev.type === 'content_block_delta' && ev.delta.type === 'input_json_delta') {
        if (countTowardBilling) billableCompletionChars += ev.delta.partial_json.length
      }
    }
  }

  /** 收尾吐出被扣留的占位符尾巴(跨帧还原用) */
  const flushPrivacyTail = (): void => {
    if (!privacyStream) return
    for (const delta of privacyStream.flush()) {
      const tailChunk = {
        id: `chatcmpl-${randomUUID()}`,
        model: opts.model,
        choices: [{ index: 0, delta, finish_reason: null }],
      } as unknown as OpenAIChatChunk
      writeEvents(openAIStreamChunkToAnthropicEvents(tailChunk, state, undefined))
    }
  }

  const controller = new AbortController()
  const onClose = () => controller.abort()
  request.raw.on('close', onClose)

  try {
    let resp: Response | null = null
    if (opts.piForward) {
      const piResult = await forwardToPiProvider(opts.piForward)
      if (!piResult) {
        upstreamHttpStatus = 502
        streamError = `pi 转发器未接受模型 ${opts.model}`
        raw.write(
          serializeAnthropicSSEEvent({
            type: 'error',
            error: { type: 'api_error', message: 'Upstream service temporarily unavailable' },
          } as unknown as Parameters<typeof serializeAnthropicSSEEvent>[0]),
        )
        return
      }
      if (!piResult.ok) {
        upstreamHttpStatus = piResult.lastHttpStatus ?? 502
        streamError = piResult.reason
        raw.write(
          serializeAnthropicSSEEvent({
            type: 'error',
            error: { type: 'api_error', message: 'Upstream service temporarily unavailable' },
          } as unknown as Parameters<typeof serializeAnthropicSSEEvent>[0]),
        )
        return
      }
      resp = piResult.response
    } else if (opts.mode !== 'byok') {
      // 2026-12-23（第 342 批，对标 Magpie handed_on）：先走与 /v1/chat/completions 同源的
      // 渠道路由（含账号池多候选 failover），失败自动回落 ai-service；尝试历史带进计费行拆 handed_on。
      try {
        const caller = callerFromHeaders(request.headers)
        const consent = paidConsentHeaderOf(request)
        const fwd = await forwardToChannel({
          model: opts.model,
          messages:
            (opts.openaiBody.messages as
              Array<{ role: string; content?: unknown; [key: string]: unknown }> | undefined) ?? [],
          stream: true,
          bodyOverride: channelRelayBody(opts.openaiBody, opts.model, true),
          userId: opts.userId,
          affinityKey: opts.apiKeyId,
          ...(consent ? { paidConsentToken: consent } : {}),
          ...(caller ? { caller } : {}),
          ...(opts.routeSession
            ? { routeSession: opts.routeSession, routeCallerId: opts.routeCallerId }
            : {}),
          ...(typeof opts.openaiBody.service_tier === 'string'
            ? { serviceTier: opts.openaiBody.service_tier }
            : {}),
          signal: controller.signal,
        })
        if (fwd) channelAttempts.push(...(fwd.attempts ?? []))
        if (fwd && fwd.ok && fwd.response.body) {
          resp = fwd.response
          relayServedChannel = {
            providerCode: fwd.channel.providerCode,
            model: fwd.channel.upstreamModel || opts.model,
          }
        }
      } catch {
        /* 渠道转发异常时回落 ai-service，保持原有可用性 */
      }
    }
    if (!resp) {
      resp = await aiServiceSystemFetch('/api/llm/complete/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...((
            Array.isArray(request.headers['x-ihui-paid-consent'])
              ? request.headers['x-ihui-paid-consent'][0]
              : request.headers['x-ihui-paid-consent']
          )
            ? {
                'x-ihui-paid-consent': (Array.isArray(request.headers['x-ihui-paid-consent'])
                  ? request.headers['x-ihui-paid-consent'][0]
                  : request.headers['x-ihui-paid-consent']) as string,
              }
            : {}),
        },
        body: JSON.stringify(opts.openaiBody),
        signal: controller.signal,
      })
    }

    upstreamHttpStatus = resp.status

    if (!resp.ok || !resp.body) {
      const errText = await resp.text().catch(() => '')
      let paidDenied: { providerCode?: string; modelId?: string; message?: string } | null = null
      if (resp.status === 403) {
        try {
          const parsed = JSON.parse(errText) as Record<string, unknown>
          if (parsed?.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
            paidDenied = {
              providerCode:
                typeof parsed.providerCode === 'string' ? parsed.providerCode : undefined,
              modelId: typeof parsed.modelId === 'string' ? parsed.modelId : undefined,
              message: typeof parsed.message === 'string' ? parsed.message : undefined,
            }
          }
        } catch {
          /* 非 JSON 错误体按原逻辑处理 */
        }
      }
      // F-296:错误只留内部留底供计费/审计,**不得**塞进 content_block_delta
      // (SDK 会把 `[error] upstream 500: {上游 body / request-id}` 当回答落库,并泄露上游内部地址)。
      // 这里只发 Anthropic 协议级 `event: error`,固定文案不含上游原文。
      streamError = `upstream ${resp.status}: ${errText.slice(0, 200)}`
      raw.write(
        serializeAnthropicSSEEvent({
          type: 'error',
          error: paidDenied
            ? {
                type: 'permission_error',
                message: paidDenied.message ?? '付费模型尚未获得管理员授权，已拦截',
              }
            : {
                type: 'api_error',
                message: 'Upstream service temporarily unavailable',
              },
        } as unknown as Parameters<typeof serializeAnthropicSSEEvent>[0]),
      )
      return
    }

    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let nl: number
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl).replace(/\r$/, '')
        buffer = buffer.slice(nl + 1)
        captureTierFromLine(line)
        let chunk = parseUpstreamLineToOpenAIChunk(
          privacyStream ? privacyStream.unmaskLine(line) : line,
          opts.model,
        )
        // 插件 onEvent(2026-12-20,对标 Magpie 网关中间件):总开关打开时逐帧过插件链,
        // 返回 null 丢弃该帧、返回新对象替换;插件内部失败保留原帧继续。
        if (chunk && isRelayPluginMiddlewareEnabled()) {
          const mw = await runEventMiddleware(chunk as unknown as Record<string, unknown>, {
            model: opts.model,
            endpoint: 'anthropic-messages',
            ...(callerFromHeaders(request.headers)
              ? { caller: callerFromHeaders(request.headers) }
              : {}),
          })
          chunk = mw.event as unknown as typeof chunk | null
        }
        if (chunk)
          writeEvents(
            openAIStreamChunkToAnthropicEvents(chunk, state, chunk.usage),
            true,
            chunk.usage,
          )
      }
    }
    if (buffer.trim()) {
      captureTierFromLine(buffer)
      let chunk = parseUpstreamLineToOpenAIChunk(
        privacyStream ? privacyStream.unmaskLine(buffer) : buffer,
        opts.model,
      )
      if (chunk && isRelayPluginMiddlewareEnabled()) {
        const mw = await runEventMiddleware(chunk as unknown as Record<string, unknown>, {
          model: opts.model,
          endpoint: 'anthropic-messages',
          ...(callerFromHeaders(request.headers)
            ? { caller: callerFromHeaders(request.headers) }
            : {}),
        })
        chunk = mw.event as unknown as typeof chunk | null
      }
      if (chunk)
        writeEvents(
          openAIStreamChunkToAnthropicEvents(chunk, state, chunk.usage),
          true,
          chunk.usage,
        )
    }
    // 隐私脱敏还原尾巴:跨帧被扣留的占位符残余在收尾前补发
    flushPrivacyTail()

    // 若上游未发 finish_reason,补一个 stop 收尾(防止客户端挂起)
    if (state.messageStarted && !state.contentBlockStarted) {
      // 已经收尾了,跳过
    } else if (state.messageStarted) {
      // F-295④:兜底必须是"可观测"的 —— 上游没发结束原因这件事本身要留痕,
      // 不允许静默补一个 end_turn 让调用方无从分辨"正常说完"与"信号丢失"。
      request.log.warn(
        { model: opts.model },
        '上游流结束帧未提供 finishReason,按既有兜底 end_turn 收尾',
      )
      const stopChunk = {
        id: `chatcmpl-${randomUUID()}`,
        model: opts.model,
        choices: [
          {
            index: 0,
            delta: {},
            finish_reason: 'stop' as string | null,
          },
        ],
      }
      writeEvents(openAIStreamChunkToAnthropicEvents(stopChunk, state))
    }
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? 'client disconnected' : (e as Error).message
    streamError = msg
    if (state.messageStarted && state.contentBlockStarted) {
      // 已开始,补一个 stop 收尾
      const stopChunk = {
        id: `chatcmpl-${randomUUID()}`,
        model: opts.model,
        choices: [
          {
            index: 0,
            delta: {},
            finish_reason: 'stop' as string | null,
          },
        ],
      }
      writeEvents(openAIStreamChunkToAnthropicEvents(stopChunk, state))
    }
  } finally {
    request.raw.off('close', onClose)
    raw.end()

    if (opts.routeSession) {
      if (streamError) setMagpieSessionRouteTryFail(opts.routeSession, streamError)
      completeMagpieSessionRoute(opts.routeSession, {
        done: true,
        status: streamError ? (billableCompletionChars > 0 ? 'partial' : 'error') : 'success',
        served: streamError
          ? null
          : relayServedChannel
            ? `${relayServedChannel.providerCode}/${relayServedChannel.model}`
            : `${opts.providerCode || modelToProviderCode(opts.model)}/${opts.model}`,
      })
      if (relayTierServed) {
        setMagpieSessionRouteTryTierServed(opts.routeSession, relayTierServed)
      }
    }

    // P0-5 网关计费:流式结束后聚合 token 用量写入计费
    if (opts.apiKeyId && opts.userId) {
      // F-726(2026-11-15):优先用上游真 usage(prompt/completion),缺失字段才回退"字符 ÷ 4"估算。
      // 与非流式分支(`:633 safeInt(usage.x, chars)`)同一口径 —— 有真值用真值。旧代码无条件估算,
      // 中文(≈1 字符/token 而非 4)与 tool_use JSON 输出系统性少计 3~6 倍,且与非流式口径分裂。
      // 估算兜底沿用 F-89 的计费基线:错误文案不计(billableCompletionChars)。
      const estimatePromptTokens = Math.ceil(opts.promptText.length / 4)
      const estimateCompletionTokens = Math.ceil(billableCompletionChars / 4)
      const realPrompt = upstreamUsage.prompt_tokens
      const realCompletion = upstreamUsage.completion_tokens
      const promptTokens =
        typeof realPrompt === 'number' && Number.isFinite(realPrompt) && realPrompt >= 0
          ? Math.floor(realPrompt)
          : estimatePromptTokens
      const completionTokens =
        typeof realCompletion === 'number' && Number.isFinite(realCompletion) && realCompletion >= 0
          ? Math.floor(realCompletion)
          : estimateCompletionTokens
      const totalTokens = promptTokens + completionTokens
      // F-726①(2026-11-16):prompt cache token 透传给计费(OpenAI cached_tokens / Anthropic cache_creation)
      const cacheReadTokens =
        typeof upstreamUsage.prompt_tokens_details?.cached_tokens === 'number'
          ? upstreamUsage.prompt_tokens_details.cached_tokens
          : 0
      const cacheCreationTokens =
        typeof upstreamUsage.cache_creation_input_tokens === 'number'
          ? upstreamUsage.cache_creation_input_tokens
          : 0
      // F-89:已产出 token 后中断记 partial(按实际结算),零产出才记 error(免单)
      const status: 'success' | 'partial' | 'error' = streamError
        ? completionTokens > 0
          ? 'partial'
          : 'error'
        : 'success'
      // 格②(2026-09-26):总耗时与 TTFT 各取一次独立样本、各自交叉校验;不可信样本落 0 并随行标真
      const latency = persistableLatency(opts.sw.stop())
      const ttft = ttftSample === null ? null : persistableLatency(ttftSample)
      void recordCall({
        apiKeyId: opts.apiKeyId,
        userId: opts.userId,
        model: opts.model,
        prompt: opts.promptText,
        response: responseText,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs: latency.latencyMs,
        status,
        errorMessage: streamError,
        metadata: {
          stream: true,
          protocol: 'anthropic-messages',
          ...(opts.magpieUsageMeta ?? {}),
          ...(relayTierServed ? { tier_served: relayTierServed } : {}),
          ...(typeof upstreamHttpStatus === 'number'
            ? { upstream_status: upstreamHttpStatus }
            : {}),
          ...(status === 'success' &&
          typeof upstreamUsage.prompt_tokens !== 'number' &&
          typeof upstreamUsage.completion_tokens !== 'number'
            ? { usage_unknown: true }
            : {}),
          latencyTrusted: latency.latencyTrusted,
          ...(ttft ? { ttftTrusted: ttft.latencyTrusted } : {}),
          ...(status === 'partial' ? { partialDelivery: true } : {}),
          ...(channelAttempts.length > 0 ? { otel_attempts: channelAttempts } : {}),
          ...privacyMaskMeta(opts.privacySession),
        },
        mode: opts.mode,
        providerCode: relayServedChannel?.providerCode ?? opts.providerCode,
        clientIp: opts.clientIp,
        httpStatus: upstreamHttpStatus ?? undefined,
        ttftMs: ttft ? ttft.latencyMs : undefined,
        // F-726①(2026-11-16):prompt cache token 透传给计费
        cacheReadTokens,
        cacheCreationTokens,
      }).catch(() => {})
    }
  }
}

// =============================================================================
// 路由插件
// =============================================================================

const v1MessagesRoutes: FastifyPluginAsync = async (server) => {
  server.post(
    '/messages',
    {
      schema: {
        description: 'Anthropic Messages 原生格式端点(Claude SDK 兼容,支持 stream)',
        tags: ['Messages'],
        body: {
          type: 'object',
          properties: {
            model: { type: 'string' },
            messages: { type: 'array' },
            // system 字段可为 string 或 array,JSON Schema 联合类型会触发 ajv strictTypes,
            // 故 body schema 不声明 system(由 handler 内 Zod schema 校验)
            max_tokens: { type: 'number' },
            tools: { type: 'array' },
            tool_choice: { type: 'object' },
            stream: { type: 'boolean' },
            temperature: { type: 'number' },
            top_p: { type: 'number' },
            stop_sequences: { type: 'array' },
            metadata: { type: 'object' },
          },
          required: ['model', 'messages', 'max_tokens'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              type: { type: 'string' },
              role: { type: 'string' },
              model: { type: 'string' },
              content: { type: 'array' },
              stop_reason: { type: 'string' },
              stop_sequence: { type: ['string', 'null'] },
              usage: {
                type: 'object',
                properties: {
                  input_tokens: { type: 'number' },
                  output_tokens: { type: 'number' },
                },
              },
            },
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
          402: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('chat:write'), requireApiKeyQuota()],
    },
    async (request, reply) => {
      const parsed = anthropicMessagesSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = parsed.data as AnthropicMessagesRequest
      const magpieUsageMeta = deriveGatewayUsageMetadata(request.body, {
        stream: body.stream === true,
      })

      // P0-5 网关计费:调用前检查 API Key 余额
      const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey
      if (apiKey?.name) magpieUsageMeta.gateway_key_name = apiKey.name
      const routeSession = routeSessionOf(request.headers)
      const routeCallerId = apiKey?.id
      if (routeSession) {
        touchMagpieSessionRoute(routeSession, {
          ...(routeCallerId ? { callerId: routeCallerId } : {}),
          asked: body.model,
          group: null,
          rule: null,
          model: null,
          effort: null,
          tries: [],
          done: false,
          status: 'routing',
          served: null,
        })
      }
      // 格②(2026-09-26):原 `const startTime = Date.now()` 是墙钟 epoch,换成单调钟表
      const sw = startStopwatch()
      const promptText = body.messages
        .map((m) => {
          if (typeof m.content === 'string') return `${m.role}: ${m.content}`
          return `${m.role}: ${m.content
            .map((b) =>
              b.type === 'text'
                ? b.text
                : b.type === 'tool_use'
                  ? `[tool_use:${b.name}]`
                  : '[tool_result]',
            )
            .join(' ')}`
        })
        .join('\n')

      if (apiKey) {
        const estimatedTokens = Math.ceil(promptText.length / 4)
        const quotaCheck = await checkQuota(apiKey.id, estimatedTokens)
        if (!quotaCheck.allowed) {
          const reasonMap: Record<string, string> = {
            no_balance_token: 'Token 余额不足,请充值或联系管理员',
            no_balance_cost: '成本余额不足,请充值或联系管理员',
            key_not_found: 'API Key 不存在',
            key_revoked: 'API Key 已被吊销',
          }
          const statusCode = quotaCheck.reason === 'key_not_found' ? 401 : 402
          completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
          return reply
            .status(statusCode)
            .send(error(statusCode, reasonMap[quotaCheck.reason ?? ''] ?? '额度不足'))
        }
      }

      // BYOK 自带密钥模式(平台零手续费):若用户对该 model 有私有 ai_model_config,走 BYOK 计费分支
      let mode: 'relay' | 'byok' = 'relay'
      if (apiKey?.userId) {
        try {
          if (await isByokCall(apiKey.userId, body.model)) mode = 'byok'
        } catch {
          // isByokCall 失败默认走 relay,不影响主链路
        }
      }

      // Anthropic → OpenAI 转换
      const openaiReq = anthropicRequestToOpenAI(body)
      // fast mode(2026-12-21,对标 Magpie):Claude 原生 speed:"fast" 或请求头 X-IHUI-Fast-Mode;
      // 出站 OpenAI 兼容体带 service_tier,原生 Anthropic(Pi)体带 speed。
      const rawRequest = (request.body ?? {}) as Record<string, unknown>
      const fastModePlan = resolveFastModePlan({
        requestedServiceTier:
          typeof rawRequest['service_tier'] === 'string' ? rawRequest['service_tier'] : undefined,
        requestedSpeed: typeof rawRequest['speed'] === 'string' ? rawRequest['speed'] : undefined,
        headerValue: request.headers['x-ihui-fast-mode'],
        envValue: process.env['RELAY_FAST_MODE'],
        model: body.model,
      })
      if (fastModePlan.serviceTier !== undefined && !magpieUsageMeta.tier_sent) {
        magpieUsageMeta.tier_sent = fastModePlan.serviceTier
      }
      // 第 257 批(对标 Magpie /v1/magpie/route tries):Messages 走 ai-service/pi 直转,
      // 不经过 forwardToChannel,需在入口自行登记这一跳的 provider/model/wire 与发送档位。
      if (routeSession) {
        touchMagpieSessionRoute(routeSession, {
          model: body.model,
          tries: messagesRouteTries(body.model, fastModePlan.serviceTier),
        })
      }
      // 用量›上下文拆解(2026-12-21,对标 Magpie):Anthropic 原生形态同样采集(仅内存最近 10 条)。
      const anthropicCaller = callerFromHeaders(request.headers)
      recordContextRequest({
        model: body.model,
        agent: anthropicCaller?.agent,
        endpoint: 'anthropic-messages',
        messages: body.messages as unknown as Array<Record<string, unknown>>,
        system: body.system,
        tools: body.tools,
        userId: apiKey?.userId,
      })
      // 隐私脱敏占位符(2026-12-20,对标 Magpie privacy mask):开关打开后出站消息先替占位符,
      // 响应回来还原;原文仅在本次请求内存。脱敏抛错 fail-closed 返回 503。
      let privacySession: PrivacyMaskSession | null = null
      let outboundMessages: OpenAIChatRequest['messages'] = openaiReq.messages
      if (isPrivacyMaskEnabled()) {
        try {
          const session = createPrivacyMaskSession()
          const masked = await session.maskMessagesAsync(
            openaiReq.messages as unknown as Array<Record<string, unknown>>,
          )
          if (session.blocked) {
            completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
            return reply
              .status(503)
              .send(
                error(
                  503,
                  `请求包含禁止外发的敏感信息（${session.blockedLabels().join('、')}），已按隐私脱敏策略拦截`,
                ),
              )
          }
          if (session.active) {
            privacySession = session
            outboundMessages = masked as unknown as OpenAIChatRequest['messages']
          }
        } catch {
          completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
          return reply.status(503).send(error(503, '隐私脱敏处理失败，请稍后重试'))
        }
      }
      const privacyAudit = privacyMaskSummary(privacySession)
      const openaiBody: Record<string, unknown> = {
        messages: outboundMessages,
        model: openaiReq.model,
      }
      // 2026-12-05(对外中继):客户经网关接走的请求一律裸调用 ——
      // 让 ai-service 跳过产品级注入(工作区记忆/知识卡片/记忆子图/交付物规则),
      // 否则平台内部提示与系统账号历史记忆会拼进客户请求,表现为答非所问。
      openaiBody.external_relay = true
      if (fastModePlan.serviceTier !== undefined) openaiBody.service_tier = fastModePlan.serviceTier
      if (fastModePlan.anthropicSpeed) openaiBody.speed = fastModePlan.anthropicSpeed
      if (openaiReq.max_tokens !== undefined) openaiBody.max_tokens = openaiReq.max_tokens
      if (openaiReq.temperature !== undefined) openaiBody.temperature = openaiReq.temperature
      if (openaiReq.top_p !== undefined) openaiBody.top_p = openaiReq.top_p
      if (openaiReq.stop) openaiBody.stop = openaiReq.stop
      if (openaiReq.tools) openaiBody.tools = openaiReq.tools
      if (openaiReq.tool_choice) openaiBody.tool_choice = openaiReq.tool_choice
      if (apiKey?.userId) {
        openaiBody.metadata = {
          userId: apiKey.userId,
          ...(mode === 'byok' ? { byokMode: true } : {}),
        }
      }

      // P0-20b 参数覆盖系统转发层集成(2026-08-01):转发前应用 applyParamOps
      // 流式 + 非流式共用修改后的 openaiBody
      const paramOpsResult = await applyParamOpsToBody(openaiBody, {
        model: body.model,
        original_model: body.model,
      })
      const modifiedOpenaiBody = paramOpsResult.body

      // 流式
      if (body.stream) {
        return streamAnthropicMessages(request, reply, {
          openaiBody: modifiedOpenaiBody,
          model: body.model,
          apiKeyId: apiKey?.id,
          userId: apiKey?.userId,
          promptText,
          sw,
          mode,
          providerCode: modelToProviderCode(body.model),
          clientIp: request.ip,
          privacySession: privacySession ?? undefined,
          magpieUsageMeta,
          routeSession,
          routeCallerId,
          ...(body.model.startsWith('pi/')
            ? {
                piForward: toPiForwardRequest(
                  modifiedOpenaiBody,
                  body.model,
                  true,
                  apiKey?.userId,
                  callerFromHeaders(request.headers),
                ),
              }
            : {}),
        })
      }

      // 非流式:pi 插件 Provider 直转；其余先走渠道路由，失败回落 ai-service /api/llm/complete
      const channelAttempts: RelayForwardAttempt[] = []
      let channelProviderCode: string | null = null
      try {
        let resp: Response | null = null
        if (body.model.startsWith('pi/')) {
          const piResult = await forwardToPiProvider(
            toPiForwardRequest(
              modifiedOpenaiBody,
              body.model,
              false,
              apiKey?.userId,
              callerFromHeaders(request.headers),
            ),
          )
          if (!piResult || !piResult.ok) {
            const reason =
              piResult && !piResult.ok ? piResult.reason : `pi 转发器未接受模型 ${body.model}`
            setMagpieSessionRouteTryFail(routeSession, reason)
            completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
            return reply.status(502).send(error(502, reason))
          }
          const raw = (await piResult.response.json()) as {
            model?: string
            usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
            choices?: Array<{
              finish_reason?: string | null
              message?: {
                content?: string
                tool_calls?: Array<{
                  id?: string
                  type?: string
                  function?: { name?: string; arguments?: string }
                }>
              }
            }>
          }
          const choice = raw.choices?.[0]
          const message = choice?.message
          resp = new Response(
            JSON.stringify({
              content: typeof message?.content === 'string' ? message.content : '',
              model: raw.model ?? body.model,
              usage: raw.usage,
              tool_calls: message?.tool_calls,
              finish_reason: choice?.finish_reason,
              error: false,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        } else if (mode !== 'byok') {
          // 2026-12-23（第 342 批，对标 Magpie handed_on）：非流式先走渠道路由（支持账号池多候选），
          // 失败自动回落 ai-service；渠道尝试历史写入 otel_attempts，由计费层拆 handed_on 独立行。
          try {
            const caller = callerFromHeaders(request.headers)
            const consent = paidConsentHeaderOf(request)
            const fwd = await forwardToChannel({
              model: body.model,
              messages:
                (modifiedOpenaiBody.messages as
                  Array<{ role: string; content?: unknown; [key: string]: unknown }> | undefined) ??
                [],
              stream: false,
              bodyOverride: channelRelayBody(modifiedOpenaiBody, body.model, false),
              userId: apiKey?.userId,
              affinityKey: apiKey?.id,
              ...(consent ? { paidConsentToken: consent } : {}),
              ...(caller ? { caller } : {}),
              ...(routeSession ? { routeSession, routeCallerId: routeCallerId } : {}),
              ...(fastModePlan.serviceTier !== undefined
                ? { serviceTier: fastModePlan.serviceTier }
                : {}),
            })
            if (fwd) channelAttempts.push(...(fwd.attempts ?? []))
            if (
              fwd &&
              fwd.ok &&
              !(fwd.response.headers.get('content-type') ?? '').includes('text/event-stream')
            ) {
              resp = fwd.response
              channelProviderCode = fwd.channel.providerCode
            } else if (fwd && fwd.ok) {
              // 个别渠道对 stream:false 仍回 SSE，直接交 json() 会误判失败；放弃该响应并回落 ai-service。
              await fwd.response.body?.cancel().catch(() => {})
            }
          } catch {
            /* 渠道转发异常时回落 ai-service，保持原有可用性 */
          }
        }
        if (!resp) {
          resp = await aiServiceSystemFetch('/api/llm/complete', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...((
                Array.isArray(request.headers['x-ihui-paid-consent'])
                  ? request.headers['x-ihui-paid-consent'][0]
                  : request.headers['x-ihui-paid-consent']
              )
                ? {
                    'x-ihui-paid-consent': (Array.isArray(request.headers['x-ihui-paid-consent'])
                      ? request.headers['x-ihui-paid-consent'][0]
                      : request.headers['x-ihui-paid-consent']) as string,
                  }
                : {}),
            },
            body: JSON.stringify(modifiedOpenaiBody),
          })
        }

        if (!resp.ok) {
          const errText = await resp.text().catch(() => '')
          let paidDenied: { providerCode?: string; modelId?: string; message?: string } | null =
            null
          if (resp.status === 403) {
            try {
              const parsed = JSON.parse(errText) as Record<string, unknown>
              if (parsed?.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
                paidDenied = {
                  providerCode:
                    typeof parsed.providerCode === 'string' ? parsed.providerCode : undefined,
                  modelId: typeof parsed.modelId === 'string' ? parsed.modelId : undefined,
                  message: typeof parsed.message === 'string' ? parsed.message : undefined,
                }
              }
            } catch {
              /* 非 JSON 错误体按原逻辑处理 */
            }
          }
          setMagpieSessionRouteTryFail(
            routeSession,
            paidDenied ? 'PAID_CHANNEL_NOT_AUTHORIZED' : `http ${resp.status}`,
          )
          completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
          if (apiKey) {
            const latency = persistableLatency(sw.stop())
            void recordCall({
              apiKeyId: apiKey.id,
              userId: apiKey.userId,
              model: body.model,
              prompt: promptText,
              response: null,
              promptTokens: 0,
              completionTokens: 0,
              totalTokens: 0,
              latencyMs: latency.latencyMs,
              status: 'error',
              errorMessage: paidDenied
                ? 'PAID_CHANNEL_NOT_AUTHORIZED'
                : `AI service unavailable (${resp.status})`,
              metadata: {
                protocol: 'anthropic-messages',
                ...magpieUsageMeta,
                latencyTrusted: latency.latencyTrusted,
                ...(channelAttempts.length > 0 ? { otel_attempts: channelAttempts } : {}),
                ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
              },
              mode,
              providerCode:
                paidDenied?.providerCode ?? channelProviderCode ?? modelToProviderCode(body.model),
              clientIp: request.ip,
              httpStatus: resp.status,
            }).catch(() => {})
          }
          if (paidDenied) {
            return reply
              .status(403 as 502)
              .send(
                paidChannelDeniedResponse(
                  paidDenied.providerCode ?? modelToProviderCode(body.model),
                  paidDenied.modelId ?? body.model,
                  paidDenied.message,
                ),
              )
          }
          return reply.status(503).send(error(503, `AI service unavailable (${resp.status})`))
        }

        const data = (await resp.json()) as {
          content?: string
          model?: string
          usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
          error?: boolean
          error_message?: string
          /** 上游网关非流式返回的 OpenAI function calling 工具调用(F-293) */
          tool_calls?: Array<{
            id?: string
            type?: string
            function?: { name?: string; arguments?: string }
          }>
          /** 上游若给出结束原因(ai-service 摊平形状 / OpenAI 形状两形都收),必须如实带走 */
          finish_reason?: string | null
          choices?: Array<{
            finish_reason?: string | null
            message?: {
              content?: string | null
              tool_calls?: Array<{
                id?: string
                type?: string
                function?: { name?: string; arguments?: string }
              }>
            }
          }>
          service_tier?: unknown
          serviceTier?: unknown
        }
        // 渠道路由返回 OpenAI 形状（choices[0].message），ai-service 返回摊平形状；
        // 统一归一成后续计费/转换消费的摊平字段，零重复响应转换。
        const firstChoice = Array.isArray(data.choices) ? data.choices[0] : undefined
        if (firstChoice?.message) {
          const msg = firstChoice.message
          data.content = typeof msg.content === 'string' ? msg.content : (data.content ?? '')
          if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
            data.tool_calls = msg.tool_calls
          }
          data.finish_reason = data.finish_reason ?? firstChoice.finish_reason
          data.model = data.model ?? body.model
        }

        if (data.error) {
          setMagpieSessionRouteTryFail(routeSession, data.error_message ?? 'AI service error')
          completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
          if (apiKey) {
            const latency = persistableLatency(sw.stop())
            void recordCall({
              apiKeyId: apiKey.id,
              userId: apiKey.userId,
              model: body.model,
              prompt: promptText,
              response: null,
              promptTokens: 0,
              completionTokens: 0,
              totalTokens: 0,
              latencyMs: latency.latencyMs,
              status: 'error',
              errorMessage: data.error_message ?? 'AI service error',
              metadata: {
                protocol: 'anthropic-messages',
                ...magpieUsageMeta,
                latencyTrusted: latency.latencyTrusted,
                ...(channelAttempts.length > 0 ? { otel_attempts: channelAttempts } : {}),
                ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
              },
              mode,
              providerCode: channelProviderCode ?? modelToProviderCode(body.model),
              clientIp: request.ip,
              httpStatus: resp.status,
            }).catch(() => {})
          }
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }

        const nonStreamTierServed = normalizeServedServiceTier(
          data.service_tier ?? data.serviceTier,
        )
        // 隐私脱敏还原(2026-12-20):占位符还原成原文后再构造对客响应
        if (privacySession) {
          if (typeof data.content === 'string')
            data.content = privacySession.unmaskText(data.content)
          if (Array.isArray(data.tool_calls)) {
            for (const tc of data.tool_calls) {
              if (tc?.function && typeof tc.function.arguments === 'string') {
                tc.function.arguments = privacySession.unmaskText(tc.function.arguments)
              }
            }
          }
        }

        // 估算 token(与 v1-public 一致:ai-service 偶发脱敏 usage 为 '***')
        const safeInt = (v: unknown, fallbackChars: number): number => {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.floor(v)
          if (typeof v === 'string') {
            const n = Number(v)
            if (Number.isFinite(n) && n >= 0) return Math.floor(n)
            return Math.max(1, Math.ceil(fallbackChars / 4))
          }
          return Math.max(1, Math.ceil(fallbackChars / 4))
        }
        const promptTokens = safeInt(data.usage?.prompt_tokens, promptText.length)
        const completionTokens = safeInt(data.usage?.completion_tokens, (data.content ?? '').length)
        const totalTokens = promptTokens + completionTokens

        // 构造 OpenAI 风格响应 → 转 Anthropic
        const openaiResp: OpenAIChatResponse = {
          id: `chatcmpl-${randomUUID()}`,
          model: data.model ?? body.model,
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: data.content ?? '',
                // F-293(2026-11-15):非流式上游返回的 tool_calls 此前整块丢弃 —— 只拼
                // `{role,content}`,于是 finish_reason:'tool_calls' 会被映射成
                // stop_reason:'tool_use' 却无任何 tool_use block(协议非法),Claude SDK /
                // Cursor / Codex 一旦用工具就得到空回复。这里把上游网关的 OpenAI function
                // calling 形状(id/type/function{name,arguments})原样接进 message,
                // 由 openAIResponseToAnthropic 转成 tool_use block(已支持,见 adapter)。
                ...(Array.isArray(data.tool_calls) && data.tool_calls.length > 0
                  ? {
                      tool_calls: data.tool_calls
                        .filter(
                          (tc): tc is NonNullable<typeof tc> & { function: { name: string } } =>
                            !!tc &&
                            typeof tc === 'object' &&
                            !!tc.function &&
                            typeof tc.function.name === 'string',
                        )
                        .map((tc) => ({
                          id: typeof tc.id === 'string' && tc.id ? tc.id : `call_${randomUUID()}`,
                          type: 'function' as const,
                          function: {
                            name: tc.function.name,
                            arguments:
                              typeof tc.function.arguments === 'string'
                                ? tc.function.arguments
                                : '',
                          },
                        })),
                    }
                  : {}),
              },
              // 结束原因**如实化**(2026-09-28 立):这里原先无条件写 `'stop'`,于是上游给的
              // `finish_reason: 'length'`(输出达 max_tokens 被截断)会被洗成 `stop`,经
              // openAIResponseToAnthropic 的映射变成对外 `stop_reason: 'end_turn'` —— 客户端
              // 再也看不出这条回复是被切断的,既不会续写也不会重试。'stop' 只该是
              // "上游真没发"时的兜底(与本文件 :255 流式那条注释同一正当语义),不是结论。
              // 参照写法:apps/api/src/routes/v1-gemini.ts 读 choices[0].finish_reason。
              // F-293:有 tool_calls 但上游没发 finish_reason 时补 'tool_calls',
              // 让 stop_reason 正确落到 'tool_use'(客户端才知道要回灌 tool_result)。
              finish_reason:
                upstreamFinishReason(data) ??
                (Array.isArray(data.tool_calls) && data.tool_calls.length > 0
                  ? 'tool_calls'
                  : 'stop'),
            },
          ],
          usage: {
            prompt_tokens: promptTokens,
            completion_tokens: completionTokens,
            total_tokens: totalTokens,
          },
        }
        const anthropicResp = openAIResponseToAnthropic(openaiResp, body.model)

        completeMagpieSessionRoute(routeSession, {
          done: true,
          status: 'success',
          served: `${channelProviderCode ?? modelToProviderCode(body.model)}/${body.model}`,
        })
        if (nonStreamTierServed) {
          setMagpieSessionRouteTryTierServed(routeSession, nonStreamTierServed)
        }

        // P0-5 网关计费:调用成功,记录流水 + 扣减余额
        if (apiKey) {
          const latency = persistableLatency(sw.stop())
          recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model: body.model,
            prompt: promptText,
            response: data.content ?? '',
            promptTokens,
            completionTokens,
            totalTokens,
            latencyMs: latency.latencyMs,
            status: 'success',
            metadata: {
              protocol: 'anthropic-messages',
              ...magpieUsageMeta,
              ...(nonStreamTierServed ? { tier_served: nonStreamTierServed } : {}),
              upstream_status: resp.status,
              ...(typeof data.usage?.prompt_tokens !== 'number' &&
              typeof data.usage?.completion_tokens !== 'number'
                ? { usage_unknown: true }
                : {}),
              latencyTrusted: latency.latencyTrusted,
              ...(channelAttempts.length > 0 ? { otel_attempts: channelAttempts } : {}),
              ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
            },
            mode,
            providerCode: channelProviderCode ?? modelToProviderCode(body.model),
            clientIp: request.ip,
            httpStatus: resp.status,
          }).catch((e) => {
            console.error('[v1/messages] recordCall FAIL', e?.message || e)
          })
        }

        return reply.send(anthropicResp)
      } catch (e) {
        setMagpieSessionRouteTryFail(routeSession, (e as Error).message || 'AI service unavailable')
        completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
        if (apiKey) {
          const latency = persistableLatency(sw.stop())
          void recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model: body.model,
            prompt: promptText,
            response: null,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            latencyMs: latency.latencyMs,
            status: 'error',
            errorMessage: (e as Error).message || 'AI service unavailable',
            metadata: {
              protocol: 'anthropic-messages',
              ...magpieUsageMeta,
              latencyTrusted: latency.latencyTrusted,
              ...(channelAttempts.length > 0 ? { otel_attempts: channelAttempts } : {}),
              ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
            },
            mode,
            providerCode: channelProviderCode ?? modelToProviderCode(body.model),
            clientIp: request.ip,
          }).catch(() => {})
        }
        return reply.status(503).send(error(503, (e as Error).message || 'AI service unavailable'))
      }
    },
  )

  const countTokensSchema = z.object({
    model: z.string().min(1),
    messages: z.array(z.unknown()),
    system: z.unknown().optional(),
    tools: z.array(z.unknown()).optional(),
    thinking: z.unknown().optional(),
    tool_choice: z.unknown().optional(),
  })

  // Anthropic token counting(2026-12-22,第 254 批,对标 Magpie /v1/messages/count_tokens):
  // 本地按全站唯一 estimateTextTokens 口径估算输入 token,不调用上游、不扣费。
  server.post(
    '/messages/count_tokens',
    {
      schema: {
        description: 'Anthropic Messages token 计数端点(本地估算,不调用上游)',
        tags: ['Messages'],
        body: {
          type: 'object',
          properties: {
            model: { type: 'string' },
            messages: { type: 'array' },
            tools: { type: 'array' },
          },
          required: ['model', 'messages'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              input_tokens: { type: 'number' },
            },
            required: ['input_tokens'],
          },
          400: errorResponseSchema,
          401: errorResponseSchema,
        },
      },
      preHandler: [requireApiKeyAuth, requireCapability('chat:write')],
    },
    async (request, reply) => {
      const parsed = countTokensSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      return reply.send({ input_tokens: countAnthropicInputTokens(parsed.data) })
    },
  )
}

export default v1MessagesRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
