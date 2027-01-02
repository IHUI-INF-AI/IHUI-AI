// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池模型的 SSE 执行腿(2026-12-02 立)。
 *
 * 统一入口 `/api/ai/chat/stream` 只做一次服务端分流:
 * - 平台模型 → 原有 ai-service 链路(完整保留预算/计费/压缩/回调);
 * - 号池模型 → 本文件直接走 relay 转发器,按 OpenAI 兼容 SSE 原样回吐。
 *
 * 工具回路也收在服务端(旧版是前端 `pool-tool-loop` 通过 WebSocket 自跑):
 * 上游回 tool_calls → 本文件调 ai-service `/api/mcp/tools/call`(权限判据仍由 ai-service
 * 的 RBAC 执行,不在 API 层另开白名单)→ 把结果作为一条 user 反馈喂回上游继续生成。
 * 这样客户端只剩一条 `streamChat`,不需要知道当前是哪个通道,也不需要自己执行工具。
 *
 * 计费口径(2026-12-03 接平台同一套积分):本人号池 = 自有账号,0 平台积分;
 * 运营池/他人共享号按平台价结算。路由在 hijack 前按真实选号归属做容量与余额预检,
 * 本文件按「非本人账号轮次」的 usage 分账,onComplete 交路由结算。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { config } from '../config/index.js'
import { buildSseCorsHeaders } from '../plugins/cors-origin.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import {
  getSseStateStore,
  SSE_REPLICA_ID,
  type SsePoolSteerItem,
} from '../utils/sse-state-store.js'
import { estimateMessagesTokens } from '@ihui/context-compaction'
import { forwardToChannel, pipeChannelStream } from './relay-upstream-forwarder.js'
import { formatAiMarkingChatReply, type AiMarkingChatCommand } from './ai-marking-chat-command.js'
import { runAiMarkingGrade } from './ai-marking-grade.js'

interface PoolChatInput {
  model: string
  /** 号池归属档(2026-12-03):personal=只选本人号;ops=只选运营池;缺省=原并集 */
  poolScope?: 'personal' | 'ops'
  messages: Array<{
    role: string
    content?: unknown
    tool_calls?: unknown
    tool_call_id?: string
  }>
  systemPrompt?: string
  tools?: unknown[]
  toolChoice?: unknown
  agentTools?: string[]
  /**
   * CLI 自执行工具回路:true 时本文件只把上游 tool_calls 原样透传给客户端,
   * 不再在服务端调用 ai-service MCP。否则 CLI 的 read_file/write_file 会被服务端
   * 当成 MCP 工具，4 轮上限后整班失败。默认 false，保持 Web 端服务端工具回路不变。
   */
  agentToolLoop?: boolean
  temperature?: number
  topP?: number
  maxTokens?: number
  reasoningEffort?: string | number
  conversationId?: string
  /**
   * Steer(2026-12-25):本流在网关的 replayKey=`conversationId:messageId`。
   * 提供后本流登记为可引导号池流,`/api/ai/chat/steer` 入队的引导在下一轮注入。
   */
  steerReplayKey?: string
  /** 引导注入回执帧携带的助手消息 id(可选,与平台腿 steer 帧契约一致) */
  steerMessageId?: string
  /**
   * 开流后的首批结构化帧(知识库 citations、压缩通知等),在 ping 之后、上游首帧之前写。
   * 与平台腿的 extraFirstEvents 同语义,避免号池模型看不到知识库/压缩状态。
   */
  initialEvents?: Array<Record<string, unknown>>
  /**
   * 调用方已 `reply.hijack()` 并写好 SSE 头(如 /chat/resume 先写 resume 事件)。
   * true ⇒ 本函数不再重复 hijack/writeHead,只沿用已开响应;默认 false。
   */
  responseHijacked?: boolean
  /**
   * 主对话输入框「拍照批改」确定性直执行(2026-12-23):
   * 命中后不进入对话模型/工具回路，直接调 ai-marking-grade 服务端单一入口，
   * 复用个人号池批改算力、不扣智汇值、不消耗聊天 token。
   */
  directAiMarking?: AiMarkingChatCommand
  /**
   * 流正常收尾前回调(在写 `[DONE]` 之前)。路由用它把助手消息落库并广播;
   * 抛错由本函数吞掉并记日志,不得反向抹掉已经写出的回答。
   */
  onComplete?: (result: PoolChatResult) => void | Promise<void>
}

interface PoolChatToolCall {
  id: string
  name: string
  args: string
  result?: unknown
  isError?: boolean
}

interface PoolChatResult {
  content: string
  reasoning: string
  toolCalls: PoolChatToolCall[]
  promptTokens: number
  completionTokens: number
  totalTokens: number
  /** 上游未单独给思考 token ⇒ null(不拿正文估算冒充) */
  reasoningTokens: number | null
  /** 下发 → 上游首帧,毫秒;未拿到首帧 = 0 */
  firstTokenMs: number
  /** 开流 → 收尾,毫秒(多轮工具回路累计) */
  durationMs: number
  providerCode?: string
  /** 计费分账(2026-12-03):非本人账号轮次的 prompt/completion,0 = 本人号池免费 */
  billablePromptTokens: number
  billableCompletionTokens: number
}

interface ToolCatalogEntry {
  name: string
  description?: string
  inputSchema?: Record<string, unknown>
}

interface AccumulatedToolCall {
  id?: string
  name?: string
  args: string
}

