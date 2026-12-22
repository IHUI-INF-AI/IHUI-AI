// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { isRecord } from '@ihui/shared/utils/record-guard'
import { estimateTextTokens } from '../utils/token-estimate.js'
import { finiteNumberOrUndefined as pick } from '@ihui/shared/utils/number-guard'

/**
 * Anthropic Messages ↔ OpenAI Chat Completions 转换层(2026-07-31 立,P0-6)。
 *
 * 让 Claude SDK(anthropic-sdk-python / @anthropic-ai/sdk)用户无需改代码即可接入
 * IHUI 网关:API 层接收 Anthropic Messages 原生格式 → 转 OpenAI 格式走现有
 * relay 调用链(ai-service /api/llm/complete[/stream])→ 响应/SSE 转回 Anthropic 格式。
 *
 * 设计要点:
 * - 类型自包含在本文件,不依赖 @ihui/types,避免与其他 subagent 改 packages/types 冲突。
 * - 禁用 any,用 unknown + 类型守卫(AGENTS.md §3)。
 * - 4 个纯函数 + 1 个流式状态机工厂,无副作用,便于单测。
 * - ai-service 已有 protocol_adapter.py(P0-2a),但 API 层走 v1-public relay 调用链,
 *   不直接调 ai-service,故本文件是 TS 版独立实现(不复用 Python 版)。
 */

import { randomBytes, randomUUID } from 'node:crypto'

// =============================================================================
// Anthropic 端类型(自包含,只覆盖 IHUI 网关需要字段子集)
// =============================================================================

interface AnthropicTextBlock {
  type: 'text'
  text: string
}

interface AnthropicToolUseBlock {
  type: 'tool_use'
  id: string
  name: string
  input: unknown
}

interface AnthropicToolResultBlock {
  type: 'tool_result'
  tool_use_id: string
  content: string | Array<{ type: 'text'; text: string }>
}

type AnthropicContentBlock = AnthropicTextBlock | AnthropicToolUseBlock | AnthropicToolResultBlock

/**
 * F-726③(2026-11-16):Anthropic thinking block(流式)。
 * 上游 OpenAI 兼容流的 delta.reasoning_content 归一为 Claude SDK 的 thinking block。
 */
interface AnthropicThinkingBlock {
  type: 'thinking'
  thinking: string
}

export interface AnthropicMessage {
  role: 'user' | 'assistant'
  content: string | AnthropicContentBlock[]
}

interface AnthropicTool {
  name: string
  description?: string
  input_schema: Record<string, unknown>
}

interface AnthropicToolChoice {
  type: 'auto' | 'any' | 'tool'
  name?: string
}

export interface AnthropicMessagesRequest {
  model: string
  messages: AnthropicMessage[]
  system?: string | Array<{ type: 'text'; text: string }>
  max_tokens: number
  tools?: AnthropicTool[]
  tool_choice?: AnthropicToolChoice
  stream?: boolean
  temperature?: number
  top_p?: number
  stop_sequences?: string[]
  metadata?: Record<string, unknown>
}

interface AnthropicMessagesResponse {
  id: string
  type: 'message'
  role: 'assistant'
  model: string
  content: Array<AnthropicTextBlock | AnthropicToolUseBlock>
  stop_reason: 'end_turn' | 'max_tokens' | 'tool_use' | 'stop_sequence' | 'refusal'
  stop_sequence: string | null
  usage: { input_tokens: number; output_tokens: number }
}

// =============================================================================
// OpenAI 端类型(自包含子集)
// =============================================================================

interface OpenAIChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  /** OpenAI tool_calls(assistant 调用工具时) */
  tool_calls?: Array<{
    id: string
    type: 'function'
    function: { name: string; arguments: string }
  }>
  /** OpenAI tool 角色消息携带的 tool_call_id */
  tool_call_id?: string
}

interface OpenAITool {
  type: 'function'
  function: {
    name: string
    description?: string
    parameters: Record<string, unknown>
  }
}

export interface OpenAIChatRequest {
  model: string
  messages: OpenAIChatMessage[]
  max_tokens?: number
  tools?: OpenAITool[]
  /** Anthropic 的 any 对应 OpenAI 的 required（必须调用某个工具） */
  tool_choice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } }
  stream?: boolean
  temperature?: number
  top_p?: number
  stop?: string[]
  metadata?: Record<string, unknown>
}

export interface OpenAIChatResponse {
  id: string
  object?: string
  created?: number
  model?: string
  choices: Array<{
    index: number
    message: {
      role: string
      content: string | null
      tool_calls?: Array<{
        id: string
        type: 'function'
        function: { name: string; arguments: string }
      }>
    }
    finish_reason: string
  }>
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
    /** F-726①(2026-11-16):prompt cache 命中读取 token(OpenAI prompt_tokens_details.cached_tokens) */
    prompt_tokens_details?: { cached_tokens?: number }
    /** F-726①(2026-11-16):prompt cache 创建写入 token(Anthropic/混合上游) */
    cache_creation_input_tokens?: number
  }
}

export interface OpenAIChatChunk {
  id: string
  object?: string
  created?: number
  model?: string
  choices: Array<{
    index: number
    delta: {
      role?: string
      content?: string | null
      tool_calls?: Array<{
        index: number
        id?: string
        type?: string
        function?: { name?: string; arguments?: string }
      }>
    }
    finish_reason: string | null
  }>
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
    /** F-726①(2026-11-16):prompt cache 命中读取 token(OpenAI prompt_tokens_details.cached_tokens) */
    prompt_tokens_details?: { cached_tokens?: number }
    /** F-726①(2026-11-16):prompt cache 创建写入 token(Anthropic/混合上游) */
    cache_creation_input_tokens?: number
  }
}

