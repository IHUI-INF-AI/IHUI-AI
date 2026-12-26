import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-custom-anchors-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function runRuntime(caps: Record<string, unknown>, parent: Record<string, unknown> | null) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/ca1',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/ca1/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    document: {
      documentElement: { nodeType: 1, tagName: 'HTML', dataset: {}, style: {} },
      addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
        listeners[`doc:${type}`] = fn
      },
      querySelectorAll: () => [],
      querySelector: () => null,
    },
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[type]
      listeners[type] = (e) => {
        prev?.(e)
        fn(e)
      }
    },
    getSelection: () => '',
  }
  win.parent = parent ?? win
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: win.document,
    location: win.location,
    CSS: { escape: (s: string) => s },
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
    String,
    Array,
    Uint8Array,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, listeners }
}

function fakeEl(attrs: Record<string, string> = {}) {
  return {
    nodeType: 1,
    isConnected: true,
    tagName: 'DIV',
    id: '',
    children: [],
    parentElement: null,
    closest: () => null,
    getAttribute: (k: string) => attrs[k] ?? '',
    getBoundingClientRect: () => ({
      left: 10,
      top: 20,
      right: 110,
      bottom: 70,
      width: 100,
      height: 50,
    }),
  }
}

describe('Magpie Artifacts customAnchors capability', () => {
  it('accepts customAnchors declarations and wires the shell bridge', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><title>Custom</title><p>x</p>',
      capabilities: { comments: { customAnchors: true } },
    })
    expect(pub.version.capabilities).toEqual({ comments: { customAnchors: true } })
    const html = artifactShellHtml(
      {
        id: 'ca1',
        version: 1,
        pinned: false,
        api: '/a/ca1',
        base: '/a/',
        home: '/a/ca1/',
        token: 'shell-token',
        title: 'Custom',
        comments: true,
        customAnchors: true,
      },
      'nonce',
    )
    expect(html).toContain('"customAnchors":true')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"ca-reg"')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"ca-compose"')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"ca-placed"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="ca-reg"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="ca-compose"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"ca-threads"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"ca-reveal"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"ca-composing"')
  })

  it('validates handlers, bridges commands and releases cleanly', async () => {
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        if (message && message.__frame_embed_hello === true) return
        posted.push(message)
      },
    }
    const { win, listeners } = runRuntime({ comments: { customAnchors: true } }, parent)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        customAnchors?: (handlers: Record<string, unknown>) => Promise<Record<string, unknown>>
      } | null>
    }
    const comments = await claude.use('comments')
    expect(comments?.customAnchors).toBeTypeOf('function')

    await expect(comments!.customAnchors!({})).rejects.toMatchObject({
      name: 'CommentError',
      code: 'invalid',
    })

    const modes: boolean[] = []
    const threadsSeen: unknown[][] = []
    const moved: unknown[] = []
    const reg = await comments!.customAnchors!({
      mode: (on: boolean) => modes.push(on),
      threads: (list: unknown[]) => threadsSeen.push(list),
      reveal: () => {},
      move: (id: string, pt: unknown) => {
        moved.push([id, pt])
        return { anchor: 'card-1', label: 'Card', detail: 'Detail' }
      },
      composing: () => {},
      pinsOutsideMode: true,
    })
    expect(posted[0]).toMatchObject({
      source: 'magpie-page',
      t: 'ca-reg',
      on: true,
      move: true,
      pinsOutsideMode: true,
    })

    await expect(
      comments!.customAnchors!({
        mode: () => {},
        threads: () => {},
        reveal: () => {},
      }),
    ).rejects.toMatchObject({ code: 'invalid' })

    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'comment-mode', on: true },
    })
    expect(modes).toEqual([true])
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'ca-threads',
        threads: [{ id: 't1', anchor: 'card-1', resolved: false, active: false }],
      },
    })
    expect(threadsSeen[0]).toEqual([{ id: 't1', anchor: 'card-1', resolved: false, active: false }])

    posted.length = 0
    const composing = (
      reg.compose as (name: string, target: unknown, opts?: unknown) => Promise<unknown>
    )('card-1', { x: 150, y: 80 }, { label: 'Card', detail: 'Detail' })
    await Promise.resolve()
    const composeMsg = posted.find((m) => m.t === 'ca-compose')
    expect(composeMsg).toMatchObject({
      anchor: { name: 'card-1', x: 0.5, y: 0.5 },
      at: { x: 150, y: 80 },
      label: 'Card',
      detail: 'Detail',
    })
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'composed', req: composeMsg!.req, opened: true },
    })
    await expect(composing).resolves.toEqual({ opened: true })

    posted.length = 0
    await (reg.open as (id: string, target: unknown) => Promise<void>)('t1', { x: 30, y: 40 })
    expect(posted).toContainEqual(
      expect.objectContaining({ t: 'ca-open', id: 't1', at: { x: 30, y: 40 } }),
    )

    posted.length = 0
    const dom = reg.domAnchor as (el: unknown, ev?: unknown) => unknown
    expect(dom(fakeEl(), { clientX: 5, clientY: 6 })).toEqual(['div', { x: 5, y: 6 }])

    posted.length = 0
    ;(reg.placed as (map: unknown, opts?: unknown) => void)(
      { t1: { x: 20, y: 30 }, composer: null, bad: { x: Number.NaN, y: 1 } },
      { zoom: 2, frames: [] },
    )
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(posted).toContainEqual(
      expect.objectContaining({
        t: 'ca-placed',
        map: { t1: { x: 20, y: 30 }, composer: null },
        zoom: 2,
      }),
    )

    posted.length = 0
    ;(reg.openClaude as (id: string) => void)('t1')
    ;(reg.stopClaude as (id: string, opts?: unknown) => void)('t1', { keep: true })
    expect(posted).toContainEqual(expect.objectContaining({ t: 'ca-claude-open', id: 't1' }))
    expect(posted).toContainEqual(
      expect.objectContaining({ t: 'ca-claude-stop', id: 't1', keep: true }),
    )

    posted.length = 0
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'ca-move', n: 9, id: 't1', x: 12, y: 13 },
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(moved).toEqual([['t1', { x: 12, y: 13 }]])
    expect(posted).toContainEqual(
      expect.objectContaining({
        t: 'ca-moved',
        n: 9,
        id: 't1',
        anchor: 'card-1',
        label: 'Card',
        detail: 'Detail',
      }),
    )

    posted.length = 0
    ;(reg.release as () => void)()
    expect(posted).toContainEqual(expect.objectContaining({ t: 'ca-reg', on: false }))
    await expect(
      (reg.compose as (name: string, target: unknown) => Promise<unknown>)('card-1', {
        x: 1,
        y: 2,
      }),
    ).rejects.toMatchObject({ code: 'invalid' })
  })
})
