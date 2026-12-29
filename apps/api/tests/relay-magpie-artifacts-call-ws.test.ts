// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import WebSocket from 'ws'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  CALL_CLOSING_LEAD_MS,
  CALL_MAX_DURATION_MS,
  resetArtifactCallState,
} from '../src/services/relay-magpie-artifacts-call.js'
import { resetArtifactSampleState } from '../src/services/relay-magpie-artifacts-sample-api.js'
import { resetArtifactDictationLimiter } from '../src/services/relay-magpie-artifacts-dictation-api.js'
import { resetArtifactCallSockets } from '../src/services/relay-magpie-artifacts-call-ws.js'

const forwardMock = vi.hoisted(() => vi.fn())
const aiServiceFetchMock = vi.hoisted(() => vi.fn())
const transcribeMock = vi.hoisted(() => vi.fn())
vi.mock('../src/services/relay-upstream-forwarder.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../src/services/relay-upstream-forwarder.js')>()
  return { ...actual, forwardToChannel: forwardMock }
})
vi.mock('../src/utils/ai-service-fetch.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/utils/ai-service-fetch.js')>()
  return { ...actual, aiServiceFetch: aiServiceFetchMock }
})
vi.mock('../src/services/gemini-transcribe.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/gemini-transcribe.js')>()
  return { ...actual, transcribeWithGemini: transcribeMock }
})

let root = ''
let prevDir: string | undefined
let prevModels: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-call-ws-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevModels = process.env.RELAY_MAGPIE_SAMPLE_MODELS
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_SAMPLE_MODELS = 'claude-sonnet-test'
  resetArtifactCallState()
  resetArtifactCallSockets()
  resetArtifactSampleState()
  resetArtifactDictationLimiter()
  forwardMock.mockReset()
  transcribeMock.mockReset()
  aiServiceFetchMock.mockReset()
  aiServiceFetchMock.mockImplementation(
    async () =>
      new Response(Buffer.from([0x49, 0x44, 0x33, 0x01]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      }),
  )
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevModels === undefined) delete process.env.RELAY_MAGPIE_SAMPLE_MODELS
  else process.env.RELAY_MAGPIE_SAMPLE_MODELS = prevModels
  rmSync(root, { recursive: true, force: true })
})

type Frame = Record<string, unknown>

