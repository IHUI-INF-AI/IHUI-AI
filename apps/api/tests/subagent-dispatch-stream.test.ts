// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单实况 SSE 端点（GET /api/subagents/:id/messages/stream）。
 *
 * 2026-12-07 新增：此前前端 `useSmartPoll` 每 2s 打一次 /messages。本文件用真实 HTTP
 * 连接（`app.listen` + `fetch` 读流）钉住三件事：
 *  ① 首帧就是 `: connected`，Content-Type 是 text/event-stream；
 *  ② 派单变化推 `event: update`，载荷是全量 messages + status；
 *  ③ 终态推 `event: done` 后连接收口；不存在的派单推 `event: gone`。
 * 归属不符仍走 404（复用 dispatch-ownership 判据，这里 mock 掉归属层只验流）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import type { AddressInfo } from 'node:net'

vi.hoisted(() => {
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

const state = vi.hoisted(() => ({
  visible: true,
  dispatch: { id: 'd-1', status: 'running', updatedAt: '2026-12-07T00:00:00.000Z' },
  messages: [] as Array<{ id: string; content: string }>,
  steps: [] as Array<{ agent: string }>,
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: async (request: { userId?: string }) => {
    request.userId = 'tenant-a'
  },
  checkAuth: async () => true,
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdminRouteGuard: async () => {},
  isSystemAdmin: () => false,
}))

vi.mock('../src/utils/dispatch-ownership.js', () => ({
  isAdminViewer: () => false,
  isDispatchVisibleTo: () => true,
  ownsDispatchById: async () => state.visible,
}))

vi.mock('../src/services/subagent-dispatch-service.js', () => ({
  subagentDispatchService: {
    findById: () => state.dispatch,
    findByIdOrRestore: async () => state.dispatch,
    getMessages: () => state.messages,
    getDispatchStats: () => ({ steps: state.steps }),
  },
  isTerminalDispatchStatus: (status: string) =>
    ['completed', 'failed', 'cancelled', 'preempted', 'quota_exceeded'].includes(status),
}))

import subagentDispatchRoutes from '../src/routes/subagent-dispatch.js'

let app: FastifyInstance
let baseUrl: string

async function readUntil(
  response: Response,
  needle: string,
  controller: AbortController,
  timeoutMs = 4000,
): Promise<string> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ''
  const deadline = Date.now() + timeoutMs
  while (!text.includes(needle)) {
    if (Date.now() > deadline) break
    const chunk = await Promise.race([
      reader.read(),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), timeoutMs)),
    ])
    if (!chunk) break
    if (chunk.done) break
    text += decoder.decode(chunk.value, { stream: true })
  }
  controller.abort()
  return text
}

beforeEach(async () => {
  state.visible = true
  state.dispatch = { id: 'd-1', status: 'running', updatedAt: '2026-12-07T00:00:00.000Z' }
  state.messages = []
  state.steps = []
  app = Fastify()
  await app.register(subagentDispatchRoutes, { prefix: '/api' })
  await app.listen({ port: 0, host: '127.0.0.1' })
  const address = app.server.address() as AddressInfo
  baseUrl = `http://127.0.0.1:${address.port}`
})

afterEach(async () => {
  await app.close()
})

describe('派单实况 SSE ① 首帧与响应头', () => {
  it('连上即回 text/event-stream，首帧是 : connected，随后推一帧 update', async () => {
    state.messages = [{ id: 'm1', content: '第一步' }]
    const controller = new AbortController()
    const response = await fetch(`${baseUrl}/api/subagents/d-1/messages/stream`, {
      signal: controller.signal,
      headers: { 'x-probe-user': 'tenant-a' },
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/event-stream')
    expect(response.headers.get('cache-control')).toContain('no-transform')

    const text = await readUntil(response, 'event: update', controller)
    expect(text.startsWith(': connected')).toBe(true)
    expect(text).toContain('event: update')
    expect(text).toContain('"status":"running"')
    expect(text).toContain('第一步')
  })
})

describe('派单实况 SSE ② 终态收口', () => {
  it('派单已完成 ⇒ update 之后紧跟 done', async () => {
    state.dispatch = { id: 'd-1', status: 'completed', updatedAt: '2026-12-07T00:01:00.000Z' }
    const controller = new AbortController()
    const response = await fetch(`${baseUrl}/api/subagents/d-1/messages/stream`, {
      signal: controller.signal,
    })
    const text = await readUntil(response, 'event: done', controller)
    expect(text).toContain('event: update')
    expect(text).toContain('event: done')
    expect(text).toContain('"status":"completed"')
  })
})

describe('派单实况 SSE ③ 派单消失', () => {
  it('连接期间派单被淘汰 ⇒ 推 gone 收口，不让前端空转', async () => {
    const controller = new AbortController()
    const response = await fetch(`${baseUrl}/api/subagents/d-1/messages/stream`, {
      signal: controller.signal,
    })
    // 首帧之后把它从"内存"拿掉，下一轮检测应发 gone
    state.dispatch = undefined as unknown as typeof state.dispatch
    const text = await readUntil(response, 'event: gone', controller, 5000)
    expect(text).toContain('event: gone')
  })
})

describe('派单实况 SSE ④ 归属闸', () => {
  it('不是本人的派单 ⇒ 404，根本不开流', async () => {
    state.visible = false
    const response = await fetch(`${baseUrl}/api/subagents/d-1/messages/stream`)
    expect(response.status).toBe(404)
    expect(response.headers.get('content-type') ?? '').not.toContain('text/event-stream')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
