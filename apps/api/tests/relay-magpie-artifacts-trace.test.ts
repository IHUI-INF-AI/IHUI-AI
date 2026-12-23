import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

const SELF_ID = 'a'.repeat(26)

function runRuntime(caps: Record<string, unknown>) {
  const attrs: Record<string, string> = {}
  const observers: Array<{ cb: () => void; disconnected: boolean }> = []
  const docEl = {
    nodeType: 1,
    tagName: 'HTML',
    dataset: {},
    style: {},
    hasAttribute: (k: string) => Object.prototype.hasOwnProperty.call(attrs, k),
    getAttribute: (k: string) => attrs[k] ?? null,
  }
  class FakeMutationObserver {
    entry: { cb: () => void; disconnected: boolean }
    constructor(cb: () => void) {
      this.entry = { cb, disconnected: false }
      observers.push(this.entry)
    }
    observe() {}
    disconnect() {
      this.entry.disconnected = true
    }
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
    document: {
      readyState: 'complete',
      documentElement: docEl,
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
  const ctx = {
    window: win,
    document: win.document,
    location: win.location,
    CSS: { escape: (s: string) => s },
    MutationObserver: FakeMutationObserver,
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
  return { win, attrs, observers }
}

describe('Magpie Artifacts trace capability', () => {
  it('accepts trace declarations and rejects unknown capabilities', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><title>Trace</title><p>x</p>',
      capabilities: { trace: {} },
    })
    expect(pub.version.capabilities).toEqual({ trace: {} })
    await expect(
      publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: { nope: {} } }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
  })

  it('resolves trace nodes, attaches element attributes and observes inspector mode', async () => {
    const { win, attrs, observers } = runRuntime({ trace: {} })
    const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown> | null> }
    const trace = (await claude.use('trace')) as {
      shows: (target: unknown, field?: unknown) => Record<string, unknown>
      from: (src: unknown) => Record<string, unknown>
      writes: (dst: unknown) => Record<string, unknown>
      with: (extra: unknown) => Record<string, unknown>
      on: (el: unknown) => unknown
      canvas: (el: Record<string, unknown>, info: unknown) => void
      inspecting: () => boolean
      onInspect: (fn: (v: boolean) => void) => () => void
      toString: () => string
    }
    expect(trace.toString()).toBe('')
    expect(trace.inspecting()).toBe(false)

    const node = trace.shows('items/a1', 'total').with({ label: 'sum' })
    expect(node.valueOf()).toMatchObject({
      path: 'items/a1',
      field: 'total',
      label: 'sum',
    })
    expect(JSON.parse(JSON.stringify(trace.shows('items/a1', 'total')))).toEqual({
      path: 'items/a1',
      field: 'total',
    })
    expect(JSON.parse(JSON.stringify(trace.from('items/a1')))).toEqual({
      from: [{ path: 'items/a1' }],
    })
    expect(JSON.parse(JSON.stringify(trace.writes('items/a2')))).toEqual({
      writes: [{ path: 'items/a2' }],
    })
    expect(JSON.parse(JSON.stringify(trace.shows('')))).toEqual({})
    expect(JSON.parse(JSON.stringify(trace.from([{ id: 1 }])))).toEqual({
      from: [{ label: 'Not traced' }],
    })
    const codeNode = trace.from('items/a1', [{ label: 'x' }])
    expect(JSON.parse(JSON.stringify(codeNode))).toEqual({
      from: [{ path: 'items/a1', field: { label: 'x' } }],
    })

    const el: Record<string, unknown> = {
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        ;(el.attrs as Record<string, string>)[k] = v
      },
      removeAttribute(k: string) {
        delete (el.attrs as Record<string, string>)[k]
      },
    }
    const attached = trace.shows('items/a1', 'total').on(el)
    expect(attached).toBe(el)
    expect(el.trace).toBeTruthy()
    expect((el.attrs as Record<string, string>)['data-path']).toBe('items/a1')
    expect((el.attrs as Record<string, string>)['data-field']).toBe('total')

    const canvasEl: Record<string, unknown> = {}
    trace.canvas(canvasEl, { kind: 'plot' })
    expect(canvasEl.inspect).toEqual({ kind: 'plot' })

    attrs['data-inspecting'] = ''
    expect(trace.inspecting()).toBe(true)
    const seen: boolean[] = []
    const off = trace.onInspect((v) => seen.push(v))
    expect(observers.length).toBe(1)
    delete attrs['data-inspecting']
    observers[0]!.cb()
    expect(seen).toEqual([false])
    off()
    expect(observers[0]!.disconnected).toBe(true)

    const { win: plain } = runRuntime({})
    const none = await (plain.claude as { use: (n: string) => Promise<unknown> }).use('trace')
    expect(none).toBeNull()
  })
})
