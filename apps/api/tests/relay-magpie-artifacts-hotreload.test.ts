// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

type FakeEl = Record<string, unknown>

function makeRuntimeEnv(
  active: 'text' | 'password' = 'text',
  opts: { caps?: Record<string, unknown>; pinned?: boolean; version?: number } = {},
) {
  const messages: Record<string, unknown>[] = []
  const scrollCalls: Record<string, unknown>[] = []
  const focusCalls: Record<string, unknown>[] = []
  const selectionCalls: number[][] = []
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const sources: Array<{ url: string; closed: boolean }> = []
  class FakeEventSource {
    url: string
    closed = false
    onmessage: ((e: { data: string }) => void) | null = null
    onopen: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(url: string) {
      this.url = String(url)
      sources.push(this)
    }
    close() {
      this.closed = true
    }
  }
  const parent = {
    postMessage(m: Record<string, unknown>) {
      if (m && m.__frame_embed_hello === true) return
      messages.push(m)
    },
  }
  const root: FakeEl = {
    nodeType: 1,
    tagName: 'HTML',
    dataset: {},
    style: {},
    parentElement: null,
  }
  const body: FakeEl = {
    nodeType: 1,
    tagName: 'BODY',
    parentElement: root,
    children: [],
    previousElementSibling: null,
  }
  const input: FakeEl = {
    nodeType: 1,
    tagName: 'INPUT',
    id: 'name',
    type: active,
    autocomplete: '',
    isConnected: true,
    parentElement: body,
    selectionStart: 1,
    selectionEnd: 3,
    previousElementSibling: null,
    getAttribute: () => null,
    matches: () => false,
    focus(o: Record<string, unknown>) {
      focusCalls.push(o)
    },
    setSelectionRange(a: number, b: number) {
      selectionCalls.push([a, b])
    },
  }
  body.children = [input]
  root.children = [body]
  const doc = {
    readyState: 'complete',
    documentElement: root,
    body,
    activeElement: input,
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[`doc:${type}`]
      listeners[`doc:${type}`] = (e) => {
        prev?.(e)
        fn(e)
      }
    },
    querySelectorAll(sel: string) {
      return sel === '#name' ? [input] : []
    },
    querySelector(sel: string) {
      return sel === '#name' ? input : null
    },
  }
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/hot1',
      token: 'page-token',
      caps: opts.caps ?? {},
      version: opts.version ?? 3,
      pinned: opts.pinned ?? false,
      home: '/a/hot1/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
      theme: 'system',
    },
    parent,
    document: doc,
    location: { hash: '', reload() {} },
    navigator: { userActivation: { isActive: true } },
    innerWidth: 800,
    innerHeight: 600,
    scrollX: 12,
    scrollY: 34,
    scrollTo(o: Record<string, unknown>) {
      scrollCalls.push(o)
    },
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[type]
      listeners[type] = (e) => {
        prev?.(e)
        fn(e)
      }
    },
    getSelection: () => '',
  }
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: doc,
    location: win.location,
    CSS: { escape: (s: string) => s },
    fetch: async () => ({
      status: 200,
      json: async () => ({ can: 'available', role: 'page' }),
    }),
    EventSource: FakeEventSource,
    TextEncoder,
    AbortController,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (fn: () => void) => {
      fn()
      return 1
    },
    Promise,
    Map,
    Set,
    JSON,
    Object,
    Error,
    String,
    Array,
    Uint8Array,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return {
    win,
    messages,
    listeners,
    parent,
    scrollCalls,
    focusCalls,
    selectionCalls,
    sources,
  }
}

async function tick(ms = 0) {
  await Promise.resolve()
  await new Promise((r) => setTimeout(r, ms))
}

function post(
  listeners: Record<string, (e: Record<string, unknown>) => void>,
  parent: unknown,
  data: Record<string, unknown>,
) {
  listeners.message?.({ source: parent, data: { magpie: 'artifact-shell', ...data } })
}