function replyJson(content: string | null, toolCalls?: unknown[]) {
  return {
    ok: true,
    response: new Response(
      JSON.stringify({
        choices: [
          {
            message: { content, ...(toolCalls ? { tool_calls: toolCalls } : {}) },
            finish_reason: toolCalls ? 'tool_calls' : 'stop',
          },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  }
}

function speechPcm(frames = 8, amplitude = 12000): Buffer {
  const out = Buffer.alloc(frames * 480 * 2)
  for (let i = 0; i < frames * 480; i++) {
    const v = Math.round(Math.sin((i / 480) * Math.PI * 2 * 220) * amplitude)
    out.writeInt16LE(v, i * 2)
  }
  return out
}

async function connect(url: string): Promise<{
  ws: WebSocket
  frames: Frame[]
  next: (pred: (f: Frame) => boolean, ms?: number) => Promise<Frame>
  closed: Promise<{ code: number; reason: string }>
}> {
  const ws = new WebSocket(url)
  const frames: Frame[] = []
  ws.on('message', (raw) => {
    try {
      frames.push(JSON.parse(raw.toString()) as Frame)
    } catch {
      // ignore malformed
    }
  })
  const next = async (pred: (f: Frame) => boolean, ms = 4000): Promise<Frame> => {
    const start = Date.now()
    for (;;) {
      const hit = frames.find(pred)
      if (hit) return hit
      if (Date.now() - start > ms) throw new Error(`frame not seen; got ${JSON.stringify(frames)}`)
      await new Promise((r) => setTimeout(r, 20))
    }
  }
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.once('close', (code, reason) => resolve({ code, reason: String(reason) }))
  })
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  return { ws, frames, next, closed }
}

describe('Magpie Artifacts call WebSocket pipeline', () => {
  it('gates access, streams PCM speech through dictation into turns, and handles controls', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Voice</title>',
      capabilities: { call: { voice: 'airy', language: 'en-US', canShare: true } },
    })
    const id = art.meta.id
    const app = Fastify()
    await app.register(websocket)
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const res = await app.inject({
      method: 'GET',
      url: `/a/${id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    const m = /window\.__MAGPIE_SHELL__=(\{.*?\});<\/script>/.exec(res.body)
    if (!m) throw new Error('shell token not found')
    const token = (JSON.parse(m[1]!) as { token: string }).token
    const address = await app.listen({ port: 0, host: '127.0.0.1' })
    const wsBase = `${address.replace('http', 'ws')}/a/${id}/_api/call/ws`
    try {
      const bad = await connect(`${wsBase}?t=wrong`)
      expect(await bad.next((f) => f.type === 'error')).toMatchObject({
        type: 'error',
        code: 'not_granted',
      })
      expect((await bad.closed).code).toBe(4403)

      const a = await connect(`${wsBase}?t=${token}`)
      a.ws.send(
        JSON.stringify({
          type: 'start',
          prompt: 'be brief',
          tools: [{ name: 'lookup', description: 'lookup', inputSchema: { type: 'object' } }],
        }),
      )
      const started = await a.next((f) => f.type === 'started')
      expect(started).toMatchObject({ canShare: true, mode: 'pipeline', micRate: 24000 })
      const callId = started.callId as string

      // 第二条 socket 不能抢同一条通话
      const b = await connect(
        `${wsBase}?t=${token}&version=${art.version.n}&callId=${encodeURIComponent(callId)}`,
      )
      b.ws.send(JSON.stringify({ type: 'attach' }))
      expect(await b.next((f) => f.type === 'error')).toMatchObject({ code: 'busy' })
      expect((await b.closed).code).toBe(4409)
      a.ws.send(JSON.stringify({ type: 'attach' }))
      expect(await a.next((f) => f.type === 'state' && f.state === 'listening')).toBeTruthy()

      // 分享帧随下一轮一起带给模型
      a.ws.send(JSON.stringify({ type: 'share', frameBase64: 'aGVsbG8=', frameMime: 'image/jpeg' }))
      await a.next((f) => f.type === 'frame-ack')

      // 语音 PCM16（24 kHz 单声道）经 VAD/commit 切句 -> 听写 -> 模型 -> TTS
      transcribeMock.mockResolvedValueOnce({ text: 'what is this?', engine: 'mock' })
      forwardMock.mockResolvedValueOnce(replyJson('It is a test image.'))
      a.ws.send(speechPcm(), { binary: true })
      a.ws.send(JSON.stringify({ type: 'commit' }))
      const heard = await a.next((f) => f.type === 'replyText')
      expect(heard.text).toBe('It is a test image.')
      await a.next((f) => f.type === 'audio' && typeof f.audioBase64 === 'string')
      await a.next((f) => f.type === 'state' && f.state === 'speaking')
      const tcall = transcribeMock.mock.calls[0]![0] as { audioBase64: string; language?: string }
      expect(tcall.language).toBe('en')
      const wav = Buffer.from(tcall.audioBase64, 'base64')
      expect(wav.subarray(0, 4).toString('ascii')).toBe('RIFF')
      expect(wav.subarray(8, 12).toString('ascii')).toBe('WAVE')
      expect(wav.readUInt32LE(24)).toBe(24000)
      expect(forwardMock.mock.calls[0]![0]).toMatchObject({ model: 'claude-sonnet-test' })

      // 不显式 commit 时靠静音尾帧自动切句（800ms 静音 > 600ms 阈值）
      transcribeMock.mockResolvedValueOnce({ text: 'second question', engine: 'mock' })
      forwardMock.mockResolvedValueOnce(replyJson('Second answer'))
      a.ws.send(Buffer.concat([speechPcm(10), Buffer.alloc(40 * 960)]), { binary: true })
      const second = await a.next((f) => f.type === 'replyText' && f.text === 'Second answer')
      expect(second.text).toBe('Second answer')

      // 打断 / 按住 / 恢复 / 配置 / 打字
      a.ws.send(JSON.stringify({ type: 'interrupt' }))
      expect(await a.next((f) => f.type === 'state' && f.reason === 'interrupted')).toBeTruthy()
      a.ws.send(JSON.stringify({ type: 'holdTurn' }))
      expect(await a.next((f) => f.type === 'state' && f.reason === 'held')).toBeTruthy()
      a.ws.send(JSON.stringify({ type: 'endTurn' }))
      expect(await a.next((f) => f.type === 'state' && f.reason === 'resumed')).toBeTruthy()
      a.ws.send(JSON.stringify({ type: 'config', speed: 1.5, voice: 'glassy' }))
      await a.next((f) => f.type === 'config-ok')

      forwardMock.mockResolvedValueOnce(replyJson('typed reply'))
      a.ws.send(JSON.stringify({ type: 'type', text: 'typed question' }))
      expect(await a.next((f) => f.type === 'replyText' && f.text === 'typed reply')).toBeTruthy()

      // 工具调用与回传
      forwardMock.mockResolvedValueOnce(
        replyJson(null, [
          { id: 'tc1', type: 'function', function: { name: 'lookup', arguments: '{"q":"x"}' } },
        ]),
      )
      forwardMock.mockResolvedValueOnce(replyJson('tool finished'))
      a.ws.send(JSON.stringify({ type: 'type', text: 'use tool' }))
      const tool = await a.next((f) => f.type === 'tool')
      expect(tool).toMatchObject({ name: 'lookup', input: { q: 'x' } })
      a.ws.send(
        JSON.stringify({
          type: 'toolResult',
          results: [{ id: 'tc1', content: 'result text', isError: false }],
        }),
      )
      expect(await a.next((f) => f.type === 'replyText' && f.text === 'tool finished')).toBeTruthy()

      a.ws.send(JSON.stringify({ type: 'end' }))
      await a.next((f) => f.type === 'ended')
      expect((await a.closed).code).toBe(1000)

      const after = await connect(`${wsBase}?t=${token}`)
      after.ws.send(JSON.stringify({ type: 'attach', callId }))
      expect(await after.next((f) => f.type === 'error')).toMatchObject({ code: 'ended' })
      after.ws.close()
    } finally {
      await app.close()
    }
  })

  it('warns with closing inside the last minute and ends with time_limit at the 30 minute limit', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Limit</title>',
      capabilities: { call: {} },
    })
    const id = art.meta.id
    const app = Fastify()
    await app.register(websocket)
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const res = await app.inject({
      method: 'GET',
      url: `/a/${id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    const m = /window\.__MAGPIE_SHELL__=(\{.*?\});<\/script>/.exec(res.body)
    if (!m) throw new Error('shell token not found')
    const token = (JSON.parse(m[1]!) as { token: string }).token
    const address = await app.listen({ port: 0, host: '127.0.0.1' })
    const wsBase = `${address.replace('http', 'ws')}/a/${id}/_api/call/ws`
    const prevTick = process.env.MAGPIE_CALL_DEADLINE_TICK_MS
    const realNow = Date.now
    process.env.MAGPIE_CALL_DEADLINE_TICK_MS = '20'
    try {
      const a = await connect(`${wsBase}?t=${token}`)
      a.ws.send(JSON.stringify({ type: 'start', prompt: 'be brief' }))
      const started = await a.next((f) => f.type === 'started')
      expect(started.mode).toBe('pipeline')

      // 拨快到距结束还有 30 秒：只提醒一次 closing
      Date.now = () => realNow() + CALL_MAX_DURATION_MS - CALL_CLOSING_LEAD_MS + 30_000
      const closing = await a.next((f) => f.type === 'closing', 3000)
      expect(closing).toMatchObject({ reason: 'time_limit' })
      expect(Number(closing.remainingMs)).toBeGreaterThan(0)
      expect(Number(closing.remainingMs)).toBeLessThanOrEqual(CALL_CLOSING_LEAD_MS)
      await new Promise((r) => setTimeout(r, 80))
      expect(a.frames.filter((f) => f.type === 'closing')).toHaveLength(1)

      // 越过 30 分钟上限：time_limit 报错并结束通话
      Date.now = () => realNow() + CALL_MAX_DURATION_MS + 1000
      const err = await a.next((f) => f.type === 'error' && f.code === 'time_limit', 3000)
      expect(err.message).toBe('call reached its time limit')
      expect((await a.closed).code).toBe(4001)

      // 通话会话已经结束，再 attach 会收到 ended
      Date.now = realNow
      const after = await connect(`${wsBase}?t=${token}`)
      after.ws.send(JSON.stringify({ type: 'attach', callId: started.callId }))
      expect(await after.next((f) => f.type === 'error')).toMatchObject({ code: 'ended' })
      after.ws.close()
    } finally {
      Date.now = realNow
      if (prevTick === undefined) delete process.env.MAGPIE_CALL_DEADLINE_TICK_MS
      else process.env.MAGPIE_CALL_DEADLINE_TICK_MS = prevTick
      await app.close()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
