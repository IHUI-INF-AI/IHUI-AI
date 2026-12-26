import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  CALL_CLOSING_LEAD_MS,
  CALL_MAX_DURATION_MS,
  callClosingState,
  resetArtifactCallState,
} from '../src/services/relay-magpie-artifacts-call.js'
import { resetArtifactSampleState } from '../src/services/relay-magpie-artifacts-sample-api.js'
import type * as UpstreamForwarderModule from '../src/services/relay-upstream-forwarder.js'
import type * as AiServiceFetchModule from '../src/utils/ai-service-fetch.js'

const forwardMock = vi.hoisted(() => vi.fn())
const aiServiceFetchMock = vi.hoisted(() => vi.fn())
vi.mock('../src/services/relay-upstream-forwarder.js', async (importOriginal) => {
  const actual = await importOriginal<typeof UpstreamForwarderModule>()
  return { ...actual, forwardToChannel: forwardMock }
})
vi.mock('../src/utils/ai-service-fetch.js', async (importOriginal) => {
  const actual = await importOriginal<typeof AiServiceFetchModule>()
  return { ...actual, aiServiceFetch: aiServiceFetchMock }
})

let root = ''
let prevDir: string | undefined
let prevModels: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-call-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevModels = process.env.RELAY_MAGPIE_SAMPLE_MODELS
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_SAMPLE_MODELS = 'claude-sonnet-test'
  resetArtifactCallState()
  resetArtifactSampleState()
  forwardMock.mockReset()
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

function replyJson(content: string | null, toolCalls?: unknown[]) {
  return {
    ok: true,
    response: new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content,
              ...(toolCalls ? { tool_calls: toolCalls } : {}),
            },
            finish_reason: toolCalls ? 'tool_calls' : 'stop',
          },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  }
}

function runCallRuntime(
  parent: unknown,
  caps: Record<string, unknown>,
  evListeners: Array<(e: Record<string, unknown>) => void> = [],
) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const posted: Record<string, unknown>[] = []
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    document: {
      readyState: 'complete',
      documentElement: {
        nodeType: 1,
        tagName: 'HTML',
        dataset: {},
        style: {},
        hasAttribute: () => false,
        getAttribute: () => null,
      },
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: () => ({ getContext: () => null, play: () => Promise.resolve() }),
    },
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: '',
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      listeners[type] = fn
      if (type === 'message') evListeners.push(fn)
    },
    removeEventListener() {},
    getSelection: () => '',
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  if (parent === null) win.parent = win
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: win.document,
    location: win.location,
    CSS: { escape: (s: string) => s },
    HTMLElement: class {},
    Headers,
    Response,
    AbortController,
    AbortSignal,
    TextEncoder,
    Blob,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Promise,
    Map,
    Set,
    JSON,
    Object,
    Error,
    TypeError,
    String,
    Array,
    Uint8Array,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, listeners, posted }
}

