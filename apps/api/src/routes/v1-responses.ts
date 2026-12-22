// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * POST /v1/responses — OpenAI Responses API 兼容端点(2026-07-31 立)。
 *
 * OpenAI 2025 推出的 Responses API,供 Cursor / Codex 等新型客户端直接接入。
 * 内部走 ai-service /api/llm/complete[/stream],与 /v1/chat/completions 共享上游与计费逻辑。
 *
 * 转换流程:
 * 1. preHandler:requireApiKeyAuth(Bearer token + developer_api_keys 表)
 * 2. Zod 校验 Responses API 请求体
 * 3. checkQuota 预检余额(不足 → 402 + code 4029)
 * 4. responsesInputToMessages 转换为 OpenAI Chat 格式(供 ai-service 调用)
 * 5. 调 ai-service 上游(/api/llm/complete 或 /api/llm/complete/stream)
 * 6. recordCall 计费(透传 model/promptTokens/completionTokens)
 * 7. stream:true → SSE 事件流(response.created / response.output_text.delta / response.completed)
 *    stream:false → OpenAI Responses API 响应体
 *
 * 设计参考:
 * - v1-rerank-moderations.ts(鉴权 + 计费集成模式)
 * - v1-public.ts(上游调用 + 流式 SSE 输出模式)
 * - v1-messages.ts(协议适配 + recordCall 透传审计字段)
 *
 * 待主 agent 在 routes/index.ts 注册:
 *   import v1Responses from './v1-responses.js'
 *   server.register(v1Responses, { prefix: '/v1' })
 *
 * 响应格式:OpenAI Responses API 兼容(不套 { code, message, data } 壳,与 v1-public.ts 一致)。
 * 错误格式:{ code, message } + HTTP 状态码(400/401/402/502)。
 */
import { coerceUsageTokenCount as safeInt } from '../utils/token-estimate.js'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireApiKeyAuth, requireApiKeyQuota } from '../plugins/api-key-auth.js'
import { requireCapabilityRules } from '../utils/capability-guard.js'
import {
  checkQuota,
  recordCall,
  modelToProviderCode,
  isByokCall,
} from '../services/relay-billing-service.js'
// P0-20b 参数覆盖系统转发层集成(2026-08-01 立):转发前应用 applyParamOps
import { applyParamOpsToBody } from '../services/relay-param-ops-config.js'
import { deriveGatewayUsageMetadata } from '../services/relay-magpie-usage.js'
import { callerFromHeaders, routeSessionOf } from '../utils/relay-caller-context.js'
import {
  completeMagpieSessionRoute,
  setMagpieSessionRouteTryTierServed,
  touchMagpieSessionRoute,
} from '../services/relay-magpie-route-state.js'
import { normalizeServedServiceTier, resolveFastModePlan } from '../services/relay-fast-mode.js'
// 2026-12-07(Codex 0.174 接入修复):Codex 只认 wire_api=responses,而此前本路由此路
// 直连 ai-service —— 号池里的模型在 ai-service 侧全部 422,表现为「Codex 里选中就 502」。
// 渠道路由与 /v1/chat/completions 同源,拿非流式 JSON 再按 Responses SSE 分帧回放。
import { forwardToChannel, type RelayForwardAttempt } from '../services/relay-upstream-forwarder.js'
import { paidChannelDeniedResponse } from '../services/ai-paid-channel-policy.js'
import {
  downgradeCustomTools,
  restoreCustomToolCalls,
  type CustomToolCallOutput,
} from '../services/apply-patch-bridge.js'

function paidConsentHeaderOf(
  headers: Record<string, string | string[] | undefined>,
): string | undefined {
  const raw = headers['x-ihui-paid-consent']
  return Array.isArray(raw) ? raw[0] : raw
}
import { error } from '../utils/response.js'
// /v1 网关专用:ai-service 调用注入系统 access token(2026-09-13 修 jwt_auth 401)
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
// 格②(2026-09-26):耗时一律走单调钟出口,落库形态经唯一适配器投影
import { startStopwatch, type ElapsedSample, type Stopwatch } from '../utils/elapsed-ms.js'
import { persistableLatency } from '../utils/latency-persistence.js'
// 隐私脱敏占位符(2026-12-20,对标 Magpie privacy mask)
import {
  createPrivacyMaskSession,
  isPrivacyMaskEnabled,
  privacyMaskSummary,
  privacyMaskMeta,
  type PrivacyMaskSession,
} from '../services/relay-privacy-mask.js'
// 插件 JS 中间件 onResponse(2026-12-20,对标 Magpie 网关中间件)
import {
  isRelayPluginMiddlewareEnabled,
  runResponseMiddleware,
} from '../services/relay-plugin-middleware.js'

/**
 * 插件 onResponse:总开关打开时把非流式上游回包 JSON 交给本地插件链改写。
 * 改写结果不是对象或插件抛错时保留原回包;失败插件只告警,不影响主流程。
 */
async function applyResponsePlugins<T>(json: T, model: string, userId?: string): Promise<T> {
  if (!isRelayPluginMiddlewareEnabled()) return json
  try {
    const mw = await runResponseMiddleware({
      json: json as unknown,
      model,
      endpoint: 'responses',
      userId,
    })
    if (mw.errors.length > 0) {
      console.warn('[v1/responses] 插件 onResponse 部分失败，已跳过失败插件', mw.errors)
    }
    if (mw.value.json && typeof mw.value.json === 'object' && !Array.isArray(mw.value.json)) {
      return mw.value.json as T
    }
  } catch (e) {
    console.warn('[v1/responses] 插件 onResponse 中间件异常，已跳过', (e as Error)?.message ?? e)
  }
  return json
}

/** 鉴权后注入 request 的 API Key 上下文(与 v1-public.ts ApiKeyContext 结构一致) */
interface ApiKeyContext {
  id: string
  userId: string
  name?: string
  key: string
  permissions: string[]
  rateLimit: number
}

const errorResponseSchema = {
  type: 'object' as const,
  properties: {
    code: { type: 'number' as const },
    message: { type: 'string' as const },
  },
}

// =============================================================================
// 类型定义(OpenAI Responses API 兼容类型,inline 定义避免污染 @ihui/types)
// =============================================================================

/** Responses API input item - 简单文本或消息对象(passthrough 保留 image 等扩展字段) */
type ResponsesInputItem =
  | string
  | {
      type?: string
      role?: 'user' | 'assistant' | 'system' | 'developer'
      // 2026-12-08:Codex 回传的 reasoning 历史项 content 为 null,类型与 schema 同步放宽
      content?: string | Array<{ type: string; text?: string }> | null
      [key: string]: unknown
    }

/** Responses API 输出 message 项 */
interface ResponsesOutputMessage {
  type: 'message'
  id: string
  status: 'completed'
  role: 'assistant'
  content: Array<{ type: 'output_text'; text: string; annotations: unknown[] }>
}

/**
 * F-293(2026-11-15):Responses API 的 function_call 输出项。
 * OpenAI Responses 协议里,模型决定调工具时不是产 message,而是产一枚 function_call 项
 * (name/arguments/call_id)。旧路由只产 output_text ⇒ 上游网关返回的 tool_calls 整块丢弃,
 * 工具调用型请求退化为纯文本端点。这里补回该输出项形状。
 */
interface ResponsesOutputFunctionCall {
  type: 'function_call'
  id: string
  status: 'completed'
  call_id: string
  name: string
  arguments: string
}

/** Responses API 完整响应 */
interface ResponsesApiResponse {
  id: string
  object: 'response'
  status: 'completed' | 'failed' | 'in_progress'
  model: string
  output: Array<ResponsesOutputMessage | ResponsesOutputFunctionCall | CustomToolCallOutput>
  usage: {
    input_tokens: number
    output_tokens: number
    total_tokens: number
  }
}

// =============================================================================
// Zod schema:Responses API 请求体
// =============================================================================

const inputItemSchema = z.union([
  z.string(),
  z.looseObject({
    type: z.string().optional(),
    role: z.enum(['user', 'assistant', 'system', 'developer']).optional(),
    content: z
      .union([
        z.string(),
        z.array(z.looseObject({ type: z.string(), text: z.string().optional() })).min(1),
      ])
      // 2026-12-08:Codex 0.174 会把上一轮的 reasoning 输出项原样塞回 input,形如
      // {type:'reasoning', id, summary:[...], content: null} —— 旧 schema 不接受 null,
      // 整条请求在 zod 层就被打回 400「Invalid input」(表现为工具执行成功、结果也回来了,
      // 第二轮却连上游都没打到)。null 在这里是"该项无正文"的合法表达,按可缺省处理。
      .nullable()
      .optional(),
  }),
])

