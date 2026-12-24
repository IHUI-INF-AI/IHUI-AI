import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'

interface Dictation {
  start: (o?: unknown) => Promise<void>
  stop: () => Promise<void>
  active: () => boolean
  onPartial: (fn: (s: Record<string, unknown>) => void) => () => void
  onFinal: (fn: (s: Record<string, unknown>) => void) => () => void
  onState: (fn: (s: Record<string, unknown>) => void) => () => void
}

function makeRuntime() {
  const posted: Record<string, unknown>[] = []
  const listeners: Record<string, Array<(e: Record<string, unknown>) => void>> = {}
  const parent = {
    postMessage(m: Record<string, unknown>) {
      posted.push(m)
    },
  }
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/dictmid',
      token: 'page-tok',
      caps: { dictation: true },
      version: 1,
      pinned: false,
      home: '/a/dictmid/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      ;(listeners[type] = listeners[type] || []).push(fn)
    },
    getSelection: () => '',
  }
  const ctx = {
    window: win,
    navigator: {},
    document: {
      addEventListener() {},
      documentElement: { nodeType: 1, tagName: 'HTML' },
      querySelectorAll: () => [],
    },
    CSS: { escape: (s: string) => s },
    location: { reload() {} },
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
    Uint8Array,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    Blob,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, posted, listeners, parent }
}

async function dictOf(win: Record<string, unknown>): Promise<Dictation> {
  const claude = win.claude as { use: (name: string) => Promise<Dictation> }
  return claude.use('dictation')
}

function shell(rt: ReturnType<typeof makeRuntime>, data: Record<string, unknown>) {
  for (const fn of rt.listeners.message || []) {
    fn({
      source: rt.parent,
      data: { magpie: 'artifact-shell', t: 'dictation', ...data },
    })
  }
}

function keydown(rt: ReturnType<typeof makeRuntime>, ev: Record<string, unknown>) {
  for (const fn of rt.listeners.keydown || []) fn(ev)
}

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms))

describe('Magpie Artifacts dictation runtime parity', () => {
  it('validates options, coalesces starts while starting, and supports stop while starting', async () => {
    const rt = makeRuntime()
    const dict = await dictOf(rt.win)
    const states: Record<string, unknown>[] = []
    dict.onState((s) => states.push(s))

    await expect(dict.start('en')).rejects.toMatchObject({
      name: 'DictationError',
      code: 'invalid_argument',
      message: 'options are an object',
    })
    await expect(dict.start({ language: 'bad tag!' })).rejects.toMatchObject({
      name: 'DictationError',
      code: 'invalid_argument',
      message: 'language is a BCP 47 tag such as "es" or "es-MX"',
    })

    const p1 = dict.start({ language: 'en-US' })
    const p2 = dict.start({ language: 'fr' })
    expect(p2).toBe(p1)
    await tick()
    expect(rt.posted.filter((m) => m.op === 'start')).toHaveLength(1)
    expect(rt.posted[rt.posted.length - 1]).toMatchObject({
      source: 'magpie-page',
      t: 'dictation',
      op: 'start',
      language: 'en-US',
    })
    expect(states).toEqual([{ state: 'starting' }])

    const stopped = dict.stop()
    await tick()
    expect(rt.posted[rt.posted.length - 1]).toMatchObject({ op: 'stop' })
    expect(rt.posted[rt.posted.length - 1]!.viewer).toBeUndefined()
    shell(rt, { event: 'idle', reason: 'stopped' })
    await expect(stopped).resolves.toBeUndefined()
    await expect(p1).rejects.toMatchObject({
      name: 'DictationError',
      code: 'stopped',
      reason: 'stopped',
    })
    expect(dict.active()).toBe(false)
    expect(states).toEqual([{ state: 'starting' }, { state: 'idle', reason: 'stopped' }])
  })

  it('joins final pieces with CJK/punctuation spacing rules and replays state to late listeners', async () => {
    const rt = makeRuntime()
    const dict = await dictOf(rt.win)
    const partials: Record<string, unknown>[] = []
    const finals: Record<string, unknown>[] = []
    dict.onPartial((s) => partials.push(s))
    dict.onFinal((s) => finals.push(s))

    const p = dict.start({ language: 'en' })
    await tick()
    shell(rt, { event: 'state', state: 'listening' })
    await expect(p).resolves.toBeUndefined()
    expect(dict.active()).toBe(true)

    shell(rt, { event: 'partial', text: 'hel' })
    expect(partials).toEqual([{ text: 'hel' }])
    shell(rt, { event: 'final', text: ' Hello ' })
    expect(finals).toEqual([{ text: 'Hello' }])
    expect(partials[partials.length - 1]).toEqual({ text: '' })
    shell(rt, { event: 'final', text: 'world' })
    shell(rt, { event: 'final', text: '世界' })
    shell(rt, { event: 'final', text: '. Next' })
    expect(finals.map((f) => f.text)).toEqual(['Hello', ' world', '世界', '. Next'])

    const late: Record<string, unknown>[] = []
    dict.onState((s) => late.push(s))
    await tick()
    expect(late).toEqual([{ state: 'listening' }])

    const stopP = dict.stop()
    await tick()
    shell(rt, { event: 'idle', reason: 'stopped' })
    await expect(stopP).resolves.toBeUndefined()
    expect(dict.active()).toBe(false)
  })

  it('sends viewer-marked stop on Escape and maps idle reasons', async () => {
    const rt = makeRuntime()
    const dict = await dictOf(rt.win)
    const states: Record<string, unknown>[] = []
    dict.onState((s) => states.push(s))

    const p = dict.start({ language: 'zh' })
    await tick()
    shell(rt, { event: 'state', state: 'listening' })
    await p

    keydown(rt, { key: 'Escape', target: {}, preventDefault: () => false })
    expect(rt.posted[rt.posted.length - 1]).toMatchObject({
      t: 'dictation',
      op: 'stop',
      viewer: true,
    })

    const p2 = dict.start()
    await expect(p2).resolves.toBeUndefined()
    shell(rt, { event: 'state', state: 'finishing' })
    shell(rt, { event: 'idle', reason: 'not-a-reason' })
    await tick()
    expect(states[states.length - 1]).toEqual({ state: 'idle', reason: 'upstream_error' })

    expect(ARTIFACT_SHELL_JS).toContain('dict.pending')
    expect(ARTIFACT_SHELL_JS).toContain('d.viewer?"viewer_stopped":"stopped"')
  })
})