describe('Magpie Artifacts call capability', () => {
  it('validates call declarations and serves start/turn/toolResult/config/end over HTTP', async () => {
    for (const bad of [
      { call: { voice: 'robot' } },
      { call: { language: 'not a tag!' } },
      { call: { model: 3 } },
      { call: { canShare: 'yes' } },
    ]) {
      await expect(
        publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: bad }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }
    const art = await publishArtifact({
      html: '<!doctype html><title>Call</title>',
      capabilities: { call: { voice: 'airy', language: 'en', canShare: true } },
    })
    const plain = await publishArtifact({ html: '<!doctype html><title>Plain</title>' })
    expect(art.version.capabilities?.call).toEqual({
      voice: 'airy',
      language: 'en',
      canShare: true,
    })

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const shellTokenOf = async (id: string): Promise<string> => {
      const res = await app.inject({
        method: 'GET',
        url: `/a/${id}/`,
        headers: { 'sec-fetch-dest': 'document' },
      })
      const m = /window\.__MAGPIE_SHELL__=(\{.*?\});<\/script>/.exec(res.body)
      if (!m) throw new Error('shell config not found: ' + res.body.slice(0, 200))
      return (JSON.parse(m[1]!) as { token: string }).token
    }
    const id = art.meta.id
    const token = await shellTokenOf(id)
    const post = (artifactId: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${artifactId}/_api/call`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>

    expect((await post(id, { t: 'wrong', op: 'start', prompt: 'hi' })).statusCode).toBe(403)
    const noCap = await post(plain.meta.id, {
      t: await shellTokenOf(plain.meta.id),
      op: 'start',
      prompt: 'hi',
    })
    expect(noCap.statusCode).toBe(403)
    const empty = await post(id, { t: token, op: 'start', prompt: '  ' })
    expect(empty.statusCode).toBe(400)
    expect(json(empty)).toMatchObject({ error: { code: 'invalid_argument' } })
    const badOp = await post(id, { t: token, op: 'bogus' })
    expect(badOp.statusCode).toBe(400)

    // start with an opening line, synthesized through edge-tts
    const started = await post(id, {
      t: token,
      op: 'start',
      prompt: 'be concise',
      opening: 'Hi!',
      tools: [{ name: 'lookup', description: 'lookup', inputSchema: { type: 'object' } }],
    })
    expect(started.statusCode).toBe(200)
    const sj = json(started)
    expect(sj).toMatchObject({
      canShare: true,
      replyText: 'Hi!',
      audioMime: 'audio/mpeg',
    })
    expect(typeof sj.callId).toBe('string')
    expect(sj.maxDurationMs).toBe(30 * 60 * 1000)
    expect(sj.closingLeadMs).toBe(60 * 1000)
    expect(typeof sj.audioBase64).toBe('string')
    const callId = sj.callId as string
    expect(aiServiceFetchMock).toHaveBeenCalledWith(
      null,
      '/api/voice/tts',
      expect.objectContaining({ method: 'POST' }),
    )

    // a normal model turn returns text plus audio and counts through sample limits
    forwardMock.mockResolvedValueOnce(replyJson('Hello there'))
    const turned = await post(id, { t: token, op: 'turn', callId, text: 'hi' })
    expect(turned.statusCode).toBe(200)
    expect(json(turned)).toMatchObject({
      userText: 'hi',
      replyText: 'Hello there',
      audioMime: 'audio/mpeg',
    })
    expect(typeof json(turned).audioBase64).toBe('string')
    const sent = forwardMock.mock.calls[0]![0] as {
      model: string
      messages: Array<{ role: string; content: unknown }>
      maxTokens: number
    }
    expect(sent.model).toBe('claude-sonnet-test')
    expect(sent.messages[0]).toEqual({ role: 'system', content: 'be concise' })
    expect(sent.maxTokens).toBe(16000)

    // tool call -> toolResult -> final reply
    forwardMock.mockResolvedValueOnce(
      replyJson(null, [
        { id: 'tc1', type: 'function', function: { name: 'lookup', arguments: '{"q":"x"}' } },
      ]),
    )
    const toolTurn = await post(id, {
      t: token,
      op: 'turn',
      callId,
      text: 'look it up',
      tools: [{ name: 'lookup', description: 'lookup', inputSchema: { type: 'object' } }],
    })
    // tools are supplied at start; this turn still returns the model's tool call
    expect(toolTurn.statusCode).toBe(200)
    expect(json(toolTurn).toolCalls).toEqual([{ id: 'tc1', name: 'lookup', input: { q: 'x' } }])
    expect(
      (forwardMock.mock.calls[1]![0] as { tools?: Array<{ function: { name: string } }> })
        .tools?.[0]?.function.name,
    ).toBe('lookup')
    forwardMock.mockResolvedValueOnce(replyJson('found it'))
    const afterTool = await post(id, {
      t: token,
      op: 'toolResult',
      callId,
      results: [{ id: 'tc1', content: 'result text', isError: false }],
    })
    expect(afterTool.statusCode).toBe(200)
    expect(json(afterTool)).toMatchObject({ replyText: 'found it' })
    const toolMsgs = (forwardMock.mock.calls[2]![0] as { messages: Array<Record<string, unknown>> })
      .messages
    expect(toolMsgs.some((m) => m.role === 'tool' && m.tool_call_id === 'tc1')).toBe(true)

    const cfg = await post(id, { t: token, op: 'config', callId, speed: 1.5, voice: 'glassy' })
    expect(cfg.statusCode).toBe(200)
    expect(json(cfg)).toEqual({ ok: true })
    const badCfg = await post(id, { t: token, op: 'config', callId, voice: 'robot' })
    expect(badCfg.statusCode).toBe(400)

    const ended = await post(id, { t: token, op: 'end', callId })
    expect(ended.statusCode).toBe(200)
    expect(json(ended)).toEqual({ ok: true })
    const gone = await post(id, { t: token, op: 'turn', callId, text: 'still there?' })
    expect(gone.statusCode).toBe(404)
    expect(json(gone)).toMatchObject({ error: { code: 'ended' } })
  })

  it('runs the page runtime call namespace through shell RPC and exposes no namespace outside the shell', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Call Runtime</title>',
      capabilities: { call: { canShare: true } },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const page = await app.inject({
      method: 'GET',
      url: `/a/${art.meta.id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(page.body).toContain('id="callBar"')
    const directHtml = artifactShellHtml(
      {
        id: art.meta.id,
        version: 1,
        pinned: false,
        api: '/a/x',
        base: '/a/',
        home: '/a/x/',
        token: 'tk',
        title: 'Call',
        call: true,
      },
      'nonce',
    )
    expect(directHtml).toContain('"call":true')
    expect(ARTIFACT_SHELL_JS).toContain('function handleCallRPC')
    expect(ARTIFACT_SHELL_JS).toContain('call-rpc')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()

    const rpc: Array<Record<string, unknown>> = []
    const evListeners: Array<(e: Record<string, unknown>) => void> = []
    const parent = {
      postMessage(m: Record<string, unknown>) {
        if (m.source !== 'magpie-page' || m.t !== 'call-rpc') return
        rpc.push(m)
        const method = m.method
        const req = m.req
        const respond = (result?: unknown) => {
          evListeners.forEach((fn) =>
            fn({
              source: parent,
              data: { magpie: 'artifact-shell', t: 'call-done', req, result },
            }),
          )
        }
        if (method === 'start') {
          evListeners.forEach((fn) =>
            fn({
              source: parent,
              data: {
                magpie: 'artifact-shell',
                t: 'call-ev',
                ev: { type: 'state', state: 'listening' },
              },
            }),
          )
          respond({ callId: 'c1' })
        } else if (method === 'type') {
          evListeners.forEach((fn) =>
            fn({
              source: parent,
              data: { magpie: 'artifact-shell', t: 'call-ev', ev: { type: 'reply', text: 'ok' } },
            }),
          )
          respond(undefined)
        } else if (method === 'end') {
          evListeners.forEach((fn) =>
            fn({
              source: parent,
              data: {
                magpie: 'artifact-shell',
                t: 'call-ev',
                ev: { type: 'state', state: 'idle', reason: 'ended' },
              },
            }),
          )
          respond(undefined)
        } else {
          respond(undefined)
        }
      },
    }
    const { win } = runCallRuntime(parent, { call: {} }, evListeners)
    const callRuntime = (await (win.claude as { use: (n: string) => Promise<unknown> }).use(
      'call',
    )) as {
      start: (o: Record<string, unknown>) => Promise<unknown>
      end: () => Promise<unknown>
      active: () => boolean
      state: () => Promise<string>
      onState: (fn: (s: Record<string, unknown>) => void) => () => void
      onReply: (fn: (s: Record<string, unknown>) => void) => () => void
      type: (t: string) => Promise<unknown>
      share: (t: null) => Promise<unknown>
    }
    expect(callRuntime).toBeTruthy()
    await expect(callRuntime.start({ prompt: '  ' })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(callRuntime.start({ prompt: 'x'.repeat(32769) })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    const states: Record<string, unknown>[] = []
    const replies: Record<string, unknown>[] = []
    callRuntime.onState((s) => states.push(s))
    callRuntime.onReply((r) => replies.push(r))
    await expect(callRuntime.start({ prompt: 'be helpful', speed: 1.2 })).resolves.toEqual({
      callId: 'c1',
    })
    expect(callRuntime.active()).toBe(true)
    expect(await callRuntime.state()).toBe('listening')
    expect(states.some((s) => s.state === 'listening')).toBe(true)
    await callRuntime.type('hello')
    expect(replies).toEqual([{ text: 'ok' }])
    await callRuntime.share(null)
    expect(rpc.some((m) => m.method === 'share')).toBe(true)
    await callRuntime.end()
    expect(callRuntime.active()).toBe(false)
    expect(states.some((s) => s.state === 'idle')).toBe(true)

    const directRt = runCallRuntime(null, { call: {} })
    expect(
      await (directRt.win.claude as { use: (n: string) => Promise<unknown> }).use('call'),
    ).toBeNull()
  })

  it('pumps shared frames on start and per second with dedupe, and stops when the track ends', async () => {
    const rpc: Array<Record<string, unknown>> = []
    const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const timers: Array<{ fn: () => void; ms: number; interval: boolean; cleared: boolean }> = []
    let frameData = 'AAAA'
    const draws: unknown[][] = []
    class FakeCanvas {
      width = 0
      height = 0
      getContext() {
        return { drawImage: (...args: unknown[]) => draws.push(args) }
      }
      toDataURL() {
        return 'data:image/jpeg;base64,' + frameData
      }
    }
    const sharedEl = new FakeCanvas()
    const track = {
      stopped: false,
      handlers: {} as Record<string, () => void>,
      stop() {
        this.stopped = true
      },
      addEventListener(ev: string, fn: () => void) {
        this.handlers[ev] = fn
      },
    }
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] }
    const video = {
      play: () => Promise.resolve(),
      muted: false,
      playsInline: false,
      srcObject: null,
    }
    const parent = {
      postMessage(m: Record<string, unknown>) {
        if (m.source !== 'magpie-page' || m.t !== 'call-rpc') return
        rpc.push(m)
        if (m.method === 'start') {
          listeners.message?.({
            source: parent,
            data: {
              magpie: 'artifact-shell',
              t: 'call-ev',
              ev: { type: 'state', state: 'listening' },
            },
          })
        }
        listeners.message?.({
          source: parent,
          data: {
            magpie: 'artifact-shell',
            t: 'call-done',
            req: m.req,
            result: m.method === 'share' ? true : undefined,
          },
        })
      },
    }
    const fakeSetTimeout = (fn: () => void, ms?: number) => {
      const t = { fn, ms: ms || 0, interval: false, cleared: false }
      timers.push(t)
      return t
    }
    const fakeSetInterval = (fn: () => void, ms?: number) => {
      const t = { fn, ms: ms || 0, interval: true, cleared: false }
      timers.push(t)
      return t
    }
    const doc = {
      hidden: false,
      readyState: 'complete',
      documentElement: {
        nodeType: 1,
        tagName: 'HTML',
        dataset: {},
        style: {},
        hasAttribute: () => false,
        getAttribute: () => null,
      },
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: (tag: string) => (tag === 'canvas' ? new FakeCanvas() : video),
    }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa',
        token: 'tok',
        caps: { call: {} },
        version: 1,
        pinned: false,
        home: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
      parent,
      document: doc,
      location: { reload() {} },
      navigator: { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } },
      innerWidth: 800,
      innerHeight: 600,
      name: '',
      addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
        const prev = listeners[type]
        listeners[type] = (e) => {
          prev?.(e)
          fn(e)
        }
      },
      removeEventListener() {},
      getSelection: () => '',
      setTimeout: fakeSetTimeout,
      clearTimeout: (t: { cleared: boolean }) => {
        t.cleared = true
      },
      setInterval: fakeSetInterval,
      clearInterval: (t: { cleared: boolean }) => {
        t.cleared = true
      },
    }
    const ctx = {
      window: win,
      navigator: win.navigator,
      document: win.document,
      location: win.location,
      CSS: { escape: (s: string) => s },
      HTMLElement: class {},
      HTMLCanvasElement: FakeCanvas,
      HTMLVideoElement: class {},
      HTMLImageElement: class {},
      Headers,
      Response,
      AbortController,
      AbortSignal,
      TextEncoder,
      Blob,
      setTimeout: fakeSetTimeout,
      clearTimeout: win.clearTimeout,
      setInterval: fakeSetInterval,
      clearInterval: win.clearInterval,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      TypeError,
      String,
      Array,
      Uint8Array,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const flush = () => new Promise((resolve) => setImmediate(resolve))
    const call = (await (win.claude as { use: (n: string) => Promise<unknown> }).use('call')) as {
      start: (o: Record<string, unknown>) => Promise<unknown>
      share: (t: unknown) => Promise<unknown>
      onShare: (fn: (s: Record<string, unknown>) => void) => () => void
    }
    const shares: Array<Record<string, unknown>> = []
    call.onShare((s) => shares.push(s))
    await call.start({ prompt: 'be concise' })
    await expect(call.share(sharedEl)).resolves.toBe(true)
    expect(rpc.some((m) => m.method === 'share' && (m.args as unknown[])[0] === 'app')).toBe(true)
    expect(shares).toEqual([{ source: 'app', stream: null }])
    const first = timers.find((t) => t.ms === 150 && !t.interval)
    const loop = timers.find((t) => t.ms === 1000 && t.interval)
    expect(first).toBeTruthy()
    expect(loop).toBeTruthy()
    const frameRpcs = () => rpc.filter((m) => m.method === 'frame')
    first!.fn()
    await flush()
    expect(frameRpcs()).toHaveLength(1)
    expect((frameRpcs()[0]!.args as Array<Record<string, unknown>>)[0]).toEqual({
      data: 'AAAA',
      mime: 'image/jpeg',
    })
    expect(draws).toHaveLength(1)
    expect(draws[0]![3]).toBe(640)
    expect(draws[0]![4]).toBe(360)
    loop!.fn()
    await flush()
    expect(frameRpcs()).toHaveLength(1)
    frameData = 'BBBB'
    loop!.fn()
    await flush()
    expect(frameRpcs()).toHaveLength(2)
    expect((frameRpcs()[1]!.args as Array<Record<string, unknown>>)[0]).toMatchObject({
      data: 'BBBB',
    })
    doc.hidden = true
    frameData = 'CCCC'
    loop!.fn()
    await flush()
    expect(frameRpcs()).toHaveLength(2)
    doc.hidden = false
    await expect(call.share('camera')).resolves.toBe(true)
    expect(shares[shares.length - 1]).toMatchObject({ source: 'camera', stream })
    const cameraLoop = timers.filter((t) => t.ms === 1000 && t.interval).pop()
    expect(cameraLoop).toBeTruthy()
    expect(cameraLoop!.cleared).toBe(false)
    track.handlers.ended?.()
    await flush()
    expect(shares[shares.length - 1]).toEqual({ source: null, stream: null })
    expect(rpc.some((m) => m.method === 'share' && (m.args as unknown[])[0] === null)).toBe(true)
    expect(loop!.cleared).toBe(true)
    expect(cameraLoop!.cleared).toBe(true)
    expect(track.stopped).toBe(true)
    loop!.fn()
    cameraLoop!.fn()
    await flush()
    expect(frameRpcs()).toHaveLength(2)
    await expect(call.share(null)).resolves.toBe(true)
  })
})