// =============================================================================
// Anthropic SSE 事件类型
// =============================================================================

export type AnthropicSSEEvent =
  | {
      type: 'message_start'
      message: {
        id: string
        type: 'message'
        role: 'assistant'
        model: string
        content: []
        stop_reason: null
        stop_sequence: null
        usage: { input_tokens: number; output_tokens: number }
      }
    }
  | {
      type: 'content_block_start'
      index: number
      content_block: AnthropicTextBlock | AnthropicToolUseBlock | AnthropicThinkingBlock
    }
  | {
      type: 'content_block_delta'
      index: number
      delta:
        | { type: 'text_delta'; text: string }
        | { type: 'input_json_delta'; partial_json: string }
        | { type: 'thinking_delta'; thinking: string }
    }
  | { type: 'content_block_stop'; index: number }
  | {
      type: 'message_delta'
      delta: { stop_reason: string; stop_sequence: string | null }
      usage: { output_tokens: number }
    }
  | { type: 'message_stop' }

// =============================================================================
// 类型守卫工具(禁用 any,用 unknown + 守卫)
// =============================================================================

// =============================================================================
// 1. Anthropic Messages 请求 → OpenAI Chat Completions 请求
// =============================================================================

/**
 * 将 Anthropic content block 数组转为 OpenAI 消息片段。
 * - text block → 拼接到文本
 * - tool_use(assistant)→ 转为 OpenAI assistant tool_calls(单独返回)
 * - tool_result(user)→ 转为 OpenAI tool 角色消息(单独返回,不拼文本)
 *
 * 返回 [文本片段, 额外 OpenAI 消息数组]。文本为空时返回 ''。
 */
function flattenAnthropicContent(content: AnthropicContentBlock[]): {
  text: string
  toolCalls: NonNullable<OpenAIChatMessage['tool_calls']>
  toolMessages: OpenAIChatMessage[]
} {
  const textParts: string[] = []
  const toolCalls: NonNullable<OpenAIChatMessage['tool_calls']> = []
  const toolMessages: OpenAIChatMessage[] = []

  for (const block of content) {
    if (block.type === 'text') {
      textParts.push(block.text)
    } else if (block.type === 'tool_use') {
      toolCalls.push({
        id: block.id,
        type: 'function',
        function: {
          name: block.name,
          arguments:
            typeof block.input === 'string' ? block.input : JSON.stringify(block.input ?? {}),
        },
      })
    } else if (block.type === 'tool_result') {
      const resultText =
        typeof block.content === 'string'
          ? block.content
          : Array.isArray(block.content)
            ? block.content.map((c) => c.text).join('\n')
            : ''
      toolMessages.push({
        role: 'tool',
        content: resultText,
        tool_call_id: block.tool_use_id,
      })
    }
  }

  return { text: textParts.join('\n'), toolCalls, toolMessages }
}

/**
 * Anthropic Messages 请求 → OpenAI Chat Completions 请求。
 *
 * 转换规则:
 * - system 字段(Anthropic 顶层)→ messages[0] {role:'system'}(OpenAI)
 * - messages[].content(string)→ {role, content: string}
 * - messages[].content(array of content_block)→ 拼接 text blocks 为 string,
 *   tool_use → OpenAI assistant tool_calls,tool_result → OpenAI tool 角色消息
 * - max_tokens → max_tokens(同名)
 * - tools(Anthropic)→ tools(OpenAI function 格式)
 * - tool_choice → tool_choice
 * - stream → stream
 * - stop_sequences → stop
 * - top_p → top_p,temperature → temperature
 */
export function anthropicRequestToOpenAI(input: AnthropicMessagesRequest): OpenAIChatRequest {
  const messages: OpenAIChatMessage[] = []

  // system → messages[0]
  if (input.system !== undefined) {
    const sysText =
      typeof input.system === 'string'
        ? input.system
        : Array.isArray(input.system)
          ? input.system
              .map((s) => (isRecord(s) && typeof s.text === 'string' ? s.text : ''))
              .join('\n')
          : ''
    if (sysText) messages.push({ role: 'system', content: sysText })
  }

  // messages 转换
  for (const msg of input.messages) {
    if (typeof msg.content === 'string') {
      messages.push({ role: msg.role, content: msg.content })
      continue
    }

    // content block 数组
    const { text, toolCalls, toolMessages } = flattenAnthropicContent(msg.content)
    if (msg.role === 'assistant') {
      const assistantMsg: OpenAIChatMessage = {
        role: 'assistant',
        content: text || '',
      }
      if (toolCalls.length > 0) assistantMsg.tool_calls = toolCalls
      messages.push(assistantMsg)
    } else {
      // user 角色:text 作为 user 消息,tool_result 作为 tool 消息
      if (text) messages.push({ role: 'user', content: text })
      // tool_result 消息放在 user 消息之后(OpenAI 要求 tool 消息跟在 assistant tool_calls 之后)
      for (const tm of toolMessages) messages.push(tm)
    }
  }

  const out: OpenAIChatRequest = {
    model: input.model,
    messages,
  }
  if (input.max_tokens !== undefined) out.max_tokens = input.max_tokens
  if (input.temperature !== undefined) out.temperature = input.temperature
  if (input.top_p !== undefined) out.top_p = input.top_p
  if (input.stop_sequences && input.stop_sequences.length > 0) out.stop = input.stop_sequences
  if (input.stream !== undefined) out.stream = input.stream
  if (input.metadata !== undefined) out.metadata = input.metadata

  if (input.tools && input.tools.length > 0) {
    out.tools = input.tools.map((t) => ({
      type: 'function' as const,
      function: {
        name: t.name,
        ...(t.description !== undefined ? { description: t.description } : {}),
        parameters: t.input_schema,
      },
    }))
  }

  if (input.tool_choice) {
    if (input.tool_choice.type === 'auto') out.tool_choice = 'auto'
    // Anthropic 的 any = 必须调用某个工具（OpenAI 对应 required，不是 auto）
    else if (input.tool_choice.type === 'any') out.tool_choice = 'required'
    else if (input.tool_choice.type === 'tool' && input.tool_choice.name) {
      out.tool_choice = { type: 'function', function: { name: input.tool_choice.name } }
    }
  }

  return out
}