const TOOL_CACHE_TTL_MS = 10 * 60_000
let toolCatalogCache: { at: number; tools: ToolCatalogEntry[] } | null = null

/** #21 续(2026-12-04 立):输入估算按会话自校准。
 *  首轮用实测基线 1.5k;同会话后续轮次优先用上一轮真实 prompt_tokens 反推的隐藏开销
 *  (系统提示词/工具 schema/模板),按 conversationId+model 隔离。Redis 跨 API 蓝绿与重启,
 *  本地 Map 兜底。仅影响展示,永不参与 billing。 */
const PROMPT_OVERHEAD_TTL_MS = 7 * 24 * 60 * 60 * 1000
const PROMPT_OVERHEAD_REDIS_TTL_SEC = 7 * 24 * 60 * 60
const PROMPT_OVERHEAD_MAX_LOCAL = 256
const PROMPT_OVERHEAD_GLOBAL_BLEND = 0.65
const promptOverheadLocalCache = new Map<string, { overhead: number; at: number }>()

function promptOverheadCacheKey(
  input: Pick<PoolChatInput, 'conversationId' | 'model' | 'poolScope'>,
): string | null {
  if (!input.conversationId) return null
  return `ihui:chat:prompt-overhead:v1:${input.conversationId}:${input.model}:${input.poolScope ?? 'any'}`
}

/** 跨会话冷启动键:同模型+同号池档+同工具面，新会话首轮也能直接命中上一会话学到的隐藏开销。 */
function promptOverheadGlobalCacheKey(
  input: Pick<PoolChatInput, 'model' | 'poolScope' | 'agentTools'>,
): string {
  const toolScope = (input.agentTools?.length ?? 0) > 0 ? 'tools' : 'plain'
  return `ihui:chat:prompt-overhead:global:v1:${input.model}:${input.poolScope ?? 'any'}:${toolScope}`
}

function prunePromptOverheadLocal(now: number): void {
  for (const [key, value] of promptOverheadLocalCache) {
    if (now - value.at > PROMPT_OVERHEAD_TTL_MS) promptOverheadLocalCache.delete(key)
  }
  while (promptOverheadLocalCache.size > PROMPT_OVERHEAD_MAX_LOCAL) {
    const oldest = promptOverheadLocalCache.keys().next().value
    if (typeof oldest !== 'string') break
    promptOverheadLocalCache.delete(oldest)
  }
}

export async function readPromptOverhead(
  request: FastifyRequest,
  key: string | null,
): Promise<number | null> {
  if (!key) return null
  const now = Date.now()
  const local = promptOverheadLocalCache.get(key)
  if (local && now - local.at <= PROMPT_OVERHEAD_TTL_MS) return local.overhead
  try {
    const raw = await Promise.race([
      request.server.redis.get(key),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 120)),
    ])
    const overhead = Number(raw)
    if (Number.isFinite(overhead) && overhead >= 200 && overhead <= 20_000) {
      promptOverheadLocalCache.set(key, { overhead, at: now })
      prunePromptOverheadLocal(now)
      return overhead
    }
  } catch {
    /* Redis 不可用:静默退本地内存,不阻断开流 */
  }
  return null
}

async function rememberPromptOverhead(
  request: FastifyRequest,
  key: string | null,
  overhead: number,
): Promise<void> {
  if (!key || !Number.isFinite(overhead) || overhead < 200 || overhead > 20_000) return
  const rounded = Math.round(overhead)
  promptOverheadLocalCache.set(key, { overhead: rounded, at: Date.now() })
  prunePromptOverheadLocal(Date.now())
  try {
    await request.server.redis.set(key, String(rounded), 'EX', PROMPT_OVERHEAD_REDIS_TTL_SEC)
  } catch {
    /* Redis 不可用:本地缓存已写,下一轮同进程仍可校准 */
  }
}

/** 全局键用 EWMA:单次上游缓存命中造成的偏低/偏高不会把冷启动基线带偏。 */
export async function rememberPromptOverheadEwma(
  request: FastifyRequest,
  key: string | null,
  overhead: number,
): Promise<void> {
  if (!key || !Number.isFinite(overhead)) return
  const existing = await readPromptOverhead(request, key)
  const next =
    existing === null
      ? overhead
      : existing * (1 - PROMPT_OVERHEAD_GLOBAL_BLEND) + overhead * PROMPT_OVERHEAD_GLOBAL_BLEND
  await rememberPromptOverhead(request, key, next)
}

function writeSse(reply: FastifyReply, event: Record<string, unknown> | string): void {
  try {
    const payload = typeof event === 'string' ? event : JSON.stringify(event)
    reply.raw.write(`data: ${payload}\n\n`)
  } catch {
    /* 客户端已断开:写失败不再影响服务端流程 */
  }
}

function buildToolReceiptSummary(calls: PoolChatToolCall[]): string {
  if (calls.length === 0) return ''
  const lines = calls.slice(0, 8).map((call) => {
    const name = call.name || '工具'
    return `- ${name}：${call.isError ? '调用未成功' : '已完成'}`
  })
  if (calls.length > 8) lines.push(`- 另有 ${calls.length - 8} 次工具调用已完成`)
  return `已执行 ${calls.length} 次工具调用：\n${lines.join('\n')}`
}