describe('call time limit (closing warning and expiry)', () => {
  it('warns once inside the closing lead and expires at the max duration', () => {
    const t0 = Date.UTC(2026, 11, 25, 12, 0, 0)
    expect(CALL_MAX_DURATION_MS).toBe(30 * 60 * 1000)
    expect(CALL_CLOSING_LEAD_MS).toBe(60 * 1000)
    expect(callClosingState(t0, t0 + 10 * 60 * 1000, false)).toEqual({
      warn: false,
      expired: false,
      remainingMs: 20 * 60 * 1000,
    })
    expect(callClosingState(t0, t0 + CALL_MAX_DURATION_MS - 30 * 1000, false)).toEqual({
      warn: true,
      expired: false,
      remainingMs: 30 * 1000,
    })
    // the warning is sent once, later ticks inside the lead stay quiet
    expect(callClosingState(t0, t0 + CALL_MAX_DURATION_MS - 29 * 1000, true)).toEqual({
      warn: false,
      expired: false,
      remainingMs: 29 * 1000,
    })
    expect(callClosingState(t0, t0 + CALL_MAX_DURATION_MS, true)).toEqual({
      warn: false,
      expired: true,
      remainingMs: 0,
    })
    expect(callClosingState(0, t0, false)).toEqual({ warn: false, expired: false, remainingMs: 0 })
  })
})