// =============================================================================
// 2. OpenAI Chat 响应 → Anthropic Messages 响应(非流式)
// =============================================================================

const FINISH_REASON_MAP: Record<string, AnthropicMessagesResponse['stop_reason']> = {
  stop: 'end_turn',
  length: 'max_tokens',
  tool_calls: 'tool_use',
  function_call: 'tool_use',
  // F-295:拒答(content_filter)必须如实报成 refusal,不得洗成"正常说完"(end_turn)
  content_filter: 'refusal',
}

/**
 * OpenAI Chat 响应 → Anthropic Messages 响应(非流式)。
 *
 * - choices[0].message.content → content: [{type:'text', text}]
 * - choices[0].message.tool_calls → 追加 {type:'tool_use', id, name, input}
 * - finish_reason → stop_reason 映射(stop→end_turn, length→max_tokens, tool_calls→tool_use)
 * - usage.prompt_tokens → usage.input_tokens
 * - usage.completion_tokens → usage.output_tokens
 */
export function openAIResponseToAnthropic(
  resp: OpenAIChatResponse,
  model: string,
): AnthropicMessagesResponse {
  const choice = resp.choices?.[0]
  const msg = choice?.message
  const content: Array<AnthropicTextBlock | AnthropicToolUseBlock> = []

  if (msg) {
    if (typeof msg.content === 'string' && msg.content.length > 0) {
      content.push({ type: 'text', text: msg.content })
    } else if (typeof msg.content === 'string' && msg.content.length === 0) {
      // 空文本 + 有 tool_calls 时不push空 text block(Anthropic 习惯)
    }
    if (Array.isArray(msg.tool_calls)) {
      for (const tc of msg.tool_calls) {
        let parsedInput: unknown = {}
        try {
          parsedInput = tc.function.arguments ? JSON.parse(tc.function.arguments) : {}
        } catch {
          parsedInput = tc.function.arguments
        }
        content.push({
          type: 'tool_use',
          id: tc.id,
          name: tc.function.name,
          input: parsedInput,
        })
      }
    }
  }

  const finishReason = choice?.finish_reason ?? 'stop'
  const stopReason = FINISH_REASON_MAP[finishReason] ?? 'end_turn'

  const inputTokens = resp.usage?.prompt_tokens ?? 0
  const outputTokens = resp.usage?.completion_tokens ?? 0

  return {
    id: resp.id || `msg_${Date.now()}`,
    type: 'message',
    role: 'assistant',
    model: resp.model ?? model,
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: {
      input_tokens: typeof inputTokens === 'number' ? inputTokens : 0,
      output_tokens: typeof outputTokens === 'number' ? outputTokens : 0,
    },
  }
}

// =============================================================================
// 3 & 4. 流式状态机 + OpenAI Chat 流式 chunk → Anthropic SSE 事件数组
// =============================================================================

export interface PendingToolCall {
  /** 调用序号：按首次出现排序，也是 block 的发射顺序 */
  seq: number
  /** 上游 OpenAI 的 tool_calls[].index（同一帧内区分多路工具） */
  toolIndex: number
  id: string
  name: string
  /** 累计参数（分片拼起来） */
  args: string
  /** 已开出的 block index；null 表示还没开 */
  block: number | null
  closed: boolean
  /** 同一 toolIndex 换了 id 之后，旧调用冻结，不再接收参数 */
  frozen: boolean
}

interface StreamStateOptions {
  /**
   * 工具参数的分片策略（第三十八轮）：
   *
   * - `incremental`（默认）：第一个出现的工具调用边到边发 `input_json_delta`，
   *   后续并行的工具先缓冲，等前面的 block 关闭后按序号一次性发出。
   *   常见单工具场景保住实时感，同时保证"同一时刻只有一个 block 打开"。
   * - `buffered`：所有工具参数缓冲到本轮结束再发。好处是能在发射前校验参数完整性，
   *   上游因 max_tokens 截断的工具调用直接不发，客户端不会拿到一个解析不了的 tool_use。
   */
  toolArgsMode?: 'incremental' | 'buffered'
}

