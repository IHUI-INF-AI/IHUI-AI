// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { ARTIFACT_CAPABILITIES, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-uicontrol-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function runUIRuntime(parent: Record<string, unknown> | null, caps: Record<string, unknown>) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const posted: Record<string, unknown>[] = []
  const defined: Record<string, unknown> = {}
  const doc = {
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
    createElement: () => ({ getContext: () => null, play: () => Promise.resolve() }),
  }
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
    parent,
    document: doc,
    location: { reload() {}, href: 'http://127.0.0.1/a/aaaaaaaaaaaaaaaaaaaaaaaaaa/' },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    name: '',
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[type]
      listeners[type] = (e) => {
        prev?.(e)
        fn(e)
      }
    },
    removeEventListener() {},
    getSelection: () => '',
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  if (parent === null) win.parent = win
  const parentObj = parent ?? win
  parentObj.postMessage = (m: Record<string, unknown>) => {
    if (m && m.__frame_embed_hello === true) return
    posted.push(m)
  }
  class FakeHTMLElement {
    getBoundingClientRect() {
      return { x: 0, y: 0, width: 0, height: 0 }
    }
  }
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: doc,
    location: win.location,
    CSS: { escape: (s: string) => s },
    HTMLElement: FakeHTMLElement,
    Element: FakeHTMLElement,
    customElements: {
      get: (tag: string) => defined[tag],
      define: (tag: string, cls: unknown) => {
        defined[tag] = cls
      },
    },
    Headers,
    Response,
    AbortController,
    AbortSignal,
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
  return { win, listeners, posted, defined, FakeHTMLElement }
}

