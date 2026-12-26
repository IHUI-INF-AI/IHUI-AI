import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'

interface FakeRect {
  x: number
  y: number
  width: number
  height: number
}

class FakeElement {
  isConnected = true
  rect: FakeRect = { x: 10, y: 20, width: 30, height: 40 }
  getBoundingClientRect() {
    return this.rect
  }
}

function makeRuntime() {
  const posted: Record<string, unknown>[] = []
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const parent = {
    postMessage(m: Record<string, unknown>) {
      if (m && m.__frame_embed_hello === true) return
      posted.push(m)
    },
  }
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/ttsmid',
      token: 'page-tok',
      caps: { tts: true },
      version: 1,
      pinned: false,
      home: '/a/ttsmid/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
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
    Element: FakeElement,
    Audio: function Audio() {},
    document: {
      addEventListener() {},
      documentElement: { nodeType: 1, tagName: 'HTML' },
      querySelectorAll: () => [],
    },
    CSS: { escape: (s: string) => s },
    location: { reload() {} },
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
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    Blob,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, posted, listeners, parent }
}

async function ttsOf(win: Record<string, unknown>) {
  const claude = win.claude as {
    use: (name: string) => Promise<{
      languages: () => Promise<string[]>
      soundButton: (el: unknown, opts?: Record<string, unknown>) => Promise<boolean>
      mute: () => Promise<void>
      onSound: (fn: (s: Record<string, unknown>) => void) => () => void
    }>
  }
  return claude.use('tts')
}

function shell(rt: ReturnType<typeof makeRuntime>, data: Record<string, unknown>) {
  rt.listeners.message!({
    source: rt.parent,
    data: { magpie: 'artifact-shell', t: 'tts', ...data },
  })
}

const tick = () => new Promise((r) => setTimeout(r, 5))

describe('Magpie Artifacts tts languages and sound button', () => {
  it('ships the shell sound overlay handlers', () => {
    expect(ARTIFACT_SHELL_JS).toContain('function ttsMakeSoundBtn')
    expect(ARTIFACT_SHELL_JS).toContain('function ttsSetSoundBtn')
    expect(ARTIFACT_SHELL_JS).toContain('d.op==="soundButton"')
    expect(ARTIFACT_SHELL_JS).toContain('d.op==="mute"')
  })

  it('lists frozen languages and validates soundButton arguments before posting', async () => {
    const rt = makeRuntime()
    const tts = await ttsOf(rt.win)
    const langs = await tts.languages()
    expect(langs).toContain('zh')
    expect(langs).toContain('en')
    expect(langs).toHaveLength(20)
    expect(Object.isFrozen(langs)).toBe(true)

    const before = rt.posted.length
    await expect(tts.soundButton({}, { tone: 'dark' })).rejects.toMatchObject({
      name: 'TTSError',
      code: 'invalid_argument',
      message: 'soundButton() takes an element or null',
    })
    await expect(tts.soundButton(null, { tone: 'blue' })).rejects.toMatchObject({
      name: 'TTSError',
      code: 'invalid_argument',
      message: 'tone must be "light" or "dark"',
    })
    expect(rt.posted).toHaveLength(before)
  })

  it('requests the shell sound button, tracks geometry, mutes, and emits onSound', async () => {
    const rt = makeRuntime()
    const tts = await ttsOf(rt.win)
    const el = new FakeElement()
    const sounds: Record<string, unknown>[] = []
    const off = tts.onSound((s) => sounds.push(s))

    const pending = tts.soundButton(el, { tone: 'dark' })
    await tick()
    const req1 = rt.posted[rt.posted.length - 1]!
    expect(req1).toMatchObject({
      source: 'magpie-page',
      t: 'tts',
      op: 'soundButton',
      rect: { x: 10, y: 20, w: 30, h: 40, tone: 'dark' },
    })
    shell(rt, { event: 'soundDone', req: req1.req, drawn: true })
    shell(rt, { event: 'sound', drawn: true, on: true })
    await expect(pending).resolves.toBe(true)
    expect(sounds).toContainEqual({ drawn: true, on: true })

    el.rect = { x: 15, y: 25, width: 36, height: 48 }
    await new Promise((r) => setTimeout(r, 130))
    const rectMsg = rt.posted.filter((m) => m.op === 'soundRect').pop()
    expect(rectMsg).toMatchObject({
      op: 'soundRect',
      rect: { x: 15, y: 25, w: 36, h: 48, tone: 'dark' },
    })

    await tts.mute()
    expect(rt.posted[rt.posted.length - 1]).toMatchObject({ op: 'mute' })
    expect(sounds[sounds.length - 1]).toEqual({ drawn: true, on: false })

    off()
    const count = sounds.length
    shell(rt, { event: 'sound', drawn: false, on: true })
    expect(sounds).toHaveLength(count)

    const cleared = tts.soundButton(null)
    await tick()
    const req2 = rt.posted[rt.posted.length - 1]!
    expect(req2).toMatchObject({ op: 'soundButton', rect: null })
    shell(rt, { event: 'soundDone', req: req2.req, drawn: false })
    await expect(cleared).resolves.toBe(false)
  })
})
