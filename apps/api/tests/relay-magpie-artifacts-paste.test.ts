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
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-paste-'))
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
      api: '/a/paste1',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/paste1/',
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

describe('Magpie Artifacts paste capability', () => {
  it('accepts paste declarations and wires the shell dialog and messages', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><title>Paste</title><p>x</p>',
      capabilities: { paste: {} },
    })
    expect(pub.version.capabilities).toEqual({ paste: {} })
    const html = artifactShellHtml(
      {
        id: 'paste1',
        version: 1,
        pinned: false,
        api: '/a/paste1',
        base: '/a/',
        home: '/a/paste1/',
        token: 'shell-token',
        title: 'Paste',
        paste: true,
      },
      'nonce',
    )
    expect(html).toContain('id="pg"')
    expect(html).toContain('Let this page read your clipboard?')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"paste-read"')
    expect(ARTIFACT_SHELL_JS).toContain('t==="paste-read"')
    expect(ARTIFACT_SHELL_JS).toContain('t="paste-done"')
    expect(ARTIFACT_SHELL_JS).toContain('navigator.userActivation')
    expect(ARTIFACT_SHELL_JS).toContain('cb.read()')
    expect(ARTIFACT_SHELL_JS).toContain('readText()')
    expect(ARTIFACT_SHELL_JS).toContain('magpie.artifact."+(S.id||"")+".paste')
  })

  it('bridges paste.read() to the shell and resolves text, image and truncated imageAlt', async () => {
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        if (message && message.__frame_embed_hello === true) return
        posted.push(message)
      },
    }
    const { win, listeners } = runRuntime({ paste: {} }, parent)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        read: () => Promise<{ text?: string; image?: Blob; imageAlt?: string }>
      } | null>
    }
    const paste = await claude.use('paste')
    expect(paste).toBeTruthy()
    const pending = paste!.read()
    await Promise.resolve()
    expect(posted[0]).toMatchObject({ source: 'magpie-page', t: 'paste-read' })
    const req = posted[0]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'paste-done',
        req,
        result: {
          text: 'hello',
          image: { bytes: new Uint8Array([137, 80, 78, 71]).buffer, type: 'image/png' },
          imageAlt: 'a'.repeat(300),
        },
      },
    })
    const result = await pending
    expect(result.text).toBe('hello')
    expect(result.image).toBeInstanceOf(Blob)
    expect(result.image!.type).toBe('image/png')
    expect(result.image!.size).toBe(4)
    expect(result.imageAlt).toHaveLength(250)

    const failing = paste!.read()
    await Promise.resolve()
    const failReq = posted[1]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'paste-done',
        req: failReq,
        error: { code: 'not_granted', message: 'the clipboard is read when the viewer clicks' },
      },
    })
    await expect(failing).rejects.toMatchObject({
      name: 'PasteError',
      code: 'not_granted',
    })
  })

  it('returns null for undeclared paste or a direct tab open', async () => {
    const parent = { postMessage() {} }
    const declaredCaps = runRuntime({ paste: {} }, null)
    const claudeDirect = declaredCaps.win.claude as { use: (name: string) => Promise<unknown> }
    expect(await claudeDirect.use('paste')).toBeNull()
    const absentCaps = runRuntime({}, parent)
    const claudeAbsent = absentCaps.win.claude as { use: (name: string) => Promise<unknown> }
    expect(await claudeAbsent.use('paste')).toBeNull()
  })
})