const toolSchema = z.looseObject({ type: z.string() })

const responsesSchema = z.object({
  model: z.string().min(1),
  input: z.union([z.string(), z.array(inputItemSchema).min(1)]),
  instructions: z.string().optional(),
  max_output_tokens: z.number().int().positive().optional(),
  temperature: z.number().optional(),
  tools: z.array(toolSchema).optional(),
  stream: z.boolean().optional().default(false),
})

// =============================================================================
// 转换函数:Responses API 请求 → OpenAI Chat 请求
// =============================================================================

/**
 * 将 Responses API 的 input 转换为 OpenAI Chat 的 messages 数组。
 * - instructions(若有)作为 system 消息置顶
 * - input 为字符串 → 单条 user 消息
 * - input 为数组 → 逐项转换(role/content),developer/system/assistant 原样保留,其他归一为 user
 */
function responsesInputToMessages(
  input: string | ResponsesInputItem[],
  instructions?: string,
): Array<Record<string, unknown>> {
  const messages: Array<Record<string, unknown>> = []

  if (instructions) {
    messages.push({ role: 'system', content: instructions })
  }

  if (typeof input === 'string') {
    messages.push({ role: 'user', content: input })
    return messages
  }

  for (const item of input) {
    if (typeof item === 'string') {
      messages.push({ role: 'user', content: item })
      continue
    }
    // F-293:历史里的工具项必须转成 Chat Completions 的 assistant.tool_calls / tool 消息,
    // 旧实现把未知 type 当空 user 消息,工具回合上下文整段丢失。
    const itemType = item.type
    if (itemType === 'reasoning') {
      // 2026-12-08:Codex 会把上一轮的 reasoning 输出项原样塞回 input(形如
      // {type:'reasoning', summary:[...]},没有 content 字段)。旧实现按"未知 type → user"
      // 落成 {role:'user', content: undefined},上游 Trae 直接 400 「Invalid input」——
      // 表现为工具执行成功、结果也回给了模型,第二轮却整段失败。
      // Chat 协议没有思维链回传位,这类项直接跳过,不影响上下文。
      continue
    }
    if (itemType === 'function_call') {
      const callId = typeof item.call_id === 'string' ? item.call_id : ''
      const name = typeof item.name === 'string' ? item.name : ''
      const args = typeof item.arguments === 'string' ? item.arguments : ''
      messages.push({
        role: 'assistant',
        content: '',
        tool_calls: [{ id: callId, type: 'function', function: { name, arguments: args } }],
      })
      continue
    }
    if (itemType === 'function_call_output') {
      const callId = typeof item.call_id === 'string' ? item.call_id : ''
      const output =
        typeof item.output === 'string' ? item.output : JSON.stringify(item.output ?? '')
      messages.push({ role: 'tool', tool_call_id: callId, content: output })
      continue
    }
    const role = item.role
    const content = extractContent(item.content)
    if (role === 'system' || role === 'assistant') {
      messages.push({ role, content })
    } else {
      // user / developer / undefined → user
      messages.push({ role: 'user', content })
    }
  }

  return messages
}

/**
 * F-293:Responses 的 tools 是**扁平**形状({type:'function', name, parameters}),
 * Chat Completions 要嵌套({type:'function', function:{name, parameters}})。
 * 内置工具(web_search 等)在 Chat 面没有等价物 ⇒ 跳过该工具,不静默透传也不打断整轮。
 *
 * 2026-12-05 改判(实测 Codex CLI 0.174 接入):由"整体报错"改为"跳过该工具"。
 * 2026-12-07 再改判:web_search/file_search 等平台内置工具同样降级为跳过 ——
 * Codex CLI 每轮都带 web_search,400 会让整轮失败;Chat 面本就没有等价物,
 * 丢掉该工具只损失一次检索能力,丢掉整轮对话则是接入事故(可用性优先)。
 */
function toChatCompletionTools(tools: readonly Record<string, unknown>[]): {
  tools: Array<Record<string, unknown>>
  error: string | null
} {
  const out: Array<Record<string, unknown>> = []
  for (const t of tools) {
    const type = typeof t.type === 'string' ? t.type : ''
    if (type !== 'function') {
      // Codex 0.174 会在 tools 里携带 {type:"namespace"} 等客户端内置工具;
      // Chat Completions 没有等价物,跳过以保住对话链路(2026-12-05 改判)。
      // 2026-12-07 改判(机主实报"点开就报错"):一律跳过,不再 400。
      // 实测 Codex CLI `exec` 每一轮都默认携带 {type:"web_search"},只要这里 400,
      // 整轮对话就失败 —— 目录里 32 个模型全部不可用,而模型本身完全正常。
      // 降级语义:自定义 function 工具照常翻译;平台内置工具(web_search/file_search/
      // computer_use 等)在 Chat Completions 面本就无等价物,丢弃后模型仍可对话,
      // 只是没有联网/文件检索能力。可用性优先于"让调用方尽早发现工具缺失"。
      continue
    }
    const nested =
      t.function && typeof t.function === 'object'
        ? { type: 'function', function: t.function as Record<string, unknown> }
        : {
            type: 'function',
            function: {
              name: t.name,
              description: t.description,
              parameters: t.parameters ?? { type: 'object', properties: {} },
            },
          }
    out.push(nested)
  }
  return { tools: out, error: null }
}

/** 从 input item.content 提取纯文本(字符串原样返回,数组逐项拼接 text) */
function extractContent(
  content: string | Array<{ type: string; text?: string }> | null | undefined,
): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    // 2026-12-06 实测 Codex CLI 0.174:用户文本项类型是 `input_text`(Responses 规范),
    // 旧实现只认 output_text/text ⇒ 整段用户消息被抽成空串,模型只收到一串空的 "user:"。
    // 判据改为"项里带 text 就取",不按 type 白名单,避免下一个规范类型再被吞。
    return content.map((c) => (typeof c.text === 'string' ? c.text : '')).join('')
  }
  return ''
}

// =============================================================================
// 非流式第二档:relay 流式聚合
// =============================================================================

/**
 * 2026-12-08:把 relay 的 SSE(Chat Completions chunk 流)聚合成一次完整回包。
 *
 * 为什么需要它:非流式分支先试 relay 的 stream:false,但号池里的渠道普遍只认流式
 * (Trae 侧对 stream:false 的 body 直接 400 ⇒ 旧逻辑回落 ai-service,而 ai-service
 * 的 /api/llm/complete 对号池模型一律 422,最终表现为「非流式 responses 恒 502」)。
 * 这里直接用 stream:true 打 relay,手法与流式分支同源,再把 delta 攒成整段。
 */