export interface StreamState {
  messageStarted: boolean
  /** 是否有 block 处于打开状态（Anthropic 同一时刻只允许一个） */
  contentBlockStarted: boolean
  /** 下一个可用的 content block index（每开一个 block +1） */
  blockIndex: number
  model: string
  /** 累计已发送的文本字符数(用于估算 output_tokens) */
  outputChars: number
  /** 已发送的 message id(Anthropic message_start 用) */
  messageId: string
  /** 当前是否有 tool_use block 处于打开状态 */
  toolUseStarted: boolean
  /** 当前 tool_use 的 id / name(流式累计) */
  currentToolUseId: string
  currentToolUseName: string
  /**
   * 兼容保留：按 OpenAI `tool_calls[].index` 记录该路工具最后开出的 block。
   * 第三十八轮起 block 的发射受"同一时刻只能打开一个"约束，
   * 真正的主键是调用序号（见 `toolCalls`）。
   */
  toolCallBlockByIndex: Map<number, { block: number; open: boolean }>
  /** reasoning_content → thinking block 是否已 start */
  reasoningBlockStarted: boolean
  /** 当前打开的 block：类型 + index；工具块还带调用序号 */
  openBlock: {
    index: number
    kind: 'text' | 'thinking' | 'tool_use'
    callSeq?: number
  } | null
  /** 本轮出现过的全部工具调用，按首次出现排序 */
  toolCalls: PendingToolCall[]
  /** OpenAI tool_calls[].index → 调用序号，用来把续片接到同一路调用 */
  toolCallIndexSeq: Map<number, number>
  nextCallSeq: number
  /**
   * 因为目标 block 已经关闭而无法回补的参数分片长度。
   * 顺序协议的结构性上限：block 关了就不能再往里写。计数上报，不静默吞。
   */
  droppedToolArgChars: number
  /** 参数被截断（不完整 JSON）而整枚丢弃的工具调用数 */
  droppedToolCalls: number
  /**
   * 已经真的发出过 content_block_start 的 tool_use 块数。
   * 收尾时判断"上游说在调工具、但一个 tool_use 都没发出去"只能看这个累计值 ——
   * 增量模式下工具块在分片到达时就开好了，收尾的 flush 枚数是 0，不能当成"没发"。
   */
  emittedToolBlocks: number
  toolArgsMode: 'incremental' | 'buffered'
}

export function createStreamState(model: string, options?: StreamStateOptions): StreamState {
  return {
    messageStarted: false,
    contentBlockStarted: false,
    blockIndex: 0,
    model,
    outputChars: 0,
    // 2026-08-02 P2 安全加固：用 CSPRNG 替换 Math.random，防止 messageId 被预测
    messageId: `msg_${Date.now()}_${randomBytes(6).toString('hex')}`,
    toolUseStarted: false,
    currentToolUseId: '',
    currentToolUseName: '',
    toolCallBlockByIndex: new Map<number, { block: number; open: boolean }>(),
    reasoningBlockStarted: false,
    openBlock: null,
    toolCalls: [],
    toolCallIndexSeq: new Map<number, number>(),
    nextCallSeq: 0,
    droppedToolArgChars: 0,
    droppedToolCalls: 0,
    emittedToolBlocks: 0,
    toolArgsMode: options?.toolArgsMode ?? 'incremental',
  }
}

/** 参数串是不是一个 JSON 对象（空串按"未给参数"处理，视为合法） */
function isJsonObjectText(text: string): boolean {
  if (text.trim().length === 0) return true
  try {
    const parsed: unknown = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
  } catch {
    return false
  }
}

/**
 * 关闭当前打开的 block（如果有）。
 * 顺序协议要求：开下一个 block 之前，先把上一个 stop 掉。
 */
function closeOpenBlock(state: StreamState, events: AnthropicSSEEvent[]): void {
  const open = state.openBlock
  if (!open) return
  events.push({ type: 'content_block_stop', index: open.index })
  if (open.kind === 'tool_use') {
    const call = state.toolCalls.find((c) => c.seq === open.callSeq)
    if (call) {
      call.closed = true
      const tracked = state.toolCallBlockByIndex.get(call.toolIndex)
      if (tracked && tracked.block === open.index) tracked.open = false
    }
    state.toolUseStarted = false
    state.currentToolUseId = ''
    state.currentToolUseName = ''
  }
  if (open.kind === 'thinking') state.reasoningBlockStarted = false
  state.contentBlockStarted = false
  state.openBlock = null
}

/** 打开一个 block（调用方保证此刻没有别的 block 开着） */
function openStreamBlock(
  state: StreamState,
  events: AnthropicSSEEvent[],
  kind: 'text' | 'thinking' | 'tool_use',
  contentBlock: AnthropicTextBlock | AnthropicToolUseBlock | AnthropicThinkingBlock,
  callSeq?: number,
): number {
  const index = state.blockIndex
  state.blockIndex += 1
  state.openBlock = { index, kind, ...(callSeq === undefined ? {} : { callSeq }) }
  events.push({ type: 'content_block_start', index, content_block: contentBlock })
  state.contentBlockStarted = true
  if (kind === 'thinking') state.reasoningBlockStarted = true
  if (kind === 'tool_use') {
    state.emittedToolBlocks += 1
    state.toolUseStarted = true
    state.currentToolUseId = contentBlock.type === 'tool_use' ? contentBlock.id : ''
    state.currentToolUseName = contentBlock.type === 'tool_use' ? contentBlock.name : ''
  }
  return index
}

/**
 * 把"最早出现的、还没开 block 的"工具调用提升为打开状态（incremental 模式用）。
 * 文本/思维链块会让位给工具块；已经在开工具块时什么都不做（并行工具排队）。
 */
