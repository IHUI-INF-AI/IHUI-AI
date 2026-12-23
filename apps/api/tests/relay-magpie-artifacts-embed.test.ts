import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

const SELF_ID = 'a'.repeat(26)
const CHILD_ID = 'b'.repeat(26)

class FakeHTMLElement {
  title = ''
  shadowRoot: Record<string, unknown> | null = null
  attachShadow() {
    const root = {
      textContent: '',
      child: null as unknown,
      replaceChildren(n: unknown) {
        root.child = n
      },
    }
    this.shadowRoot = root
    return root
  }
}

function runRuntime(caps: Record<string, unknown>, parent: Record<string, unknown> | null) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const frames: Array<Record<string, unknown>> = []
  const doc = {
    readyState: 'complete',
    documentElement: { nodeType: 1, tagName: 'HTML', dataset: {}, style: {}, scrollHeight: 777 },
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      listeners[`doc:${type}`] = fn
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    createElement(tag: string) {
      if (tag !== 'iframe') return {}
      const frame: Record<string, unknown> = {
        attrs: {} as Record<string, string>,
        style: {} as Record<string, string>,
        handlers: {} as Record<string, () => void>,
        contentWindow: {},
        removed: false,
        setAttribute(k: string, v: string) {
          ;(frame.attrs as Record<string, string>)[k] = v
        },
        addEventListener(type: string, fn: () => void) {
          ;(frame.handlers as Record<string, () => void>)[type] = fn
        },
        remove() {
          frame.removed = true
        },
      }
      frames.push(frame)
      return frame
    },
  }
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: `/a/${SELF_ID}`,
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: `/a/${SELF_ID}/`,
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    document: doc,
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: '',
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      listeners[type] = fn
    },
    removeEventListener(type: string) {
      delete listeners[type]
    },
    getSelection: () => '',
  }
  win.parent = parent ?? win
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: doc,
    location: win.location,
    CSS: { escape: (s: string) => s },
    HTMLElement: FakeHTMLElement,
    fetch: async () => ({
      status: 200,
      json: async () => ({ can: 'available', role: 'page' }),
    }),
    TextEncoder,
    AbortController,
    Blob,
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
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, listeners, frames, doc }
}