async function aggregateRelayStream(upstream: Response): Promise<{
  content: string
  reasoning?: string
  serviceTier?: string
  tool_calls?: Array<{
    id?: string
    type?: string
    function?: { name?: string; arguments?: string }
  }>
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
} | null> {
  const body = upstream.body
  if (!body) return null
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let reasoning = ''
  let serviceTier = ''
  let usage:
    { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | undefined
  const toolCalls: Array<{
    index: number
    id?: string
    type?: string
    function?: { name?: string; arguments?: string }
  }> = []

  const foldDelta = (delta: Record<string, unknown> | undefined): void => {
    if (!delta) return
    if (typeof delta.content === 'string') content += delta.content
    if (typeof delta.reasoning_content === 'string') reasoning += delta.reasoning_content
    const tcs = delta.tool_calls
    if (Array.isArray(tcs)) {
      for (const raw of tcs) {
        if (!raw || typeof raw !== 'object') continue
        const tc = raw as {
          index?: number
          id?: string
          type?: string
          function?: { name?: string; arguments?: string }
        }
        const idx = typeof tc.index === 'number' ? tc.index : toolCalls.length
        let rec = toolCalls.find((t) => t.index === idx)
        if (!rec) {
          rec = { index: idx }
          toolCalls.push(rec)
        }
        if (typeof tc.id === 'string' && tc.id) rec.id = tc.id
        if (typeof tc.type === 'string' && tc.type) rec.type = tc.type
        if (tc.function) {
          rec.function = rec.function ?? {}
          if (typeof tc.function.name === 'string' && tc.function.name) {
            rec.function.name = tc.function.name
          }
          if (typeof tc.function.arguments === 'string' && tc.function.arguments) {
            rec.function.arguments = (rec.function.arguments ?? '') + tc.function.arguments
          }
        }
      }
    }
  }

  const consumeLine = (line: string): void => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) return
    const payload = trimmed.slice(5).trim()
    if (!payload || payload === '[DONE]') return
    let j: {
      choices?: Array<{ delta?: Record<string, unknown>; message?: Record<string, unknown> }>
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
      service_tier?: unknown
      serviceTier?: unknown
    }
    try {
      j = JSON.parse(payload) as typeof j
    } catch {
      return
    }
    const choice = j.choices?.[0]
    foldDelta(choice?.delta ?? choice?.message)
    if (j.usage) usage = j.usage
    const normalizedTier = normalizeServedServiceTier(j.service_tier ?? j.serviceTier)
    if (normalizedTier) serviceTier = normalizedTier
  }

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      for (;;) {
        const nl = buffer.indexOf('\n')
        if (nl < 0) break
        const line = buffer.slice(0, nl)
        buffer = buffer.slice(nl + 1)
        consumeLine(line)
      }
    }
    // 收尾:最后一行可能没有换行符
    if (buffer.trim().length > 0) consumeLine(buffer)
  } finally {
    reader.releaseLock()
  }

  return {
    content,
    reasoning: reasoning || undefined,
    serviceTier: serviceTier || undefined,
    tool_calls:
      toolCalls.length > 0
        ? toolCalls.map((t) => ({
            id: t.id,
            type: t.type,
            function: t.function
              ? { name: t.function.name, arguments: t.function.arguments }
              : undefined,
          }))
        : undefined,
    usage,
  }
}

// =============================================================================
// 流式 Responses API 输出
// =============================================================================

/**
 * 流式调用 ai-service 上游,逐行解析并转为 Responses API SSE 事件写出。
 * 模仿 v1-public.ts 的 streamChatCompletion,但输出 Responses API SSE 格式:
 *   event: response.created
 *   data: { type: 'response.created', response: { id, object: 'response', status: 'in_progress', ... } }
 *
 *   event: response.output_text.delta
 *   data: { type: 'response.output_text.delta', output_index: 0, content_index: 0, delta: '...' }
 *
 *   event: response.completed
 *   data: { type: 'response.completed', response: { id, object: 'response', status: 'completed', output: [...] } }
 */
