// © 2026 IHUI AI (智汇AI) · 版权所有: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍﻿‌​​​‌‍‍​‌​​​‌​‌‍‍​‌​​‌​‌‌‍‍‌‌​‌‌‌‍‌​​‌‍⁠

/**
 * MiniMax Code(mcode)免费 OAuth 通道协议桥(2026-12-31 立)。
 *
 * 账号池里的 `mmoat_` 是 mcode 桌面端登录得到的 OAuth 票,它对应的是
 * agent 产品积分(agent.minimax.cn),不是开放平台 api.minimaxi.com 的按量账本。
 * 本文件只做协议翻译:
 *   OpenAI Chat Completions 请求  →  Anthropic Messages 请求
 *   Anthropic Messages 响应/SSE   →  OpenAI Chat Completion / chunk
 *   matrix 积分接口               →  号池 quota / health / 模型清单
 *
 * 实测(2026-12-31,本机新授权票):
 * - POST https://agent.minimax.cn/mavis/api/v1/llm/v1/messages
 *   头: Authorization Bearer mmoat_… + x-api-key: sk-xxx + anthropic-version
 *       + Origin/Referer + X-Mavis-*;请求体为 Anthropic Messages。
 * - 流式含 thinking/text/tool_use 三类 block;消息结束在 message_stop。
 * - 积分读取: POST /matrix/api/v1/commerce/get_membership_info,
 *   op_credit_summary.free_remaining_amount 为免费积分余额。
 */
import { randomUUID } from 'node:crypto'

export const MCODE_AGENT_CN = 'https://agent.minimax.cn'
export const MCODE_AGENT_GLOBAL = 'https://agent.minimax.io'
export const MCODE_LLM_MESSAGES_PATH = '/mavis/api/v1/llm/v1/messages'
export const MCODE_MEMBERSHIP_PATH = '/matrix/api/v1/commerce/get_membership_info'

const MCODE_UA =
  'MiniMaxAgent Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) MiniMax/3.1.19 Chrome/148.0.7778.280 Safari/537.36'

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : null
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** mcode OAuth 票(mmoat_)走 agent 免费通道;开放平台 sk- key 不走这里。 */
export function isMcodeOAuthToken(token: string | null | undefined): boolean {
  return typeof token === 'string' && token.startsWith('mmoat_')
}

export function mcodeGatewayBase(region: 'cn' | 'global'): string {
  return region === 'global' ? MCODE_AGENT_GLOBAL : MCODE_AGENT_CN
}

/** 号池里的模型名可能带 minimax/ 厂商前缀,网关只认裸模型名。 */
export function normalizeMcodeModel(model: string): string {
  const value = model.trim()
  return value.startsWith('minimax/') ? value.slice('minimax/'.length) : value
}

export function mcodeHeaders(
  token: string,
  region: 'cn' | 'global',
  stream: boolean,
  conversationId?: string,
): Record<string, string> {
  const base = mcodeGatewayBase(region)
  const sessionId = asString(conversationId) || randomUUID()
  return {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    accept: stream ? 'text/event-stream' : 'application/json',
    'anthropic-version': '2023-06-01',
    'x-api-key': 'sk-xxx',
    'user-agent': MCODE_UA,
    origin: base,
    referer: `${base}/`,
    'x-mavis-session-id': sessionId,
    'x-mavis-agent-id': randomUUID(),
    'x-mavis-timezone-offset': '480',
  }
}

// =============================================================================
// 请求翻译:OpenAI Chat Completions → Anthropic Messages
// =============================================================================

type AnthropicRole = 'user' | 'assistant'

interface AnthropicMessage {
  role: AnthropicRole
  content: Array<JsonRecord>
}

function contentText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === 'string') return part
        const rec = asRecord(part)
        if (!rec) return ''
        return typeof rec['text'] === 'string' ? rec['text'] : ''
      })
      .filter(Boolean)
      .join('\n')
  }
  const rec = asRecord(value)
  if (rec && typeof rec['text'] === 'string') return rec['text']
  return ''
}