function parseSsePayload(line: string): Record<string, unknown> | null {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith(':')) return null
  const data = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed
  if (!data || data === '[DONE]') return null
  try {
    const json = JSON.parse(data) as unknown
    return typeof json === 'object' && json !== null ? (json as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** 从 OpenAI 兼容 chunk 里取思维链增量;没有就返回空串。 */
function readReasoningDelta(json: Record<string, unknown>): string {
  const choices = Array.isArray(json.choices) ? json.choices : []
  const first = choices[0]
  if (typeof first !== 'object' || first === null) return ''
  const delta = (first as Record<string, unknown>).delta
  if (typeof delta !== 'object' || delta === null) return ''
  const text = (delta as Record<string, unknown>).reasoning_content
  return typeof text === 'string' ? text : ''
}

async function loadToolCatalog(request: FastifyRequest): Promise<ToolCatalogEntry[]> {
  const now = Date.now()
  if (toolCatalogCache && now - toolCatalogCache.at < TOOL_CACHE_TTL_MS) {
    return toolCatalogCache.tools
  }
  const auth = request.headers.authorization
  // 2027-01-02:本清单在这里是**查找表**(按客户端请求的 agentTools 名字取 schema),
  // 不是模型广告面。ai-service 默认把旧别名(search_web 等,见 _MODEL_HIDDEN_TOOL_ALIASES)
  // 从清单里隐藏 ⇒ 前端网页搜索开关带的 `search_web` 查不到 schema 被静默丢掉,
  // 模型只看到 orchestrate_agents,答"没有联网搜索工具"。带 include_hidden_aliases=true
  // 取全量(与 ai-service 注释里"查找表调用点传 True"同一口径)。
  const res = await aiServiceFetch(request, '/api/mcp/tools?include_hidden_aliases=true', {
    method: 'GET',
    headers: auth ? { Authorization: auth } : {},
    timeoutMs: 20_000,
  })
  if (!res.ok) return toolCatalogCache?.tools ?? []
  const json = (await res.json()) as { tools?: unknown }
  const tools = Array.isArray(json.tools)
    ? json.tools
        .map((raw): ToolCatalogEntry | null => {
          if (typeof raw !== 'object' || raw === null) return null
          const obj = raw as Record<string, unknown>
          const name = typeof obj.name === 'string' ? obj.name : ''
          if (!name) return null
          const inputSchema =
            typeof obj.inputSchema === 'object' && obj.inputSchema !== null
              ? (obj.inputSchema as Record<string, unknown>)
              : typeof obj.input_schema === 'object' && obj.input_schema !== null
                ? (obj.input_schema as Record<string, unknown>)
                : undefined
          return {
            name,
            description: typeof obj.description === 'string' ? obj.description : undefined,
            inputSchema,
          }
        })
        .filter((t): t is ToolCatalogEntry => Boolean(t))
    : []
  toolCatalogCache = { at: now, tools }
  return tools
}

function buildToolsFromNames(catalog: ToolCatalogEntry[], names: string[] | undefined): unknown[] {
  const wanted = new Set((names ?? []).map((n) => n.trim()).filter(Boolean))
  if (wanted.size === 0) return []
  return catalog
    .filter((t) => wanted.has(t.name))
    .map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description ?? '',
        parameters: t.inputSchema ?? { type: 'object', properties: {} },
      },
    }))
}

function stringifyToolResult(raw: unknown): string {
  try {
    if (typeof raw === 'string') return raw
    return JSON.stringify(raw, null, 2) ?? ''
  } catch {
    return String(raw)
  }
}

function readToolCallDeltas(json: Record<string, unknown>): Array<{
  index: number
  id?: string
  name?: string
  argumentsDelta?: string
}> {
  const choices = Array.isArray(json.choices) ? json.choices : []
  const out: Array<{ index: number; id?: string; name?: string; argumentsDelta?: string }> = []
  for (const choice of choices) {
    if (typeof choice !== 'object' || choice === null) continue
    const delta = (choice as Record<string, unknown>).delta
    if (typeof delta !== 'object' || delta === null) continue
    const calls = (delta as Record<string, unknown>).tool_calls
    if (!Array.isArray(calls)) continue
    for (const call of calls) {
      if (typeof call !== 'object' || call === null) continue
      const obj = call as Record<string, unknown>
      const fn =
        typeof obj.function === 'object' && obj.function !== null
          ? (obj.function as Record<string, unknown>)
          : undefined
      const index = typeof obj.index === 'number' ? obj.index : 0
      out.push({
        index,
        id: typeof obj.id === 'string' ? obj.id : undefined,
        name: typeof fn?.name === 'string' ? fn.name : undefined,
        argumentsDelta: typeof fn?.arguments === 'string' ? fn.arguments : undefined,
      })
    }
  }
  return out
}

async function callMcpTool(
  request: FastifyRequest,
  name: string,
  args: Record<string, unknown>,
): Promise<{ result: unknown; isError: boolean }> {
  const auth = request.headers.authorization
  const res = await aiServiceFetch(request, '/api/mcp/tools/call', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: auth } : {}),
    },
    body: JSON.stringify({ name, arguments: args }),
    timeoutMs: 90_000,
  })
  const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null
  if (!res.ok) {
    return {
      result: { error: `工具调用失败(HTTP ${res.status})` },
      isError: true,
    }
  }
  const flag =
    payload && (payload.isError === true || payload.ok === false || payload.success === false)
  return { result: payload, isError: Boolean(flag) }
}