function promoteNextToolCall(state: StreamState, events: AnthropicSSEEvent[]): void {
  if (state.openBlock?.kind === 'tool_use') return
  const next = state.toolCalls.find((c) => !c.closed && !c.frozen && c.block === null)
  if (!next) return
  if (state.openBlock) closeOpenBlock(state, events)
  const index = openStreamBlock(
    state,
    events,
    'tool_use',
    { type: 'tool_use', id: next.id, name: next.name, input: {} },
    next.seq,
  )
  next.block = index
  state.toolCallBlockByIndex.set(next.toolIndex, { block: index, open: true })
  if (next.args.length > 0) {
    events.push({
      type: 'content_block_delta',
      index,
      delta: { type: 'input_json_delta', partial_json: next.args },
    })
    state.outputChars += next.args.length
  }
}

/**
 * 收尾：把还排着队的工具调用按序号依次发出（start → 全量参数 → stop）。
 * 返回真正发出去的枚数；参数被截断（finish_reason=length）的直接丢弃并计数。
 */
function flushPendingToolCalls(
  state: StreamState,
  events: AnthropicSSEEvent[],
  finishReason: string,
): number {
  let emitted = 0
  for (const call of state.toolCalls) {
    // frozen 只表示"不再接收新参数"，已经攒下的参数照样要发出来
    if (call.closed || call.block !== null) continue
    const truncated = finishReason === 'length' && !isJsonObjectText(call.args)
    if (truncated) {
      call.closed = true
      state.droppedToolCalls += 1
      continue
    }
    const index = openStreamBlock(
      state,
      events,
      'tool_use',
      { type: 'tool_use', id: call.id, name: call.name, input: {} },
      call.seq,
    )
    call.block = index
    state.toolCallBlockByIndex.set(call.toolIndex, { block: index, open: true })
    if (call.args.length > 0) {
      events.push({
        type: 'content_block_delta',
        index,
        delta: { type: 'input_json_delta', partial_json: call.args },
      })
      state.outputChars += call.args.length
    }
    closeOpenBlock(state, events)
    emitted += 1
  }
  return emitted
}

/**
 * OpenAI Chat 流式 chunk → Anthropic SSE 事件数组。
 *
 * 转换规则:
 * - 首次调用:发 message_start
 * - delta.reasoning_content → thinking block + thinking_delta
 * - delta.content → text block + text_delta
 * - delta.tool_calls → tool_use block + input_json_delta
 * - finish_reason 非 null → 关掉打开的 block + message_delta(stop_reason) + message_stop
 *
 * 第三十八轮重写要点（协议一致性，见 anthropic-stream-conformance.ts）：
 * - **同一时刻只有一个 block 打开**。旧实现会 start 0、delta 0、start 1、delta 1、
 *   stop 0、stop 1 —— 客户端（官方 SDK / Claude Code）直接判流非法。
 * - **block index 严格递增**。旧的 `blockIndex` 在开块时自增、关块时又自增，
 *   文本→工具→再文本这类序列会跳过索引、stop 指向错误的 index。
 * - **并行工具按调用序号排队**。第一个工具实时发参数，后面的缓冲，前面的 block 关掉后
 *   再按序整段发出；交错到达的分片因此永远不会写进一个已经关掉的 block。
 *
 * 状态机：state 在调用间保持，函数 mutates state（引用传递，调用方持有同一对象）。
 */