describe('Magpie Artifacts embed capability', () => {
  it('accepts validated embed declarations and wires the runtime element', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><title>Embed</title><p>x</p>',
      capabilities: {
        embed: {
          pins: [
            { uuid: '11111111-1111-4111-8111-111111111111', path: '_dep/0/' },
            { id: 'pin2', path: '_dep/1/', module: true },
          ],
          frames: true,
          child: { note: 'kept' },
        },
      },
    })
    expect(pub.version.capabilities).toEqual({
      embed: {
        pins: [
          { uuid: '11111111-1111-4111-8111-111111111111', path: '_dep/0/' },
          { id: 'pin2', path: '_dep/1/', module: true },
        ],
        frames: true,
        child: { note: 'kept' },
      },
    })
    const bad: Array<Record<string, unknown>> = [
      { pins: [{ path: '' }] },
      { pins: [{ id: 'pin1', path: '/absolute/' }] },
      { pins: [{ id: 'pin1', path: '_dep/../escape/' }] },
      { pins: [{ id: 'pin1', path: '_dep\\0\\' }] },
      { pins: [{ path: '_dep/0/' }] },
      { pins: [{ uuid: 42, path: '_dep/0/' }] },
      { pins: Array.from({ length: 33 }, (_, i) => ({ id: `p${i}`, path: `_dep/${i}/` })) },
      { frames: ['/a/frame/'] },
      { frames: [1] },
      { frames: 'yes' },
    ]
    for (const embed of bad) {
      await expect(
        publishArtifact({
          html: '<!doctype html><title>Bad</title>',
          capabilities: { embed },
        }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }
    expect(ARTIFACT_RUNTIME_JS).toContain('embed:embed')
    expect(ARTIFACT_RUNTIME_JS).toContain('customElements.define("artifact-embed"')
    expect(ARTIFACT_RUNTIME_JS).toContain('__frame_embed_emit')
  })

  it('lists pins, emits/fits to the parent and renders guarded iframes', async () => {
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(m: Record<string, unknown>) {
        posted.push(m)
      },
    }
    const { win, listeners, frames } = runRuntime(
      { embed: { pins: [{ id: 'pin1', path: '_dep/pin1/', title: 'Pin' }], frames: true } },
      parent,
    )
    const claude = win.claude as {
      use: (name: string) => Promise<{
        list: () => Promise<Array<Record<string, unknown>>>
        input: () => unknown
        onInput: (fn: (v: unknown) => void) => () => void
        fit: (h?: number) => void
        emit: (data: unknown) => void
        render: (el: unknown, target: unknown) => Promise<Record<string, unknown>>
      } | null>
    }
    const embed = await claude.use('embed')
    expect(embed).toBeTruthy()
    const pins = await embed!.list()
    expect(pins).toHaveLength(1)
    expect(pins[0]).toMatchObject({ id: 'pin1', path: '_dep/pin1/', title: 'Pin' })
    expect(embed!.input()).toBeNull()
    const offInput = embed!.onInput(() => {})
    expect(typeof offInput).toBe('function')
    offInput()

    embed!.fit(321)
    expect(posted[0]).toEqual({ __frame_embed_child: { height: 321 } })
    embed!.fit()
    expect(posted[1]).toEqual({ __frame_embed_child: { height: 777 } })
    embed!.emit({ hello: 'world' })
    expect(posted[2]).toEqual({ __frame_embed_emit: '{"hello":"world"}' })
    expect(() => embed!.emit(undefined)).toThrow(TypeError)

    await expect(embed!.render({}, `/a/${CHILD_ID}/`)).rejects.toMatchObject({
      name: 'TypeError',
      code: 'invalid',
    })

    const el = new FakeHTMLElement()
    const statuses: Array<Record<string, unknown>> = []
    const ctl = await embed!.render(el, `/a/${CHILD_ID}/`)
    ctl.onStatus((s: unknown) => statuses.push(s as Record<string, unknown>))
    expect(ctl.status).toBe('loading')
    expect(statuses[0]).toMatchObject({ status: 'loading' })
    const frame = frames[0]!
    expect(frame.src).toBe(`/a/${CHILD_ID}/`)
    expect((frame.attrs as Record<string, string>).sandbox).toBe(
      'allow-scripts allow-forms allow-modals allow-popups',
    )
    ;(frame.handlers as Record<string, () => void>).load?.()
    expect(ctl.status).toBe('live')

    const messages: unknown[] = []
    ctl.onMessage((m: unknown) => messages.push(m))
    listeners.message?.({
      source: frame.contentWindow,
      data: { __frame_embed_emit: '{"done":true}', __frame_embed_child: { height: 321.2 } },
    })
    expect(messages).toEqual([{ done: true }])
    expect((frame.style as Record<string, string>).height).toBe('322px')

    const nested = await embed!.render(el, `/a/${SELF_ID}/`)
    expect(nested.status).toBe('fallback')
    const failed = await embed!.render(el, 'not-a-ref')
    expect(failed.status).toBe('fallback')
    ctl.update(`/a/${CHILD_ID}@2/`)
    expect(frames[frames.length - 1]!.src).toBe(`/a/${CHILD_ID}@2/`)
    ctl.remove()
    expect((el.shadowRoot as { textContent: string }).textContent).toBe('')
  })

  it('returns null when embed is not declared', async () => {
    const { win } = runRuntime({}, { postMessage() {} })
    const claude = win.claude as { use: (name: string) => Promise<unknown> }
    expect(await claude.use('embed')).toBeNull()
  })
})
