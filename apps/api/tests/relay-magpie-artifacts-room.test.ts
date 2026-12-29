import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import WebSocket from 'ws'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { artifactShellHtml } from '../src/services/relay-magpie-artifacts-shell.js'
import { ArtifactRoomHub, ROOM_MAX_ROOMS } from '../src/services/relay-magpie-artifacts-room.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-room-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

type Frame = Record<string, unknown>

async function connect(url: string): Promise<{
  ws: WebSocket
  frames: Frame[]
  next: (pred: (f: Frame) => boolean, ms?: number) => Promise<Frame>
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
  const next = async (pred: (f: Frame) => boolean, ms = 3000): Promise<Frame> => {
    const start = Date.now()
    for (;;) {
      const hit = frames.find(pred)
      if (hit) return hit
      if (Date.now() - start > ms) throw new Error(`frame not seen; got ${JSON.stringify(frames)}`)
      await new Promise((r) => setTimeout(r, 20))
    }
  }
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  return { ws, frames, next }
}

describe('Magpie Artifacts room hub', () => {
  it('enforces room limits, data depth/bytes, emit rate and disconnect cleanup', () => {
    const hub = new ArtifactRoomHub()
    const outA: Frame[] = []
    const connA = hub.connect((m) => outA.push(m as Frame), null, 'a')
    expect(outA[0]).toEqual({ t: 'hi', sid: 'a' })
    hub.handleRaw(connA, JSON.stringify({ t: 'join', room: '', ref: 'x' }))
    expect(outA.at(-1)).toMatchObject({ t: 'joined', ref: 'x', room: '' })

    hub.handleRaw(connA, JSON.stringify({ t: 'join', room: 'Bad Name' }))
    expect(outA.at(-1)).toMatchObject({ t: 'error', code: 'invalid_argument' })

    hub.handleRaw(
      connA,
      JSON.stringify({ t: 'emit', room: '', topic: 'x', data: { deep: [[[[[[[[[1]]]]]]]]] } }),
    )
    expect(outA.at(-1)).toMatchObject({ t: 'error', code: 'invalid_argument' })
    hub.handleRaw(
      connA,
      JSON.stringify({ t: 'emit', room: '', topic: 'x', data: { big: 'z'.repeat(5000) } }),
    )
    expect(outA.at(-1)).toMatchObject({ t: 'error', code: 'invalid_argument' })

    for (let i = 0; i < 90; i++) {
      hub.handleRaw(connA, JSON.stringify({ t: 'emit', room: '', topic: 'tick', data: i }))
    }
    expect(outA.some((m) => m.t === 'error' && m.code === 'rate_limited')).toBe(true)

    for (let i = 0; i < ROOM_MAX_ROOMS; i++) {
      hub.handleRaw(connA, JSON.stringify({ t: 'join', room: `r${i}` }))
    }
    hub.handleRaw(connA, JSON.stringify({ t: 'join', room: 'overflow' }))
    expect(outA.at(-1)).toMatchObject({ t: 'error', code: 'limit_reached' })

    const outB: Frame[] = []
    const connB = hub.connect((m) => outB.push(m as Frame), null, 'b')
    hub.handleRaw(connB, JSON.stringify({ t: 'join', room: 'r0' }))
    expect(outB.at(-1)).toMatchObject({ t: 'joined', room: 'r0' })
    const joinedB = outB.at(-1) as { peers: Frame[] }
    expect(joinedB.peers.some((p) => p.peer === 'a' && p.sameTab === false)).toBe(true)
    expect(joinedB.peers.some((p) => p.peer === 'b' && p.sameTab === true)).toBe(true)
    hub.disconnect(connB)
    expect(outA.at(-1)).toMatchObject({ t: 'gone', room: 'r0', peer: 'b' })
  })

  it('broadcasts rooms across processes via the shared bus file and keeps artifacts isolated', async () => {
    const busFile = join(root, 'room-bus.jsonl')
    const hubA = new ArtifactRoomHub({ busFile, pollMs: 15, origin: 'oa' })
    const hubB = new ArtifactRoomHub({ busFile, pollMs: 15, origin: 'ob' })
    try {
      const outA: Frame[] = []
      const outB: Frame[] = []
      const a1 = hubA.connect((m) => outA.push(m as Frame), 'owner', 'a1', 'art1')
      hubA.handleRaw(a1, JSON.stringify({ t: 'join', room: 'lobby' }))
      await new Promise((r) => setTimeout(r, 50))
      const b1 = hubB.connect((m) => outB.push(m as Frame), null, 'b1', 'art1')
      hubB.handleRaw(b1, JSON.stringify({ t: 'join', room: 'lobby' }))
      const joined = outB.at(-1) as { t: string; peers: Frame[] }
      expect(joined.t).toBe('joined')
      expect(joined.peers.some((p) => p.peer === 'a1' && p.sameTab === false)).toBe(true)
      await waitFrame(outA, (f) => f.t === 'peer' && (f.peer as Frame)?.peer === 'b1')

      hubA.handleRaw(a1, JSON.stringify({ t: 'emit', room: 'lobby', topic: 'ping', data: 7 }))
      const msg = await waitFrame(outB, (f) => f.t === 'msg' && f.topic === 'ping')
      expect(msg).toMatchObject({ room: 'lobby', data: 7, from: { peer: 'a1', sameTab: false } })
      const reached = await hubA.artifactRoomBroadcast(
        'art1',
        'lobby',
        'agent_ping',
        { n: 1 },
        true,
        'agent',
      )
      expect(reached).toBe(2)
      const agentMsg = await waitFrame(outB, (f) => f.t === 'msg' && f.topic === 'agent_ping')
      expect(agentMsg).toMatchObject({ data: { n: 1 }, from: { kind: 'agent', peer: 'agent' } })
      hubB.handleRaw(b1, JSON.stringify({ t: 'presence', room: 'lobby', patch: { typing: true } }))
      const seen = await waitFrame(
        outA,
        (f) =>
          f.t === 'peer' &&
          (f.peer as Frame)?.peer === 'b1' &&
          ((f.peer as Frame)?.presence as Frame | undefined)?.typing === true,
      )
      expect(seen).toBeTruthy()

      const outOther: Frame[] = []
      const other = hubB.connect((m) => outOther.push(m as Frame), null, 'b2', 'art2')
      hubB.handleRaw(other, JSON.stringify({ t: 'join', room: 'lobby' }))
      await new Promise((r) => setTimeout(r, 50))
      expect(outOther.some((f) => f.t === 'peer' && (f.peer as Frame)?.peer === 'a1')).toBe(false)
      hubB.handleRaw(b1, JSON.stringify({ t: 'leave', room: 'lobby' }))
      await waitFrame(outA, (f) => f.t === 'gone' && f.peer === 'b1')
      const localOnly = await hubA.artifactRoomBroadcast(
        'art1',
        'lobby',
        'local_only',
        undefined,
        false,
        'agent',
      )
      expect(localOnly).toBe(1)
      const localMsg = await waitFrame(outA, (f) => f.t === 'msg' && f.topic === 'local_only')
      expect(localMsg).toMatchObject({ room: 'lobby', from: { kind: 'agent' } })
    } finally {
      hubA.close()
      hubB.close()
    }
  })
})