export function openAIStreamChunkToAnthropicEvents(
  chunk: OpenAIChatChunk,
  state: StreamState,
  /** F-726①(2026-11-16):本 chunk 携带的上游真 usage,finish_reason 时 message_delta 用真值 */
  chunkUsage?: OpenAIChatChunk['usage'],
): AnthropicSSEEvent[] {
  const events: AnthropicSSEEvent[] = []
  const choice = chunk.choices?.[0]
  if (!choice) return events

  // 首次:message_start
  if (!state.messageStarted) {
    events.push({
      type: 'message_start',
      message: {
        id: state.messageId,
        type: 'message',
        role: 'assistant',
        model: state.model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: chunk.usage?.prompt_tokens ?? 0, output_tokens: 0 },
      },
    })
    state.messageStarted = true
  }

  const delta = choice.delta

  // F-726③(2026-11-16):reasoning_content → thinking block
  // ai-service / OpenAI 兼容上游把思维链放在 delta.reasoning_content;Claude SDK
  // 需要看到 thinking block(content_block_start type:'thinking' + thinking_delta)。
  if (typeof (delta as { reasoning_content?: unknown }).reasoning_content === 'string') {
    const reasoning = (delta as { reasoning_content: string }).reasoning_content
    if (reasoning.length > 0) {
      if (state.openBlock?.kind !== 'thinking') {
        closeOpenBlock(state, events)
        openStreamBlock(state, events, 'thinking', { type: 'thinking', thinking: '' })
      }
      const index = state.openBlock?.index ?? 0
      events.push({
        type: 'content_block_delta',
        index,
        delta: { type: 'thinking_delta', thinking: reasoning },
      })
      state.outputChars += reasoning.length
    }
  }

  // 文本内容
  if (typeof delta.content === 'string' && delta.content.length > 0) {
    if (state.openBlock?.kind !== 'text') {
      closeOpenBlock(state, events)
      openStreamBlock(state, events, 'text', { type: 'text', text: '' })
    }
    const index = state.openBlock?.index ?? 0
    events.push({
      type: 'content_block_delta',
      index,
      delta: { type: 'text_delta', text: delta.content },
    })
    state.outputChars += delta.content.length
  }

  // 工具调用（第三十八轮重写：单一打开 block + 按调用序号排队）
  if (Array.isArray(delta.tool_calls)) {
    for (const tc of delta.tool_calls) {
      const toolIndex = typeof tc.index === 'number' ? tc.index : 0
      const mappedSeq = state.toolCallIndexSeq.get(toolIndex)
      let call =
        mappedSeq === undefined ? undefined : state.toolCalls.find((c) => c.seq === mappedSeq)
      // 同一个 tool index 换了 id ⇒ 上游又起了一整帧新调用（ai-service tool-call-start 路径，
      // 每帧都把当轮工具全量重发一次）。旧调用冻结，新起一个调用序号。
      if (call && tc.id && call.id && tc.id !== call.id) {
        call.frozen = true
        call = undefined
      }
      if (!call) {
        const name = tc.function?.name
        if (!name) continue
        call = {
          seq: state.nextCallSeq,
          toolIndex,
          id: tc.id || `call_${randomUUID()}`,
          name,
          args: '',
          block: null,
          closed: false,
          frozen: false,
        }
        state.nextCallSeq += 1
        state.toolCalls.push(call)
        state.toolCallIndexSeq.set(toolIndex, call.seq)
      }
      const fragment = tc.function?.arguments
      if (typeof fragment === 'string' && fragment.length > 0) {
        if (call.closed || call.frozen) {
          // block 已关（或该调用已冻结）再来参数：顺序协议无法回补，计数上报
          state.droppedToolArgChars += fragment.length
        } else {
          call.args += fragment
          const open = state.openBlock
          if (open?.kind === 'tool_use' && open.callSeq === call.seq) {
            events.push({
              type: 'content_block_delta',
              index: open.index,
              delta: { type: 'input_json_delta', partial_json: fragment },
            })
            state.outputChars += fragment.length
          }
        }
      }
      if (state.toolArgsMode === 'incremental') promoteNextToolCall(state, events)
    }
  }

  // finish_reason：关掉打开的 block，把排队的工具按序发出，然后 message_delta + message_stop
  if (choice.finish_reason) {
    closeOpenBlock(state, events)
    const emittedTools = flushPendingToolCalls(state, events, choice.finish_reason)
    let stopReason = FINISH_REASON_MAP[choice.finish_reason] ?? 'end_turn'
    // 上游说"在调工具"，但一个 tool_use 块都没发出去（参数全被截断丢弃）——
    // 客户端拿到 tool_use 的 stop_reason 却无块可读会报错，按正常结束收尾。
    if (stopReason === 'tool_use' && state.emittedToolBlocks === 0 && state.toolCalls.length > 0) {
      stopReason = 'end_turn'
    }
    void emittedTools
    // F-726①(2026-11-16):优先用上游真 usage(prompt→input_tokens;completion→output_tokens),
    // 缺失字段才回退"字符 ÷ 4"估算。中文(≈1 字符/token)与 tool JSON 输出旧估算系统性少计 3~6 倍。
    const realCompletion = chunkUsage?.completion_tokens
    const estimatedOutputTokens = Math.max(1, Math.ceil(state.outputChars / 4))
    const outputTokens =
      typeof realCompletion === 'number' && Number.isFinite(realCompletion) && realCompletion >= 0
        ? Math.floor(realCompletion)
        : estimatedOutputTokens
    const realPrompt = chunkUsage?.prompt_tokens
    const inputTokens =
      typeof realPrompt === 'number' && Number.isFinite(realPrompt) && realPrompt >= 0
        ? Math.floor(realPrompt)
        : 0
    events.push({
      type: 'message_delta',
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: {
        output_tokens: outputTokens,
        // Anthropic message_delta.usage 允许累积 input_tokens(真值时上报,估算时不覆盖 message_start 的值)
        ...(chunkUsage?.prompt_tokens !== undefined ? { input_tokens: inputTokens } : {}),
      },
    })
    events.push({ type: 'message_stop' })
  }

  return events
}

// =============================================================================
// 辅助:SSE 序列化(路由层用)
// =============================================================================

/**
 * 将 AnthropicSSEEvent 序列化为 SSE 行(`event: type\ndata: json\n\n`)。
 * 路由层流式写出时调用此函数。
 */
