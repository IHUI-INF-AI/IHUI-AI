import { describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { runInNewContext } from 'node:vm'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'

const SELF_ID = 'a'.repeat(26)

function runRuntime(caps: Record<string, unknown>) {
  const attrs: Record<string, string> = {}
  const observers: Array<{ cb: () => void; disconnected: boolean }> = []
  const winListeners: Record<string, Array<(ev: unknown) => void>> = {}
  const docListeners: Record<string, Array<(ev: unknown) => void>> = {}
  const makeEl = (tag: string) => {
    const el: Record<string, unknown> = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      attrs: {} as Record<string, string>,
      style: {} as Record<string, string>,
      textContent: '',
      children: [] as unknown[],
      removed: false,
      setAttribute(k: string, v: string) {
        ;(el.attrs as Record<string, string>)[k] = v
      },
      getAttribute(k: string) {
        const v = (el.attrs as Record<string, string>)[k]
        return v === undefined ? null : v
      },
      hasAttribute(k: string) {
        return Object.prototype.hasOwnProperty.call(el.attrs, k)
      },
      appendChild(child: unknown) {
        ;(el.children as unknown[]).push(child)
        return child
      },
      remove() {
        el.removed = true
      },
    }
    return el
  }
  const head = makeEl('head')
  const body = makeEl('body')
  const docEl = {
    nodeType: 1,
    tagName: 'HTML',
    dataset: {},
    style: {},
    hasAttribute: (k: string) => Object.prototype.hasOwnProperty.call(attrs, k),
    getAttribute: (k: string) => attrs[k] ?? null,
    setAttribute: (k: string, v: string) => {
      attrs[k] = v
    },
    removeAttribute: (k: string) => {
      delete attrs[k]
    },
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
      head,
      body,
      addEventListener(type: string, fn: (ev: unknown) => void) {
        ;(docListeners[type] ||= []).push(fn)
      },
      removeEventListener(type: string, fn: (ev: unknown) => void) {
        docListeners[type] = (docListeners[type] || []).filter((x) => x !== fn)
      },
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: (tag: string) => makeEl(tag),
    },
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: '',
    addEventListener(type: string, fn: (ev: unknown) => void) {
      ;(winListeners[type] ||= []).push(fn)
    },
    removeEventListener(type: string, fn: (ev: unknown) => void) {
      winListeners[type] = (winListeners[type] || []).filter((x) => x !== fn)
    },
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
  const dispatchMessage = (data: Record<string, unknown>) => {
    for (const fn of [...(winListeners.message || [])]) fn({ data, source: win.parent })
  }
  return { win, attrs, observers, head, body, winListeners, docListeners, dispatchMessage }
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
    type TraceNode = {
      valueOf: () => unknown
      with: (extra: unknown) => TraceNode
      on: (el: unknown) => unknown
    }
    const trace = (await claude.use('trace')) as {
      shows: (target: unknown, field?: unknown) => TraceNode
      from: (src: unknown, extra?: unknown) => Record<string, unknown>
      writes: (dst: unknown) => Record<string, unknown>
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

  it('exposes the trace inspector toggle in the shell only when declared', () => {
    const base = {
      id: SELF_ID,
      version: 1,
      pinned: false,
      api: '/a/x',
      base: '/a/',
      home: '/a/x/',
      token: 'tk',
      title: 'Trace',
    }
    const on = artifactShellHtml({ ...base, trace: true }, 'nonce')
    expect(on).toContain('"trace":true')
    expect(on).toContain('id="traceBtn"')
    expect(ARTIFACT_SHELL_JS).toContain('trace-inspect')
    expect(ARTIFACT_SHELL_JS).toContain('Inspect data trace')
    expect(ARTIFACT_SHELL_JS).toContain('Stop inspecting trace')
    const off = artifactShellHtml(base, 'nonce')
    expect(off).not.toContain('"trace":true')
    expect(ARTIFACT_SHELL_JS).toContain('if(S.trace)traceBtn.hidden=false')
  })

  it('passes the declared trace capability into the viewer shell config', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><title>Trace shell</title><p>x</p>',
      capabilities: { trace: {} },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const page = await app.inject({
      method: 'GET',
      url: `/a/${pub.meta.id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(page.statusCode).toBe(200)
    expect(page.body).toContain('"trace":true')
    expect(page.body).toContain('id="traceBtn"')
    await app.close()
  })

  it('toggles the trace inspector overlay and tooltip from shell messages', async () => {
    const { win, attrs, head, body, docListeners, dispatchMessage } = runRuntime({ trace: {} })
    const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown> | null> }
    const trace = (await claude.use('trace')) as {
      inspecting: () => boolean
      shows: (
        target: unknown,
        field?: unknown,
      ) => Record<string, unknown> & {
        with: (extra: unknown) => Record<string, unknown>
      }
    }
    const baseMoveCount = docListeners.pointermove?.length ?? 0
    expect(baseMoveCount).toBeGreaterThanOrEqual(0)

    dispatchMessage({ magpie: 'artifact-shell', t: 'trace-inspect', on: true })
    expect(attrs['data-inspecting']).toBe('1')
    expect(trace.inspecting()).toBe(true)
    const style = (head.children as Array<Record<string, unknown>>)[0]!
    expect((style.attrs as Record<string, string>)['data-magpie-trace-ui']).toBe('1')
    const tip = (body.children as Array<Record<string, unknown>>)[0]!
    expect(tip.id).toBe('__magpie_trace_tip')
    expect(docListeners.pointermove!.length).toBe(baseMoveCount + 1)

    const node = trace.shows('items/a1', 'total').with({ label: 'sum' })
    const target = {
      nodeType: 1,
      trace: node,
      parentElement: null,
      hasAttribute: () => false,
      getAttribute: () => null,
    }
    docListeners.pointermove!.at(-1)!({ target, clientX: 20, clientY: 30 })
    expect((tip.style as Record<string, string>).display).toBe('block')
    expect(tip.textContent).toContain('label: sum')
    expect(tip.textContent).toContain('path: items/a1.total')
    expect((tip.style as Record<string, string>).left).toBe('34px')

    docListeners.pointermove!.at(-1)!({
      target: { nodeType: 1, parentElement: null, hasAttribute: () => false },
      clientX: 20,
      clientY: 30,
    })
    expect((tip.style as Record<string, string>).display).toBe('none')

    dispatchMessage({ magpie: 'artifact-shell', t: 'trace-inspect', on: false })
    expect(attrs['data-inspecting']).toBeUndefined()
    expect(trace.inspecting()).toBe(false)
    expect(tip.removed).toBe(true)
    expect(style.removed).toBe(true)
    expect(docListeners.pointermove!.length).toBe(baseMoveCount)
  })
})
