import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  SESSION_MAX_MSG_BYTES,
  atWork,
  markSessionMessageStopped,
  processRunIdentity,
  sessionAppend,
  sessionHistory,
  sessionMessages,
  sessionTurns,
  sessionUpdate,
} from '../src/services/relay-magpie-artifacts-session.js'

const forwardMock = vi.hoisted(() => vi.fn())
vi.mock('../src/services/relay-upstream-forwarder.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../src/services/relay-upstream-forwarder.js')>()
  return { ...actual, forwardToChannel: forwardMock }
})

let root = ''
let prevDir: string | undefined
let prevModels: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-session-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevModels = process.env.RELAY_MAGPIE_SAMPLE_MODELS
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_SAMPLE_MODELS = 'claude-sonnet-test'
  forwardMock.mockReset()
  forwardMock.mockImplementation(async () => ({
    ok: true,
    response: new Response(
      JSON.stringify({
        choices: [{ message: { content: 'assistant reply' }, finish_reason: 'stop' }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  }))
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevModels === undefined) delete process.env.RELAY_MAGPIE_SAMPLE_MODELS
  else process.env.RELAY_MAGPIE_SAMPLE_MODELS = prevModels
  rmSync(root, { recursive: true, force: true })
})

function runSessionRuntime(
  fetchImpl: (url: string, init: { body: string }) => Promise<unknown>,
  caps: Record<string, unknown>,
) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []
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
    parent: null,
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
      createElement: () => ({}),
    },
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: '',
    addEventListener() {},
    removeEventListener() {},
    getSelection: () => '',
  }
  win.parent = win
  let lastES: { url: string; closed: boolean; onmessage?: (e: { data: string }) => void } | null =
    null
  class FakeEventSource {
    url = ''
    closed = false
    onmessage?: (e: { data: string }) => void
    onerror?: () => void
    onopen?: () => void
    constructor(url: string) {
      this.url = url
      lastES = this as unknown as typeof lastES
    }
    close() {
      this.closed = true
    }
  }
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
    EventSource: FakeEventSource,
    fetch: async (url: string, init: { body: string }) => {
      calls.push({ url, body: JSON.parse(init.body) as Record<string, unknown> })
      return await fetchImpl(url, init)
    },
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
  return { win, calls, getES: () => lastES }
}

async function waitForStatus(id: string, msgId: string, status: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const msgs = await sessionMessages(id)
    const found = msgs.find((m) => m.id === msgId)
    if (found?.status === status) return
    await new Promise((r) => setTimeout(r, 20))
  }
  throw new Error('session message did not reach status ' + status)
}