export function serializeAnthropicSSEEvent(event: AnthropicSSEEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`
}

/**
 * 从上游 SSE 行中提取 OpenAI 风格 chunk(复用 v1-public 的 extractStreamText 逻辑,
 * 但包装为 OpenAIChatChunk 形状,便于喂给 openAIStreamChunkToAnthropicEvents)。
 *
 * 支持:
 * - Vercel AI SDK: 0:"text"
 * - SSE data: {choices:[{delta:{content}}]} / {delta:{content}} / {content} / {token} / string
 * - data: [DONE] → 返回 null
 */
/**
 * Anthropic Messages `count_tokens` 本地估算（2026-12-22，第 254 批）。
 * 复用全站唯一 token 估算口径 estimateTextTokens(CJK≈1 字/token,其余 4 字符/token)，
 * 只统计 system / messages / tools 的可读文本，跳过 image/document 的 base64 大字段
 * 并给图像/文档一个固定占位估算，避免把图片二进制算成海量文本 token。
 */
export interface AnthropicCountTokensInput {
  model?: string
  system?: unknown
  messages?: unknown
  tools?: unknown
  [key: string]: unknown
}

const ANTHROPIC_MEDIA_BLOCK_TOKENS = 1600
const ANTHROPIC_MESSAGE_OVERHEAD_TOKENS = 4

interface AnthropicCountAccumulator {
  texts: string[]
  fixedTokens: number
}

function addAnthropicText(acc: AnthropicCountAccumulator, value: unknown): void {
  if (typeof value === 'string' && value) acc.texts.push(value)
}

function addAnthropicToolInput(acc: AnthropicCountAccumulator, value: unknown): void {
  if (value === undefined || value === null) return
  try {
    const text = typeof value === 'string' ? value : JSON.stringify(value)
    if (text) acc.texts.push(text)
  } catch {
    // 不可序列化的输入忽略，不让估算端点 500
  }
}

function addAnthropicContentBlock(acc: AnthropicCountAccumulator, block: unknown): void {
  if (typeof block === 'string') {
    addAnthropicText(acc, block)
    return
  }
  if (!isRecord(block)) return
  const type = typeof block['type'] === 'string' ? block['type'] : ''
  if (type === 'image' || type === 'document') {
    // 文档若带纯文本 source 仍按文本计；其余媒体二进制固定占位，避免 base64 膨胀。
    const source = block['source']
    if (
      type === 'document' &&
      isRecord(source) &&
      typeof source['data'] === 'string' &&
      source['media_type'] === 'text/plain'
    ) {
      addAnthropicText(acc, source['data'])
    } else {
      acc.fixedTokens += ANTHROPIC_MEDIA_BLOCK_TOKENS
    }
    return
  }
  if (type === 'text') {
    addAnthropicText(acc, block['text'])
    return
  }
  if (type === 'thinking' || type === 'redacted_thinking') {
    addAnthropicText(acc, block['thinking'])
    return
  }
  if (type === 'tool_use') {
    addAnthropicText(acc, block['name'])
    addAnthropicToolInput(acc, block['input'])
    return
  }
  if (type === 'tool_result') {
    const content = block['content']
    if (Array.isArray(content)) for (const item of content) addAnthropicContentBlock(acc, item)
    else addAnthropicContentBlock(acc, content)
    return
  }
  // 未知块：只取常见文本字段，不递归整个对象以免把 base64/缓存元数据算进去。
  addAnthropicText(acc, block['text'])
}

function addAnthropicMessage(acc: AnthropicCountAccumulator, message: unknown): void {
  if (!isRecord(message)) return
  const content = message['content']
  if (typeof content === 'string') addAnthropicText(acc, content)
  else if (Array.isArray(content)) {
    for (const block of content) addAnthropicContentBlock(acc, block)
  }
}

export function countAnthropicInputTokens(input: unknown): number {
  const acc: AnthropicCountAccumulator = { texts: [], fixedTokens: 0 }
  if (!isRecord(input)) return 1
  const body = input as AnthropicCountTokensInput
  const system = body.system
  if (typeof system === 'string') addAnthropicText(acc, system)
  else if (Array.isArray(system)) for (const block of system) addAnthropicContentBlock(acc, block)
  const tools = body.tools
  if (Array.isArray(tools)) {
    for (const tool of tools) {
      if (!isRecord(tool)) continue
      addAnthropicText(acc, tool['name'])
      addAnthropicText(acc, tool['description'])
      addAnthropicToolInput(acc, tool['input_schema'])
    }
  }
  const messages = body.messages
  let messageCount = 0
  if (Array.isArray(messages)) {
    messageCount = messages.length
    for (const message of messages) addAnthropicMessage(acc, message)
  }
  const textTokens = estimateTextTokens(acc.texts.join('\n'))
  return Math.max(
    1,
    textTokens + acc.fixedTokens + messageCount * ANTHROPIC_MESSAGE_OVERHEAD_TOKENS,
  )
}

export function parseUpstreamLineToOpenAIChunk(
  line: string,
  model: string,
): OpenAIChatChunk | null {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith(':')) return null

  // Vercel AI SDK: 0:"text"
  const vercelMatch = /^(\d+):(.+)$/.exec(trimmed)
  if (vercelMatch) {
    const type = vercelMatch[1]
    const payload = vercelMatch[2]
    if (type === '0' && payload) {
      try {
        const text = JSON.parse(payload)
        if (typeof text === 'string') {
          return makeTextChunk(text, model, null)
        }
      } catch {
        /* not JSON */
      }
    }
    return null
  }

  if (trimmed.startsWith('data:')) {
    const data = trimmed.slice(5).trim()
    if (!data || data === '[DONE]') return null
    try {
      const json = JSON.parse(data) as unknown
      if (typeof json === 'string') return makeTextChunk(json, model, null)
      if (isRecord(json)) {
        if (typeof json.content === 'string') return makeTextChunk(json.content, model, null)
        if (typeof json.token === 'string') return makeTextChunk(json.token, model, null)
        const delta = json.delta as unknown
        if (isRecord(delta) && typeof delta.content === 'string') {
          return makeTextChunk(delta.content, model, null)
        }
        // F-295/F-726(2026-11-15):ai-service 主聊天流 `/api/llm/complete/stream` 的收尾帧是
        // 自定义 `{"type":"done","usage":{...},"finishReason":"..."}`(见 llm.py done_event),
        // 文本帧是 `{"type":"chunk","content":"..."}`。旧解析器在 done 帧上三个分支全不命中
        // ⇒ 返回 null ⇒ **usage 与 finishReason 整帧被丢**。后果有二,都跨端:
        //   ① F-295:路由收不到 finishReason ⇒ 走"兜底补 stop" ⇒ 截断(length)/拒答被洗成 end_turn;
        //   ② F-726:路由收不到 usage ⇒ 计费退回"字符数 ÷ 4"估算 ⇒ 中文/tool 输出系统性少计 3~6 倍。
        // 这里把 done 帧还原成 OpenAI 收尾 chunk(空 delta + finish_reason + usage),
        // 让既有 `openAIStreamChunkToAnthropicEvents` 的 finish_reason 那一支照常产出
        // message_delta(stop_reason) —— 与 OpenAI 兼容流同一收尾语义,不另立一套。
        if (json.type === 'done') {
          const fr = typeof json.finishReason === 'string' ? json.finishReason.trim() : ''
          return makeUsageFinishChunk(model, fr || null, json.usage)
        }
        // F-293②(2026-11-15):裸 function calling 下,ai-service 把上游 tool_calls 一次性
        // 转成 `{"type":"tool-call-start","toolCallId","toolName","args"}` 自定义帧(不再分片,
        // args 已归一为对象)。旧解析器对此返回 null ⇒ 流式 /v1/messages 客户端永远收不到
        // tool_use block(Claude SDK / Codex 用工具即空回复)。这里把它还原成"带完整
        // delta.tool_calls 数组 + finish_reason:'tool_calls'"的 OpenAI chunk,由
        // openAIStreamChunkToAnthropicEvents 产出一枚独立 tool_use block(全量 args)并收尾。
        if (json.type === 'tool-call-start') {
          const toolCallId = typeof json.toolCallId === 'string' ? json.toolCallId : ''
          const toolName = typeof json.toolName === 'string' ? json.toolName : ''
          if (!toolName) return null
          // args 在上游已归一为对象;个别残缺仍可能是字符串,统一序列化成 OpenAI arguments 串
          const argsVal = json.args
          const argsStr =
            typeof argsVal === 'string'
              ? argsVal
              : argsVal !== undefined && argsVal !== null
                ? JSON.stringify(argsVal)
                : ''
          return {
            id: `chatcmpl-${Date.now()}`,
            model,
            choices: [
              {
                index: 0,
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: toolCallId || `call_${randomUUID()}`,
                      type: 'function',
                      function: { name: toolName, arguments: argsStr },
                    },
                  ],
                },
                finish_reason: 'tool_calls',
              },
            ],
          }
        }
        const choices = json.choices as unknown
        if (Array.isArray(choices) && choices.length > 0) {
          // 已经是 OpenAI chunk 格式
          return {
            id: `chatcmpl-${Date.now()}`,
            model,
            choices: choices as OpenAIChatChunk['choices'],
            // F-726:usage 与 choices 同层,旧代码整块丢弃 ⇒ 透传保留
            ...(isRecord(json.usage) ? { usage: json.usage } : {}),
          }
        }
        // F-726:部分 OpenAI 兼容上游把 usage 放在 choices 为空的收尾 chunk 里
        // (`{"choices":[],"usage":{...}}`)。旧适配器在 `!choice` 时整帧丢弃 ⇒ 真 usage 丢失。
        // 这里让"无 choices 但带 usage"的帧也能透传 usage,由适配器单独消化。
        if (Array.isArray(choices) && choices.length === 0 && isRecord(json.usage)) {
          return makeUsageFinishChunk(model, null, json.usage)
        }
      }
    } catch {
      /* not JSON */
    }
  }

  return null
}

/**
 * 构造一枚"带 usage(可选)+ finish_reason(可选)、无正文 delta"的收尾 chunk。
 *
 * F-295/F-726 共用:done 帧(自定义)与"choices 为空但带 usage"的 OpenAI 兼容帧都经此还原。
 * usage 只认 prompt_tokens/completion_tokens/total_tokens 三个数值字段(与 OpenAIChatChunk.usage
 * 同形);ai-service done 帧 usage 就是这个形状,llm_gateway 已归一。
 */
function makeUsageFinishChunk(
  model: string,
  finishReason: string | null,
  usage: unknown,
): OpenAIChatChunk {
  const usageOut: OpenAIChatChunk['usage'] | undefined = (() => {
    if (!isRecord(usage)) return undefined
    const prompt = usage.prompt_tokens
    const completion = usage.completion_tokens
    const total = usage.total_tokens
    const hasAny =
      typeof prompt === 'number' || typeof completion === 'number' || typeof total === 'number'
    if (!hasAny) return undefined
    return {
      ...(typeof prompt === 'number' ? { prompt_tokens: pick(prompt) } : {}),
      ...(typeof completion === 'number' ? { completion_tokens: pick(completion) } : {}),
      ...(typeof total === 'number' ? { total_tokens: pick(total) } : {}),
    }
  })()
  return {
    id: `chatcmpl-${Date.now()}`,
    model,
    choices: [
      {
        index: 0,
        delta: {},
        finish_reason: finishReason,
      },
    ],
    ...(usageOut ? { usage: usageOut } : {}),
  }
}

function makeTextChunk(text: string, model: string, finishReason: string | null): OpenAIChatChunk {
  return {
    id: `chatcmpl-${Date.now()}`,
    model,
    choices: [
      {
        index: 0,
        delta: { content: text },
        finish_reason: finishReason,
      },
    ],
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
