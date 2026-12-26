import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-ui-'))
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
      api: '/a/ui1',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/ui1/',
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

describe('Magpie Artifacts comments.ui capability', () => {
  it('wires the ca-ui bridge into the shell', () => {
    const html = artifactShellHtml(
      {
        id: 'ui1',
        version: 1,
        pinned: false,
        api: '/a/ui1',
        base: '/a/',
        home: '/a/ui1/',
        token: 'shell-token',
        title: 'UI',
        comments: true,
        customAnchors: true,
      },
      'nonce',
    )
    expect(html).toContain('"customAnchors":true')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"ca-ui-set"')
    expect(ARTIFACT_RUNTIME_JS).toContain('d.t==="ca-ui-done"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"ca-ui"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="ca-ui-set"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"ca-ui-done"')
  })

  it('validates ui handlers, syncs state snapshots and maps focus/set patches', async () => {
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
        ui?: (handlers: Record<string, unknown>) => Promise<Record<string, unknown>>
      } | null>
    }
    const comments = await claude.use('comments')
    expect(comments?.ui).toBeTypeOf('function')

    await expect(comments!.ui!({})).rejects.toMatchObject({
      name: 'CommentError',
      code: 'invalid',
    })

    const changes: unknown[] = []
    const ui = await comments!.ui!({
      change: (snap: unknown) => changes.push(snap),
      move: () => ({ anchor: 'card-1' }),
    })
    expect(posted[0]).toMatchObject({ t: 'ca-reg', on: true, ui: true, move: true })

    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'ca-ui',
        state: {
          comments: {
            t1: {
              anchor: 'card-1',
              resolved: false,
              display: { type: 'pin' },
              messageCount: 1,
            },
          },
          composer: null,
        },
      },
    })
    expect(changes).toHaveLength(1)
    expect(changes[0]).toEqual({
      comments: {
        t1: {
          anchor: 'card-1',
          resolved: false,
          display: { type: 'pin' },
          messageCount: 1,
        },
      },
      composer: null,
    })

    posted.length = 0
    const setting = (ui.set as (patch: unknown) => Promise<unknown>)({
      comments: { t1: { at: { x: 100, y: 50 }, hovered: true, display: { type: 'card' } } },
      composer: {
        anchor: 'card-2',
        sendToClaude: true,
        at: { x: 200, y: 60 },
        label: 'L',
        detail: 'D',
      },
    })
    await Promise.resolve()
    const setMsg = posted.find((m) => m.t === 'ca-ui-set')
    expect(setMsg).toMatchObject({
      patch: {
        comments: { t1: { display: { type: 'card' } } },
        composer: {
          anchor: { name: 'card-2', x: 0.5, y: 0.5 },
          at: { x: 200, y: 60 },
          label: 'L',
          detail: 'D',
          sendToClaude: true,
        },
      },
    })
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'ca-ui-done',
        req: setMsg!.req,
        state: {
          comments: {
            t1: {
              anchor: 'card-1',
              resolved: false,
              display: { type: 'card' },
              messageCount: 1,
            },
          },
          composer: { anchor: 'card-2', sendToClaude: true },
        },
        landed: false,
      },
    })
    await expect(setting).resolves.toEqual({
      comments: {
        t1: {
          anchor: 'card-1',
          resolved: false,
          display: { type: 'card' },
          messageCount: 1,
          at: { x: 100, y: 50 },
          hovered: true,
        },
      },
      composer: { anchor: 'card-2', sendToClaude: true, at: { x: 200, y: 60 } },
    })

    await expect(
      (ui.set as (patch: unknown) => Promise<unknown>)({
        composer: { anchor: '', sendToClaude: true },
      }),
    ).rejects.toMatchObject({ code: 'invalid' })

    posted.length = 0
    const focus = (ui.focus as (id: string, on: string) => Promise<boolean>)('t1', 'reply')
    await Promise.resolve()
    const focusMsg = posted.find((m) => m.t === 'ca-ui-set')
    expect(focusMsg).toMatchObject({ patch: { focus: { id: 't1', on: 'reply' } } })
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'ca-ui-done', req: focusMsg!.req, landed: true },
    })
    await expect(focus).resolves.toBe(true)

    await expect(
      (ui.focus as (id: string, on: string) => Promise<boolean>)('t1', 'other'),
    ).rejects.toMatchObject({ code: 'invalid' })

    posted.length = 0
    ;(ui.release as () => void)()
    expect(posted).toContainEqual(expect.objectContaining({ t: 'ca-reg', on: false }))
    await expect(
      (ui.set as (patch: unknown) => Promise<unknown>)({ comments: {} }),
    ).rejects.toMatchObject({ code: 'invalid' })
  })
})