function openAiPartToAnthropicBlock(part: unknown): JsonRecord | null {
  if (typeof part === 'string') {
    return part ? { type: 'text', text: part } : null
  }
  const rec = asRecord(part)
  if (!rec) return null
  const type = asString(rec['type'])
  if (type === 'text' || type === 'input_text' || type === 'output_text') {
    const text = typeof rec['text'] === 'string' ? rec['text'] : ''
    return text ? { type: 'text', text } : null
  }
  if (type === 'image_url' || type === 'input_image') {
    const raw = rec['image_url']
    const url = typeof raw === 'string' ? raw : asString(asRecord(raw)?.['url'])
    if (!url) return null
    const dataUrl = /^data:([^;,]+);base64,(.+)$/s.exec(url)
    if (dataUrl) {
      return {
        type: 'image',
        source: { type: 'base64', media_type: dataUrl[1], data: dataUrl[2] },
      }
    }
    return { type: 'image', source: { type: 'url', url } }
  }
  if (type === 'tool_result' || type === 'tool_use' || type === 'image') {
    return rec
  }
  return null
}

function contentPartsToBlocks(content: unknown): JsonRecord[] {
  if (typeof content === 'string') return content ? [{ type: 'text', text: content }] : []
  if (Array.isArray(content)) {
    const blocks: JsonRecord[] = []
    for (const part of content) {
      const block = openAiPartToAnthropicBlock(part)
      if (block) blocks.push(block)
    }
    return blocks
  }
  const rec = asRecord(content)
  if (rec) {
    const block = openAiPartToAnthropicBlock(rec)
    if (block) return [block]
  }
  return []
}

function parseToolArguments(raw: unknown): JsonRecord {
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) return raw as JsonRecord
  if (typeof raw !== 'string' || !raw.trim()) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    const rec = asRecord(parsed)
    return rec ?? {}
  } catch {
    return {}
  }
}

function convertTools(tools: unknown): JsonRecord[] | undefined {
  if (!Array.isArray(tools)) return undefined
  const out: JsonRecord[] = []
  for (const tool of tools) {
    const rec = asRecord(tool)
    if (!rec) continue
    const fn = asRecord(rec['function'])
    if (fn) {
      const name = asString(fn['name'])
      if (!name) continue
      const entry: JsonRecord = {
        name,
        input_schema: asRecord(fn['parameters']) ?? { type: 'object', properties: {} },
      }
      const description = asString(fn['description'])
      if (description) entry.description = description
      out.push(entry)
      continue
    }
    const name = asString(rec['name'])
    if (name && asRecord(rec['input_schema'])) {
      out.push(rec)
    }
  }
  return out.length > 0 ? out : undefined
}

function convertToolChoice(choice: unknown): JsonRecord | undefined {
  if (typeof choice === 'string') {
    if (choice === 'auto') return { type: 'auto' }
    if (choice === 'required') return { type: 'any' }
    if (choice === 'none') return { type: 'none' }
    return undefined
  }
  const rec = asRecord(choice)
  if (!rec) return undefined
  const type = asString(rec['type'])
  if (type === 'function') {
    const name = asString(asRecord(rec['function'])?.['name'])
    return name ? { type: 'tool', name } : undefined
  }
  if (type === 'auto' || type === 'any' || type === 'tool' || type === 'none') return rec
  return undefined
}

