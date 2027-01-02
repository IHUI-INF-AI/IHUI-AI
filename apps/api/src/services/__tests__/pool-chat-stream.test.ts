// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * streamPoolChat 线格式契约(2026-12-02 立)。
 *
 * 统一入口把号池模型交给本函数后,客户端仍按 OpenAI SSE 解析:
 * - 正常轮:原样转发上游 data 行 + 收尾恰好一个 `[DONE]`;
 * - 工具轮:先发 tool-call-start / 执行后发 tool-result,再续跑第二轮;
 * - 无可用账号:发 type:'error' 帧而不是静默断流。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { EventEmitter } from 'node:events'

const hoisted = vi.hoisted(() => ({
  forwardResults: [] as Array<Record<string, unknown> | null | Error>,
  forwardArgs: [] as Array<Record<string, unknown>>,
  pipeLines: [] as string[][],
  responseTexts: [] as string[],
  toolResult: { ok: true, content: [{ type: 'text', text: 'done' }] },
  pipeHook: null as null | (() => void),
  toolThrow: false,
}))

vi.mock('../../config/index.js', () => ({
  config: { CORS_ORIGIN: [], EXTENSION_IDS: [] },
}))
vi.mock('../../plugins/cors-origin.js', () => ({
  buildSseCorsHeaders: () => ({}),
}))
vi.mock('../relay-upstream-forwarder.js', () => ({
  forwardToChannel: vi.fn(async (args: Record<string, unknown>) => {
    hoisted.forwardArgs.push(args)
    const next = hoisted.forwardResults.shift() ?? null
    if (next instanceof Error) throw next
    return next
  }),
  pipeChannelStream: vi.fn(async (_resp: unknown, opts: { writeLine: (line: string) => void }) => {
    hoisted.pipeHook?.()
    const lines = hoisted.pipeLines.shift() ?? []
    // 与真实 pipeChannelStream 一致:上游 [DONE] 一律吞掉,由调用方统一收尾。
    for (const line of lines) {
      if (line.includes('[DONE]')) continue
      opts.writeLine(line)
    }
    return {
      responseText: lines.length ? (hoisted.responseTexts.shift() ?? 'ok') : '',
      promptTokens: 1,
      completionTokens: 1,
      totalTokens: 2,
      streamError: null,
      writtenFrames: lines.length,
      sawFinish: true,
    }
  }),
}))
vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetch: async (request: unknown, path: string) => {
    void request
    if (hoisted.toolThrow && path.includes('/tools/call')) {
      throw new Error('ai-service tool call timeout')
    }
    // 2027-01-02:号池通道的清单请求必须带 include_hidden_aliases=true —— ai-service 默认
    // 隐藏旧别名(search_web 等),查找表不带就查不到 schema,模型看不到联网搜索工具。
    if (path.startsWith('/api/mcp/tools')) {
      const withHidden = path.includes('include_hidden_aliases=true')
      return new Response(
        JSON.stringify({
          tools: [
            {
              name: 'hr_employee_lookup',
              description: '查员工',
              inputSchema: { type: 'object', properties: {} },
            },
            ...(withHidden
              ? [
                  {
                    name: 'search_web',
                    description: '联网搜索',
                    inputSchema: { type: 'object', properties: {} },
                  },
                ]
              : []),
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify(hoisted.toolResult), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  },
}))

import { streamPoolChat } from '../pool-chat-stream.js'

function makeReply() {
  const raw = new EventEmitter() as EventEmitter & {
    writeHead: ReturnType<typeof vi.fn>
    write: ReturnType<typeof vi.fn>
    end: ReturnType<typeof vi.fn>
  }
  const chunks: string[] = []
  raw.writeHead = vi.fn()
  raw.write = vi.fn((chunk: string) => {
    chunks.push(chunk)
    return true
  })
  raw.end = vi.fn()
  const reply = { hijack: vi.fn(), raw } as unknown as Parameters<typeof streamPoolChat>[1]
  return { reply, chunks }
}

const request = {
  userId: 'u-1',
  headers: {},
  log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
} as unknown as Parameters<typeof streamPoolChat>[0]

function frame(chunks: string[], type: string): Record<string, unknown>[] {
  return chunks
    .join('')
    .split('\n\n')
    .filter((line) => line.startsWith('data: {'))
    .map((line) => JSON.parse(line.slice(5)) as Record<string, unknown>)
    .filter((json) => json.type === type)
}

beforeEach(() => {
  hoisted.forwardResults = []
  hoisted.forwardArgs = []
  hoisted.pipeLines = []
  hoisted.responseTexts = []
  hoisted.pipeHook = null
  hoisted.toolThrow = false
})

describe('streamPoolChat', () => {
  it('正常流:转发上游 chunk,收尾只发一次 [DONE]', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [
      [
        'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"好"}}]}\n\n',
        'data: [DONE]\n\n',
      ],
    ]
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, { model: 'workbuddy/hy4flash-free', messages: [] })
    expect(chunks.join('')).toContain('"content":"你"')
    expect(chunks.join('')).toContain('"content":"好"')
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    expect(chunks.filter((c) => c.includes('"type":"error"'))).toHaveLength(0)
  })

  it('initialEvents(知识库 citations)在 ping 后、上游首帧前写入', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [['data: {"choices":[{"delta":{"content":"你"}}]}\n\n']]
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      initialEvents: [{ type: 'citations', citations: [{ title: '知识库命中' }] }],
    })
    const citationAt = chunks.findIndex((chunk) => chunk.includes('"type":"citations"'))
    const upstreamAt = chunks.findIndex((chunk) => chunk.includes('"content":"你"'))
    expect(citationAt).toBeGreaterThanOrEqual(0)
    expect(upstreamAt).toBeGreaterThan(citationAt)
  })

  it('工具轮:先发 tool-call-start / tool-result,再续跑并收尾', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [
      [
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call-1","function":{"name":"hr_employee_lookup","arguments":"{\\"q\\":\\"李\\"}"}}]}}]}\n\n',
      ],
      ['data: {"choices":[{"delta":{"content":"查到了"}}]}\n\n'],
    ]
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['hr_employee_lookup'],
    })
    const starts = frame(chunks, 'tool-call-start')
    const results = frame(chunks, 'tool-result')
    expect(starts).toHaveLength(1)
    expect(starts[0]?.toolName).toBe('hr_employee_lookup')
    expect(results).toHaveLength(1)
    expect(results[0]?.isError).toBe(false)
    expect(chunks.join('')).toContain('查到了')
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    // 工具轮必须回灌标准 assistant.tool_calls + role:tool,不能再塞一条 user 文本
    const secondMessages = (hoisted.forwardArgs[1]?.messages ?? []) as Array<
      Record<string, unknown>
    >
    expect(secondMessages.some((m) => m.role === 'assistant' && Array.isArray(m.tool_calls))).toBe(
      true,
    )
    expect(secondMessages.some((m) => m.role === 'tool' && m.tool_call_id === 'call-1')).toBe(true)
  })

  it('隐藏别名查找:agentTools 里的 search_web 必须拿到 schema 并随转发下发给上游', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [['data: {"choices":[{"delta":{"content":"好"}}]}\n\n']]
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['search_web'],
    })
    const tools = (hoisted.forwardArgs[0]?.tools ?? []) as Array<{ function?: { name?: string } }>
    expect(tools.some((t) => t.function?.name === 'search_web')).toBe(true)
    expect(chunks.join('')).toContain('好')
  })

  it('工具轮正文不丢:落库内容是前轮说明 + 最终回答', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [
      [
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call-1","function":{"name":"hr_employee_lookup","arguments":"{}"}}]}}]}\n\n',
      ],
      ['data: {"choices":[{"delta":{"content":"查到了"}}]}\n\n'],
    ]
    hoisted.responseTexts = ['先查一下员工档案', '查到了']
    const { reply } = makeReply()
    const onComplete = vi.fn(async (_result: { content?: string }) => {})
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['hr_employee_lookup'],
      onComplete,
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0]?.[0]?.content).toBe('先查一下员工档案\n\n查到了')
  })

  it('正常收尾先回调落库,再写 [DONE]', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [['data: {"choices":[{"delta":{"content":"好"}}]}\n\n']]
    const { reply, chunks } = makeReply()
    let doneBeforePersist = false
    const onComplete = vi.fn(async (_result: { totalTokens?: number }) => {
      doneBeforePersist = chunks.some((c) => c.includes('[DONE]'))
    })
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      onComplete,
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject({ totalTokens: 2 })
    expect(doneBeforePersist).toBe(false)
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
  })

  it('计费分账:本人号池轮次 0,运营池轮次按真实 usage', async () => {
    hoisted.forwardResults = [
      {
        ok: true,
        response: new Response(''),
        channel: { providerCode: 'workbuddy' },
        accountOwnerUserId: 'u-1',
      },
    ]
    hoisted.pipeLines = [['data: {"choices":[{"delta":{"content":"自己的号"}}]}\n\n']]
    const own = vi.fn()
    await streamPoolChat(request, makeReply().reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      onComplete: own,
    })
    expect(own.mock.calls[0]?.[0]).toMatchObject({
      billablePromptTokens: 0,
      billableCompletionTokens: 0,
    })

    hoisted.forwardResults = [
      {
        ok: true,
        response: new Response(''),
        channel: { providerCode: 'workbuddy' },
        accountOwnerUserId: null,
      },
    ]
    hoisted.pipeLines = [['data: {"choices":[{"delta":{"content":"运营的号"}}]}\n\n']]
    const ops = vi.fn()
    await streamPoolChat(request, makeReply().reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      onComplete: ops,
    })
    expect(ops.mock.calls[0]?.[0]).toMatchObject({
      billablePromptTokens: 1,
      billableCompletionTokens: 1,
    })
  })

  it('工具轮次用尽不再报错:自动追加不带 tools 的收口轮拿到最终回答并正常收尾', async () => {
    // 4 轮工具 + 第 5 轮(收口轮,无 tools)正常回答
    hoisted.forwardResults = Array.from({ length: 5 }, () => ({
      ok: true,
      response: new Response(''),
      channel: { providerCode: 'workbuddy' },
    }))
    hoisted.pipeLines = [
      ...Array.from({ length: 4 }, (_, i) => [
        `data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call-${i}","function":{"name":"hr_employee_lookup","arguments":"{}"}}]}}]}\n\n`,
      ]),
      ['data: {"choices":[{"delta":{"content":"十城结果汇总"}}]}\n\n'],
    ]
    hoisted.responseTexts = ['第一轮说明', '第二轮说明', '第三轮说明', '第四轮说明', '十城结果汇总']
    const { reply, chunks } = makeReply()
    const onComplete = vi.fn(async (_result: { content?: string }) => {})
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['hr_employee_lookup'],
      onComplete,
    })
    // 不再出现「轮次已达上限」错误卡,而是正常 [DONE] 收尾
    expect(frame(chunks, 'error')).toHaveLength(0)
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    // 收口轮不再携带 tools,并明确 toolChoice='none',让模型只能直接作答
    expect(hoisted.forwardArgs).toHaveLength(5)
    expect(hoisted.forwardArgs[4]?.tools).toBeUndefined()
    expect(hoisted.forwardArgs[4]?.toolChoice).toBe('none')
    // 前四轮工具调用照常执行(每轮 1 次),第五轮不要再执行工具
    expect(frame(chunks, 'tool-call-start')).toHaveLength(4)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0]?.[0]?.content).toBe(
      '第一轮说明\n\n第二轮说明\n\n第三轮说明\n\n第四轮说明\n\n十城结果汇总',
    )
  })

  it('收口轮仍空回复时用已执行工具回执兜底,不空收尾也不发失败卡', async () => {
    hoisted.forwardResults = Array.from({ length: 5 }, () => ({
      ok: true,
      response: new Response(''),
      channel: { providerCode: 'workbuddy' },
    }))
    hoisted.pipeLines = [
      ...Array.from({ length: 4 }, (_, i) => [
        `data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call-${i}","function":{"name":"hr_employee_lookup","arguments":"{}"}}]}}]}\n\n`,
      ]),
      [],
    ]
    hoisted.responseTexts = ['', '', '', '', '']
    const { reply, chunks } = makeReply()
    const onComplete = vi.fn(async (_result: { content?: string }) => {})
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['hr_employee_lookup'],
      onComplete,
    })
    expect(frame(chunks, 'error')).toHaveLength(0)
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    expect(chunks.join('')).toContain('已执行 4 次工具调用')
    expect(chunks.join('')).toContain('hr_employee_lookup')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete.mock.calls[0]?.[0]?.content).toContain('已执行 4 次工具调用')
  })

  it('单个工具调用抛错不再打死整轮:降级成 isError 工具结果回灌,模型继续作答', async () => {
    hoisted.toolThrow = true
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [
      [
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call-1","function":{"name":"hr_employee_lookup","arguments":"{}"}}]}}]}\n\n',
      ],
      ['data: {"choices":[{"delta":{"content":"换个方式继续答"}}]}\n\n'],
    ]
    hoisted.responseTexts = ['先查一下', '换个方式继续答']
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['hr_employee_lookup'],
    })
    const results = frame(chunks, 'tool-result')
    expect(results).toHaveLength(1)
    expect(results[0]?.isError).toBe(true)
    expect(frame(chunks, 'error')).toHaveLength(0)
    expect(chunks.join('')).toContain('换个方式继续答')
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    // 回灌给模型的工具消息里带着可读的错误原因(不是把异常丢出去)
    const secondMessages = (hoisted.forwardArgs[1]?.messages ?? []) as Array<
      Record<string, unknown>
    >
    expect(secondMessages.some((m) => m.role === 'tool' && m.tool_call_id === 'call-1')).toBe(true)
    expect(String(secondMessages.find((m) => m.role === 'tool')?.content)).toContain(
      'ai-service tool call timeout',
    )
  })

  it('中途轮上游抛错也自动切 default 兜底继续(不再只在首轮兜底)', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
      new Error('upstream stream reset'),
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [
      [
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call-1","function":{"name":"hr_employee_lookup","arguments":"{}"}}]}}]}\n\n',
      ],
      ['data: {"choices":[{"delta":{"content":"兜底通道继续完成回答"}}]}\n\n'],
    ]
    hoisted.responseTexts = ['先查一下', '兜底通道继续完成回答']
    const { reply, chunks } = makeReply()
    const onComplete = vi.fn(async (_result: { content?: string }) => {})
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [],
      agentTools: ['hr_employee_lookup'],
      onComplete,
    })
    // 第 2 轮先打原模型(抛错) → 自动切 default(ops) 第 3 次转发
    expect(hoisted.forwardArgs).toHaveLength(3)
    expect(hoisted.forwardArgs[2]?.model).toBe('default')
    expect(hoisted.forwardArgs[2]?.poolScope).toBe('ops')
    const fallbacks = frame(chunks, 'fallback')
    expect(fallbacks).toHaveLength(1)
    expect(fallbacks[0]?.backup_model).toBe('default')
    expect(frame(chunks, 'error')).toHaveLength(0)
    expect(chunks.join('')).toContain('兜底通道继续完成回答')
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    expect(onComplete.mock.calls[0]?.[0]?.content).toBe('先查一下\n\n兜底通道继续完成回答')
  })

  it('付费通道未授权:透传机器可读错误码、渠道/模型与本次同意短票', async () => {
    hoisted.forwardResults = [
      {
        ok: false,
        reason: '平台付费通道未授权：模型「swiftapi/glm-5.4」未在管理员指定名单内，已拦截',
        lastHttpStatus: 403,
        errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
        providerCode: 'swiftapi',
        modelId: 'swiftapi/glm-5.4',
      },
    ]
    const { reply, chunks } = makeReply()
    await streamPoolChat(
      {
        ...request,
        headers: { ...request.headers, 'x-ihui-paid-consent': 'ticket-1' },
      } as unknown as typeof request,
      reply,
      { model: 'swiftapi/glm-5.4', messages: [] },
    )
    const errors = frame(chunks, 'error')
    expect(errors).toHaveLength(1)
    expect(errors[0]?.errorCode).toBe('PAID_CHANNEL_NOT_AUTHORIZED')
    expect(errors[0]?.providerCode).toBe('swiftapi')
    expect(errors[0]?.modelId).toBe('swiftapi/glm-5.4')
    expect(hoisted.forwardArgs[0]?.paidConsentToken).toBe('ticket-1')
  })

  it('无可用账号:发 type:error,不假装正常收尾', async () => {
    hoisted.forwardResults = [null]
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, { model: 'workbuddy/hy4flash-free', messages: [] })
    const errors = frame(chunks, 'error')
    expect(errors).toHaveLength(1)
    expect(errors[0]?.code).toBe('POOL_NO_CAPACITY')
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(0)
  })

  it('号池流引导:首轮结束前入队,正文流完后续轮注入并在同流回发 steer(injected)', async () => {
    const { getSseStateStore } = await import('../../utils/sse-state-store.js')
    hoisted.forwardResults = [
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
      { ok: true, response: new Response(''), channel: { providerCode: 'workbuddy' } },
    ]
    hoisted.pipeLines = [
      ['data: {"choices":[{"delta":{"content":"第一段"}}]}\n\n'],
      ['data: {"choices":[{"delta":{"content":"第二段"}}]}\n\n'],
    ]
    hoisted.responseTexts = ['第一段', '第二段']
    let hooked = false
    hoisted.pipeHook = () => {
      if (hooked) return
      hooked = true
      void getSseStateStore().enqueuePoolSteer('c-1:m-1', {
        queuedAt: '2026-12-25T08:00:00.000Z',
        text: '重点简短一点',
        kind: 'guide',
      })
    }
    const { reply, chunks } = makeReply()
    await streamPoolChat(request, reply, {
      model: 'workbuddy/hy4flash-free',
      messages: [{ role: 'user', content: '原问题' }],
      steerReplayKey: 'c-1:m-1',
      steerMessageId: 'm-1',
    })
    expect(hoisted.forwardArgs).toHaveLength(2)
    const secondMessages = (hoisted.forwardArgs[1]?.messages ?? []) as Array<
      Record<string, unknown>
    >
    expect(secondMessages.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    expect(secondMessages[1]?.content).toBe('第一段')
    expect(secondMessages[2]?.content).toBe('重点简短一点')
    const steers = frame(chunks, 'steer')
    expect(steers).toHaveLength(1)
    expect(steers[0]).toMatchObject({
      phase: 'injected',
      kind: 'guide',
      text: '重点简短一点',
      messageId: 'm-1',
    })
    expect(chunks.join('')).toContain('第二段')
    expect(chunks.filter((c) => c.includes('[DONE]'))).toHaveLength(1)
    // 收尾后会话元数据与队列必须清理干净
    expect(await getSseStateStore().fetchSessionMeta('c-1:m-1')).toBeNull()
    expect(await getSseStateStore().drainPoolSteer('c-1:m-1')).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
