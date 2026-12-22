import { afterEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import type { AddressInfo } from 'node:net'
import WebSocket from 'ws'
import fastifyWebsocket from '@fastify/websocket'

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async () => {},
}))

import { wsResponses } from '../src/plugins/ws-responses.js'
import {
  buildResponsesWsForwardPayload,
  parseResponsesSseEvents,
  responsesWsErrorEvent,
  responsesWsErrorFromResponse,
  responsesWsForwardHeaders,
} from '../src/services/relay-responses-ws.js'

type JsonRecord = Record<string, unknown>

class FrameClient {
  private readonly frames: JsonRecord[] = []
  private readonly waiters: Array<{
    pred: (frame: JsonRecord) => boolean
    resolve: (frame: JsonRecord) => void
    reject: (error: Error) => void
    timer: NodeJS.Timeout
  }> = []

  constructor(readonly ws: WebSocket) {
    ws.on('message', (raw) => {
      const frame = JSON.parse(raw.toString()) as JsonRecord
      const index = this.waiters.findIndex((w) => w.pred(frame))
      if (index >= 0) {
        const waiter = this.waiters.splice(index, 1)[0]!
        clearTimeout(waiter.timer)
        waiter.resolve(frame)
        return
      }
      this.frames.push(frame)
    })
  }

  sendRaw(text: string): void {
    this.ws.send(text)
  }

  waitFor(pred: (frame: JsonRecord) => boolean, label: string): Promise<JsonRecord> {
    const index = this.frames.findIndex((f) => pred(f))
    if (index >= 0) return Promise.resolve(this.frames.splice(index, 1)[0]!)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const i = this.waiters.findIndex((w) => w.timer === timer)
        if (i >= 0) this.waiters.splice(i, 1)
        reject(new Error(`等待帧超时: ${label}`))
      }, 3000)
      this.waiters.push({ pred, resolve, reject, timer })
    })
  }

  takeAll(): JsonRecord[] {
    return this.frames.splice(0, this.frames.length)
  }
}

