// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pi 插件 Provider 网关转发（2026-12-20 立，把 `pi/<provider>/<model>` 模型接入统一转发链）。
 *
 * 协议适配：
 * - `openai-completions`：原样组 OpenAI Chat Completions 请求并返回上游 JSON；
 * - `anthropic-messages`：把 OpenAI messages/tools/stop 转 Anthropic Messages 请求，回包转回 OpenAI
 *   ChatCompletion（thinking → reasoning_content、tool_use → tool_calls）；
 * - 原生 `streamSimple`/`stream` Provider：按 pi 的 `(model, context, options)` 调用；
 * - 客户端要流式时：上游统一用非流式取整包，再按 OpenAI `chat.completion.chunk` SSE 回放，
 *   保证现有 `pipeChannelStream` 与各协议转换链路无需改第二套解析。
 */
import type { SelectedChannelKey } from './relay-channel-router.js'
import type { UpstreamForwardRequest } from './relay-upstream-forwarder.js'
import { listPiProviders, callPiProvider, piGatewayModelId } from './relay-pi-plugin-service.js'

export { piGatewayModelId }

interface PiModelTarget {
  providerId: string
  modelId: string
}

type PiForwardResult =
  | {
      ok: true
      response: Response
      channel: SelectedChannelKey
      latencyMs: number
      latencyTrusted: boolean
    }
  | { ok: false; reason: string; lastHttpStatus?: number }

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 解析 `pi/<provider>/<model>` 模型名；模型 ID 本身可包含 `/`。 */
export function parsePiModelName(model: string): PiModelTarget | null {
  const trimmed = model.trim()
  if (!trimmed.startsWith('pi/')) return null
  const rest = trimmed.slice(3)
  const slash = rest.indexOf('/')
  if (slash <= 0 || slash === rest.length - 1) return null
  return { providerId: rest.slice(0, slash), modelId: rest.slice(slash + 1) }
}

function copyField(payload: Record<string, unknown>, key: string, value: unknown): void {
  if (payload[key] === undefined && value !== undefined) payload[key] = value
}

function buildOpenAIPayload(req: UpstreamForwardRequest, modelId: string): Record<string, unknown> {
  const base = req.bodyOverride ? { ...req.bodyOverride } : {}
  const payload: Record<string, unknown> = {
    ...base,
    model: modelId,
    messages: req.messages ?? (Array.isArray(base['messages']) ? base['messages'] : []),
    stream: false,
  }
  delete payload['metadata']
  delete payload['stream_options']
  const mappings: Array<[keyof UpstreamForwardRequest, string]> = [
    ['temperature', 'temperature'],
    ['maxTokens', 'max_tokens'],
    ['responseFormat', 'response_format'],
    ['seed', 'seed'],
    ['tools', 'tools'],
    ['toolChoice', 'tool_choice'],
    ['reasoningEffort', 'reasoning_effort'],
    ['topP', 'top_p'],
    ['presencePenalty', 'presence_penalty'],
    ['frequencyPenalty', 'frequency_penalty'],
    ['parallelToolCalls', 'parallel_tool_calls'],
    ['user', 'user'],
    ['serviceTier', 'service_tier'],
    ['topK', 'top_k'],
    ['repetitionPenalty', 'repetition_penalty'],
    ['logitBias', 'logit_bias'],
    ['n', 'n'],
    ['logprobs', 'logprobs'],
    ['topLogprobs', 'top_logprobs'],
    ['stop', 'stop'],
  ]
  for (const [source, target] of mappings) copyField(payload, target, req[source])
  if (payload['service_tier'] === undefined && typeof base['service_tier'] === 'string') {
    payload['service_tier'] = base['service_tier']
  }
  return payload
}

function contentTypeOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return content === undefined || content === null ? '' : String(content)
  return content
    .map((part) => {
      if (typeof part === 'string') return part
      if (isRecord(part) && part['type'] === 'text' && typeof part['text'] === 'string') return part['text']
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

function anthropicContentOf(content: unknown): unknown[] {
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  if (!Array.isArray(content)) return content ? [{ type: 'text', text: String(content) }] : []
  const blocks: unknown[] = []
  for (const part of content) {
    if (typeof part === 'string') {
      blocks.push({ type: 'text', text: part })
      continue
    }
    if (!isRecord(part)) continue
    if (part['type'] === 'text' && typeof part['text'] === 'string') {
      blocks.push({ type: 'text', text: part['text'] })
    } else if (part['type'] === 'image_url' && isRecord(part['image_url']) && typeof part['image_url']['url'] === 'string') {
      const url = part['image_url']['url']
      const dataMatch = /^data:([^;]+);base64,(.+)$/.exec(url)
      if (dataMatch) {
        blocks.push({ type: 'image', source: { type: 'base64', media_type: dataMatch[1], data: dataMatch[2] } })
      } else {
        blocks.push({ type: 'image', source: { type: 'url', url } })
      }
    }
  }
  return blocks.length > 0 ? blocks : [{ type: 'text', text: '' }]
}

function parseToolArguments(raw: unknown): Record<string, unknown> {
  if (isRecord(raw)) return raw
  if (typeof raw !== 'string') return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) ? parsed : { value: parsed }
  } catch {
    return { raw }
  }
}

function mergeMessages(role: 'user' | 'assistant', blocks: unknown[], list: Array<{ role: 'user' | 'assistant'; content: unknown[] }>): void {
  const last = list[list.length - 1]
  if (last && last.role === role) last.content.push(...blocks)
  else list.push({ role, content: blocks })
}

function buildAnthropicPayload(req: UpstreamForwardRequest, modelId: string): Record<string, unknown> {
  const base = req.bodyOverride ? { ...req.bodyOverride } : {}
  const systems: string[] = []
  const messages: Array<{ role: 'user' | 'assistant'; content: unknown[] }> = []
  for (const msg of req.messages ?? []) {
    const role = String(msg.role ?? 'user')
    if (role === 'system' || role === 'developer') {
      const text = contentTypeOf(msg.content)
      if (text) systems.push(text)
      continue
    }
    if (role === 'tool' || role === 'function') {
      const toolUseId = typeof msg['tool_call_id'] === 'string' ? msg['tool_call_id'] : ''
      mergeMessages(
        'user',
        [{ type: 'tool_result', tool_use_id: toolUseId, content: contentTypeOf(msg.content) }],
        messages,
      )
      continue
    }
    if (role === 'assistant') {
      const blocks: unknown[] = []
      const text = contentTypeOf(msg.content)
      if (text) blocks.push({ type: 'text', text })
      const calls = Array.isArray(msg['tool_calls']) ? msg['tool_calls'] : []
      for (const rawCall of calls) {
        if (!isRecord(rawCall)) continue
        const fn = isRecord(rawCall['function']) ? rawCall['function'] : {}
        const name = typeof fn['name'] === 'string' ? fn['name'] : ''
        if (!name) continue
        blocks.push({
          type: 'tool_use',
          id: typeof rawCall['id'] === 'string' ? rawCall['id'] : `toolu_${Date.now()}`,
          name,
          input: parseToolArguments(fn['arguments']),
        })
      }
      if (blocks.length === 0) blocks.push({ type: 'text', text: '' })
      mergeMessages('assistant', blocks, messages)
      continue
    }
    mergeMessages('user', anthropicContentOf(msg.content), messages)
  }
  if (messages.length === 0) messages.push({ role: 'user', content: [{ type: 'text', text: 'ping' }] })
  const payload: Record<string, unknown> = {
    model: modelId,
    max_tokens:
      typeof base['max_tokens'] === 'number'
        ? base['max_tokens']
        : req.maxTokens !== undefined
          ? req.maxTokens
          : 1024,
    messages,
    stream: false,
  }
  const systemText = systems.join('\n\n') || (typeof base['system'] === 'string' ? base['system'] : '')
  if (systemText) payload['system'] = systemText
  const temperature = base['temperature'] ?? req.temperature
  if (temperature !== undefined) payload['temperature'] = temperature
  const topP = base['top_p'] ?? req.topP
  if (topP !== undefined) payload['top_p'] = topP
  const stop = base['stop_sequences'] ?? req.stop
  if (typeof stop === 'string') payload['stop_sequences'] = [stop]
  else if (Array.isArray(stop)) payload['stop_sequences'] = stop
  const rawTools = base['tools'] ?? req.tools
  if (Array.isArray(rawTools)) {
    payload['tools'] = rawTools
      .map((tool) => {
        if (!isRecord(tool)) return null
        const fn = isRecord(tool['function']) ? tool['function'] : tool
        const name = typeof fn['name'] === 'string' ? fn['name'] : ''
        if (!name) return null
        return {
          name,
          ...(typeof fn['description'] === 'string' ? { description: fn['description'] } : {}),
          input_schema: isRecord(fn['parameters']) ? fn['parameters'] : { type: 'object', properties: {} },
        }
      })
      .filter((x) => x !== null) as unknown as Record<string, unknown>[]
  }
  const choice = base['tool_choice'] ?? req.toolChoice
  if (typeof choice === 'string') {
    if (choice === 'auto') payload['tool_choice'] = { type: 'auto' }
    else if (choice === 'required') payload['tool_choice'] = { type: 'any' }
  } else if (isRecord(choice)) {
    const fn = isRecord(choice['function']) ? choice['function'] : choice
    const name = typeof fn['name'] === 'string' ? fn['name'] : ''
    if (name) payload['tool_choice'] = { type: 'tool', name }
  }
  // fast mode(2026-12-21,对标 Magpie):Anthropic 原生体走 speed:"fast"(Claude 快速档)。
  const anthropicSpeed = base['speed'] ?? req.anthropicSpeed
  if (anthropicSpeed === 'fast') payload['speed'] = 'fast'
  return payload
}