async function waitFrame(frames: Frame[], pred: (f: Frame) => boolean, ms = 1500): Promise<Frame> {
  const start = Date.now()
  for (;;) {
    const hit = frames.find(pred)
    if (hit) return hit
    if (Date.now() - start > ms) throw new Error(`frame not seen; got ${JSON.stringify(frames)}`)
    await new Promise((r) => setTimeout(r, 10))
  }
}

describe('Magpie Artifacts room runtime shim', () => {
  it('validates room.followView and ships the shell follow bar', async () => {
    await expect(
      publishArtifact({
        html: '<!doctype html><html><body>follow</body></html>',
        capabilities: { room: { followView: 'yes' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    const html = artifactShellHtml(
      {
        id: 'x',
        version: 1,
        pinned: false,
        api: '/a/x',
        base: '/a/',
        home: '/a/x/',
        token: 't',
        title: 'x',
      },
      'n',
    )
    expect(html).toContain('id="followBar"')
    expect(html).toContain('room-follow-stop')
    expect(html).toContain('roomSendFromPage')
    expect(html).toContain('room-can-send')
    expect(html).toContain('S.comments||S.room')
    const scripts = [...html.matchAll(/<script nonce="[^"]*">([\s\S]*?)<\/script>/g)]
    expect(scripts.length).toBeGreaterThanOrEqual(2)
    expect(() => new Function(scripts.at(-1)![1]!)).not.toThrow()
  })

  it('connects to _api/live, joins named rooms, emits and receives messages; events url uses _api/events', async () => {
    expect(ARTIFACT_RUNTIME_JS).toContain('C.api+"/_api/events?t="')
    const sockets: Array<{
      url: string
      readyState: number
      sent: Frame[]
      onopen?: () => void
      onclose?: () => void
      onerror?: () => void
      onmessage?: (e: { data: string }) => void
      send: (d: string) => void
    }> = []
    class FakeWS {
      url: string
      readyState = 0
      sent: Frame[] = []
      onopen?: () => void
      onclose?: () => void
      onerror?: () => void
      onmessage?: (e: { data: string }) => void
      constructor(url: string) {
        this.url = url
        sockets.push(this as never)
      }
      send(d: string) {
        this.sent.push(JSON.parse(d) as Frame)
      }
    }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/roomid',
        token: 'tok',
        caps: { room: {} },
        version: 1,
        pinned: false,
        home: '/a/roomid/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
    }
    const ctx = {
      window: win,
      WebSocket: FakeWS,
      location: { protocol: 'http:', host: '127.0.0.1:8802' },
      setTimeout,
      clearTimeout,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      String,
      Array,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as { use: (name: string) => Promise<unknown> }
    const roomP = claude.use('room') as Promise<{
      join: (name: string) => Promise<{
        emit: (topic: string, data: unknown) => Promise<void>
        on: (topic: string, fn: (m: Frame) => void) => () => void
      }>
    }>
    await Promise.resolve()
    await Promise.resolve()
    const room = await roomP
    expect(sockets.length).toBe(1)
    expect(sockets[0]!.url).toBe('ws://127.0.0.1:8802/a/roomid/_api/live?t=tok')
    const ws = sockets[0]!
    ws.readyState = 1
    ws.onopen?.()
    expect(ws.sent.some((m) => m.t === 'join' && m.room === '')).toBe(true)
    ws.onmessage?.({ data: JSON.stringify({ t: 'joined', room: '', peers: [] }) })

    const joinP = room.join('lobby')
    expect(ws.sent.some((m) => m.t === 'join' && m.room === 'lobby')).toBe(true)
    ws.onmessage?.({
      data: JSON.stringify({
        t: 'joined',
        room: 'lobby',
        peers: [
          {
            peer: 'p1',
            by: null,
            kind: 'viewer',
            presence: {},
            sameTab: true,
            isMe: true,
            guest: false,
          },
        ],
      }),
    })
    const named = await joinP
    const heard: Frame[] = []
    named.on('chat', (m) => heard.push(m))
    await named.emit('chat', { n: 1 })
    expect(ws.sent.some((m) => m.t === 'emit' && m.room === 'lobby' && m.topic === 'chat')).toBe(
      true,
    )
    ws.onmessage?.({
      data: JSON.stringify({
        t: 'msg',
        room: 'lobby',
        topic: 'chat',
        data: { n: 1 },
        from: { peer: 'p1', by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false },
      }),
    })
    expect(heard[0]).toMatchObject({ peer: 'p1', topic: 'chat', data: { n: 1 }, sameTab: true })
  })

  it('follows another viewer through lobby presence, scrolls to their path and stops on trusted input', async () => {
    const sockets: Array<{
      readyState: number
      sent: Frame[]
      onopen?: () => void
      onmessage?: (e: { data: string }) => void
      send: (d: string) => void
    }> = []
    class FakeWS {
      readyState = 0
      sent: Frame[] = []
      onopen?: () => void
      onmessage?: (e: { data: string }) => void
      constructor() {
        sockets.push(this as never)
      }
      send(d: string) {
        this.sent.push(JSON.parse(d) as Frame)
      }
    }
    const listeners: Record<string, Array<(e: unknown) => void>> = {}
    const posted: Frame[] = []
    const parent = { postMessage: (m: Frame) => posted.push(m) }
    const scrollBy = vi.fn()
    const scrollTo = vi.fn()
    const scrollIntoView = vi.fn()
    const make = (tag: string, children: Array<Record<string, unknown>> = []) => {
      const n: Record<string, unknown> = {
        nodeType: 1,
        tagName: tag.toUpperCase(),
        children,
        parentElement: null,
        previousElementSibling: null,
        scrollIntoView,
        getBoundingClientRect: () => ({ top: 100, height: 40 }),
      }
      children.forEach((c, i) => {
        c.parentElement = n
        c.previousElementSibling = i ? children[i - 1] : null
      })
      return n
    }
    const p1 = make('p')
    const p2 = make('p')
    const section = make('section', [p1, p2])
    const div = make('div')
    const body = make('body', [div, section])
    const head = make('head')
    const html = make('html', [head, body])
    const doc = {
      documentElement: html,
      body,
      scrollingElement: { scrollTop: 50, scrollHeight: 1000, clientHeight: 500, scrollTo },
      elementFromPoint: () => p2,
      addEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null,
      createElement: () => make('div'),
    }
    const win: Record<string, unknown> = {
      innerWidth: 1000,
      innerHeight: 800,
      parent,
      scrollBy,
      addEventListener: (t: string, fn: (e: unknown) => void) => {
        ;(listeners[t] ||= []).push(fn)
      },
      __MAGPIE_ARTIFACT__: {
        api: '/a/roomid',
        token: 'tok',
        caps: { room: { followView: true } },
        version: 1,
        pinned: false,
        home: '/a/roomid/',
        viewer: { id: 'owner', name: 'Owner', owner: true, guest: false },
      },
    }
    const ctx = {
      window: win,
      document: doc,
      WebSocket: FakeWS,
      location: { protocol: 'http:', host: '127.0.0.1:8802' },
      setTimeout,
      clearTimeout,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      TypeError,
      String,
      Array,
      Math,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        follow?: (fn?: (peer: Frame | null) => void) => () => void
        followControls: () => Promise<string>
      }>
    }
    const roomP = claude.use('room')
    await Promise.resolve()
    await Promise.resolve()
    const room = await roomP
    expect(typeof room.follow).toBe('function')
    expect(typeof room.followControls).toBe('function')
    await expect(room.followControls()).resolves.toBe('host')
    expect(() => room!.follow!(42 as never)).toThrowError(TypeError)
    const ws = sockets[0]!
    ws.readyState = 1
    ws.onopen?.()
    ws.onmessage?.({ data: JSON.stringify({ t: 'joined', room: '', peers: [] }) })
    ws.onmessage?.({
      data: JSON.stringify({
        t: 'joined',
        room: '',
        peers: [
          { peer: 'me', presence: {}, sameTab: true, isMe: true },
          { peer: 'p1', by: null, presence: { name: 'Bob', color: '#123' }, sameTab: false },
        ],
      }),
    })
    const notices: Array<Frame | null> = []
    const noticed = room.follow!((p) => notices.push(p))
    const followFrame = () =>
      ws.sent
        .filter((m) => m.t === 'presence' && m.room === '')
        .map((m) => ((m.patch as Frame).follow as Frame | null) || null)
        .at(-1)
    expect(followFrame()).toMatchObject({ doc: expect.any(String) })
    expect(posted.some((m) => m.t === 'room-peers' && Array.isArray(m.peers))).toBe(true)

    ws.onmessage?.({
      data: JSON.stringify({
        t: 'peer',
        room: '',
        peer: {
          peer: 'p1',
          by: null,
          sameTab: false,
          presence: { name: 'Bob', follow: { doc: 'd1', of: 'p2' } },
        },
      }),
    })
    await new Promise((r) => setTimeout(r, 260))
    expect(followFrame()).toMatchObject({
      doc: expect.any(String),
      at: expect.stringContaining('p:nth-of-type(2)'),
      y: expect.any(Number),
      s: expect.any(Number),
    })

    for (const fn of listeners.message || []) {
      fn({ source: parent, data: { magpie: 'artifact-shell', t: 'room-follow', peer: 'p1' } })
    }
    ws.onmessage?.({
      data: JSON.stringify({
        t: 'peer',
        room: '',
        peer: {
          peer: 'p1',
          by: null,
          sameTab: false,
          presence: {
            name: 'Bob',
            follow: {
              doc: 'd1',
              at: 'body:nth-of-type(1)>section:nth-of-type(1)>p:nth-of-type(2)',
              y: 0.5,
            },
          },
        },
      }),
    })
    await new Promise((r) => setTimeout(r, 260))
    expect(notices.some((p) => p && p.peer === 'p1')).toBe(true)
    expect(scrollIntoView).toHaveBeenCalled()
    expect(scrollBy).toHaveBeenCalled()

    for (const fn of listeners.wheel || []) fn({ isTrusted: true })
    await new Promise((r) => setTimeout(r, 10))
    expect(followFrame()).not.toHaveProperty('of')
    noticed()
  })

  it('sends validated data to the shell agent session and reports availability', async () => {
    class FakeWS {
      readyState = 0
      sent: Frame[] = []
      onopen?: () => void
      onmessage?: (e: { data: string }) => void
      constructor() {
        /* noop */
      }
      send(d: string) {
        this.sent.push(JSON.parse(d) as Frame)
      }
    }
    const listeners: Record<string, Array<(e: unknown) => void>> = {}
    const posted: Frame[] = []
    const parent = { postMessage: (m: Frame) => posted.push(m) }
    const win: Record<string, unknown> = {
      parent,
      addEventListener: (t: string, fn: (e: unknown) => void) => {
        ;(listeners[t] ||= []).push(fn)
      },
      __MAGPIE_ARTIFACT__: {
        api: '/a/roomid',
        token: 'tok',
        caps: { room: { followView: true } },
        version: 1,
        pinned: false,
        home: '/a/roomid/',
        viewer: { id: 'owner', name: 'Owner', owner: true, guest: false },
      },
    }
    const ctx = {
      window: win,
      document: { addEventListener: () => {} },
      WebSocket: FakeWS,
      location: { protocol: 'http:', host: '127.0.0.1:8802' },
      setTimeout,
      clearTimeout,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      TypeError,
      String,
      Array,
      Math,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        sendToClaudeSession: (data: Frame, opts?: Frame) => Promise<Frame>
        canSendToClaudeSession: () => Promise<string>
      }>
    }
    const roomP = claude.use('room')
    await Promise.resolve()
    await Promise.resolve()
    const room = await roomP
    await expect(room.sendToClaudeSession([] as never)).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(
      room.sendToClaudeSession(JSON.parse('{"__proto__":{"x":1}}') as Frame),
    ).rejects.toMatchObject({ code: 'invalid_argument' })
    await expect(room.sendToClaudeSession({ text: 'a\u0007b' })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(room.sendToClaudeSession({ text: 'x'.repeat(4100) })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(room.sendToClaudeSession({})).rejects.toMatchObject({ code: 'invalid_argument' })
    await expect(room.sendToClaudeSession({ n: Infinity })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    let deep: Frame = {}
    let cur = deep
    for (let i = 0; i < 9; i++) {
      const next: Frame = {}
      cur.a = next
      cur = next
    }
    await expect(room.sendToClaudeSession(deep)).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(
      room.sendToClaudeSession({ text: 'ok' }, { onStatus: 'yes' }),
    ).rejects.toMatchObject({ code: 'invalid_argument' })
    await expect(room.sendToClaudeSession({ text: 'ok' }, [] as never)).rejects.toMatchObject({
      code: 'invalid_argument',
    })

    const statuses: Frame[] = []
    const pending = room.sendToClaudeSession(
      { text: 'hello', n: 2 },
      { onStatus: (s: Frame) => statuses.push(s) },
    )
    await Promise.resolve()
    await Promise.resolve()
    const sendFrame = posted.find((m) => m.t === 'room-send')
    expect(sendFrame).toMatchObject({
      source: 'magpie-page',
      data: { text: 'hello', n: 2 },
      deliver: 'stage',
      attachPresence: true,
      presence: {},
    })
    for (const fn of listeners.message || []) {
      fn({
        source: parent,
        data: {
          magpie: 'artifact-shell',
          t: 'room-sent',
          req: sendFrame!.req,
          to: 'session',
        },
      })
      fn({
        source: parent,
        data: {
          magpie: 'artifact-shell',
          t: 'room-send-status',
          id: sendFrame!.id,
          state: 'working',
        },
      })
    }
    await expect(pending).resolves.toMatchObject({ to: 'session' })
    expect(statuses[0]).toEqual({ state: 'working' })
    expect(Object.isFrozen(statuses[0])).toBe(true)

    const failing = room.sendToClaudeSession({ text: 'retry' })
    await Promise.resolve()
    await Promise.resolve()
    const failFrame = posted.filter((m) => m.t === 'room-send').at(-1)!
    for (const fn of listeners.message || []) {
      fn({
        source: parent,
        data: {
          magpie: 'artifact-shell',
          t: 'room-sent',
          req: failFrame.req,
          error: { code: 'claude_unavailable', message: 'no agent' },
        },
      })
    }
    await expect(failing).rejects.toMatchObject({ code: 'claude_unavailable' })

    const canP = room.canSendToClaudeSession()
    await Promise.resolve()
    await Promise.resolve()
    const canFrame = posted.find((m) => m.t === 'room-can-send')!
    expect(canFrame).toMatchObject({ source: 'magpie-page' })
    for (const fn of listeners.message || []) {
      fn({
        source: parent,
        data: { magpie: 'artifact-shell', t: 'room-can-sent', req: canFrame.req, can: 'available' },
      })
    }
    await expect(canP).resolves.toBe('available')
  })

  it('reports unsupported room send capabilities when not framed by the shell', async () => {
    const win: Record<string, unknown> = {
      addEventListener: () => {},
      __MAGPIE_ARTIFACT__: {
        api: '/a/roomid',
        token: 'tok',
        caps: { room: {} },
        version: 1,
        pinned: false,
        home: '/a/roomid/',
        viewer: { id: 'owner', name: 'Owner', owner: true, guest: false },
      },
    }
    win.parent = win
    class FakeWS {
      readyState = 1
      send() {
        /* noop */
      }
    }
    const ctx = {
      window: win,
      document: { addEventListener: () => {} },
      WebSocket: FakeWS,
      location: { protocol: 'http:', host: '127.0.0.1:8802' },
      setTimeout,
      clearTimeout,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      TypeError,
      String,
      Array,
      Math,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        sendToClaudeSession: (data: Frame) => Promise<Frame>
        canSendToClaudeSession: () => Promise<string>
      }>
    }
    const room = await claude.use('room')
    await expect(room.sendToClaudeSession({ text: 'hi' })).rejects.toMatchObject({
      code: 'claude_unavailable',
    })
    await expect(room.canSendToClaudeSession()).resolves.toBe('unsupported')
  })
})

describe('Magpie Artifacts room WebSocket', () => {
  it('authenticates, joins, relays emit and presence, reports errors and gone', async () => {
    const app = Fastify()
    await app.register(websocket)
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>room</body></html>',
      capabilities: { room: {} },
    })
    const token = await artifactPageToken(pub.meta.id)
    const address = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const bad = await connect(`${address.replace('http', 'ws')}/a/${pub.meta.id}/_api/live?t=bad`)
      const badErr = await bad.next((f) => f.t === 'error')
      expect(badErr).toMatchObject({ t: 'error', code: 'not_granted' })
      bad.ws.close()

      const url = `${address.replace('http', 'ws')}/a/${pub.meta.id}/_api/live?t=${token}`
      const a = await connect(url)
      await a.next((f) => f.t === 'hi')
      a.ws.send(JSON.stringify({ t: 'join', room: '', ref: 'a1' }))
      const joinedA = await a.next((f) => f.t === 'joined')
      expect(joinedA.peers).toMatchObject([
        { peer: expect.any(String), kind: 'viewer', sameTab: true, isMe: true, guest: false },
      ])

      const b = await connect(url)
      await b.next((f) => f.t === 'hi')
      b.ws.send(JSON.stringify({ t: 'join', room: '', ref: 'b1' }))
      const joinedB = await b.next((f) => f.t === 'joined')
      expect((joinedB.peers as Frame[]).length).toBe(2)
      await a.next((f) => f.t === 'peer')

      a.ws.send(JSON.stringify({ t: 'emit', room: '', topic: 'chat', data: { n: 1 } }))
      const fromA = await a.next((f) => f.t === 'msg')
      const atB = await b.next((f) => f.t === 'msg')
      expect(fromA).toMatchObject({ room: '', topic: 'chat', data: { n: 1 } })
      expect((fromA.from as Frame).sameTab).toBe(true)
      expect((atB.from as Frame).sameTab).toBe(false)

      b.ws.send(JSON.stringify({ t: 'presence', room: '', patch: { name: 'bob' } }))
      const updated = await a.next(
        (f) =>
          f.t === 'peer' &&
          Boolean((f.peer as Frame).presence) &&
          ((f.peer as Frame).presence as Frame).name === 'bob' &&
          (f.peer as Frame).sameTab === false,
      )
      expect(updated).toMatchObject({ room: '' })

      b.ws.send(JSON.stringify({ t: 'join', room: 'Bad Room' }))
      const err = await b.next((f) => f.t === 'error')
      expect(err).toMatchObject({ code: 'invalid_argument' })

      b.ws.close()
      const gone = await a.next((f) => f.t === 'gone')
      expect(gone).toMatchObject({ room: '' })
      a.ws.close()
    } finally {
      await app.close()
    }
  })

  it('refuses a page whose version does not declare room', async () => {
    const app = Fastify()
    await app.register(websocket)
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const pub = await publishArtifact({ html: '<!doctype html><html><body>plain</body></html>' })
    const token = await artifactPageToken(pub.meta.id)
    const address = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const c = await connect(
        `${address.replace('http', 'ws')}/a/${pub.meta.id}/_api/live?t=${token}`,
      )
      const err = await c.next((f) => f.t === 'error')
      expect(err).toMatchObject({ t: 'error', code: 'not_granted' })
      c.ws.close()
    } finally {
      await app.close()
    }
  })

  it('closes room sockets with 4001 when the artifact is deleted', async () => {
    const app = Fastify()
    await app.register(websocket)
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>live</body></html>',
      capabilities: { room: {} },
    })
    const token = await artifactPageToken(pub.meta.id)
    const address = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const c = await connect(
        `${address.replace('http', 'ws')}/a/${pub.meta.id}/_api/live?t=${token}`,
      )
      await c.next((f) => f.t === 'hi')
      const closed = new Promise<{ code: number; reason: string }>((resolve) => {
        c.ws.once('close', (code, reason) => resolve({ code, reason: reason.toString() }))
      })
      await deleteArtifact(pub.meta.id)
      const closeEvent = await closed
      expect(closeEvent.code).toBe(4001)
      expect(closeEvent.reason).toContain('deleted')
    } finally {
      await app.close()
    }
  })

  it('coalesces rapid presence patches into one broadcast', async () => {
    const hub = new ArtifactRoomHub()
    const outA: Frame[] = []
    const outB: Frame[] = []
    const a = hub.connect((m) => outA.push(m as Frame), null, 'a')
    const b = hub.connect((m) => outB.push(m as Frame), null, 'b')
    hub.handleRaw(a, JSON.stringify({ t: 'join', room: '' }))
    hub.handleRaw(b, JSON.stringify({ t: 'join', room: '' }))
    outA.length = 0
    for (let i = 0; i < 5; i++) {
      hub.handleRaw(b, JSON.stringify({ t: 'presence', room: '', patch: { seq: i } }))
    }
    await new Promise((r) => setTimeout(r, 90))
    const peerFrames = outA.filter((f) => f.t === 'peer' && (f.peer as Frame).peer === 'b')
    expect(peerFrames.length).toBe(1)
    expect(((peerFrames[0]!.peer as Frame).presence as Frame).seq).toBe(4)
  })
})
