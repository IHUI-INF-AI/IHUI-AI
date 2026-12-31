import { describe, it, expect } from 'vitest'
import type { AdapterAccountContext, StreamState } from '../src/services/relay-upstream-adapters.js'
import { minimaxAdapter } from '../src/services/upstream-adapters/minimax-adapter.js'
import {
  buildMcodeMessagesBody,
  isMcodeOAuthToken,
  parseMcodeMembership,
  translateMcodeResponse,
  translateMcodeStreamFrame,
} from '../src/services/upstream-adapters/minimax-mcode-bridge.js'

const mcodeCtx = {
  providerCode: 'minimax',
  credentials: {
    token: 'mmoat_test_token',
    refreshToken: 'mmort_test_refresh',
    secrets: { region: 'cn', clientId: 'mcode-public', audience: 'agent-backend' },
  },
  row: { extraMetadata: { region: 'cn' } },
} as unknown as AdapterAccountContext

describe('MiniMax mcode 免费通道协议桥', () => {
  it('只把 mmoat_ OAuth 票识别为 mcode 通道', () => {
    expect(isMcodeOAuthToken('mmoat_abc')).toBe(true)
    expect(isMcodeOAuthToken('mmort_abc')).toBe(false)
    expect(isMcodeOAuthToken('sk-api-abc')).toBe(false)
    expect(isMcodeOAuthToken('')).toBe(false)
  })

  it('OpenAI 请求翻译为 Anthropic Messages:system/tools/图片/工具结果', () => {
    const body = buildMcodeMessagesBody({
      model: 'minimax/MiniMax-M3.1-Flash',
      stream: true,
      maxTokens: 512,
      temperature: 1.6,
      topP: 0.9,
      stop: ['END'],
      messages: [
        { role: 'system', content: '你是助手' },
        { role: 'user', content: '看图' },
        {
          role: 'assistant',
          content: '我来查',
          tool_calls: [
            { id: 'call_1', type: 'function', function: { name: 'lookup', arguments: '{"q":"x"}' } },
          ],
        },
        { role: 'tool', tool_call_id: 'call_1', content: '结果A' },
        { role: 'tool', tool_call_id: 'call_2', content: '结果B' },
      ],
      tools: [
        {
          type: 'function',
          function: {
            name: 'lookup',
            description: '查询',
            parameters: { type: 'object', properties: { q: { type: 'string' } } },
          },
        },
      ],
      toolChoice: 'auto',
    })
    expect(body.model).toBe('MiniMax-M3.1-Flash')
    expect(body.max_tokens).toBe(512)
    expect(body.stream).toBe(true)
    expect(body.system).toBe('你是助手')
    expect(body.temperature).toBe(1)
    expect(body.top_p).toBe(0.9)
    expect(body.stop_sequences).toEqual(['END'])
    expect(body.tool_choice).toEqual({ type: 'auto' })
    expect(body.tools).toEqual([
      {
        name: 'lookup',
        input_schema: { type: 'object', properties: { q: { type: 'string' } } },
        description: '查询',
      },
    ])
    const messages = body.messages as Array<{ role: string; content: Array<Record<string, unknown>> }>
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(messages[1]!.content[1]!).toMatchObject({ type: 'tool_use', id: 'call_1', name: 'lookup' })
    // 连续两条 tool 结果必须合并进同一条 user 消息(Anthropic 要求)
    expect(messages[2]!.content).toHaveLength(2)
    expect(messages[2]!.content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 'call_1' })
    expect(messages[2]!.content[1]).toMatchObject({ type: 'tool_result', tool_use_id: 'call_2' })
  })

  it('data URL 图片转 base64 图片块', () => {
    const body = buildMcodeMessagesBody({
      model: 'MiniMax-M3',
      stream: false,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: '描述' },
            { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } },
          ],
        },
      ],
    })
    const messages = body.messages as Array<{ content: Array<Record<string, unknown>> }>
    expect(messages[0]!.content).toEqual([
      { type: 'text', text: '描述' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
    ])
  })

  it('非流式响应翻译:文本/思考/工具调用/用量', () => {
    const out = translateMcodeResponse(
      {
        id: 'msg_1',
        model: 'MiniMax-M3.1-Flash',
        content: [
          { type: 'thinking', thinking: '先查' },
          { type: 'text', text: '好的' },
          { type: 'tool_use', id: 'call_1', name: 'lookup', input: { q: 'x' } },
        ],
        stop_reason: 'tool_use',
        usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 2 },
      },
      'fallback',
    )
    const choices = out.choices as Array<{ message: Record<string, unknown>; finish_reason: string }>
    expect(choices[0]!.finish_reason).toBe('tool_calls')
    expect(choices[0]!.message.reasoning_content).toBe('先查')
    expect(choices[0]!.message.tool_calls).toEqual([
      { id: 'call_1', type: 'function', function: { name: 'lookup', arguments: '{"q":"x"}' } },
    ])
    expect(out.usage).toEqual({
      prompt_tokens: 12,
      completion_tokens: 5,
      total_tokens: 17,
      prompt_tokens_details: { cached_tokens: 2 },
    })
  })

  it('流式事件翻译:role → 思考 → 文本 → 工具调用 → finish/usage', () => {
    const state = {} as StreamState & Record<string, unknown>
    const frames = [
      { type: 'message_start', message: { id: 'msg_1', model: 'MiniMax-M3.1-Flash', usage: {} } },
      { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '想' } },
      { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: '你' } },
      {
        type: 'content_block_start',
        index: 2,
        content_block: { type: 'tool_use', id: 'call_1', name: 'lookup', input: {} },
      },
      {
        type: 'content_block_delta',
        index: 2,
        delta: { type: 'input_json_delta', partial_json: '{"q":' },
      },
      { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { input_tokens: 3, output_tokens: 4 } },
      { type: 'message_stop' },
    ]
    const out = frames
      .map((f) => translateMcodeStreamFrame(`data: ${JSON.stringify(f)}`, state))
      .filter((x): x is NonNullable<typeof x> => x !== null)
    expect(out.every((x) => x.openaiChunk.object === 'chat.completion.chunk')).toBe(true)
    expect((out[0]!.openaiChunk.choices as Array<{ delta: Record<string, unknown> }>)[0]!.delta).toEqual({
      role: 'assistant',
    })
    const deltas = out.map(
      (x) => (x.openaiChunk.choices as Array<{ delta: Record<string, unknown> }>)[0]!.delta,
    )
    expect(deltas.some((d) => d['reasoning_content'] === '想')).toBe(true)
    expect(deltas.some((d) => d['content'] === '你')).toBe(true)
    const toolStart = deltas.find((d) => Array.isArray(d['tool_calls']) && (d['tool_calls'] as Array<Record<string, unknown>>)[0]!['id'])
    expect(toolStart).toMatchObject({
      tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'lookup', arguments: '' } }],
    })
    const toolArg = deltas.find(
      (d) =>
        Array.isArray(d['tool_calls']) &&
        (d['tool_calls'] as Array<Record<string, unknown>>)[0]!['function'] &&
        ((d['tool_calls'] as Array<{ function: { arguments?: string } }>)[0]!.function.arguments ?? '') === '{"q":',
    )
    expect(toolArg).toBeTruthy()
    const last = out[out.length - 1]!
    expect(last.done).toBe(true)
    const lastChoice = (last.openaiChunk.choices as Array<{ finish_reason: string }>)[0]!
    expect(lastChoice.finish_reason).toBe('tool_calls')
    expect(last.openaiChunk.usage).toMatchObject({ prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 })
  })

  it('membership 响应解析余额与可用模型', () => {
    const summary = parseMcodeMembership({
      op_credit_summary: {
        total_remaining_amount: '4800.5',
        free_remaining_amount: 4800.5,
        purchased_remaining_amount: 0,
      },
      model_display: {
        'minimax/MiniMax-M3.1-Flash': { access_state: 'available' },
        'minimax/MiniMax-M3': { access_state: 'available' },
        'minimax/DeepSeek-Flash': { access_state: 'upgrade' },
      },
    })
    expect(summary).toEqual({
      total: 4800.5,
      free: 4800.5,
      purchased: 0,
      groupId: undefined,
      models: [
        { id: 'MiniMax-M3.1-Flash', name: 'MiniMax-M3.1-Flash' },
        { id: 'MiniMax-M3', name: 'MiniMax-M3' },
      ],
    })
  })

  it('适配器把 mcode 票路由到 agent 网关,开放平台 key 仍走旧通道', () => {
    const req = {
      model: 'MiniMax-M3.1-Flash',
      messages: [{ role: 'user', content: '你好' }],
      stream: true,
    }
    const mcode = minimaxAdapter.buildChatRequest(mcodeCtx, req)
    expect(mcode.url).toBe('https://agent.minimax.cn/mavis/api/v1/llm/v1/messages')
    expect(mcode.headers['authorization']).toBe('Bearer mmoat_test_token')
    expect(mcode.headers['x-api-key']).toBe('sk-xxx')
    const parsed = JSON.parse(String(mcode.rawBody)) as Record<string, unknown>
    expect(parsed['model']).toBe('MiniMax-M3.1-Flash')
    expect(parsed['messages']).toEqual([{ role: 'user', content: [{ type: 'text', text: '你好' }] }])

    const keyCtx = {
      ...mcodeCtx,
      credentials: { ...mcodeCtx.credentials, token: 'sk-api-test' },
    } as AdapterAccountContext
    const keyReq = minimaxAdapter.buildChatRequest(keyCtx, req)
    expect(keyReq.url).toBe('https://api.minimaxi.com/v1/chat/completions')
  })
})