async function connect(port: number, headers: Record<string, string>): Promise<FrameClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/v1/responses`, { headers })
    const client = new FrameClient(ws)
    ws.once('open', () => resolve(client))
    ws.once('error', reject)
  })
}

describe('Responses WebSocket 协议辅助', () => {
  it('response.create 转为 HTTP Responses 请求体：剥离 type 并强制 stream', () => {
    const ok = buildResponsesWsForwardPayload({
      type: 'response.create',
      model: 'demo',
      input: '你好',
      stream: false,
      metadata: { a: 1 },
    })
    expect(ok).toEqual({
      ok: true,
      payload: { model: 'demo', input: '你好', stream: true, metadata: { a: 1 } },
    })
    const badType = buildResponsesWsForwardPayload({ type: 'response.cancel' })
    expect(badType.ok).toBe(false)
    if (!badType.ok) {
      expect(badType.error).toMatchObject({
        type: 'error',
        status: 400,
        error: { code: 'unsupported_ws_event' },
      })
    }
    const empty = buildResponsesWsForwardPayload({ type: 'response.create' })
    expect(empty.ok).toBe(false)
    if (!empty.ok) expect(empty.error.error.code).toBe('empty_request')
    expect(buildResponsesWsForwardPayload('raw').ok).toBe(false)
  })

  it('解析 SSE 事件：忽略注释、支持多行 data、缺 type 时用 event 名补齐', () => {
    const body = [
      ': keep-alive',
      '',
      'event: response.created',
      'data: {"type":"response.created","response":{"id":"resp_1"}}',
      '',
      'event: response.output_text.delta',
      'data: {"delta":"你"',
      'data: ,"type":"response.output_text.delta"}',
      '',
      'event: custom.without_type',
      'data: {"value":1}',
      '',
      'data: [DONE]',
      '',
      'data: not-json',
      '',
    ].join('\n')
    expect(parseResponsesSseEvents(body)).toEqual([
      { type: 'response.created', response: { id: 'resp_1' } },
      { delta: '你', type: 'response.output_text.delta' },
      { value: 1, type: 'custom.without_type' },
    ])
  })

  it('转发头白名单与错误事件转换', () => {
    const headers = responsesWsForwardHeaders({
      authorization: 'Bearer ihui_key',
      'x-api-key': 'ihui_key',
      'x-api-secret': 'sk_secret',
      'x-magpie-session': 'sess-1',
      'x-ihui-fast-mode': '1',
      'x-ihui-caller-agent': 'codex',
      'x-magpie-caller-name': 'codex-cli',
      origin: 'https://evil.example',
      upgrade: 'websocket',
      'sec-websocket-key': 'abc',
    })
    expect(headers).toEqual({
      'content-type': 'application/json',
      authorization: 'Bearer ihui_key',
      'x-api-key': 'ihui_key',
      'x-api-secret': 'sk_secret',
      'x-magpie-session': 'sess-1',
      'x-ihui-fast-mode': '1',
      'x-ihui-caller-agent': 'codex',
      'x-magpie-caller-name': 'codex-cli',
    })
    expect(
      responsesWsErrorFromResponse(
        400,
        '{"error":{"type":"invalid_request_error","code":"bad_model","message":"模型不可用"}}',
      ),
    ).toEqual({
      type: 'error',
      status: 400,
      error: { type: 'invalid_request_error', code: 'bad_model', message: '模型不可用' },
    })
    expect(responsesWsErrorFromResponse(502, 'bad gateway')).toEqual(
      responsesWsErrorEvent(502, 'Responses 请求失败 (HTTP 502)', 'server_error'),
    )
  })
})

describe('GET /v1/responses WebSocket 入口', () => {
  const apps: FastifyInstance[] = []
  const clients: FrameClient[] = []

  afterEach(async () => {
    for (const client of clients.splice(0)) client.ws.close()
    for (const app of apps.splice(0)) await app.close()
  })

  async function setup(): Promise<{
    port: number
    calls: Array<{ headers: Record<string, unknown>; body: JsonRecord }>
  }> {
    const calls: Array<{ headers: Record<string, unknown>; body: JsonRecord }> = []
    const app = Fastify({ logger: false })
    await app.register(fastifyWebsocket)
    app.post('/v1/responses', async (request, reply) => {
      const body = (request.body ?? {}) as JsonRecord
      calls.push({ headers: request.headers as Record<string, unknown>, body })
      if (body.model === 'fail-model') {
        return reply.status(400).send({
          error: {
            type: 'invalid_request_error',
            code: 'bad_model',
            message: '模型不可用',
          },
        })
      }
      if (body.model === 'empty-model') return reply.status(200).send('')
      reply.header('content-type', 'text/event-stream')
      const id = `resp_${calls.length}`
      const events = [
        { type: 'response.created', response: { id, status: 'in_progress' } },
        { type: 'response.output_text.delta', output_index: 0, delta: '你好' },
        { type: 'response.completed', response: { id, status: 'completed' } },
      ]
      return reply.send(
        events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''),
      )
    })
    await app.register(wsResponses)
    await app.listen({ port: 0, host: '127.0.0.1' })
    apps.push(app)
    const port = (app.server.address() as AddressInfo).port
    return { port, calls }
  }

  it('单连接多轮 response.create，逐事件回推并转发鉴权头', async () => {
    const { port, calls } = await setup()
    const client = await connect(port, {
      Authorization: 'Bearer ihui_key',
      'X-Api-Key': 'ihui_key',
      'X-Api-Secret': 'sk_secret',
      'X-Magpie-Session': 'sess-ws-1',
      Origin: 'https://evil.example',
    })
    clients.push(client)

    client.sendRaw(JSON.stringify({ type: 'response.create', model: 'demo', input: '你好' }))
    const completed = await client.waitFor((f) => f.type === 'response.completed', 'completed#1')
    expect(completed.status).toBeUndefined()
    expect(client.takeAll().map((f) => f.type)).toEqual([
      'response.created',
      'response.output_text.delta',
    ])
    expect(calls[0]?.body).toEqual({ model: 'demo', input: '你好', stream: true })
    expect(calls[0]?.headers.authorization).toBe('Bearer ihui_key')
    expect(calls[0]?.headers['x-api-secret']).toBe('sk_secret')
    expect(calls[0]?.headers['x-magpie-session']).toBe('sess-ws-1')
    expect(calls[0]?.headers.origin).toBeUndefined()

    client.sendRaw(JSON.stringify({ type: 'response.create', model: 'demo', input: '第二轮' }))
    await client.waitFor((f) => f.type === 'response.completed', 'completed#2')
    expect(calls).toHaveLength(2)
    expect(calls[1]?.body).toEqual({ model: 'demo', input: '第二轮', stream: true })
  })

  it('非法事件、坏 JSON 与上游错误都回 error 帧且连接不断', async () => {
    const { port } = await setup()
    const client = await connect(port, { 'X-Api-Key': 'ihui_key', 'X-Api-Secret': 'sk_secret' })
    clients.push(client)

    client.sendRaw(JSON.stringify({ type: 'response.cancel' }))
    const unsupported = await client.waitFor((f) => f.type === 'error', 'unsupported')
    expect(unsupported).toMatchObject({
      status: 400,
      error: { code: 'unsupported_ws_event' },
    })

    client.sendRaw('{bad json')
    const badJson = await client.waitFor((f) => f.type === 'error', 'bad-json')
    expect(badJson).toMatchObject({ status: 400, error: { code: 'invalid_json' } })

    client.sendRaw(JSON.stringify({ type: 'response.create', model: 'fail-model', input: 'x' }))
    const upstream = await client.waitFor((f) => f.type === 'error', 'upstream-error')
    expect(upstream).toEqual({
      type: 'error',
      status: 400,
      error: { type: 'invalid_request_error', code: 'bad_model', message: '模型不可用' },
    })

    client.sendRaw(JSON.stringify({ type: 'response.create', model: 'demo', input: '还活着' }))
    const completed = await client.waitFor((f) => f.type === 'response.completed', 'alive')
    expect(completed.type).toBe('response.completed')
  })

  it('上游 200 但无任何可解析事件 ⇒ 502 empty_response', async () => {
    const { port } = await setup()
    const client = await connect(port, { 'X-Api-Key': 'ihui_key', 'X-Api-Secret': 'sk_secret' })
    clients.push(client)
    client.sendRaw(JSON.stringify({ type: 'response.create', model: 'empty-model', input: 'x' }))
    const err = await client.waitFor((f) => f.type === 'error', 'empty')
    expect(err).toMatchObject({
      status: 502,
      error: { type: 'server_error', code: 'empty_response' },
    })
  })
})
