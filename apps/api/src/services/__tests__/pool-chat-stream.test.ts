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
  forwardResults: [] as Array<Record<string, unknown> | null>,
  pipeLines: [] as string[][],
  toolResult: { ok: true, content: [{ type: 'text', text: 'done' }] },
}))

vi.mock('../../config/index.js', () => ({
  config: { CORS_ORIGIN: [], EXTENSION_IDS: [] },
}))
vi.mock('../../plugins/cors-origin.js', () => ({
  buildSseCorsHeaders: () => ({}),
}))
vi.mock('../relay-upstream-forwarder.js', () => ({
  forwardToChannel: vi.fn(async () => hoisted.forwardResults.shift() ?? null),
  pipeChannelStream: vi.fn(async (_resp: unknown, opts: { writeLine: (line: string) => void }) => {
    const lines = hoisted.pipeLines.shift() ?? []
    // 与真实 pipeChannelStream 一致:上游 [DONE] 一律吞掉,由调用方统一收尾。
    for (const line of lines) {
      if (line.includes('[DONE]')) continue
      opts.writeLine(line)
    }
    return {
      responseText: lines.length ? 'ok' : '',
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
    if (path === '/api/mcp/tools') {
      return new Response(
        JSON.stringify({
          tools: [
            {
              name: 'hr_employee_lookup',
              description: '查员工',
              inputSchema: { type: 'object', properties: {} },
            },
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
  hoisted.pipeLines = []
})

describe('streamPoolChat', () => {
  it('正常流:转发上游 chunk,收尾只发一次 [DONE]', async () => {
    hoisted.forwardResults = [{ ok: true, response: new Response('') }]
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

  it('工具轮:先发 tool-call-start / tool-result,再续跑并收尾', async () => {
    hoisted.forwardResults = [
      { ok: true, response: new Response('') },
      { ok: true, response: new Response('') },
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