describe('Magpie Artifacts hot reload handoff', () => {
  it('wires claude.hot in the runtime and version handoff in the viewer shell', () => {
    expect(ARTIFACT_RUNTIME_JS).toContain('Object.defineProperty(claudeObj,"hot"')
    expect(ARTIFACT_RUNTIME_JS).toContain('enumerable:false')
    expect(ARTIFACT_RUNTIME_JS).toContain('function handleHotSnapshot')
    expect(ARTIFACT_RUNTIME_JS).toContain('function handleHotUpdate')
    expect(ARTIFACT_RUNTIME_JS).toContain('function restoreScrollFocus')
    expect(ARTIFACT_RUNTIME_JS).toContain('hot-verdict')
    expect(ARTIFACT_RUNTIME_JS).toContain('size>262144')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"hello",follows:follows')
    expect(ARTIFACT_SHELL_JS).toContain('function hotReload')
    expect(ARTIFACT_SHELL_JS).toContain('hotPending')
    expect(ARTIFACT_SHELL_JS).toContain('t:"hot-snapshot"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"hot-restore"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="hot-snapshotted"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="hot-restart"')
    expect(ARTIFACT_SHELL_JS).toContain('pageFollows=!!d.follows')
    expect(ARTIFACT_SHELL_JS).not.toContain('location.reload()')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()
    expect(() => new Function(ARTIFACT_RUNTIME_JS)).not.toThrow()
    const html = artifactShellHtml(
      {
        id: 'hot1',
        version: 3,
        pinned: false,
        api: '/a/hot1',
        base: '/a/',
        home: '/a/hot1/',
        token: 'shell-token',
        title: 'Hot',
      },
      'nonce',
    )
    expect(html).toContain('window.__MAGPIE_SHELL__')
    expect(html).toContain(ARTIFACT_SHELL_JS.slice(0, 40))
  })

  it('exposes a frozen non-enumerable claude.hot and performs restore, snapshot and accept', async () => {
    const env = makeRuntimeEnv()
    const claude = env.win.claude as Record<string, unknown>
    const hot = claude.hot as Record<string, unknown>
    expect(hot).toBeTruthy()
    expect(Object.getOwnPropertyDescriptor(claude, 'hot')?.enumerable).toBe(false)
    expect(Object.getOwnPropertyDescriptor(claude, 'hot')?.writable).toBe(false)
    expect(Object.getOwnPropertyDescriptor(env.win, 'claude')?.writable).toBe(false)
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hi' })
    expect(env.messages).toContainEqual({ source: 'magpie-page', t: 'hello', follows: false })
    env.messages.length = 0

    let readyData: unknown = null
    let snapCtx: Record<string, unknown> | null = null
    ;(hot.snapshot as (fn: (ctx: Record<string, unknown>) => unknown) => void)(async (ctx) => {
      snapCtx = ctx
      return { count: 2 }
    })
    ;(hot.ready as (fn: (data: unknown) => void) => void)((data) => {
      readyData = data
    })
    await tick()
    expect(readyData).toBeNull()

    post(env.listeners, env.parent, {
      t: 'hot-restore',
      gen: 5,
      from: { ver: '4', handoff: 'ok' },
      data: { n: 7 },
      scroll: { x: 10, y: 20 },
      focus: { path: '#name', start: 0, end: 2 },
    })
    await tick()
    expect(hot.data).toEqual({ n: 7 })
    expect(hot.from).toEqual({ ver: '4', handoff: 'ok' })
    expect(hot.gen).toBe(5)
    expect(hot.signal).toBeTruthy()
    expect(readyData).toEqual({ n: 7 })
    expect(env.scrollCalls[0]).toEqual({ left: 10, top: 20, behavior: 'instant' })
    expect(env.focusCalls.length).toBeGreaterThan(0)
    expect(env.focusCalls[0]).toEqual({ preventScroll: true })
    expect(env.selectionCalls[0]).toEqual([0, 2])

    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-snapshot', gen: 9, timeoutMs: 200, handoff: true })
    await tick()
    const snap = env.messages.find((m) => m.t === 'hot-snapshotted')
    expect(snap).toEqual({
      source: 'magpie-page',
      t: 'hot-snapshotted',
      gen: 9,
      handoff: 'ok',
      data: { count: 2 },
      scroll: { x: 12, y: 34 },
      focus: { path: '#name', start: 1, end: 3 },
    })
    const ctxSeen = snapCtx as Record<string, unknown> | null
    expect(ctxSeen?.handoff).toBe(true)
    expect(ctxSeen?.timeoutMs).toBe(200)
    expect(Object.isFrozen(snapCtx)).toBe(true)
    expect(Object.isFrozen(ctxSeen?.deadline)).toBe(true)

    ;(hot.accept as (fn: (u: Record<string, unknown>) => Promise<void>) => void)(async (u) => {
      ;(u.adopt as () => void)()
    })
    env.messages.length = 0
    post(env.listeners, env.parent, {
      t: 'hot-update',
      id: 'u1',
      required: 'none',
      from: { ver: '1' },
      to: { ver: '2' },
      changed: ['a.js'],
    })
    await tick()
    expect(env.messages).toContainEqual({
      source: 'magpie-page',
      t: 'hot-verdict',
      id: 'u1',
      verdict: 'applied',
    })

    ;(hot.accept as (fn: (u: Record<string, unknown>) => Promise<void>) => void)(async (u) => {
      ;(u.adopt as () => void)()
    })
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-update', id: 'u2', required: 'hot-restart' })
    await tick()
    expect(env.messages).toContainEqual({
      source: 'magpie-page',
      t: 'hot-verdict',
      id: 'u2',
      verdict: 'restart',
    })

    ;(hot.accept as (fn: (u: Record<string, unknown>) => Promise<void>) => void)(async (u) => {
      const r = (u.defer as () => Record<string, unknown>)()
      expect(r).toEqual({ restart: true })
    })
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-update', id: 'u3', required: 'none' })
    await tick()
    expect(env.messages).toContainEqual({
      source: 'magpie-page',
      t: 'hot-verdict',
      id: 'u3',
      verdict: 'deferred',
    })

    ;(hot.accept as (fn: (u: Record<string, unknown>) => Promise<void>) => void)(async () => {
      throw new Error('nope')
    })
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-update', id: 'u4', required: 'none' })
    await tick()
    expect(env.messages).toContainEqual({
      source: 'magpie-page',
      t: 'hot-verdict',
      id: 'u4',
      verdict: 'restart',
    })

    env.messages.length = 0
    ;(hot.restart as (o?: Record<string, unknown>) => void)({
      note: 'restart please',
      required: 'hard-reload',
    })
    expect(env.messages).toContainEqual({
      source: 'magpie-page',
      t: 'hot-restart',
      note: 'restart please',
      required: 'hard-reload',
    })
  })

  it('handles snapshot empty/error/oversize/unclonable/timeout and skips secret inputs', async () => {
    const empty = makeRuntimeEnv()
    empty.messages.length = 0
    post(empty.listeners, empty.parent, { t: 'hot-snapshot', gen: 1 })
    await tick()
    expect(empty.messages.find((m) => m.t === 'hot-snapshotted')).toMatchObject({
      gen: 1,
      handoff: 'empty',
    })

    const noAccept = makeRuntimeEnv()
    noAccept.messages.length = 0
    post(noAccept.listeners, noAccept.parent, { t: 'hot-update', id: 'n1' })
    await tick()
    expect(noAccept.messages).toContainEqual({
      source: 'magpie-page',
      t: 'hot-verdict',
      id: 'n1',
      verdict: 'restart',
    })

    const env = makeRuntimeEnv()
    const hot = (env.win.claude as Record<string, unknown>).hot as Record<string, unknown>
    const setSnap = (fn: (ctx: Record<string, unknown>) => unknown) =>
      (hot.snapshot as (f: (ctx: Record<string, unknown>) => unknown) => void)(fn)

    setSnap(() => Promise.reject(new Error('boom')))
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-snapshot', gen: 2 })
    await tick()
    expect(env.messages.find((m) => m.t === 'hot-snapshotted')).toMatchObject({
      gen: 2,
      handoff: 'snapshot_error',
    })

    setSnap(() => {
      const cyclic: Record<string, unknown> = {}
      cyclic.self = cyclic
      return cyclic
    })
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-snapshot', gen: 3 })
    await tick()
    expect(env.messages.find((m) => m.t === 'hot-snapshotted')).toMatchObject({
      gen: 3,
      handoff: 'unclonable',
    })

    setSnap(() => ({ big: 'x'.repeat(262145) }))
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-snapshot', gen: 4 })
    await tick()
    expect(env.messages.find((m) => m.t === 'hot-snapshotted')).toMatchObject({
      gen: 4,
      handoff: 'oversize',
    })

    setSnap(() => new Promise(() => {}))
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hot-snapshot', gen: 5, timeoutMs: 20 })
    await tick(60)
    expect(env.messages.find((m) => m.t === 'hot-snapshotted')).toMatchObject({
      gen: 5,
      handoff: 'snapshot_timeout',
    })

    const secret = makeRuntimeEnv('password')
    const sh = (secret.win.claude as Record<string, unknown>).hot as Record<string, unknown>
    ;(sh.snapshot as (fn: () => unknown) => void)(() => ({ ok: 1 }))
    secret.messages.length = 0
    post(secret.listeners, secret.parent, { t: 'hot-snapshot', gen: 6 })
    await tick()
    const snap = secret.messages.find((m) => m.t === 'hot-snapshotted')
    expect(snap?.handoff).toBe('ok')
    expect(snap?.focus).toBeNull()
  })

  it('keeps the version SSE open for self-following pages and reports follows', () => {
    const env = makeRuntimeEnv('text', { caps: { artifact: {} } })
    expect(env.sources.length).toBe(1)
    expect(env.sources[0]!.url).toBe('/a/hot1/_api/events?t=page-token&v=3')
    env.messages.length = 0
    post(env.listeners, env.parent, { t: 'hi' })
    expect(env.messages).toContainEqual({ source: 'magpie-page', t: 'hello', follows: true })

    const pinned = makeRuntimeEnv('text', { caps: { artifact: {} }, pinned: true })
    expect(pinned.sources.length).toBe(0)
    const zero = makeRuntimeEnv('text', { caps: { artifact: {} }, version: 0 })
    expect(zero.sources.length).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