async function streamResponses(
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
    providerCode?: string
    clientIp?: string
    /**
     * F-292:计费口径。BYOK(用户对该 model 配了私有 ai_model_config)时只收平台费,
     * 不能按网关原价×倍率再扣一次。缺省 relay 保持旧行为。
     */
    mode?: 'relay' | 'byok'
    /** 隐私脱敏会话(2026-12-20):开启时响应占位符在此还原 */
    privacySession?: PrivacyMaskSession
    /** Magpie 用量行附加字段(请求侧 asked_effort / request_type),写入调用日志 metadata */
    magpieUsageMeta?: Record<string, unknown>
    /** Magpie 会话路由状态:session 标识与受限调用者 key */
    routeSession?: string
    routeCallerId?: string
    /** fast mode 实际发出的服务档位（供转发层记录 route tries tier 与上游 service_tier） */
    serviceTier?: string
  },
): Promise<void> {
  reply.hijack()
  const raw = reply.raw
  raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  const responseId = `resp-${randomUUID()}`
  /** 累计响应文本用于估算 token(流式无准确 usage) */
  let responseText = ''
  // 2026-12-05 Codex 0.174 接入修复:Responses 流式必须在首个 output_text.delta 前
  // 先声明 output item(message)+content part,否则 Codex 报
  // "OutputTextDelta without active item" 并丢弃全部正文。
  let textItemId: string | null = null
  let textItemAnnounced = false
  let textOutputIndex = 0
  /**
   * 2026-12-08:reasoning(思维链)也必须在首个 delta 前先声明 output item,
   * 否则 Codex 报 `ReasoningSummaryDelta without active item` 并把这段当无效帧。
   * 同时三类输出项(reasoning / function_call / message)不能再共抢 output_index=0,
   * 统一由 nextOutputIndex 递增分配 —— Codex 按 output_index 归档,撞号会错行。
   */
  let reasoningItemId: string | null = null
  let reasoningItemAnnounced = false
  let reasoningOutputIndex = 0
  let nextOutputIndex = 0
  /** F-89:只累计真实产出的文本(不含 `[error] ...` 文案),用于判 partial/error 与计费 */
  let billableCompletionChars = 0
  let streamError: string | null = null
  /**
   * F-726(2026-11-15):上游真 usage 捕获位(与 v1-messages 同口径)。收尾计费优先用真值,
   * 缺失字段再回退字符估算 —— 不再无条件 `ceil(chars/4)`。
   */
  let upstreamUsage: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
    prompt_tokens_details?: { cached_tokens?: number }
    cache_creation_input_tokens?: number
  } = {}
  /**
   * F-726③(2026-11-16):reasoning_content(思维链)累计,用于 response.completed 的 reasoning 输出项。
   * Responses API 把思维链作为独立 output item(type:'reasoning')下发。
   */
  const relayForwardAttempts: RelayForwardAttempt[] = []
  let responseReasoning = '' /**
   * F-295(2026-11-15):上游收尾帧 `finishReason`(如 `length`)。response.completed 的
   * status 据此判 `incomplete`,不再一律 `completed`。
   */
  let upstreamFinishReason: string | null = null
  /**
   * F-293:流式工具帧累积(ai-service 的 tool-call-start / tool-call-args-delta)。
   * 收尾时按它产 function_call 输出项,并在帧到达时就向客户端发 output_item.added。
   */
  const streamedToolCalls = new Map<
    number,
    {
      id: string
      name: string
      args: string
      itemId: string
      started: boolean
      done: boolean
      outputIndex?: number
    }
  >()
  /**
   * 2026-12-08:Codex 0.174 的工具（`shell` / `exec_command` 等）对 `justification`
   * 有一条隐含配伍规则 —— 只要参数里带了 justification、却没同时带 sandbox_permissions,
   * 客户端 router 直接拒执行并报 "`justification` requires an explicit `sandbox_permissions`"
   * (模型并不知道这条规则,表现为一上来就十几秒失败、一次命令都没跑)。
   * 官方报错里给了两种出路,这里取最安全的一种:剥掉 justification(不动
   * sandbox_permissions,不改变任何执行权限语义)。不限定工具名 —— 实测 Codex 实际
   * 发的是 `exec_command` 而不是 `shell`,按名字白名单会漏。
   */
  const sanitizeToolArgs = (rawArgs: string): string => {
    if (!rawArgs) return rawArgs
    try {
      const parsed = JSON.parse(rawArgs) as Record<string, unknown> | null
      if (
        parsed &&
        typeof parsed === 'object' &&
        'justification' in parsed &&
        !('sandbox_permissions' in parsed)
      ) {
        delete parsed.justification
        return JSON.stringify(parsed)
      }
    } catch {
      /* 参数不是合法 JSON 就原样返回,绝不猜 */
    }
    return rawArgs
  }
  const emitToolArgumentsDone = (rec: {
    id: string
    name: string
    args: string
    done: boolean
    itemId?: string
    outputIndex?: number
  }): void => {
    if (rec.done) return
    rec.done = true
    rec.args = sanitizeToolArgs(rec.args)
    // 2026-12-08 实测:Codex 0.174 靠 `response.function_call_arguments.delta`
    // 逐片累积工具参数,只发 `.done` 它收不到任何参数 —— 表现为"模型看见了工具、
    // 却一次都不调用"(豆包/DeepSeek/Step 三个模型全中,连 12,896 词元的轻量档也一样)。
    // 上游给我们的是整包参数,所以这里一次性把全量当一片 delta 发,再补 `.done`。
    if (rec.args) {
      writeEvent('response.function_call_arguments.delta', {
        type: 'response.function_call_arguments.delta',
        call_id: rec.id,
        name: rec.name,
        delta: rec.args,
      })
    }
    writeEvent('response.function_call_arguments.done', {
      type: 'response.function_call_arguments.done',
      call_id: rec.id,
      name: rec.name,
      arguments: rec.args || '{}',
    })
    // 2026-12-08 第二处缺口:function_call 只发过 `.added` 和参数事件,唯独没发收口帧
    // `response.output_item.done` —— Codex 靠这一帧把工具调用收进最终 output,缺了它就
    // 等于"工具调用从未发生"。正文项早就在发这一帧,工具项漏了。
    if (rec.itemId) {
      writeEvent('response.output_item.done', {
        type: 'response.output_item.done',
        output_index: rec.outputIndex ?? 0,
        item: {
          type: 'function_call',
          id: rec.itemId,
          status: 'completed',
          call_id: rec.id,
          name: rec.name,
          arguments: rec.args || '{}',
        },
      })
    }
  }
  /** 格②(2026-09-26):首 token 处再取一次样本(原为墙钟 epoch firstTokenTime) */
  const ttftSample: ElapsedSample | null = null
  let upstreamHttpStatus: number | null = null
  /** 会话路由 served 模型(仅渠道转发成功时记录)与上游声明的服务档位 */
  let relayServedModel: string | null = null
  let relayTierServed: string | null = null

  /** 发送 SSE 事件(OpenAI Responses API 流式格式:event + data 双行) */
  const writeEvent = (eventType: string, data: Record<string, unknown>): void => {
    raw.write(`event: ${eventType}\n`)
    raw.write(`data: ${JSON.stringify(data)}\n\n`)
  }

  // response.created 事件(发送首个 token 前)
  writeEvent('response.created', {
    type: 'response.created',
    response: {
      id: responseId,
      object: 'response',
      status: 'in_progress',
      model: opts.model,
      output: [],
    },
  })

  const controller = new AbortController()
  const onClose = () => controller.abort()
  request.raw.on('close', onClose)

  try {
    // ===== 2026-12-07:渠道路由优先(与 /v1/chat/completions 同源),无候选/全失败才回落 ai-service =====
    // 背景:Codex 0.174 已不支持 wire_api=chat,只认 responses;此前本函数直连 ai-service,
    // 号池里的模型在 ai-service 侧全 422 ⇒ Codex 侧表现为选中就 502「Upstream service
    // temporarily unavailable」。relay 返回 chat 形状的 JSON,这里折成下面的统一结构再分帧。
    type ChatLikePayload = {
      content?: string
      reasoning_content?: string
      finish_reason?: string
      usage?: {
        prompt_tokens?: number
        completion_tokens?: number
        total_tokens?: number
        prompt_tokens_details?: { cached_tokens?: number }
      }
      error?: boolean
      error_message?: string
      tool_calls?: Array<{
        id?: string
        type?: string
        function?: { name?: string; arguments?: string }
      }>
    }
    let data: ChatLikePayload | null = null
    let relayFailureStatus: number | null = null
    if (opts.mode !== 'byok') {
      // metadata 是给 ai-service 的协议标记(userId/protocol/strictModel),不是 OpenAI 标准字段。
      // 账号池会把它原样并进上游 body(relay-account-forwarder 的 bodyOverride 分支),
      // 实测 Trae 侧收到 metadata 直接 400 "Invalid input: expected object, received undefined"
      // ⇒ 转发腿与回落腿必须用两份 body:转发腿只带标准字段,回落腿照旧带 metadata。
      const relayBody: Record<string, unknown> = { ...opts.openaiBody }
      delete relayBody.metadata
      try {
        const fwd = await forwardToChannel({
          model: opts.model,
          messages:
            (opts.openaiBody.messages as
              Array<{ role: string; content?: unknown; [key: string]: unknown }> | undefined) ?? [],
          stream: false,
          bodyOverride: { ...relayBody, model: opts.model, stream: false },
          userId: opts.userId,
          affinityKey: opts.apiKeyId,
          ...(paidConsentHeaderOf(request.headers)
            ? { paidConsentToken: paidConsentHeaderOf(request.headers) }
            : {}),
          ...(callerFromHeaders(request.headers)
            ? { caller: callerFromHeaders(request.headers) }
            : {}),
          ...(opts.routeSession
            ? { routeSession: opts.routeSession, routeCallerId: opts.routeCallerId }
            : {}),
          ...(opts.serviceTier !== undefined ? { serviceTier: opts.serviceTier } : {}),
          signal: controller.signal,
        })
        if (fwd) relayForwardAttempts.push(...(fwd.attempts ?? []))
        if (fwd && fwd.ok) {
          upstreamHttpStatus = fwd.response.status
          relayServedModel = `${fwd.channel.providerCode}/${fwd.channel.upstreamModel || opts.model}`
          const j = await applyResponsePlugins(
            (await fwd.response.json()) as {
              choices?: Array<{
                message?: {
                  content?: string
                  reasoning_content?: string
                  tool_calls?: ChatLikePayload['tool_calls']
                }
                finish_reason?: string
              }>
              usage?: ChatLikePayload['usage']
              service_tier?: unknown
              serviceTier?: unknown
            },
            opts.model,
            opts.userId,
          )
          relayTierServed = normalizeServedServiceTier(j.service_tier ?? j.serviceTier) || null
          const msg = j.choices?.[0]?.message
          if (msg) {
            data = {
              content: msg.content ?? '',
              reasoning_content: msg.reasoning_content,
              finish_reason: j.choices?.[0]?.finish_reason,
              usage: j.usage,
              tool_calls: msg.tool_calls,
            }
          }
        } else if (fwd && !fwd.ok) {
          relayFailureStatus = fwd.lastHttpStatus ?? 0
        }
      } catch {
        /* 渠道查询/转发异常 ⇒ 回落 ai-service,不改控制流 */
      }
    }
    if (!data) {
      const resp = await aiServiceSystemFetch('/api/llm/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...(paidConsentHeaderOf(request.headers)
            ? { 'x-ihui-paid-consent': paidConsentHeaderOf(request.headers)! }
            : {}),
        },
        body: JSON.stringify(opts.openaiBody),
        signal: controller.signal,
      })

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
        // F-296:上游错误只留内部留底,**不得**塞进 output_text.delta(SDK 会当回答落库,
        // 且泄露上游 body / request-id)。这里只发 `response.failed`(status:"failed" +
        // error.code/message),固定文案不含上游原文;也不再补 response.completed 冒充正常收尾。
        // 2026-12-07:渠道侧曾给出具体状态时带到内部 streamError,便于查「为什么回落」。
        streamError =
          `upstream ${resp.status}: ${errText.slice(0, 200)}` +
          (relayFailureStatus !== null ? ` (relay last=${relayFailureStatus})` : '')
        writeEvent('response.failed', {
          type: 'response.failed',
          response: {
            id: responseId,
            object: 'response',
            status: 'failed',
            model: opts.model,
            output: [],
            error: paidDenied
              ? {
                  code: 'PAID_CHANNEL_NOT_AUTHORIZED',
                  message: paidDenied.message ?? '付费模型尚未获得管理员授权，已拦截',
                  providerCode: paidDenied.providerCode ?? 'unknown',
                  modelId: paidDenied.modelId ?? opts.model,
                }
              : {
                  code: 'upstream_error',
                  message: 'Upstream service temporarily unavailable',
                },
          },
        })
        return
      }
      // 2026-12-05(Codex 接入改判):ai-service 的 /api/llm/complete/stream 帧与
      // /api/llm/complete 取全文,再按 Responses SSE 协议分帧回放给客户端。
      data = await applyResponsePlugins(
        (await resp.json()) as ChatLikePayload,
        opts.model,
        opts.userId,
      )
    }
    if (data.error) {
      streamError = data.error_message || 'upstream error'
      writeEvent('response.failed', {
        type: 'response.failed',
        response: {
          id: responseId,
          object: 'response',
          status: 'failed',
          model: opts.model,
          output: [],
          error: { code: 'upstream_error', message: 'Upstream service temporarily unavailable' },
        },
      })
      return
    }
    // 隐私脱敏还原(2026-12-20):上游回包里的占位符还原成原文后再分帧给客户端
    if (opts.privacySession) {
      if (typeof data.content === 'string')
        data.content = opts.privacySession.unmaskText(data.content)
      if (typeof data.reasoning_content === 'string') {
        data.reasoning_content = opts.privacySession.unmaskText(data.reasoning_content)
      }
      if (Array.isArray(data.tool_calls)) {
        for (const tc of data.tool_calls) {
          if (tc?.function && typeof tc.function.arguments === 'string') {
            tc.function.arguments = opts.privacySession.unmaskText(tc.function.arguments)
          }
        }
      }
    }
    if (data.usage && typeof data.usage === 'object') {
      upstreamUsage = { ...upstreamUsage, ...(data.usage as Record<string, unknown>) }
    }
    if (typeof data.reasoning_content === 'string') {
      responseReasoning = data.reasoning_content
      if (responseReasoning.length > 0) {
        // 2026-12-08:顺序必须是 item.added → part.added → delta,
        // 三帧共用同一个 item_id / output_index,Codex 才认它是一条活着的 reasoning 项。
        reasoningItemId = `rs_${randomUUID()}`
        reasoningOutputIndex = nextOutputIndex++
        reasoningItemAnnounced = true
        writeEvent('response.output_item.added', {
          type: 'response.output_item.added',
          output_index: reasoningOutputIndex,
          item: {
            type: 'reasoning',
            id: reasoningItemId,
            status: 'in_progress',
            summary: [],
          },
        })
        writeEvent('response.reasoning_summary_part.added', {
          type: 'response.reasoning_summary_part.added',
          item_id: reasoningItemId,
          output_index: reasoningOutputIndex,
          summary_index: 0,
          part: { type: 'summary_text', text: '' },
        })
        writeEvent('response.reasoning_summary_text.delta', {
          type: 'response.reasoning_summary_text.delta',
          item_id: reasoningItemId,
          output_index: reasoningOutputIndex,
          summary_index: 0,
          delta: responseReasoning,
        })
      }
    }
    if (typeof data.finish_reason === 'string') {
      upstreamFinishReason = data.finish_reason
    }
    if (Array.isArray(data.tool_calls)) {
      data.tool_calls.forEach((tc) => {
        if (!tc || typeof tc !== 'object') return
        const callOutputIndex = nextOutputIndex++
        const rec = {
          id: String(tc.id || ''),
          name: String(tc.function?.name || ''),
          args: String(tc.function?.arguments || '{}'),
          itemId: `fc_${randomUUID()}`,
          started: false,
          done: false,
          outputIndex: callOutputIndex,
        }
        streamedToolCalls.set(callOutputIndex, rec)
        writeEvent('response.output_item.added', {
          type: 'response.output_item.added',
          output_index: callOutputIndex,
          item: {
            type: 'function_call',
            id: rec.itemId,
            status: 'in_progress',
            call_id: rec.id,
            name: rec.name,
            arguments: '',
          },
        })
        emitToolArgumentsDone(rec)
      })
    }
    const fullText = typeof data.content === 'string' ? data.content : ''
    if (fullText.length > 0) {
      textItemAnnounced = true
      textOutputIndex = nextOutputIndex++
      textItemId = `msg-${randomUUID()}`
      writeEvent('response.output_item.added', {
        type: 'response.output_item.added',
        output_index: textOutputIndex,
        item: {
          type: 'message',
          id: textItemId,
          status: 'in_progress',
          role: 'assistant',
          content: [],
        },
      })
      writeEvent('response.content_part.added', {
        type: 'response.content_part.added',
        item_id: textItemId,
        output_index: textOutputIndex,
        content_index: 0,
        part: { type: 'output_text', text: '', annotations: [] },
      })
      responseText = fullText
      billableCompletionChars += fullText.length
      writeEvent('response.output_text.delta', {
        type: 'response.output_text.delta',
        output_index: textOutputIndex,
        content_index: 0,
        delta: fullText,
      })
    }

    // response.completed 事件(末尾,带完整 output + status)
    // F-295(2026-11-15):上游收尾帧 finishReason=length ⇒ status='incomplete' +
    // incomplete_details.reason='max_output_tokens',不再一律报 'completed'(客户端无法得知被截断)。
    // Anthropic/Responses 协议中截断属 incomplete,内容过滤同理归 incomplete(无独立 refusal 档)。
    const isTruncated =
      upstreamFinishReason === 'length' || upstreamFinishReason === 'content_filter'
    // F-726①(2026-11-16):response.completed 带 usage(优先真值,缺失回退估算),与计费同源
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
    const cachedTokens =
      typeof upstreamUsage.prompt_tokens_details?.cached_tokens === 'number'
        ? upstreamUsage.prompt_tokens_details.cached_tokens
        : 0
    // F-726③(2026-11-16):reasoning 输出项(思维链)
    const outputItems: Array<Record<string, unknown>> = []
    if (responseReasoning.length > 0) {
      outputItems.push({
        type: 'reasoning',
        id: reasoningItemId || `rs_${randomUUID()}`,
        status: 'completed',
        summary: [{ type: 'summary_text', text: responseReasoning }],
        output_index: reasoningOutputIndex,
      })
    }
    // F-293:工具调用项在正文之前独立成项;参数没收完的在这里补 done(客户端才能结束等待)
    for (const [, rec] of streamedToolCalls) {
      emitToolArgumentsDone(rec)
      outputItems.push({
        type: 'function_call',
        id: rec.itemId,
        status: isTruncated && !streamError ? 'incomplete' : 'completed',
        call_id: rec.id,
        name: rec.name,
        arguments: rec.args || '{}',
        output_index: rec.outputIndex ?? 0,
      })
    }
    // 纯工具回合不产空 message 项;有正文或没有工具项时保留 message(既有语义)
    if (responseText.length > 0 || streamedToolCalls.size === 0) {
      outputItems.push({
        type: 'message',
        id: textItemId || `msg-${randomUUID()}`,
        status: isTruncated && !streamError ? 'incomplete' : 'completed',
        role: 'assistant',
        content: [
          {
            type: 'output_text',
            text: responseText,
            annotations: [],
          },
        ],
        output_index: textOutputIndex,
      })
    }
    // 2026-12-08:reasoning 收口三帧(与正文项同形):text.done → part.done → output_item.done
    if (reasoningItemAnnounced && reasoningItemId) {
      writeEvent('response.reasoning_summary_text.done', {
        type: 'response.reasoning_summary_text.done',
        item_id: reasoningItemId,
        output_index: reasoningOutputIndex,
        summary_index: 0,
        text: responseReasoning,
      })
      writeEvent('response.reasoning_summary_part.done', {
        type: 'response.reasoning_summary_part.done',
        item_id: reasoningItemId,
        output_index: reasoningOutputIndex,
        summary_index: 0,
        part: { type: 'summary_text', text: responseReasoning },
      })
      writeEvent('response.output_item.done', {
        type: 'response.output_item.done',
        output_index: reasoningOutputIndex,
        item: {
          type: 'reasoning',
          id: reasoningItemId,
          status: 'completed',
          summary: [{ type: 'summary_text', text: responseReasoning }],
        },
      })
    }
    // 2026-12-05:收尾补 done 事件(Codex 兼容:output_text.done/content_part.done/output_item.done)
    if (textItemAnnounced && textItemId) {
      writeEvent('response.output_text.done', {
        type: 'response.output_text.done',
        item_id: textItemId,
        output_index: textOutputIndex,
        content_index: 0,
        text: responseText,
      })
      writeEvent('response.content_part.done', {
        type: 'response.content_part.done',
        item_id: textItemId,
        output_index: textOutputIndex,
        content_index: 0,
        part: { type: 'output_text', text: responseText, annotations: [] },
      })
      writeEvent('response.output_item.done', {
        type: 'response.output_item.done',
        output_index: textOutputIndex,
        item: {
          type: 'message',
          id: textItemId,
          status: 'completed',
          role: 'assistant',
          content: [{ type: 'output_text', text: responseText, annotations: [] }],
        },
      })
    }
    writeEvent('response.completed', {
      type: 'response.completed',
      response: {
        id: responseId,
        object: 'response',
        status: streamError ? 'failed' : isTruncated ? 'incomplete' : 'completed',
        ...(isTruncated && !streamError
          ? {
              incomplete_details: {
                reason: upstreamFinishReason === 'length' ? 'max_output_tokens' : 'content_filter',
              },
            }
          : {}),
        model: opts.model,
        usage: {
          input_tokens: promptTokens,
          output_tokens: completionTokens,
          total_tokens: promptTokens + completionTokens,
          ...(cachedTokens > 0 ? { input_tokens_details: { cached_tokens: cachedTokens } } : {}),
        },
        output: outputItems,
      },
    })
  } catch (e) {
    const msg = (e as Error).name === 'AbortError' ? 'client disconnected' : (e as Error).message
    streamError = msg
    writeEvent('response.completed', {
      type: 'response.completed',
      response: {
        id: responseId,
        object: 'response',
        status: 'failed',
        model: opts.model,
        output: [],
        error: { message: msg },
      },
    })
  } finally {
    request.raw.off('close', onClose)
    raw.end()

    if (opts.routeSession) {
      completeMagpieSessionRoute(opts.routeSession, {
        done: true,
        status: streamError ? (billableCompletionChars > 0 ? 'partial' : 'error') : 'success',
        served: streamError ? null : relayServedModel,
      })
      if (relayTierServed) {
        setMagpieSessionRouteTryTierServed(opts.routeSession, relayTierServed)
      }
    }

    // 计费:流式结束后聚合 token 用量写入计费
    if (opts.apiKeyId && opts.userId) {
      // F-726(2026-11-15):优先用上游真 usage,缺失字段才回退"字符 ÷ 4"估算(与 v1-messages 同口径)。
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
          protocol: 'responses',
          ...(opts.magpieUsageMeta ?? {}),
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
          ...(relayForwardAttempts.length > 0 ? { otel_attempts: relayForwardAttempts } : {}),
          ...privacyMaskMeta(opts.privacySession),
        },
        providerCode: opts.providerCode,
        clientIp: opts.clientIp,
        // F-292:未传 mode 时 recordCall 会默认 'relay',BYOK 用户被二次全额扣费
        mode: opts.mode ?? 'relay',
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

// O3 能力闸:/v1/responses 需 responses:write(计费 + 幂等键登记)
const responsesCapabilityGate = requireCapabilityRules([
  { methods: ['POST'], pattern: /^\/v1\/responses(\/|$)/, scope: 'responses:write' },
])

const v1ResponsesRoutes: FastifyPluginAsync = async (server) => {
  server.post(
    '/responses',
    {
      compress: false,
      schema: {
        description: 'OpenAI Responses API 兼容端点(Cursor/Codex 客户端,支持 stream)',
        tags: ['Responses'],
        body: {
          type: 'object',
          properties: {
            model: { type: 'string', description: '模型名(如 gpt-4o / gpt-5 / o3)' },
            input: {
              // 2026-12-06 实测:anyOf 写成 [{type:'string'},{type:'array'}] 时,fastify 默认
              // coerceTypes:'array' 会把「数组项是对象」的请求判成 must be array 并 400
              // (Codex CLI 0.174 的 input 数组正是对象项,整条接入被挡在 schema 层)。
              // 联合类型 + allowUnionTypes(server.ts 已开)是同一语义、且实测通过对象数组。
              type: ['string', 'array'],
              items: {},
              description: '输入文本或消息数组(OpenAI Responses API 格式)',
            },
            instructions: { type: 'string', description: '系统指令(等同 system 消息)' },
            max_output_tokens: { type: 'number', minimum: 1 },
            temperature: { type: 'number' },
            tools: {
              type: 'array',
              description: '内置工具(web_search / file_search / code_interpreter)',
            },
            stream: { type: 'boolean', default: false },
          },
          required: ['model', 'input'],
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              object: { type: 'string' },
              status: { type: 'string' },
              model: { type: 'string' },
              output: { type: 'array' },
              usage: {
                type: 'object',
                properties: {
                  input_tokens: { type: 'number' },
                  output_tokens: { type: 'number' },
                  total_tokens: { type: 'number' },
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
      // F-299:补挂 Key 级小时/天配额闸 —— 与 /v1/messages 等其余 v1 LLM 端点同源,
      // 缺挂时 api_key_quotas 不累加、不判 429,默认配额在本端点完全失效。
      preHandler: [requireApiKeyAuth, responsesCapabilityGate, requireApiKeyQuota()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // 2026-12-08 临时排障口(默认关,设 CODEX_TRACE_BODY=1 才打):第二轮工具往返
      // 上游回 400「Invalid input」,需要看客户端真实发了哪些 input 项与转换后的消息形状。
      if (process.env.CODEX_TRACE_BODY === '1') {
        const b = request.body as Record<string, unknown> | undefined
        const items = Array.isArray(b?.input)
          ? (b.input as Array<Record<string, unknown>>).map((i) => i.type ?? i.role ?? '?')
          : 'string'
        request.log.info(
          {
            codexTraceItems: items,
            toolCount: Array.isArray(b?.tools) ? (b.tools as unknown[]).length : 0,
          },
          'codex-trace-in',
        )
      }
      const parsed = responsesSchema.safeParse(request.body)
      if (!parsed.success) {
        if (process.env.CODEX_TRACE_BODY === '1') {
          request.log.info(
            { codexParseIssues: parsed.error.issues.slice(0, 6) },
            'codex-trace-parse',
          )
        }
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { model, input, instructions, max_output_tokens, temperature, tools, stream } =
        parsed.data
      const magpieUsageMeta = deriveGatewayUsageMetadata(request.body, { stream: stream === true })

      // 计费:调用前检查 API Key 余额
      const apiKey = (request as FastifyRequest & { apiKey?: ApiKeyContext }).apiKey
      if (apiKey?.name) magpieUsageMeta.gateway_key_name = apiKey.name
      const routeSession = routeSessionOf(request.headers)
      const routeCallerId = apiKey?.id
      const rawRequest = (request.body ?? {}) as Record<string, unknown>
      const fastModePlan = resolveFastModePlan({
        requestedServiceTier:
          typeof rawRequest['service_tier'] === 'string'
            ? rawRequest['service_tier']
            : typeof rawRequest['serviceTier'] === 'string'
              ? rawRequest['serviceTier']
              : undefined,
        requestedSpeed: typeof rawRequest['speed'] === 'string' ? rawRequest['speed'] : undefined,
        headerValue: request.headers['x-ihui-fast-mode'],
        envValue: process.env['RELAY_FAST_MODE'],
        model,
      })
      if (fastModePlan.serviceTier !== undefined && !magpieUsageMeta.tier_sent) {
        magpieUsageMeta.tier_sent = fastModePlan.serviceTier
      }
      if (routeSession) {
        touchMagpieSessionRoute(routeSession, {
          ...(routeCallerId ? { callerId: routeCallerId } : {}),
          asked: model,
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
      const messages = responsesInputToMessages(input, instructions)
      // 隐私脱敏占位符(2026-12-20,对标 Magpie privacy mask):开关打开后出站消息先替占位符,
      // 响应回来还原;原文仅在本次请求内存。脱敏抛错 fail-closed 返回 503。
      let privacySession: PrivacyMaskSession | null = null
      let outboundMessages = messages
      if (isPrivacyMaskEnabled()) {
        try {
          const session = createPrivacyMaskSession()
          const masked = await session.maskMessagesAsync(messages)
          if (session.blocked) {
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
            outboundMessages = masked
          }
        } catch {
          return reply.status(503).send(error(503, '隐私脱敏处理失败，请稍后重试'))
        }
      }
      const privacyAudit = privacyMaskSummary(privacySession)
      if (process.env.CODEX_TRACE_BODY === '1') {
        request.log.info(
          {
            codexTraceMsgs: messages.map((m) => ({
              role: m.role,
              contentLen:
                typeof m.content === 'string'
                  ? m.content.length
                  : Array.isArray(m.content)
                    ? -1
                    : 0,
              toolCalls: Array.isArray(m.tool_calls) ? (m.tool_calls as unknown[]).length : 0,
              toolId: typeof m.tool_call_id === 'string' ? m.tool_call_id : '',
            })),
          },
          'codex-trace-msgs',
        )
      }
      const promptText = messages.map((m) => `${m.role}: ${m.content}`).join('\n')

      if (apiKey) {
        const estimatedTokens = Math.ceil(promptText.length / 4)
        const quotaCheck = await checkQuota(apiKey.id, estimatedTokens)
        if (!quotaCheck.allowed) {
          // 任务约束 8:余额不足返回业务码 4029(HTTP 状态码 402)
          return reply.status(402).send(error(4029, '余额不足,请充值或联系管理员'))
        }
      }

      // F-292:与 v1-messages 对齐 —— 用户对该 model 配了私有 ai_model_config 时按 BYOK 计费,
      // 只收平台费;否则 recordCall 默认 'relay' 会把上游费用再全额扣一遍。
      let billingMode: 'relay' | 'byok' = 'relay'
      if (apiKey?.userId) {
        try {
          if (await isByokCall(apiKey.userId, model)) billingMode = 'byok'
        } catch {
          // isByokCall 失败默认走 relay,不影响主链路
        }
      }

      // 构造 ai-service OpenAI 格式请求体(max_output_tokens → max_tokens)
      const openaiBody: Record<string, unknown> = { messages: outboundMessages, model }
      if (fastModePlan.serviceTier !== undefined) openaiBody.service_tier = fastModePlan.serviceTier
      if (fastModePlan.anthropicSpeed) openaiBody.speed = fastModePlan.anthropicSpeed
      if (max_output_tokens !== undefined) openaiBody.max_tokens = max_output_tokens
      if (temperature !== undefined) openaiBody.temperature = temperature
      // 内置工具透传(ai-service 上游自行决定是否处理 web_search/file_search/code_interpreter)
      // custom(freeform)工具(Codex apply_patch 等)先降级成 function:chat-completions 型上游
      // 不认 `type:"custom"`,原样透传必然 400。降级过的名字记在 customToolNames,响应侧据此还原。
      const bridged = downgradeCustomTools(tools as unknown[] | undefined)
      const customToolNames = bridged.customNames
      if (bridged.tools.length > 0) {
        // F-293:降级后的仍是 Responses 扁平形状,必须转成 Chat Completions 嵌套形状;
        // 内置工具无法转换 ⇒ 400(此时还没发上游请求)。
        const converted = toChatCompletionTools(
          bridged.tools as unknown as Array<Record<string, unknown>>,
        )
        if (converted.error) {
          return reply.status(400).send(error(400, converted.error))
        }
        openaiBody.tools = converted.tools
      }
      if (apiKey?.userId) {
        // 2026-12-06:protocol 标记让 ai-service 跳过"交付物规约"注入(Codex 自带系统提示,
        // 再叠一层会把首轮回答写成规则复述;实测固定 432 tokens 的"已了解…present_files")
        // 2026-12-07:strictModel —— Codex 是写代码的执行体,模型被静默换成别的
        // (gemini 请求由 DeepSeek 顶包)等于交付失真;点名哪个就必须是哪个,
        // 拿不到就让本次失败,由目录验收把这条模型剔出去。
        openaiBody.metadata = { userId: apiKey.userId, protocol: 'codex', strictModel: true }
      } else {
        openaiBody.metadata = { protocol: 'codex', strictModel: true }
      }

      // P0-20b 参数覆盖系统转发层集成(2026-08-01):转发前应用 applyParamOps
      const paramOpsResult = await applyParamOpsToBody(openaiBody, {
        model,
        original_model: model,
      })
      const modifiedOpenaiBody = paramOpsResult.body

      // 流式
      if (stream) {
        return streamResponses(request, reply, {
          openaiBody: modifiedOpenaiBody,
          model,
          apiKeyId: apiKey?.id,
          userId: apiKey?.userId,
          promptText,
          sw,
          providerCode: modelToProviderCode(model),
          clientIp: request.ip,
          mode: billingMode,
          privacySession: privacySession ?? undefined,
          magpieUsageMeta,
          routeSession,
          routeCallerId,
          serviceTier: fastModePlan.serviceTier,
        })
      }

      // 非流式:2026-12-07 起先走渠道路由(与 /v1/chat/completions 同源),失败回落 ai-service
      let relayTierServed: string | null = null
      let relayServedModel: string | null = null
      const routeForwardAttempts: RelayForwardAttempt[] = []
      try {
        type ChatLikePayload = {
          content?: string
          model?: string
          usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
          error?: boolean
          error_message?: string
          /** F-293:上游网关非流式返回的 OpenAI function calling 工具调用 */
          tool_calls?: Array<{
            id?: string
            type?: string
            function?: { name?: string; arguments?: string }
          }>
        }
        let data: ChatLikePayload | null = null
        /** 2026-12-07:最终承载方给的上游 HTTP 状态(relay 或 ai-service),供 recordCall 落库 */
        let finalUpstreamStatus = 0
        // 同流式分支:metadata 只服务 ai-service 回落腿,转发腿不带(账号池会把非标准
        // 字段并进上游 body,Trae 侧见 metadata 即 400)。
        const relayBody: Record<string, unknown> = { ...modifiedOpenaiBody }
        delete relayBody.metadata
        if (billingMode !== 'byok') {
          // 第一档:relay 非流式(上游返回整段 JSON)
          try {
            const fwd = await forwardToChannel({
              model,
              messages:
                (modifiedOpenaiBody.messages as
                  Array<{ role: string; content?: unknown; [key: string]: unknown }> | undefined) ??
                [],
              stream: false,
              bodyOverride: { ...relayBody, model, stream: false },
              userId: apiKey?.userId,
              affinityKey: apiKey?.id,
              ...(paidConsentHeaderOf(request.headers)
                ? { paidConsentToken: paidConsentHeaderOf(request.headers) }
                : {}),
              ...(callerFromHeaders(request.headers)
                ? { caller: callerFromHeaders(request.headers) }
                : {}),
              ...(routeSession ? { routeSession, routeCallerId } : {}),
              ...(fastModePlan.serviceTier !== undefined
                ? { serviceTier: fastModePlan.serviceTier }
                : {}),
            })
            if (fwd) routeForwardAttempts.push(...(fwd.attempts ?? []))
            if (fwd && fwd.ok) {
              finalUpstreamStatus = fwd.response.status
              relayServedModel = `${fwd.channel.providerCode}/${fwd.channel.upstreamModel || model}`
              const contentType = fwd.response.headers.get('content-type') ?? ''
              if (contentType.includes('text/event-stream')) {
                // 2026-12-08:个别渠道对 stream:false 仍回 SSE(忽略 body 里的开关),
                // 直接 json() 会抛错并把整条请求误判成「渠道异常」;改走聚合。
                const agg = await aggregateRelayStream(fwd.response)
                if (agg) {
                  if (agg.serviceTier) relayTierServed = agg.serviceTier
                  data = {
                    content: agg.content,
                    model,
                    usage: agg.usage,
                    tool_calls: agg.tool_calls,
                  }
                }
              } else {
                const j = await applyResponsePlugins(
                  (await fwd.response.json()) as {
                    model?: string
                    choices?: Array<{
                      message?: {
                        content?: string
                        tool_calls?: ChatLikePayload['tool_calls']
                      }
                    }>
                    usage?: ChatLikePayload['usage']
                    service_tier?: unknown
                    serviceTier?: unknown
                  },
                  model,
                  apiKey?.userId,
                )
                relayTierServed =
                  normalizeServedServiceTier(j.service_tier ?? j.serviceTier) || null
                const msg = j.choices?.[0]?.message
                if (msg) {
                  data = {
                    content: msg.content ?? '',
                    model: j.model,
                    usage: j.usage,
                    tool_calls: msg.tool_calls,
                  }
                }
              }
            } else if (fwd && !fwd.ok) {
              // 2026-12-08:号池渠道常见「只认流式」(Trae 侧对 stream:false 的 body 直接 400)。
              // 非流式失败后先别急着回落 ai-service(它对号池模型一律 422),
              // 用流式形态打同一渠道并聚合 —— 与流式分支用的是同一条路。
              try {
                const fwdStream = await forwardToChannel({
                  model,
                  messages:
                    (modifiedOpenaiBody.messages as
                      | Array<{ role: string; content?: unknown; [key: string]: unknown }>
                      | undefined) ?? [],
                  stream: true,
                  bodyOverride: { ...relayBody, model, stream: true },
                  userId: apiKey?.userId,
                  affinityKey: apiKey?.id,
                  ...(paidConsentHeaderOf(request.headers)
                    ? { paidConsentToken: paidConsentHeaderOf(request.headers) }
                    : {}),
                  ...(callerFromHeaders(request.headers)
                    ? { caller: callerFromHeaders(request.headers) }
                    : {}),
                  ...(routeSession ? { routeSession, routeCallerId } : {}),
                  ...(fastModePlan.serviceTier !== undefined
                    ? { serviceTier: fastModePlan.serviceTier }
                    : {}),
                })
                if (fwdStream) routeForwardAttempts.push(...(fwdStream.attempts ?? []))
                if (fwdStream && fwdStream.ok) {
                  finalUpstreamStatus = fwdStream.response.status
                  relayServedModel = `${fwdStream.channel.providerCode}/${fwdStream.channel.upstreamModel || model}`
                  const agg = await aggregateRelayStream(fwdStream.response)
                  if (agg) {
                    if (agg.serviceTier) relayTierServed = agg.serviceTier
                    data = {
                      content: agg.content,
                      model,
                      usage: agg.usage,
                      tool_calls: agg.tool_calls,
                    }
                  }
                }
              } catch {
                /* 流式腿也失败 ⇒ 保持 data=null,交给 ai-service 回落 */
              }
            }
          } catch {
            /* 渠道异常 ⇒ 回落 ai-service */
          }
        }
        if (!data) {
          const resp = await aiServiceSystemFetch('/api/llm/complete', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(paidConsentHeaderOf(request.headers)
                ? { 'x-ihui-paid-consent': paidConsentHeaderOf(request.headers)! }
                : {}),
            },
            body: JSON.stringify(modifiedOpenaiBody),
          })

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
            completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
            if (apiKey) {
              const latency = persistableLatency(sw.stop())
              void recordCall({
                apiKeyId: apiKey.id,
                userId: apiKey.userId,
                model,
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
                  protocol: 'responses',
                  ...magpieUsageMeta,
                  latencyTrusted: latency.latencyTrusted,
                  ...(routeForwardAttempts.length > 0
                    ? { otel_attempts: routeForwardAttempts }
                    : {}),
                  ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
                },
                providerCode: paidDenied?.providerCode ?? modelToProviderCode(model),
                clientIp: request.ip,
                httpStatus: resp.status,
              }).catch(() => {})
            }
            if (paidDenied) {
              return reply
                .status(403)
                .send(
                  paidChannelDeniedResponse(
                    paidDenied.providerCode ?? modelToProviderCode(model),
                    paidDenied.modelId ?? model,
                    paidDenied.message,
                  ),
                )
            }
            // 任务约束 8:上游错误返回 502
            return reply.status(502).send(error(502, `AI service unavailable (${resp.status})`))
          }
          data = await applyResponsePlugins(
            (await resp.json()) as ChatLikePayload,
            model,
            apiKey?.userId,
          )
          finalUpstreamStatus = resp.status
        }

        if (data.error) {
          completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
          if (apiKey) {
            const latency = persistableLatency(sw.stop())
            void recordCall({
              apiKeyId: apiKey.id,
              userId: apiKey.userId,
              model,
              prompt: promptText,
              response: null,
              promptTokens: 0,
              completionTokens: 0,
              totalTokens: 0,
              latencyMs: latency.latencyMs,
              status: 'error',
              errorMessage: data.error_message ?? 'AI service error',
              metadata: {
                protocol: 'responses',
                ...magpieUsageMeta,
                latencyTrusted: latency.latencyTrusted,
                ...(routeForwardAttempts.length > 0 ? { otel_attempts: routeForwardAttempts } : {}),
                ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
              },
              providerCode: modelToProviderCode(model),
              clientIp: request.ip,
              httpStatus: finalUpstreamStatus || 502,
            }).catch(() => {})
          }
          return reply.status(502).send(error(502, data.error_message ?? 'AI service error'))
        }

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
        const promptTokens = safeInt(data.usage?.prompt_tokens, promptText.length)
        const completionTokens = safeInt(data.usage?.completion_tokens, (data.content ?? '').length)
        const totalTokens = promptTokens + completionTokens

        // 构造 Responses API 响应
        // F-293(2026-11-15):上游返回 tool_calls 时,除 message 项外追加 function_call 输出项。
        // 旧代码只产 output_text ⇒ 工具调用被整块丢弃,/v1/responses 退化为纯文本端点。
        const toolCallOutputs: ResponsesOutputFunctionCall[] = Array.isArray(data.tool_calls)
          ? data.tool_calls
              .filter(
                (tc): tc is NonNullable<typeof tc> & { function: { name: string } } =>
                  !!tc &&
                  typeof tc === 'object' &&
                  !!tc.function &&
                  typeof tc.function.name === 'string',
              )
              .map((tc) => {
                const callId = typeof tc.id === 'string' && tc.id ? tc.id : `call_${randomUUID()}`
                return {
                  type: 'function_call' as const,
                  id: `fc_${randomUUID()}`,
                  status: 'completed' as const,
                  call_id: callId,
                  name: tc.function.name,
                  arguments: typeof tc.function.arguments === 'string' ? tc.function.arguments : '',
                }
              })
          : []
        // custom(freeform)工具还原(2026-11-17):本次降级过的名字改回 custom_tool_call,
        // 让 Codex 系的 apply_patch 在客户端侧拿到 input 文本而不是 JSON 参数。
        const restoredToolCallOutputs: ResponsesApiResponse['output'] = restoreCustomToolCalls(
          toolCallOutputs as unknown as Array<Record<string, unknown>>,
          customToolNames,
        ) as unknown as ResponsesApiResponse['output']
        // F-293:纯工具回合不产空 message 项(Responses 客户端按 output 项类型分发);
        // 有正文时保留 message,工具调用作为并列的独立项。
        const messageItems: ResponsesApiResponse['output'] =
          (typeof data.content === 'string' && data.content.length > 0) ||
          toolCallOutputs.length === 0
            ? [
                {
                  type: 'message',
                  id: `msg-${randomUUID()}`,
                  status: 'completed',
                  role: 'assistant',
                  content: [
                    {
                      type: 'output_text',
                      text: data.content ?? '',
                      annotations: [],
                    },
                  ],
                },
              ]
            : []
        const result: ResponsesApiResponse = {
          id: `resp-${randomUUID()}`,
          object: 'response',
          status: 'completed',
          model: data.model ?? model,
          output: [...messageItems, ...restoredToolCallOutputs],
          usage: {
            input_tokens: promptTokens,
            output_tokens: completionTokens,
            total_tokens: totalTokens,
          },
        }

        completeMagpieSessionRoute(routeSession, {
          done: true,
          status: 'success',
          served: relayServedModel,
        })
        if (relayTierServed) {
          setMagpieSessionRouteTryTierServed(routeSession, relayTierServed)
        }

        // 计费:调用成功,记录流水 + 扣减余额
        if (apiKey) {
          const latency = persistableLatency(sw.stop())
          recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model,
            prompt: promptText,
            response: data.content ?? '',
            promptTokens,
            completionTokens,
            totalTokens,
            latencyMs: latency.latencyMs,
            status: 'success',
            metadata: {
              protocol: 'responses',
              ...magpieUsageMeta,
              upstream_status: finalUpstreamStatus || 200,
              ...(typeof data.usage?.prompt_tokens !== 'number' &&
              typeof data.usage?.completion_tokens !== 'number'
                ? { usage_unknown: true }
                : {}),
              latencyTrusted: latency.latencyTrusted,
              ...(routeForwardAttempts.length > 0 ? { otel_attempts: routeForwardAttempts } : {}),
              ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
            },
            providerCode: modelToProviderCode(model),
            clientIp: request.ip,
            // F-292:BYOK 只收平台费
            mode: billingMode,
            httpStatus: finalUpstreamStatus || 200,
          }).catch((e) => {
            console.error('[v1/responses] recordCall FAIL', e?.message || e)
          })
        }

        return reply.send(result)
      } catch (e) {
        completeMagpieSessionRoute(routeSession, { done: true, status: 'error', served: null })
        if (apiKey) {
          const latency = persistableLatency(sw.stop())
          void recordCall({
            apiKeyId: apiKey.id,
            userId: apiKey.userId,
            model,
            prompt: promptText,
            response: null,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            latencyMs: latency.latencyMs,
            status: 'error',
            errorMessage: (e as Error).message || 'AI service unavailable',
            metadata: {
              protocol: 'responses',
              ...magpieUsageMeta,
              latencyTrusted: latency.latencyTrusted,
              ...(routeForwardAttempts.length > 0 ? { otel_attempts: routeForwardAttempts } : {}),
              ...(privacyAudit ? { privacyMasked: privacyAudit } : {}),
            },
            providerCode: modelToProviderCode(model),
            clientIp: request.ip,
          }).catch(() => {})
        }
        return reply.status(502).send(error(502, (e as Error).message || 'AI service unavailable'))
      }
    },
  )
}

export default v1ResponsesRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