function convertMessages(messages: unknown): { system: string; messages: AnthropicMessage[] } {
  const systemParts: string[] = []
  const out: AnthropicMessage[] = []
  const push = (role: AnthropicRole, blocks: JsonRecord[]): void => {
    if (blocks.length === 0) return
    const last = out[out.length - 1]
    if (last && last.role === role) {
      last.content.push(...blocks)
      return
    }
    out.push({ role, content: [...blocks] })
  }

  if (!Array.isArray(messages)) return { system: '', messages: out }
  for (const raw of messages) {
    const msg = asRecord(raw)
    if (!msg) continue
    const role = asString(msg['role']) || 'user'
    if (role === 'system' || role === 'developer') {
      const text = contentText(msg['content'])
      if (text) systemParts.push(text)
      continue
    }
    if (role === 'tool' || role === 'function') {
      const toolUseId = asString(msg['tool_call_id']) || asString(msg['name'])
      const text = contentText(msg['content'])
      push('user', [
        {
          type: 'tool_result',
          tool_use_id: toolUseId,
          content: text || ' ',
        },
      ])
      continue
    }
    if (role === 'assistant') {
      const blocks: JsonRecord[] = []
      const text = contentText(msg['content'])
      if (text) blocks.push({ type: 'text', text })
      const toolCalls = msg['tool_calls']
      if (Array.isArray(toolCalls)) {
        for (const rawCall of toolCalls) {
          const call = asRecord(rawCall)
          if (!call) continue
          const fn = asRecord(call['function'])
          const name = asString(fn?.['name'])
          if (!name) continue
          blocks.push({
            type: 'tool_use',
            id: asString(call['id']) || `call_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
            name,
            input: parseToolArguments(fn?.['arguments']),
          })
        }
      }
      if (blocks.length === 0) blocks.push({ type: 'text', text: '' })
      push('assistant', blocks)
      continue
    }
    const blocks = contentPartsToBlocks(msg['content'])
    if (blocks.length === 0) blocks.push({ type: 'text', text: ' ' })
    push('user', blocks)
  }
  return { system: systemParts.join('\n\n'), messages: out }
}

export function buildMcodeMessagesBody(
  req: {
    model: string
    messages: Array<{
      role: string
      content: unknown
      tool_calls?: unknown[]
      tool_call_id?: string
    }>
    temperature?: number
    maxTokens?: number
    stream: boolean
    tools?: unknown[]
    toolChoice?: unknown
    stop?: string[]
    topP?: number
  },
): JsonRecord {
  const { system, messages } = convertMessages(req.messages)
  const maxTokens =
    typeof req.maxTokens === 'number' && Number.isFinite(req.maxTokens) && req.maxTokens > 0
      ? Math.floor(req.maxTokens)
      : 4096
  const body: JsonRecord = {
    model: normalizeMcodeModel(req.model),
    max_tokens: maxTokens,
    stream: req.stream,
    messages,
  }
  if (system) body.system = system
  if (typeof req.temperature === 'number' && Number.isFinite(req.temperature)) {
    body.temperature = Math.min(1, Math.max(0, req.temperature))
  }
  if (typeof req.topP === 'number' && Number.isFinite(req.topP)) {
    body.top_p = Math.min(1, Math.max(0, req.topP))
  }
  const tools = convertTools(req.tools)
  if (tools) body.tools = tools
  const toolChoice = convertToolChoice(req.toolChoice)
  if (toolChoice && tools) body.tool_choice = toolChoice
  if (Array.isArray(req.stop) && req.stop.length > 0) {
    body.stop_sequences = req.stop.filter((s): s is string => typeof s === 'string' && s.length > 0)
  }
  return body
}

// =============================================================================
// 响应翻译:Anthropic Messages → OpenAI Chat Completions
// =============================================================================

function mapStopReason(reason: string, hasToolCalls: boolean): string {
  if (reason === 'max_tokens') return 'length'
  if (reason === 'tool_use') return 'tool_calls'
  if (reason === 'stop_sequence') return 'stop'
  if (reason === 'refusal') return 'content_filter'
  if (reason === 'end_turn') return hasToolCalls ? 'tool_calls' : 'stop'
  return hasToolCalls ? 'tool_calls' : 'stop'
}

function mapUsage(raw: unknown): JsonRecord | undefined {
  const rec = asRecord(raw)
  if (!rec) return undefined
  const input = typeof rec['input_tokens'] === 'number' ? rec['input_tokens'] : 0
  const output = typeof rec['output_tokens'] === 'number' ? rec['output_tokens'] : 0
  const cacheRead =
    typeof rec['cache_read_input_tokens'] === 'number' ? rec['cache_read_input_tokens'] : 0
  const cacheCreate =
    typeof rec['cache_creation_input_tokens'] === 'number'
      ? rec['cache_creation_input_tokens']
      : 0
  const prompt = input + cacheRead + cacheCreate
  const usage: JsonRecord = {
    prompt_tokens: prompt,
    completion_tokens: output,
    total_tokens: prompt + output,
  }
  if (cacheRead > 0) usage.prompt_tokens_details = { cached_tokens: cacheRead }
  if (cacheCreate > 0) usage.cache_creation_input_tokens = cacheCreate
  return usage
}

function extractAnthropicError(body: JsonRecord): string | null {
  const base = asRecord(body['base_resp'])
  const code = base?.['status_code']
  if (typeof code === 'number' && code !== 0) {
    return `MiniMax 业务错误 ${code}: ${asString(base?.['status_msg']) || '无明细'}`
  }
  const err = body['error']
  if (typeof err === 'string' && err.trim()) return err.trim()
  const errRec = asRecord(err)
  if (errRec) {
    const message = asString(errRec['message']) || asString(errRec['type']) || '上游错误'
    const codeText = errRec['code'] !== undefined ? ` ${String(errRec['code'])}` : ''
    return `${message}${codeText}`
  }
  if (asString(body['type']) === 'error') return 'MiniMax 上游返回 error 帧'
  return null
}

export function translateMcodeResponse(
  body: unknown,
  fallbackModel = '',
): Record<string, unknown> {
  const rec = asRecord(body)
  if (!rec) throw new Error('MiniMax 上游响应不是 JSON 对象')
  const error = extractAnthropicError(rec)
  if (error) throw new Error(`MiniMax 上游业务错误: ${error}`)

  const contentParts: string[] = []
  const thinkingParts: string[] = []
  const toolCalls: JsonRecord[] = []
  const blocks = Array.isArray(rec['content']) ? rec['content'] : []
  for (const rawBlock of blocks) {
    const block = asRecord(rawBlock)
    if (!block) continue
    const type = asString(block['type'])
    if (type === 'text') {
      if (typeof block['text'] === 'string') contentParts.push(block['text'])
      continue
    }
    if (type === 'thinking') {
      if (typeof block['thinking'] === 'string') thinkingParts.push(block['thinking'])
      continue
    }
    if (type === 'tool_use') {
      const name = asString(block['name'])
      if (!name) continue
      toolCalls.push({
        id: asString(block['id']) || `call_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
        type: 'function',
        function: {
          name,
          arguments: JSON.stringify(asRecord(block['input']) ?? {}),
        },
      })
    }
  }
  const message: JsonRecord = {
    role: 'assistant',
    content: contentParts.join('') || (toolCalls.length > 0 ? null : ''),
  }
  if (thinkingParts.length > 0) message.reasoning_content = thinkingParts.join('')
  if (toolCalls.length > 0) message.tool_calls = toolCalls
  const model = asString(rec['model']) || fallbackModel
  const completion: Record<string, unknown> = {
    id: asString(rec['id']) || `chatcmpl-${randomUUID()}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message,
        finish_reason: mapStopReason(asString(rec['stop_reason']), toolCalls.length > 0),
      },
    ],
  }
  const usage = mapUsage(rec['usage'])
  if (usage) completion.usage = usage
  return completion
}

// =============================================================================
// 流式翻译:Anthropic SSE → OpenAI chat.completion.chunk
// =============================================================================

function parseFrame(rawFrame: string): JsonRecord | null {
  let s = rawFrame.trim()
  if (s.startsWith('data:')) s = s.slice(5).trim()
  if (!s || s === '[DONE]') return null
  try {
    return asRecord(JSON.parse(s))
  } catch {
    return null
  }
}

interface McodeStreamState {
  id: string
  created: number
  model: string
  started: boolean
  finished: boolean
  toolCount: number
  toolIndexByBlock: Map<number, number>
  stopReason: string
  usage?: JsonRecord
}

function streamStateOf(state: Record<string, unknown>): McodeStreamState {
  let s = state['__mcode'] as McodeStreamState | undefined
  if (!s) {
    s = {
      id: `chatcmpl-${randomUUID()}`,
      created: Math.floor(Date.now() / 1000),
      model: '',
      started: false,
      finished: false,
      toolCount: 0,
      toolIndexByBlock: new Map<number, number>(),
      stopReason: '',
    }
    state['__mcode'] = s
  }
  return s
}

function chunkOf(
  s: McodeStreamState,
  delta: JsonRecord,
  finishReason: string | null,
): Record<string, unknown> {
  return {
    id: s.id,
    object: 'chat.completion.chunk',
    created: s.created,
    model: s.model,
    choices: [{ index: 0, delta, finish_reason: finishReason }],
  }
}

export function translateMcodeStreamFrame(
  rawFrame: string,
  state: Record<string, unknown>,
): { openaiChunk: Record<string, unknown>; done?: boolean } | null {
  const frame = parseFrame(rawFrame)
  if (!frame) return null
  const type = asString(frame['type'])
  const s = streamStateOf(state)

  if (type === 'message_start') {
    const message = asRecord(frame['message'])
    if (message) {
      if (asString(message['id'])) s.id = asString(message['id'])
      if (asString(message['model'])) s.model = asString(message['model'])
      const startUsage = mapUsage(message['usage'])
      if (startUsage) s.usage = startUsage
    }
    if (s.started) return null
    s.started = true
    return { openaiChunk: chunkOf(s, { role: 'assistant' }, null) }
  }

  if (type === 'content_block_start') {
    const index = typeof frame['index'] === 'number' ? frame['index'] : 0
    const block = asRecord(frame['content_block'])
    if (!block) return null
    const blockType = asString(block['type'])
    if (blockType === 'tool_use') {
      const toolIndex = s.toolCount++
      s.toolIndexByBlock.set(index, toolIndex)
      const name = asString(block['name'])
      const id = asString(block['id']) || `call_${randomUUID().replace(/-/g, '').slice(0, 24)}`
      return {
        openaiChunk: chunkOf(
          s,
          {
            tool_calls: [
              {
                index: toolIndex,
                id,
                type: 'function',
                function: { name, arguments: '' },
              },
            ],
          },
          null,
        ),
      }
    }
    if (blockType === 'text' && typeof block['text'] === 'string' && block['text']) {
      return { openaiChunk: chunkOf(s, { content: block['text'] }, null) }
    }
    if (blockType === 'thinking' && typeof block['thinking'] === 'string' && block['thinking']) {
      return { openaiChunk: chunkOf(s, { reasoning_content: block['thinking'] }, null) }
    }
    return null
  }

  if (type === 'content_block_delta') {
    const index = typeof frame['index'] === 'number' ? frame['index'] : 0
    const delta = asRecord(frame['delta'])
    if (!delta) return null
    const deltaType = asString(delta['type'])
    if (deltaType === 'text_delta' && typeof delta['text'] === 'string') {
      return { openaiChunk: chunkOf(s, { content: delta['text'] }, null) }
    }
    if (deltaType === 'thinking_delta' && typeof delta['thinking'] === 'string') {
      return { openaiChunk: chunkOf(s, { reasoning_content: delta['thinking'] }, null) }
    }
    if (deltaType === 'input_json_delta' && typeof delta['partial_json'] === 'string') {
      const toolIndex = s.toolIndexByBlock.get(index) ?? 0
      if (!delta['partial_json']) return null
      return {
        openaiChunk: chunkOf(
          s,
          {
            tool_calls: [
              {
                index: toolIndex,
                function: { arguments: delta['partial_json'] },
              },
            ],
          },
          null,
        ),
      }
    }
    return null
  }

  if (type === 'message_delta') {
    const delta = asRecord(frame['delta'])
    if (delta && asString(delta['stop_reason'])) s.stopReason = asString(delta['stop_reason'])
    const usage = mapUsage(frame['usage'])
    if (usage) s.usage = usage
    return null
  }

  if (type === 'message_stop') {
    if (s.finished) return null
    s.finished = true
    const chunk = chunkOf(s, {}, mapStopReason(s.stopReason, s.toolCount > 0))
    if (s.usage) chunk.usage = s.usage
    return { openaiChunk: chunk, done: true }
  }

  if (type === 'error') {
    const error = asRecord(frame['error'])
    return {
      openaiChunk: {
        error: {
          code: asString(error?.['type']) || 'upstream_error',
          message: asString(error?.['message']) || 'MiniMax 上游流式错误',
          type: 'upstream_error',
        },
      },
      done: true,
    }
  }

  return null
}

// =============================================================================
// 积分 / 健康 / 模型清单(matrix 接口)
// =============================================================================

export interface McodeCreditSummary {
  total: number
  free: number
  purchased: number
  groupId?: string
  models: Array<{ id: string; name: string }>
}

function finiteAmount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return 0
}

export function parseMcodeMembership(body: unknown): McodeCreditSummary | null {
  const rec = asRecord(body)
  if (!rec) return null
  const summary = asRecord(rec['op_credit_summary'])
  if (!summary) return null
  const models: Array<{ id: string; name: string }> = []
  const display = asRecord(rec['model_display'])
  if (display) {
    for (const [rawId, rawInfo] of Object.entries(display)) {
      const info = asRecord(rawInfo)
      if (!info) continue
      if (asString(info['access_state']) !== 'available') continue
      const id = rawId.startsWith('minimax/') ? rawId.slice('minimax/'.length) : rawId
      if (!models.some((m) => m.id === id)) models.push({ id, name: id })
    }
  }
  return {
    total: finiteAmount(summary['total_remaining_amount']),
    free: finiteAmount(summary['free_remaining_amount']),
    purchased: finiteAmount(summary['purchased_remaining_amount']),
    groupId: asString(rec['op_group_id']) || undefined,
    models,
  }
}