describe('Magpie Artifacts session capability', () => {
  it('validates session declarations and stores bounded session threads', async () => {
    for (const bad of [
      { session: { model: 1 } },
      { session: { model: 'm'.repeat(201) } },
      { session: { system: 's'.repeat((64 << 10) + 1) } },
    ]) {
      await expect(
        publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: bad }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }
    const art = await publishArtifact({
      html: '<!doctype html><title>Session</title>',
      capabilities: { session: { model: 'claude-sonnet-test', system: 'be brief' } },
    })
    const id = art.meta.id
    expect(art.version.capabilities?.session).toEqual({
      model: 'claude-sonnet-test',
      system: 'be brief',
    })
    expect(await sessionMessages(id)).toEqual([])
    const um = await sessionAppend(id, { thread: 'main', role: 'user', text: 'hello' })
    expect(um).toMatchObject({ thread: 'main', role: 'user', text: 'hello', status: 'done' })
    const am = await sessionAppend(id, {
      thread: 'main',
      role: 'assistant',
      text: '',
      status: 'streaming',
      by: 'magpie',
    })
    expect((await sessionMessages(id, 'main')).map((m) => m.id)).toEqual([um.id, am.id])
    expect(await sessionMessages(id, 'other')).toEqual([])
    await sessionUpdate(id, am.id, { text: 'answer', status: 'done' })
    const after = await sessionMessages(id, 'main')
    expect(after[1]).toMatchObject({ text: 'answer', status: 'done' })
    expect(after[1]).not.toHaveProperty('by')
    const nowIso = new Date().toISOString()
    expect(atWork(processRunIdentity(), nowIso)).toBe(true)
    expect(atWork('2147483646@1000', nowIso)).toBe(false)
    expect(atWork('garbage', new Date(Date.now() - 26 * 60_000).toISOString())).toBe(false)
    expect(atWork('garbage', nowIso)).toBe(true)
    const legacy = await sessionAppend(id, {
      thread: 'main',
      role: 'assistant',
      text: '',
      status: 'streaming',
      by: 'magpie',
    })
    const stale = await sessionAppend(id, {
      thread: 'main',
      role: 'assistant',
      text: '',
      status: 'streaming',
      by: '2147483646@1000',
    })
    const live = await sessionAppend(id, {
      thread: 'main',
      role: 'assistant',
      text: '',
      status: 'streaming',
      by: processRunIdentity(),
    })
    const listed = await sessionMessages(id, 'main')
    expect(listed.find((m) => m.id === legacy.id)).toMatchObject({ status: 'streaming' })
    expect(listed.find((m) => m.id === stale.id)).toMatchObject({
      status: 'stopped',
      error: 'It quit before answering.',
    })
    expect(listed.find((m) => m.id === live.id)).toMatchObject({ status: 'streaming' })
    expect(await markSessionMessageStopped(id, live.id)).toBe(true)
    expect((await sessionMessages(id, 'main')).find((m) => m.id === live.id)).toMatchObject({
      status: 'stopped',
    })
    await expect(
      sessionAppend(id, { thread: 'x\ny', role: 'user', text: 'no' }),
    ).rejects.toMatchObject({ code: 'invalid_argument' })
    await expect(
      sessionAppend(id, {
        thread: 'main',
        role: 'assistant',
        text: 'x'.repeat(SESSION_MAX_MSG_BYTES + 1),
      }),
    ).rejects.toMatchObject({ code: 'invalid_argument' })

    const history = sessionHistory(
      [
        { id: '1', role: 'user', text: 'a', at: '' },
        { id: '2', role: 'assistant', text: 'b', at: '' },
        { id: '3', role: 'user', text: 'c', at: '' },
        { id: '4', role: 'assistant', text: '', at: '', status: 'streaming' },
        { id: '5', role: 'user', text: 'later', at: '' },
      ],
      '4',
    )
    expect(history.map((m) => m.id)).toEqual(['1', '2', '3'])
    expect(sessionTurns([...history, { id: '6', role: 'assistant', text: ' ', at: '' }])).toEqual([
      { role: 'user', content: 'a' },
      { role: 'assistant', content: 'b' },
      { role: 'user', content: 'c' },
    ])
  })

  it('serves session HTTP/SSE, background model turn, stop, and runtime session', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Session HTTP</title>',
      capabilities: { session: { model: 'claude-sonnet-test', system: 'be brief' } },
    })
    const plain = await publishArtifact({ html: '<!doctype html><title>Plain</title>' })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const tokenOf = async (id: string): Promise<string> => {
      const nav = await app.inject({ method: 'GET', url: `/a/${id}/` })
      const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav.body)
      if (!m) throw new Error('runtime config not found')
      return (JSON.parse(m[1]!) as { token: string }).token
    }
    const id = art.meta.id
    const token = await tokenOf(id)
    const post = (artifactId: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${artifactId}/_api/session`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>

    const listed = await post(id, { t: token, op: 'list' })
    expect(listed.statusCode).toBe(200)
    expect(json(listed)).toEqual({ messages: [] })
    const warm = await post(id, { t: token, op: 'warm' })
    expect(warm.statusCode).toBe(200)
    expect(json(warm)).toEqual({ ok: true, model: 'claude-sonnet-test' })
    const empty = await post(id, { t: token, op: 'send', text: '  ' })
    expect(empty.statusCode).toBe(400)
    expect(json(empty)).toMatchObject({ error: { code: 'invalid_argument' } })
    const unknown = await post(id, { t: token, op: 'bogus' })
    expect(unknown.statusCode).toBe(400)
    const wrongTok = await post(id, { t: 'wrong', op: 'list' })
    expect(wrongTok.statusCode).toBe(403)
    const noCap = await post(plain.meta.id, { t: await tokenOf(plain.meta.id), op: 'list' })
    expect(noCap.statusCode).toBe(403)

    const sent = await post(id, { t: token, op: 'send', thread: 't1', text: 'hello' })
    expect(sent.statusCode).toBe(200)
    const sentJson = json(sent) as {
      id: string
      userMessage: { text: string; role: string }
      assistantMessage: { status: string; role: string }
    }
    expect(sentJson.userMessage).toMatchObject({ text: 'hello', role: 'user' })
    expect(sentJson.assistantMessage).toMatchObject({ status: 'streaming', role: 'assistant' })
    await waitForStatus(id, sentJson.id, 'done')
    const msgs = await sessionMessages(id, 't1')
    expect(msgs.at(-1)).toMatchObject({ id: sentJson.id, text: 'assistant reply', status: 'done' })
    expect(forwardMock).toHaveBeenCalledTimes(1)
    const call = forwardMock.mock.calls[0]![0] as {
      model: string
      system: string
      messages: Array<{ role: string; content: string }>
    }
    expect(call.model).toBe('claude-sonnet-test')
    expect(call.system).toContain('be brief')
    expect(call.messages).toEqual([{ role: 'user', content: 'hello' }])

    // stop a slow turn
    forwardMock.mockImplementationOnce(async (req: { signal?: AbortSignal }) => {
      await new Promise<never>((_, reject) => {
        req.signal?.addEventListener('abort', () => reject(new Error('aborted')))
      })
    })
    const slow = await post(id, { t: token, op: 'send', thread: 't2', text: 'slow please' })
    const slowId = (json(slow) as { id: string }).id
    const stopped = await post(id, { t: token, op: 'stop', thread: 't2', id: slowId })
    expect(stopped.statusCode).toBe(200)
    expect(json(stopped)).toEqual({ stopped: true })
    await waitForStatus(id, slowId, 'stopped')
    const stoppedAgain = await post(id, { t: token, op: 'stop', thread: 't2', id: slowId })
    expect(json(stoppedAgain)).toEqual({ stopped: false })

    // SSE gets snapshot and live updates
    const base = await app.listen({ port: 0, host: '127.0.0.1' })
    const ac = new AbortController()
    const events = await fetch(
      `${base}/a/${id}/_api/session/events?t=${encodeURIComponent(token)}&thread=t1`,
      { signal: ac.signal },
    )
    expect(events.status).toBe(200)
    expect(events.headers.get('content-type')).toContain('text/event-stream')
    const reader = events.body!.getReader()
    const dec = new TextDecoder()
    let buf = ''
    const readUntil = async (needle: string) => {
      const deadline = Date.now() + 4000
      while (!buf.includes(needle)) {
        const left = deadline - Date.now()
        if (left <= 0) throw new Error(`SSE timeout waiting for ${needle}; got ${buf}`)
        const chunk = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('read timeout')), left),
          ),
        ])
        if (chunk.done) break
        buf += dec.decode(chunk.value, { stream: true })
      }
    }
    await readUntil('assistant reply')
    await post(id, { t: token, op: 'send', thread: 't1', text: 'second turn' })
    await readUntil('second turn')
    ac.abort()
    await reader.cancel().catch(() => {})
    await app.close()

    // Runtime session shim
    const runtimeMsgs = [
      { id: 'm1', thread: 'a', role: 'user', text: 'one', at: '', status: 'done' },
      { id: 'm2', thread: 'b', role: 'user', text: 'two', at: '', status: 'done' },
    ]
    const { win, calls, getES } = runSessionRuntime(
      async (_url, init) => {
        const body = JSON.parse(init.body) as Record<string, unknown>
        if (body.op === 'send') return new Response(JSON.stringify({ id: 'm3' }), { status: 200 })
        if (body.op === 'stop')
          return new Response(JSON.stringify({ stopped: true }), { status: 200 })
        return new Response(JSON.stringify({ messages: [] }), { status: 200 })
      },
      { session: {} },
    )
    const claude = win.claude as { use: (n: string) => Promise<Record<string, unknown> | null> }
    const sess = (await claude.use('session')) as {
      open: (thread?: string) => {
        send: (text: string, opts?: Record<string, unknown>) => Promise<{ id: string }>
        warm: () => Promise<void>
        onMessages: (fn: (msgs: Array<{ id: string }>, problem?: string) => void) => () => void
        stop: (id?: string) => Promise<void>
      }
    }
    expect(sess).toBeTruthy()
    const threadA = sess.open('a')
    expect(() => threadA.onMessages(null as never)).toThrow(TypeError)
    const seen: Array<Array<{ id: string }>> = []
    const off = threadA.onMessages((m) => seen.push(m))
    const es = getES()!
    expect(es.url).toBe('/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/_api/session/events?t=tok')
    es.onmessage?.({ data: JSON.stringify({ messages: runtimeMsgs }) })
    expect(seen).toEqual([[runtimeMsgs[0]]])
    const out = await threadA.send('hi', { modelTier: 'quick' })
    expect(Object.isFrozen(out)).toBe(true)
    expect(calls.at(-1)).toMatchObject({
      url: '/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/_api/session',
      body: { t: 'tok', op: 'send', thread: 'a', text: 'hi', modelTier: 'quick' },
    })
    await threadA.warm()
    expect(calls.at(-1)?.body).toMatchObject({ op: 'warm' })
    await threadA.stop('m3')
    expect(calls.at(-1)?.body).toMatchObject({ op: 'stop', thread: 'a', id: 'm3' })
    off()
    expect(es.closed).toBe(true)
  })
})