describe('Magpie Artifacts ui capability', () => {
  it('accepts ui/self/notifications declarations and wires shell/runtime hooks', async () => {
    expect(ARTIFACT_CAPABILITIES).toContain('ui')
    expect(ARTIFACT_CAPABILITIES).toContain('self')
    expect(ARTIFACT_CAPABILITIES).toContain('notifications')
    const pub = await publishArtifact({
      html: '<!doctype html><title>UI</title>',
      capabilities: { ui: { composer: true }, self: {}, notifications: {} },
    })
    expect(pub.version.capabilities).toEqual({
      ui: { composer: true },
      self: {},
      notifications: {},
    })
    await expect(
      publishArtifact({
        html: '<!doctype html><title>Bad</title>',
        capabilities: { ui: { composer: 'yes' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    expect(ARTIFACT_RUNTIME_JS).toContain('makeUIControl')
    expect(ARTIFACT_RUNTIME_JS).toContain('customElements.define(tag,class extends HTMLElement')
    expect(ARTIFACT_SHELL_JS).toContain('uiBuildState')
    expect(ARTIFACT_SHELL_JS).toContain('handleUIAction')
    expect(ARTIFACT_SHELL_JS).toContain('ui-hello')
    expect(ARTIFACT_SHELL_JS).toContain('uiAvoidRect')
    expect(ARTIFACT_SHELL_JS).toContain('applyUIAvoid')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const res = await app.inject({
      method: 'GET',
      url: `/a/${pub.meta.id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.body).toContain('ui-hello')
    expect(res.body).toContain('ui-action')
    await app.close()
  })

  it('drives share/comment/people controls, composer and custom elements from shell ui-state', async () => {
    const parent: Record<string, unknown> = {}
    const { win, listeners, posted, defined, FakeHTMLElement } = runUIRuntime(parent, {
      ui: { composer: true },
    })
    expect(posted).toEqual([])
    expect(Object.keys(defined).sort()).toEqual([
      'claude-comment',
      'claude-composer',
      'claude-header',
      'claude-people',
      'claude-share',
    ])
    const claude = win.claude as {
      use: (name: string) => Promise<{
        share: (o: unknown) => Promise<{
          set: (p: unknown) => Promise<void>
          release: () => void
        }>
        comment: (o: unknown) => Promise<unknown>
        people: (o: unknown) => Promise<unknown>
        composer: (o: unknown) => Promise<{
          set: (p: unknown) => Promise<void>
          release: () => void
        }>
      } | null>
    }
    const ui = (await claude.use('ui'))!
    expect(ui).toBeTruthy()
    await expect(ui.share({})).rejects.toMatchObject({ code: 'invalid_argument' })

    const seen: unknown[] = []
    const share = await ui.share({ change: (s: unknown) => seen.push(s) })
    expect(posted[0]).toEqual({ source: 'magpie-page', t: 'ui-hello' })
    expect(seen).toEqual([null])
    ;(listeners.message as (e: Record<string, unknown>) => void)({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'ui-state',
        share: { action: 'copy', access: 'private', label: 'Share', open: false },
        comment: { label: 'Comments', open: true, count: 2, badge: '2' },
        people: { label: 'People', total: 1, faces: [{ initials: 'Y', color: '#0a84ff' }] },
      },
    })
    expect(seen[seen.length - 1]).toMatchObject({
      action: 'copy',
      access: 'private',
      label: 'Share',
    })
    await share.set({ open: true, ignored: 1 })
    expect(posted[posted.length - 1]).toEqual({
      source: 'magpie-page',
      t: 'ui-action',
      kind: 'share',
      open: true,
    })
    share.release()
    ;(listeners.message as (e: Record<string, unknown>) => void)({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'ui-state', share: { label: 'Changed' } },
    })
    expect(seen[seen.length - 1]).toMatchObject({ action: 'copy' })

    const comment = await ui.comment({ change: () => {} })
    expect(comment).toBeTruthy()
    const avoid = Object.create(FakeHTMLElement.prototype) as {
      getBoundingClientRect: () => { x: number; y: number; width: number; height: number }
    }
    avoid.getBoundingClientRect = () => ({ x: 10.4, y: 20.6, width: 100.2, height: 30.5 })
    await (comment as { set: (p: unknown) => Promise<void> }).set({ avoid })
    expect(posted[posted.length - 1]).toEqual({
      source: 'magpie-page',
      t: 'ui-action',
      kind: 'comment',
      popupAt: { x: 10, y: 21, width: 100, height: 31 },
    })
    avoid.getBoundingClientRect = () => ({ x: -4, y: -2, width: -1, height: 8 })
    await (comment as { set: (p: unknown) => Promise<void> }).set({ avoid })
    expect(posted[posted.length - 1]).toMatchObject({
      kind: 'comment',
      popupAt: { x: 0, y: 0, width: 0, height: 8 },
    })
    await (comment as { set: (p: unknown) => Promise<void> }).set({ avoid: null })
    expect(posted[posted.length - 1]).toEqual({
      source: 'magpie-page',
      t: 'ui-action',
      kind: 'comment',
      popupAt: null,
    })
    const share2 = await ui.share({ change: () => {} })
    await share2.set({ avoid })
    expect(posted[posted.length - 1]).toMatchObject({ kind: 'share' })
    expect('popupAt' in posted[posted.length - 1]!).toBe(false)

    const states: unknown[] = []
    const composer = await ui.composer({ change: (s: unknown) => states.push(s) })
    expect(states[0]).toEqual({ working: false, empty: true, focused: false, height: 44 })
    await composer.set({ mode: 'hidden' })
    expect(states.length).toBeGreaterThanOrEqual(2)
    composer.release()
    expect(states[states.length - 1]).toBeNull()
    await expect(ui.composer({ in: {}, change: () => {} })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(ui.composer({ change: 'nope' })).rejects.toMatchObject({
      code: 'invalid_argument',
    })
  })

  it('resolves ui null when undeclared or opened directly', async () => {
    const direct = runUIRuntime(null, { ui: {} })
    const directClaude = direct.win.claude as { use: (n: string) => Promise<unknown> }
    expect(await directClaude.use('ui')).toBeNull()
    const framed = runUIRuntime({}, {})
    const framedClaude = framed.win.claude as { use: (n: string) => Promise<unknown> }
    expect(await framedClaude.use('ui')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