function anthropicToOpenAI(body: unknown, modelId: string): unknown {
  if (!isRecord(body) || !Array.isArray(body['content'])) return body
  let text = ''
  let reasoning = ''
  const toolCalls: Array<Record<string, unknown>> = []
  for (const rawBlock of body['content']) {
    if (!isRecord(rawBlock)) continue
    const type = rawBlock['type']
    if (type === 'text' && typeof rawBlock['text'] === 'string') text += rawBlock['text']
    else if (type === 'thinking' && typeof rawBlock['thinking'] === 'string') reasoning += rawBlock['thinking']
    else if (type === 'tool_use' && typeof rawBlock['name'] === 'string') {
      toolCalls.push({
        id: typeof rawBlock['id'] === 'string' ? rawBlock['id'] : `call_${toolCalls.length + 1}`,
        type: 'function',
        function: { name: rawBlock['name'], arguments: JSON.stringify(rawBlock['input'] ?? {}) },
      })
    }
  }
  const stop = typeof body['stop_reason'] === 'string' ? body['stop_reason'] : 'end_turn'
  const finishReason =
    stop === 'tool_use'
      ? 'tool_calls'
      : stop === 'max_tokens'
        ? 'length'
        : stop === 'stop_sequence' || stop === 'end_turn'
          ? 'stop'
          : 'stop'
  const usage = isRecord(body['usage']) ? body['usage'] : {}
  const inputTokens = typeof usage['input_tokens'] === 'number' ? usage['input_tokens'] : 0
  const outputTokens = typeof usage['output_tokens'] === 'number' ? usage['output_tokens'] : 0
  return {
    id: typeof body['id'] === 'string' ? body['id'] : `chatcmpl-pi-${Date.now()}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: modelId,
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: text,
          ...(reasoning ? { reasoning_content: reasoning } : {}),
          ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
        },
        finish_reason: finishReason,
      },
    ],
    usage: {
      prompt_tokens: inputTokens,
      completion_tokens: outputTokens,
      total_tokens: inputTokens + outputTokens,
    },
  }
}

function streamChunksOf(body: unknown, modelId: string): string[] {
  if (typeof body === 'string') {
    if (body.includes('data:')) return [body.endsWith('\n\n') ? body : `${body}\n\n`]
    const chunk = {
      id: `chatcmpl-pi-${Date.now()}`,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
      model: modelId,
      choices: [{ index: 0, delta: { role: 'assistant', content: body }, finish_reason: 'stop' }],
    }
    return [`data: ${JSON.stringify(chunk)}\n\n`, 'data: [DONE]\n\n']
  }
  if (!isRecord(body) || !Array.isArray(body['choices'])) {
    const chunk = {
      id: `chatcmpl-pi-${Date.now()}`,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
      model: modelId,
      choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: 'stop' }],
    }
    return [`data: ${JSON.stringify(chunk)}\n\n`, 'data: [DONE]\n\n']
  }
  const first = isRecord(body['choices'][0]) ? body['choices'][0] : {}
  const message = isRecord(first['message']) ? first['message'] : {}
  const delta: Record<string, unknown> = { role: 'assistant' }
  if (typeof message['content'] === 'string') delta['content'] = message['content']
  if (typeof message['reasoning_content'] === 'string') delta['reasoning_content'] = message['reasoning_content']
  if (Array.isArray(message['tool_calls'])) {
    delta['tool_calls'] = message['tool_calls'].map((call, index) =>
      isRecord(call) ? { index, ...call } : { index },
    )
  }
  const usage = isRecord(body['usage']) ? body['usage'] : undefined
  const chunk = {
    id: typeof body['id'] === 'string' ? body['id'] : `chatcmpl-pi-${Date.now()}`,
    object: 'chat.completion.chunk',
    created: typeof body['created'] === 'number' ? body['created'] : Math.floor(Date.now() / 1000),
    model: modelId,
    choices: [
      {
        index: 0,
        delta,
        finish_reason: typeof first['finish_reason'] === 'string' ? first['finish_reason'] : 'stop',
      },
    ],
    ...(usage ? { usage } : {}),
  }
  return [`data: ${JSON.stringify(chunk)}\n\n`, 'data: [DONE]\n\n']
}

function responseFor(body: unknown, modelId: string, stream: boolean): Response {
  if (stream) {
    const sse = streamChunksOf(body, modelId).join('')
    return new Response(sse, {
      status: 200,
      headers: { 'content-type': 'text/event-stream; charset=utf-8' },
    })
  }
  return new Response(JSON.stringify(body ?? {}), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

/**
 * 尝试把 `pi/<provider>/<model>` 请求转给插件 Provider。
 * 返回 null 表示不是 pi 模型（交回原有渠道/账号池链路）；返回 ok:false 表示是 pi 模型但执行失败。
 */
export async function forwardToPiProvider(
  req: UpstreamForwardRequest,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<PiForwardResult | null> {
  if ((req.endpoint ?? 'chat') !== 'chat') return null
  const target = parsePiModelName(req.model)
  if (!target) return null
  let listed = await listPiProviders()
  let provider = listed.providers.find((p) => p.id === target.providerId)
  if (!provider) {
    listed = await listPiProviders({ reload: true })
    provider = listed.providers.find((p) => p.id === target.providerId)
  }
  if (!provider) {
    return { ok: false, reason: `未找到 pi Provider：${target.providerId}` }
  }
  const modelRaw = provider.models.find((m) => m.id === target.modelId)
  if (provider.models.length > 0 && !modelRaw) {
    return { ok: false, reason: `pi Provider ${target.providerId} 没有模型 ${target.modelId}` }
  }
  const api = modelRaw?.api ?? provider.api
  const useAnthropic = !provider.nativeStream && api.includes('anthropic')
  const payload = useAnthropic
    ? buildAnthropicPayload(req, target.modelId)
    : buildOpenAIPayload(req, target.modelId)
  if (provider.nativeStream) {
    payload['messages'] = req.messages ?? []
  }
  const startedAt = Date.now()
  let result: Awaited<ReturnType<typeof callPiProvider>>
  try {
    result = await callPiProvider(target.providerId, {
      model: target.modelId,
      payload,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
      ...(req.signal ? { signal: req.signal } : {}),
    })
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) }
  }
  const latencyMs = Date.now() - startedAt
  if (!result.ok) {
    return {
      ok: false,
      reason: `pi Provider ${target.providerId} 返回 HTTP ${result.status}`,
      lastHttpStatus: result.status,
    }
  }
  const body = useAnthropic ? anthropicToOpenAI(result.body, target.modelId) : result.body
  const response = responseFor(body, target.modelId, req.stream)
  const channel: SelectedChannelKey = {
    keyPoolId: `pi:${provider.id}`,
    apiKey: '',
    baseUrl: provider.baseUrl,
    providerCode: `pi-${provider.id}`,
    configId: 0,
    groupId: 'pi-plugin',
    groupName: `pi:${provider.id}`,
  }
  return { ok: true, response, channel, latencyMs, latencyTrusted: true }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