function extractToolCalls(acc: Map<number, AccumulatedToolCall>): AccumulatedToolCall[] {
  return [...acc.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, call]) => call)
    .filter((call) => Boolean(call.name))
}

/**
 * 主入口:已完成鉴权,由 `/api/ai/chat/stream` 在服务端通道判定为 pool 后调用。
 * 返回时响应已由本函数接管(调用方不得再写 reply;`/chat/resume` 预写头时除外,
 * 见 `input.responseHijacked`)。
 */
export async function streamPoolChat(
  request: FastifyRequest,
  reply: FastifyReply,
  input: PoolChatInput,
): Promise<void> {
  const origin = typeof request.headers.origin === 'string' ? request.headers.origin : undefined
  const headers: Record<string, string> = {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  }
  if (origin) {
    Object.assign(headers, buildSseCorsHeaders(origin, config.CORS_ORIGIN, config.EXTENSION_IDS))
  }

  if (!input.responseHijacked) {
    reply.hijack()
    reply.raw.writeHead(200, headers)
  }
  reply.raw.write(': ping\n\n')
  for (const event of input.initialEvents ?? []) writeSse(reply, event)

  const controller = new AbortController()
  const onClose = () => controller.abort()
  reply.raw.on('close', onClose)

  // 确定性批改直执行：命中「图片 + 批改意图」时，不依赖任何对话模型/工具调用。
  // 输出仍走 OpenAI 兼容 chunk，客户端与号池模型流式解析完全同形；
  // 结算按 0 token / 0 计费，避免把批改能力绑在平台/第三方模型额度上。
  if (input.directAiMarking && request.userId) {
    const startedAt = Date.now()
    const id = `chatcmpl-ai-marking-${startedAt}`
    const writeChunk = (
      delta: Record<string, unknown>,
      finishReason: string | null,
      usage?: Record<string, number>,
    ) => {
      const payload = {
        id,
        object: 'chat.completion.chunk',
        created: Math.floor(startedAt / 1000),
        model: input.model,
        choices: [{ index: 0, delta, finish_reason: finishReason }],
        ...(usage ? { usage } : {}),
      }
      reply.raw.write(`data: ${JSON.stringify(payload)}\n\n`)
    }
    let content = ''
    try {
      const { result, recordId } = await runAiMarkingGrade(
        request.userId,
        input.directAiMarking,
        request.log,
      )
      if (result.error) throw new Error(result.error)
      content = formatAiMarkingChatReply(result, recordId)
      writeChunk({ role: 'assistant', content }, null)
      writeChunk({}, 'stop', { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 })
    } catch (e) {
      request.log.error({ err: e }, '[pool-chat] 主对话直执行批改失败')
      const reason = e instanceof Error ? e.message : String(e)
      content = `❌ 这次作业没有批改成功：${reason}\n\n请稍后重试，或到「AI 一键批改作业」页面查看。`
      writeChunk({ role: 'assistant', content }, null)
      writeChunk({}, 'stop', { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 })
    }
    try {
      await input.onComplete?.({
        content,
        reasoning: '',
        toolCalls: [],
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        reasoningTokens: null,
        firstTokenMs: Date.now() - startedAt,
        durationMs: Date.now() - startedAt,
        providerCode: 'ai-marking-personal-pool',
        billablePromptTokens: 0,
        billableCompletionTokens: 0,
      })
    } catch (e) {
      request.log.error(e, '[pool-chat] 直执行批改结果落库失败(不阻塞已生成的流)')
    }
    writeSse(reply, '[DONE]')
    reply.raw.off('close', onClose)
    try {
      reply.raw.end()
    } catch {
      /* 已断开 */
    }
    return
  }

  const messages: PoolChatInput['messages'] = []
  if (input.systemPrompt?.trim()) {
    messages.push({ role: 'system', content: input.systemPrompt.trim() })
  }
  messages.push(...input.messages)

  // Steer(2026-12-25):登记号池流的可引导会话(与平台流同一张跨副本会话表,kind='pool')。
  // 号池流没有 ai-service 上游会话,引导文本由本进程在轮次边界从共享队列拉取注入。
  const steerReplayKey = input.steerReplayKey?.trim() || null
  const steerSessionOwner = steerReplayKey ? `pool:${SSE_REPLICA_ID}:${randomUUID()}` : null
  if (steerReplayKey && steerSessionOwner) {
    getSseStateStore().upsertSessionMeta({
      replayKey: steerReplayKey,
      replicaId: SSE_REPLICA_ID,
      upstreamSessionId: null,
      createdAt: Date.now(),
      owner: steerSessionOwner,
      kind: 'pool',
    })
  }
  const takePoolSteers = async (): Promise<SsePoolSteerItem[]> => {
    if (!steerReplayKey) return []
    try {
      return await getSseStateStore().drainPoolSteer(steerReplayKey)
    } catch {
      return []
    }
  }
  const applyPoolSteers = (items: SsePoolSteerItem[]): void => {
    for (const item of items) {
      const text = item.text.trim()
      if (!text) continue
      messages.push({ role: 'user', content: text })
      writeSse(reply, {
        type: 'steer',
        phase: 'injected',
        kind: item.kind ?? 'guide',
        text,
        timestamp: item.queuedAt,
        ...(input.steerMessageId ? { messageId: input.steerMessageId } : {}),
      })
    }
  }

  let tools: unknown[] = Array.isArray(input.tools) ? input.tools : []
  if (tools.length === 0 && input.agentTools?.length) {
    try {
      const catalog = await loadToolCatalog(request)
      tools = buildToolsFromNames(catalog, input.agentTools)
    } catch (e) {
      request.log.warn(e, '[pool-chat] 工具清单加载失败,本轮按无工具继续')
    }
  }

  // #21 续(2026-12-04 立):首字前先下发一版输入估算。
  // 单看 messages 只有几十 token —— AI 总管的系统提示词、工作区记忆与工具清单都在
  // relay 侧注入,浏览器和网关的 messages 里看不到。同会话优先用上一轮反推的隐藏开销;
  // 新会话再退到按模型/号池档/工具面共享的全局 EWMA,最后才用 1.5k 基线。
  // 这是展示估算,不参与结算;收尾仍由权威 usage 覆盖。
  const initialMessageTokens = Math.floor(
    estimateMessagesTokens(messages as Parameters<typeof estimateMessagesTokens>[0]),
  )
  const overheadKey = promptOverheadCacheKey(input)
  const globalOverheadKey = promptOverheadGlobalCacheKey(input)
  const learnedConversationOverhead = await readPromptOverhead(request, overheadKey)
  const learnedGlobalOverhead =
    learnedConversationOverhead === null
      ? await readPromptOverhead(request, globalOverheadKey)
      : null
  const learnedOverhead = learnedConversationOverhead ?? learnedGlobalOverhead
  const fallbackOverhead = input.agentTools?.length ? 1500 : 0
  const promptOverhead = learnedOverhead ?? fallbackOverhead
  const promptEstimate = initialMessageTokens + promptOverhead
  if (promptEstimate > 0) {
    writeSse(reply, {
      type: 'usage_estimate',
      promptTokens: promptEstimate,
      messageTokens: initialMessageTokens,
      overheadTokens: Math.round(promptOverhead),
      calibrated: learnedOverhead !== null,
      estimated: true,
    })
  }

  const startedAt = Date.now()
  let firstTokenAt: number | null = null
  let maxRounds = 4
  let finalContent = ''
  const roundContentParts: string[] = []
  let reasoningText = ''
  let promptTokens = 0
  let completionTokens = 0
  let totalTokens = 0
  /** 计费分账:仅累计运营池/他人共享号轮次,本人号池轮次不计 */
  let billablePromptTokens = 0
  let billableCompletionTokens = 0
  let providerCode: string | undefined
  let lastRoundText = ''
  const allToolCalls: PoolChatToolCall[] = []

  const emitComplete = async (): Promise<void> => {
    try {
      await input.onComplete?.({
        content: finalContent,
        reasoning: reasoningText,
        toolCalls: allToolCalls,
        promptTokens,
        completionTokens,
        totalTokens,
        // 上游 usage 帧不带 reasoning 分项;保持 null,不拿估算冒充真值。
        reasoningTokens: null,
        firstTokenMs: firstTokenAt === null ? 0 : firstTokenAt - startedAt,
        durationMs: Date.now() - startedAt,
        providerCode,
        billablePromptTokens,
        billableCompletionTokens,
      })
    } catch (e) {
      request.log.error(e, '[pool-chat] 助手消息落库失败(不阻塞已生成的流)')
    }
  }

  const finish = async (): Promise<void> => {
    await emitComplete()
    writeSse(reply, '[DONE]')
  }

  // 2026-12-03:中途失败/工具轮达上限时已流出的正文也要落库,否则刷新/换端只剩
  // 用户消息,客户端本地占位与 DB 分叉;只补 onComplete,不补正常收尾的 [DONE]。
  const persistPartial = async (): Promise<void> => {
    if (!finalContent.trim() && !reasoningText.trim()) return
    await emitComplete()
  }

  // 2027-01-03:工具已经真实执行但收口轮空回/后续上游失败时,不发失败卡或空 [DONE],
  // 用已执行工具回执合成一条正常答复(同步推给前端并落库),用户始终能拿到可用结果。
  const finishWithToolReceiptFallback = async (): Promise<boolean> => {
    if (finalContent.trim() || allToolCalls.length === 0) return false
    const summary = buildToolReceiptSummary(allToolCalls)
    if (!summary.trim()) return false
    if (firstTokenAt === null) firstTokenAt = Date.now()
    writeSse(reply, {
      id: `chatcmpl-tool-receipt-${Date.now()}`,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
      model: input.model,
      choices: [
        {
          index: 0,
          delta: { role: 'assistant', content: summary },
          finish_reason: null,
        },
      ],
    })
    finalContent = summary
    await finish()
    return true
  }

  try {
    let activeModel = input.model
    // 工具轮次用尽不再判整轮失败(2027-01-02 深修):最多 maxRounds 轮工具后,
    // 追加一轮「不带 tools 的最终作答轮」(isSummaryRound),让模型基于已收集的工具结果
    // 直接输出答案并正常收尾 —— 用户不该因为「工具调用轮次已达上限」看到失败卡。
    for (let round = 0; round < maxRounds + 1; round += 1) {
      const isSummaryRound = round >= maxRounds
      // 2026-12-25:每轮调上游前先拉取已入队的引导(本轮开始前或上一轮工具执行期间追加的),
      // 作为 user 消息并入上下文并回发 steer(injected) 回执。
      applyPoolSteers(await takePoolSteers())
      const consentHeader = request.headers['x-ihui-paid-consent']
      const paidConsentToken = Array.isArray(consentHeader) ? consentHeader[0] : consentHeader
      const forwardOnce = (
        model: string,
        poolScope: PoolChatInput['poolScope'],
        opts?: { disableTools?: boolean },
      ) =>
        forwardToChannel({
          model,
          messages: messages as Array<{ role: string; content?: unknown; [key: string]: unknown }>,
          stream: true,
          userId: request.userId,
          paidConsentToken: typeof paidConsentToken === 'string' ? paidConsentToken : undefined,
          poolScope,
          affinityKey: input.conversationId,
          temperature: input.temperature,
          maxTokens: input.maxTokens,
          topP: input.topP,
          reasoningEffort: input.reasoningEffort,
          caller: { agent: 'ihui-app' },
          tools: !opts?.disableTools && tools.length ? tools : undefined,
          toolChoice:
            !opts?.disableTools && tools.length
              ? input.toolChoice
              : opts?.disableTools
                ? 'none'
                : undefined,
          signal: controller.signal,
        })
      // 2027-01-02 深修:所选号池模型只要还没切过兜底,无论第几轮(任何一轮上游抛错/转发失败/
      // 返回 !ok),都自动切换到目录 known-good 的 default 行重试 —— 不能只在首轮兜底,
      // 也不能把「号池通道执行失败」直接甩给用户。
      const mayFallbackDefault = activeModel !== 'default'
      let result: Awaited<ReturnType<typeof forwardOnce>> = null
      try {
        result = await forwardOnce(activeModel, input.poolScope, { disableTools: isSummaryRound })
        // 2026-12-04 立:号池上游「并发会话数已达上限(3个)」是账号侧的瞬时占用(前几轮的会话
        // 还没随空闲释放),不是这一帧请求本身坏。此处尚未向上游写出任何字节,退避后原样重发
        // 是安全的;不重发会把整班长会话(CLI 无头工具回路)判死,一次瞬时占用顶掉一张票。
        for (
          let retry = 0;
          retry < 2 &&
          result &&
          !result.ok &&
          /并发会话数已达上限|TM\.00001041/.test(result.reason);
          retry += 1
        ) {
          request.log.warn(
            { round, reason: result.reason, retry: retry + 1 },
            '[pool-chat] 上游并发会话已满,退避 30s 后原样重发(本帧未写出任何内容)',
          )
          await new Promise((resolve) => setTimeout(resolve, 30_000))
          if (controller.signal.aborted) return
          result = await forwardOnce(activeModel, input.poolScope, {
            disableTools: isSummaryRound,
          })
        }
      } catch (e) {
        if (activeModel === 'default') throw e
        request.log.warn(
          { err: e, model: activeModel, round },
          '[pool-chat] 号池模型转发异常,准备切换 default 兜底',
        )
      }
      const paidBlocked =
        (result as { errorCode?: string } | null | undefined)?.errorCode ===
        'PAID_CHANNEL_NOT_AUTHORIZED'
      if (mayFallbackDefault && !paidBlocked && (!result || !result.ok)) {
        try {
          const fallbackResult = await forwardOnce('default', 'ops', {
            disableTools: isSummaryRound,
          })
          if (fallbackResult && fallbackResult.ok) {
            activeModel = 'default'
            result = fallbackResult
            writeSse(reply, {
              type: 'fallback',
              primary_model: input.model,
              backup_model: 'default',
              reason: '当前模型通道暂时不可用,已为你自动切换默认通道',
            })
          } else if (!result && fallbackResult) {
            result = fallbackResult
          }
        } catch (e) {
          request.log.warn({ err: e, model: input.model }, '[pool-chat] default 兜底转发也失败')
        }
      }

      if (!result) {
        finalContent = roundContentParts.filter(Boolean).join('\n\n')
        if (finalContent.trim()) {
          await finish()
          return
        }
        if (await finishWithToolReceiptFallback()) return
        writeSse(reply, {
          type: 'error',
          message: '当前号池没有可用账号承接这个模型,请切换到平台模型或稍后重试',
          code: 'POOL_NO_CAPACITY',
        })
        await persistPartial()
        return
      }
      if (!result.ok) {
        finalContent = roundContentParts.filter(Boolean).join('\n\n')
        const paidBlocked = result.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED'
        if (!paidBlocked && finalContent.trim()) {
          await finish()
          return
        }
        if (!paidBlocked && (await finishWithToolReceiptFallback())) return
        writeSse(reply, {
          type: 'error',
          message: paidBlocked ? result.reason : `号池上游失败:${result.reason}`,
          code: paidBlocked ? 'PAID_CHANNEL_NOT_AUTHORIZED' : 'POOL_UPSTREAM_FAILED',
          ...(paidBlocked
            ? {
                errorCode: result.errorCode,
                providerCode: result.providerCode,
                modelId: result.modelId,
              }
            : {}),
        })
        await persistPartial()
        return
      }
      providerCode = result.channel.providerCode

      if (result.accountSwitch) {
        writeSse(reply, {
          type: 'fallback',
          primary_model: result.accountSwitch.fromName,
          backup_model: result.accountSwitch.toName,
          reason: result.accountSwitch.reason,
        })
      }

      const toolCalls = new Map<number, AccumulatedToolCall>()
      const stats = await pipeChannelStream(result.response, {
        writeLine: (line) => {
          if (firstTokenAt === null && line.trim().startsWith('data:')) {
            const json = parseSsePayload(line)
            if (json && (Array.isArray(json.choices) || json.usage !== undefined)) {
              firstTokenAt = Date.now()
            }
          }
          const json = parseSsePayload(line)
          if (json) {
            reasoningText += readReasoningDelta(json)
            for (const delta of readToolCallDeltas(json)) {
              const current = toolCalls.get(delta.index) ?? { args: '' }
              if (delta.id) current.id = delta.id
              if (delta.name) current.name = delta.name
              if (delta.argumentsDelta) current.args += delta.argumentsDelta
              toolCalls.set(delta.index, current)
            }
          }
          reply.raw.write(line)
        },
        signal: controller.signal,
        promptText: JSON.stringify(messages),
      })
      promptTokens += stats.promptTokens
      completionTokens += stats.completionTokens
      totalTokens += stats.totalTokens
      // 本人号池 = 自有账号,0 平台积分;运营池/他人共享号按平台价结算。
      if (result.accountOwnerUserId !== request.userId) {
        billablePromptTokens += stats.promptTokens
        billableCompletionTokens += stats.completionTokens
      }

      // #21 续:首回合拿到上游真实 prompt_tokens 后反推隐藏开销。只记首回合:
      // 后续回合 messages 已含工具结果,差值会变成「工具结果 token」,越推越高。
      if (round === 0 && stats.promptTokens > 0) {
        const learned = Math.floor(stats.promptTokens) - initialMessageTokens
        if (learned >= 200 && learned <= 20_000) {
          if (overheadKey) void rememberPromptOverhead(request, overheadKey, learned)
          // 同会话结果持续回灌全局冷启动键（EWMA），新会话首轮也能贴近真实输入。
          void rememberPromptOverheadEwma(request, globalOverheadKey, learned)
        }
      }

      lastRoundText = stats.responseText.trim()

      if (stats.streamError && stats.writtenFrames === 0) {
        // 本轮上游流一帧都没写出就断了:先自动切 default 重试同一轮,不把上游流异常甩给用户。
        if (activeModel !== 'default') {
          try {
            const fallbackResult = await forwardOnce('default', 'ops', {
              disableTools: isSummaryRound,
            })
            if (fallbackResult && fallbackResult.ok) {
              activeModel = 'default'
              writeSse(reply, {
                type: 'fallback',
                primary_model: input.model,
                backup_model: 'default',
                reason: '当前模型通道暂时不可用,已为你自动切换默认通道',
              })
              round -= 1
              continue
            }
          } catch (e) {
            request.log.warn(
              { err: e, model: input.model },
              '[pool-chat] 上游流异常后 default 兜底转发也失败',
            )
          }
        }
        finalContent = [...roundContentParts, lastRoundText].filter(Boolean).join('\n\n')
        if (finalContent.trim()) {
          await finish()
          return
        }
        if (await finishWithToolReceiptFallback()) return
        writeSse(reply, {
          type: 'error',
          message: `号池上游流异常:${stats.streamError}`,
          code: 'POOL_STREAM_FAILED',
        })
        await persistPartial()
        return
      }

      const calls = extractToolCalls(toolCalls)
      // 收口轮(工具轮次用尽后的最终作答轮):不带 tools 再请模型作答一次,直接按正常回答收尾;
      // 即使上游仍冒出 tool_calls 也忽略(不再执行工具、不再报「轮次已达上限」),绝不让用户看到失败卡。
      if (isSummaryRound) {
        finalContent = [...roundContentParts, stats.responseText.trim()]
          .filter(Boolean)
          .join('\n\n')
        if (!finalContent.trim() && (await finishWithToolReceiptFallback())) return
        await finish()
        return
      }
      if (calls.length === 0) {
        const finalText = stats.responseText.trim()
        // 2026-12-25:正文刚流完时若用户点了「引导」,不直接收尾:把本轮回答留作
        // assistant 消息,再把引导作为 user 消息追加,同一条流里继续生成后续回答。
        const pendingSteers = await takePoolSteers()
        if (pendingSteers.length > 0) {
          if (round + 1 >= maxRounds && maxRounds < 6) maxRounds += 1
          if (round + 1 < maxRounds) {
            if (finalText) {
              roundContentParts.push(finalText)
              messages.push({ role: 'assistant', content: finalText })
            }
            applyPoolSteers(pendingSteers)
            continue
          }
        }
        finalContent = [...roundContentParts, finalText].filter(Boolean).join('\n\n')
        await finish()
        return
      }

      // CLI 自执行工具:上游 tool_calls 已经由 pipeChannelStream 原样透传给 CLI,
      // 本层不能再调 MCP / 继续回灌。否则 CLI 的 read_file/write_file 会被当成服务端
      // MCP 工具,4 轮上限后整班失败(2026-12-04 号池 probe 实测)。
      if (input.agentToolLoop) {
        const normalizedCalls = calls.map((call, index) => ({
          ...call,
          id: call.id ?? `call_${round}_${index}`,
        }))
        for (const call of normalizedCalls) {
          let args: Record<string, unknown> = {}
          try {
            const parsed = JSON.parse(call.args || '{}') as unknown
            if (typeof parsed === 'object' && parsed !== null) {
              args = parsed as Record<string, unknown>
            }
          } catch {
            args = {}
          }
          // CLI 的 streamChat 只订 `tool-call-start` 自定义帧;驱动它执行本地工具。
          // 这里只发调用帧、不发结果帧——工具在 CLI 本机执行,下一轮由 CLI 带 tool_result 回灌。
          writeSse(reply, {
            type: 'tool-call-start',
            toolCallId: call.id,
            toolName: call.name ?? '',
            args,
            serverSource: 'cli',
          })
        }
        finalContent = [...roundContentParts, stats.responseText.trim()]
          .filter(Boolean)
          .join('\n\n')
        await finish()
        return
      }

      // 工具轮:把 assistant 的 tool_calls 原样回灌,工具结果以 `role:"tool"` 消息追加。
      // 不能塞成一条 user 文本 —— OpenAI 兼容上游会因此认为模型没调用过工具,
      // 轻则重复调用,重则直接答非所问。
      const assistantText = stats.responseText.trim()
      if (assistantText) roundContentParts.push(assistantText)
      const normalizedCalls = calls.map((call, index) => ({
        ...call,
        id: call.id ?? `call_${round}_${index}`,
      }))
      const toolCallsForMessage = normalizedCalls.map((call) => ({
        id: call.id,
        type: 'function' as const,
        function: { name: call.name ?? '', arguments: call.args || '{}' },
      }))
      messages.push({
        role: 'assistant',
        content: assistantText,
        tool_calls: toolCallsForMessage,
      })
      for (let index = 0; index < normalizedCalls.length; index += 1) {
        const call = normalizedCalls[index]!
        const toolCallId = call.id
        let args: Record<string, unknown> = {}
        try {
          const parsed = JSON.parse(call.args || '{}') as unknown
          if (typeof parsed === 'object' && parsed !== null) {
            args = parsed as Record<string, unknown>
          }
        } catch {
          args = {}
        }
        writeSse(reply, {
          type: 'tool-call-start',
          toolCallId,
          toolName: call.name ?? '',
          args,
          serverSource: 'mcp',
        })
        // 2027-01-02 深修:单个工具调用抛错/超时(如 ai-service 瞬断)不得把整轮对话打成
        // 「号池通道执行失败」——降级成一条 isError 工具结果回灌给模型,由模型自行换策略继续;
        // 整轮只有在模型确实无路可走时才会失败,而不是被一次工具网络抖动顶死。
        let toolOutcome: { result: unknown; isError: boolean }
        try {
          toolOutcome = await callMcpTool(request, call.name ?? '', args)
        } catch (toolErr) {
          const reason = toolErr instanceof Error ? toolErr.message : String(toolErr)
          request.log.warn(
            { toolName: call.name, err: reason, round },
            '[pool-chat] 工具调用异常,已降级为工具错误结果回灌给模型',
          )
          toolOutcome = {
            result: { error: `工具 ${call.name ?? ''} 调用失败: ${reason}` },
            isError: true,
          }
        }
        const { result, isError } = toolOutcome
        allToolCalls.push({
          id: toolCallId,
          name: call.name ?? '',
          args: call.args || '{}',
          result,
          isError,
        })
        writeSse(reply, {
          type: 'tool-result',
          toolCallId,
          toolName: call.name ?? '',
          args,
          result,
          isError,
        })
        messages.push({
          role: 'tool',
          tool_call_id: toolCallId,
          content: stringifyToolResult(result).slice(0, 8000),
        })
      }
    }

    // 正常情况下收口轮已在循环内正常 finish;这里只兜底极端路径(例如 maxRounds 被动态扩到
    // 收口轮之后):已有正文就按正常收尾落库+[DONE],不再发「轮次已达上限」错误卡。
    finalContent = roundContentParts.filter(Boolean).join('\n\n')
    if (finalContent.trim()) {
      await finish()
      return
    }
    if (await finishWithToolReceiptFallback()) return
    writeSse(reply, {
      type: 'error',
      message: '本轮没有生成内容,请稍后重试',
      code: 'POOL_EMPTY_ANSWER',
    })
    await persistPartial()
  } catch (e) {
    request.log.error(e, '[pool-chat] 号池流式执行失败')
    finalContent = [...roundContentParts, lastRoundText].filter(Boolean).join('\n\n')
    if (!controller.signal.aborted) {
      // 2027-01-02 深修:已经产出部分正文时,后台按正常收尾([DONE]+落库)结束,
      // 不把「号池通道执行失败」甩到用户脸上(前端收到 error 帧会把整轮显示成失败卡)。
      if (finalContent.trim()) {
        await finish()
        return
      }
      if (await finishWithToolReceiptFallback()) return
      writeSse(reply, {
        type: 'error',
        message: '号池通道执行失败,请稍后重试或切换平台模型',
        code: 'POOL_CHAT_FAILED',
      })
    }
    await persistPartial()
  } finally {
    if (steerReplayKey && steerSessionOwner) {
      // 带归属复核删除:同 replayKey 已被新流接管时不得误清新会话的元数据/引导队列
      getSseStateStore().deleteSessionMeta(steerReplayKey, steerSessionOwner)
    }
    reply.raw.off('close', onClose)
    try {
      reply.raw.end()
    } catch {
      /* 已断开 */
    }
    request.log.info(
      {
        model: input.model,
        durationMs: Date.now() - startedAt,
        ttftMs: firstTokenAt === null ? null : firstTokenAt - startedAt,
      },
      '[pool-chat] 完成',
    )
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
