// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyError } from 'fastify'

const { mockAuthenticate, mockFetch } = vi.hoisted(() => ({
  mockAuthenticate: vi.fn(),
  mockFetch: vi.fn(),
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: mockAuthenticate,
}))

vi.stubGlobal('fetch', mockFetch)

function buildSseResponse(events: Array<Record<string, unknown>>): Response {
  const body = events.map((ev) => `event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`).join('')
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  })
}

import { otherRoutes as frontendStubOtherRoutes } from '../src/routes/other/index.js'

const USER_ID = '00000000-0000-4000-8000-000000000001'
const PREFIX = '/api'

function mockAuthed(userId: string = USER_ID) {
  mockAuthenticate.mockImplementation(
    async (request: { userId?: string; jwtPayload?: unknown }) => {
      request.userId = userId
      request.jwtPayload = { userId, roleId: 0 }
    },
  )
}

function mockUnauthed() {
  const err = new Error('Authentication required')
  ;(err as Error & { statusCode: number }).statusCode = 401
  mockAuthenticate.mockRejectedValue(err)
}

describe('llm-stream route — /api/llm/complete/stream', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    server.setErrorHandler((err: FastifyError, _request, reply) => {
      const statusCode =
        err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500
      reply.status(statusCode).send({
        code: statusCode,
        message: statusCode >= 500 ? '服务器错误' : err.message,
      })
    })
    await server.register(frontendStubOtherRoutes, { prefix: PREFIX })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(() => {
    mockAuthenticate.mockReset()
    mockFetch.mockReset()
  })

  it('未登录 POST /llm/complete/stream 返回 401', async () => {
    mockUnauthed()
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/llm/complete/stream`,
      payload: { messages: [{ role: 'user', content: 'hi' }] },
    })
    expect(res.statusCode).toBe(401)
  })

  it('缺 messages → 400 (Zod 校验失败)', async () => {
    mockAuthed()
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/llm/complete/stream`,
      payload: { model: 'gpt-4o-mini' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('messages 为空数组 → 400', async () => {
    mockAuthed()
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/llm/complete/stream`,
      payload: { messages: [] },
    })
    expect(res.statusCode).toBe(400)
  })

  // 2026-12-06:agent 多轮里 tool 是合法角色(ai-service 的 LLMMessage 就认四种),
  // 此前这里只放 user/assistant/system ⇒ 一带工具结果就 400,
  // 文案正是台账里那条 `Invalid option: expected one of "user"|"assistant"|"system"`。
  it('tool 角色的消息必须放行,且 tool_call_id 原样透传', async () => {
    mockAuthed()
    mockFetch.mockResolvedValue(
      buildSseResponse([
        { type: 'chunk', content: 'ok' },
        { type: 'done', model: 'gpt-4o-mini' },
      ]),
    )
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/llm/complete/stream`,
      payload: {
        messages: [{ role: 'tool', content: '工具结果', tool_call_id: 'call_1', name: 'read_file' }],
      },
    })
    expect(res.statusCode).toBe(200)
    const sent = JSON.parse(String(mockFetch.mock.calls[0]?.[1]?.body ?? '{}')) as {
      messages?: Array<Record<string, unknown>>
    }
    expect(sent.messages?.[0]).toMatchObject({
      role: 'tool',
      tool_call_id: 'call_1',
      name: 'read_file',
    })
  })

  it('AI-service 返回 SSE 成功流 → 200 + text/event-stream + 透传 chunk/done', async () => {
    mockAuthed()
    mockFetch.mockResolvedValue(
      buildSseResponse([
        { type: 'chunk', content: '你好,' },
        { type: 'chunk', content: '世界' },
        {
          type: 'done',
          model: 'gpt-4o-mini',
          usage: { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 },
          stub: false,
        },
      ]),
    )
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/llm/complete/stream`,
      payload: { messages: [{ role: 'user', content: '你好' }] },
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toMatch(/text\/event-stream/)
    expect(res.body).toContain('event: chunk')
    expect(res.body).toContain('event: done')
    expect(res.body).toContain('你好,')
    expect(res.body).toContain('世界')
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('AI-service 返回 500 → 透传 error 事件', async () => {
    mockAuthed()
    mockFetch.mockResolvedValue(new Response('upstream broken', { status: 500 }))
    const res = await server.inject({
      method: 'POST',
      url: `${PREFIX}/llm/complete/stream`,
      payload: { messages: [{ role: 'user', content: 'hi' }] },
    })
    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('"error"')
    expect(res.body).toContain('upstream 500')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
