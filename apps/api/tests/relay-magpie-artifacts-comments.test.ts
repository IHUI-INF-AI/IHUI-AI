import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  MAX_THREADS,
  editCommentThread,
  listCommentThreads,
  moveCommentThread,
  replyCommentThread,
  resolveCommentThread,
  startCommentThread,
} from '../src/services/relay-magpie-artifacts-comments.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import {
  resetArtifactSend,
  setArtifactSendAdapters,
} from '../src/services/relay-magpie-artifacts-send.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-comments-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  setArtifactSendAdapters({ look: () => '', sessions: () => [] })
})

afterEach(() => {
  resetArtifactSend()
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

describe('Magpie Artifacts comments store', () => {
  it('validates text and anchors, keeps reply ordering and reopens threads on human reply', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>comments</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    expect(MAX_THREADS).toBe(500)
    await expect(startCommentThread(id, { text: '   ' })).rejects.toMatchObject({ code: 'invalid' })
    await expect(startCommentThread(id, { text: 'bad\u0007bell' })).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(startCommentThread(id, { text: 'x'.repeat(4097) })).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(
      startCommentThread(id, { text: 'hi', anchor: { path: '', x: 0, y: 0 } }),
    ).rejects.toMatchObject({ code: 'invalid' })

    const thread = await startCommentThread(id, {
      text: 'first note',
      anchor: { path: '#hero', x: 2, y: -1 },
      label: '  Hero  ',
      quote: 'Hello',
      version: 1,
    })
    expect(thread.anchor).toEqual({ path: '#hero', x: 1, y: 0 })
    expect(thread.label).toBe('Hero')
    expect(thread.comments).toHaveLength(1)

    const area = await startCommentThread(id, {
      text: 'area note',
      anchor: { path: '#hero', x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
      version: 1,
    })
    expect(area.anchor).toEqual({ path: '#hero', x: 0.1, y: 0.2, w: 0.3, h: 0.4 })
    const areaMoved = await moveCommentThread(id, area.id, { x: 0.2, y: 0.3 })
    expect(areaMoved.anchor).toEqual({ path: '#hero', x: 0.2, y: 0.3, w: 0.3, h: 0.4 })
    await expect(
      startCommentThread(id, {
        text: 'bad area',
        anchor: { path: '#hero', x: 0.1, y: 0.2, w: 0.3 },
      }),
    ).rejects.toMatchObject({ code: 'invalid' })
    await expect(
      startCommentThread(id, {
        text: 'bad area',
        anchor: { path: '#hero', x: 0.1, y: 0.2, w: -0.1, h: 0.2 },
      }),
    ).rejects.toMatchObject({ code: 'invalid' })

    const replied = await replyCommentThread(id, thread.id, { text: 'reply one' })
    expect(replied.thread.comments).toHaveLength(2)
    const resolved = await resolveCommentThread(id, thread.id, true)
    expect(resolved.resolved).toBe(true)
    const agentReply = await replyCommentThread(id, thread.id, {
      text: 'agent stayed resolved',
      agent: 'claude-code',
    })
    expect(agentReply.thread.resolved).toBe(true)
    const humanReply = await replyCommentThread(id, thread.id, { text: 'reopen please' })
    expect(humanReply.thread.resolved).toBe(false)

    const all = await listCommentThreads(id)
    expect(all.map((t) => t.id)).toEqual([thread.id, area.id])
  })
})

describe('Magpie Artifacts comments API and shell stream', () => {
  it('separates page and shell tokens and supports create/reply/resolve/delete', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>comments</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    expect(shellToken).not.toBe(pageToken)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const bad = await postJson(base, { t: 'nope', op: 'list' })
      expect(bad.status).toBe(403)

      const canPage = await postJson(base, { t: pageToken, op: 'can' })
      expect(canPage.status).toBe(200)
      expect(canPage.json).toEqual({ can: 'no_session', role: 'page' })

      const pageWrite = await postJson(base, { t: pageToken, op: 'create', text: 'nope' })
      expect(pageWrite.status).toBe(403)
      expect((pageWrite.json.error as Record<string, unknown>).code).toBe('consent_required')

      const shellCan = await postJson(base, { t: shellToken, op: 'can' })
      expect(shellCan.json).toEqual({ can: 'no_session', role: 'shell' })

      const created = await postJson(base, {
        t: shellToken,
        op: 'create',
        text: 'hello from shell',
        anchor: { path: '#a', x: 0.5, y: 0.25 },
      })
      expect(created.status).toBe(200)
      const thread = created.json.thread as Record<string, unknown>
      const tid = String(thread.id)

      const replied = await postJson(base, { t: shellToken, op: 'reply', tid, text: 'more' })
      expect(replied.status).toBe(200)
      expect((replied.json.thread as Record<string, unknown>).comments).toHaveLength(2)

      const resolved = await postJson(base, { t: shellToken, op: 'resolve', tid })
      expect(resolved.status).toBe(200)
      expect((resolved.json.thread as Record<string, unknown>).resolved).toBe(true)

      const list = await postJson(base, { t: shellToken, op: 'list' })
      expect(list.status).toBe(200)
      expect((list.json.threads as unknown[]).length).toBe(1)
      expect((list.json.versions as unknown[]).length).toBe(1)

      const deletedThread = await postJson(base, { t: shellToken, op: 'delete', tid })
      expect(deletedThread.status).toBe(200)
      const emptyList = await postJson(base, { t: shellToken, op: 'list' })
      expect((emptyList.json.threads as unknown[]).length).toBe(0)
    } finally {
      await app.close()
    }
  })

  it('streams comments and versions to shell token and ends when artifact is deleted', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>shell stream</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const denied = await fetch(`${addr}/a/${id}/_api/shell?t=${pageToken}`)
      expect(denied.status).toBe(403)

      const ctrl = new AbortController()
      const res = await fetch(`${addr}/a/${id}/_api/shell?t=${shellToken}`, {
        signal: ctrl.signal,
      })
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('text/event-stream')
      const reader = res.body!.getReader()
      const dec = new TextDecoder()
      let acc = ''
      const waitFor = async (part: string) => {
        const start = Date.now()
        while (!acc.includes(part)) {
          if (Date.now() - start > 3000)
            throw new Error(`shell SSE timeout waiting ${part}: ${acc}`)
          const { value, done } = await reader.read()
          if (done) break
          acc += dec.decode(value, { stream: true })
        }
      }
      await waitFor(': connected')
      const created = await postJson(`${addr}/a/${id}/_api/comments`, {
        t: shellToken,
        op: 'create',
        text: 'stream note',
      })
      expect(created.status).toBe(200)
      await waitFor('{"comments":true}')
      await publishArtifact({
        id,
        html: '<!doctype html><html><body>shell stream v2</body></html>',
      })
      await waitFor('{"version":2}')
      acc = ''
      await deleteArtifact(id)
      let ended = false
      const start = Date.now()
      while (Date.now() - start < 3000) {
        const { done } = await reader.read()
        if (done) {
          ended = true
          break
        }
      }
      expect(ended).toBe(true)
      ctrl.abort()
    } finally {
      await app.close()
    }
  })
})

describe('Magpie Artifacts viewer shell and runtime comments', () => {
  it('serves the shell for document navigations and the sandboxed page for iframes', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body><h1 id="hero">Shell test</h1></body></html>',
      capabilities: { comments: {} },
      title: 'Shell Test',
    })
    const id = pub.meta.id
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const shellRes = await fetch(`${addr}/a/${id}/`, {
        headers: { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' },
      })
      expect(shellRes.status).toBe(200)
      const csp = shellRes.headers.get('content-security-policy') ?? ''
      expect(csp).toContain("frame-ancestors 'none'")
      expect(csp).toContain("default-src 'none'")
      expect(shellRes.headers.get('access-control-allow-origin')).toBeNull()
      expect(shellRes.headers.get('cache-control')).toBe('no-store')
      const shellHtml = await shellRes.text()
      expect(shellHtml).toContain('__MAGPIE_SHELL__')
      expect(shellHtml).toContain('"comments":true')
      expect(shellHtml).toContain('id="frame"')
      const nonce = /nonce="([^"]+)"/.exec(shellHtml)?.[1] ?? ''
      expect(nonce).not.toBe('')
      expect(csp).toContain(`'nonce-${nonce}'`)
      const shellCfg = /__MAGPIE_SHELL__=(\{.*?\});<\/script>/s.exec(shellHtml)?.[1]
      expect(shellCfg).toBeTruthy()
      const cfg = JSON.parse(shellCfg!) as { token: string; comments: boolean; api: string }
      expect(cfg.comments).toBe(true)
      expect(cfg.api).toBe(`/a/${id}`)
      // 外壳令牌与页面令牌不同。
      const pageToken = await artifactPageToken(id)
      expect(cfg.token).not.toBe(pageToken)

      const frameRes = await app.inject({
        method: 'GET',
        url: `/a/${id}/`,
        headers: { 'sec-fetch-dest': 'iframe', 'sec-fetch-mode': 'navigate' },
      })
      expect(frameRes.statusCode).toBe(200)
      expect(frameRes.headers['content-security-policy']).toContain('sandbox allow-scripts')
      const frameHtml = frameRes.body
      expect(frameHtml).toContain('__MAGPIE_ARTIFACT__')
      expect(frameHtml).toContain('"comments":{}')
    } finally {
      await app.close()
    }
  })

  it('exposes window.claude.use("comments") and relays writes to the parent shell', async () => {
    const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        if (message && message.__frame_embed_hello === true) return
        posted.push(message)
        if (message.t === 'comments-request') {
          const result =
            message.op === 'sendComposer'
              ? { threadId: 't_relay', commentId: 'c_new' }
              : { thread: { id: 't_relay', comments: [{ text: 'relayed' }] } }
          queueMicrotask(() => {
            listeners.message?.({
              source: parent,
              data: {
                magpie: 'artifact-shell',
                t: 'comments-response',
                id: message.id,
                ok: true,
                result,
              },
            })
          })
        }
      },
    }
    const docListeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const scrolled: unknown[] = []
    const hero = {
      nodeType: 1,
      id: 'hero',
      tagName: 'H1',
      isConnected: true,
      getAttribute: () => 'Hero heading',
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 200,
        height: 100,
        right: 200,
        bottom: 100,
      }),
      scrollIntoView: (opt: unknown) => {
        scrolled.push(opt)
      },
      closest: () => null,
      parentElement: null,
      children: [],
      textContent: 'Hero heading',
    }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/commentid',
        token: 'page-tok',
        caps: { comments: {} },
        version: 1,
        pinned: false,
        home: '/a/commentid/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
      parent,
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
    const ctx = {
      window: win,
      document: {
        addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
          docListeners[type] = fn
        },
        documentElement: { nodeType: 1, tagName: 'HTML' },
        querySelectorAll: () => [hero],
        querySelector: (s: string) => (s === '#hero' ? hero : null),
      },
      CSS: { escape: (s: string) => s },
      fetch: async () => ({
        status: 200,
        json: async () => ({ can: 'available', role: 'page' }),
      }),
      location: { reload() {} },
      TextEncoder,
      AbortController,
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
    const claude = win.claude as {
      use: (name: string) => Promise<{
        can: () => Promise<{ can: string; role: string }>
        create: (input: Record<string, unknown>) => Promise<Record<string, unknown>>
        anchorFor: (el: unknown, x?: number, y?: number) => Record<string, unknown>
        anchorAreaFor: (
          el: unknown,
          x1?: number,
          y1?: number,
          x2?: number,
          y2?: number,
        ) => Record<string, unknown>
        sendToClaude: (input?: Record<string, unknown>) => Promise<Record<string, unknown>>
        canSendToClaude: () => Promise<string>
        openComposer: (input?: Record<string, unknown>) => Promise<Record<string, unknown>>
        onSendToClaude: (
          l: (
            req: Record<string, unknown>,
            opts: { signal: AbortSignal },
          ) => Promise<{ handled: boolean; reply?: string }> | { handled: boolean; reply?: string },
        ) => () => void
      }>
    }
    const comments = await claude.use('comments')
    expect(comments).toBeTruthy()
    await expect(comments.can()).resolves.toEqual({ can: 'available', role: 'page' })
    await expect(comments.canSendToClaude()).resolves.toBe('available')
    expect(comments.anchorFor(hero, 0.25, 0.75)).toEqual({
      path: '#hero',
      x: 0.25,
      y: 0.75,
    })
    const areaAnchor = comments.anchorAreaFor(hero, 0.6, 0.7, 0.1, 0.2) as {
      path: string
      x: number
      y: number
      w: number
      h: number
    }
    expect(areaAnchor.path).toBe('#hero')
    expect(areaAnchor.x).toBeCloseTo(0.1)
    expect(areaAnchor.y).toBeCloseTo(0.2)
    expect(areaAnchor.w).toBeCloseTo(0.5)
    expect(areaAnchor.h).toBeCloseTo(0.5)
    const out = await comments.create({ text: 'hello shell' })
    expect(out).toEqual({ thread: { id: 't_relay', comments: [{ text: 'relayed' }] } })
    expect(posted[0]).toMatchObject({
      source: 'magpie-page',
      t: 'comments-request',
      op: 'create',
      payload: { text: 'hello shell' },
    })
    await expect(comments.sendToClaude({ text: '   ' })).rejects.toMatchObject({ code: 'invalid' })
    const sent = await comments.sendToClaude({ threadId: 't_relay', text: 'please fix it' })
    expect(sent).toEqual({ threadId: 't_relay', commentId: 'c_new' })
    expect(posted.find((m) => m.op === 'sendComposer')).toMatchObject({
      source: 'magpie-page',
      t: 'comments-request',
      op: 'sendComposer',
      payload: { text: 'please fix it', threadId: 't_relay' },
    })
    const opened = await comments.openComposer({ element: hero })
    expect(opened).toEqual({ opened: true })
    expect(posted.find((m) => m.op === 'openComposer' && m.payload)).toMatchObject({
      op: 'openComposer',
      payload: { label: 'Hero heading', anchor: { path: '#hero', x: 0.5, y: 0.5 } },
    })
    const asked: Record<string, unknown>[] = []
    const off = comments.onSendToClaude(async (req) => {
      asked.push(req)
      return { handled: true, reply: 'on it' }
    })
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'send-ask',
        id: 's1',
        text: 'make it bigger',
        anchor: '#hero',
        label: 'Hero heading',
      },
    })
    await new Promise((r) => setTimeout(r, 20))
    expect(asked[0]).toMatchObject({
      text: 'make it bigger',
      anchor: '#hero',
      label: 'Hero heading',
    })
    expect(posted.find((m) => m.t === 'send-answer' && m.id === 's1')).toMatchObject({
      source: 'magpie-page',
      t: 'send-answer',
      id: 's1',
      handled: true,
      reply: 'on it',
    })
    off()
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'send-ask', id: 's2', text: 'none left' },
    })
    await new Promise((r) => setTimeout(r, 20))
    expect(posted.find((m) => m.t === 'send-answer' && m.id === 's2')).toMatchObject({
      handled: false,
    })
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'pins',
        list: [
          { id: 't1', path: '#hero', x: 0.25, y: 0.5 },
          { bad: true },
          { id: 't2', path: '#missing', x: 0.5, y: 0.5 },
          { id: 't3', path: '#hero', x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
        ],
      },
    })
    await new Promise((r) => setTimeout(r, 40))
    expect(posted.find((m) => m.t === 'placed')).toMatchObject({
      source: 'magpie-page',
      t: 'placed',
      map: { t1: { x: 50, y: 50 }, t2: null, t3: { x: 20, y: 20, w: 60, h: 40 } },
    })
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'reveal', path: '#hero' },
    })
    expect(scrolled).toHaveLength(1)
    const pickEvent = (x: number, y: number) => ({
      target: hero,
      button: 0,
      clientX: x,
      clientY: y,
      preventDefault() {},
      stopPropagation() {},
    })
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'comment-mode', on: true },
    })
    docListeners.pointerdown?.(pickEvent(50, 50))
    docListeners.pointermove?.(pickEvent(55, 55))
    docListeners.pointerup?.(pickEvent(55, 55))
    expect(posted.filter((m) => m.t === 'pick')).toHaveLength(0)
    docListeners.click?.(pickEvent(50, 50))
    expect(posted.filter((m) => m.t === 'pick')).toHaveLength(1)
    expect(posted.filter((m) => m.t === 'pick')[0]).toMatchObject({
      anchor: { path: '#hero', x: 0.25, y: 0.5 },
    })
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'comment-mode', on: true },
    })
    docListeners.pointerdown?.(pickEvent(20, 10))
    docListeners.pointermove?.(pickEvent(120, 60))
    docListeners.pointerup?.(pickEvent(120, 60))
    docListeners.click?.(pickEvent(120, 60))
    const picks = posted.filter((m) => m.t === 'pick')
    expect(picks).toHaveLength(2)
    const dragged = (
      picks[1] as {
        anchor: { path: string; x: number; y: number; w: number; h: number }
      }
    ).anchor
    expect(dragged.path).toBe('#hero')
    expect(dragged.x).toBeCloseTo(0.1)
    expect(dragged.y).toBeCloseTo(0.1)
    expect(dragged.w).toBeCloseTo(0.5)
    expect(dragged.h).toBeCloseTo(0.5)
    expect(ARTIFACT_SHELL_JS).toContain('__MAGPIE_SHELL__')
    expect(ARTIFACT_SHELL_JS).toContain('pinsEl')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="placed"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"reveal"')
    expect(ARTIFACT_SHELL_JS).toContain('fmtRel')
    expect(ARTIFACT_SHELL_JS).toContain('cdel')
    expect(ARTIFACT_SHELL_JS).toContain('Delete this comment?')
    expect(ARTIFACT_SHELL_JS).toContain('cid:c.id')
    expect(ARTIFACT_SHELL_JS).toContain('e.shiftKey&&sendA')
    expect(ARTIFACT_SHELL_JS).toContain('reply.addEventListener("keydown"')
    expect(ARTIFACT_SHELL_JS).toContain('sendComposer')
    expect(ARTIFACT_SHELL_JS).toContain('send-ask')
    expect(ARTIFACT_SHELL_JS).toContain('composerAgent')
    expect(ARTIFACT_SHELL_JS).toContain('Try again')
    expect(ARTIFACT_SHELL_JS).toContain('magpie.artifact."+S.id+".agent')
    const shellHtml = artifactShellHtml(
      {
        id: 'abc',
        version: 1,
        pinned: false,
        api: '/a/abc',
        base: '/a/',
        home: '/a/abc/',
        token: 'tok',
        title: 'Demo',
        comments: true,
        composerOnly: true,
      },
      'nonce',
    )
    expect(shellHtml).toContain('id="composerAgent"')
    expect(shellHtml).toContain('id="sendAgent"')
  })

  it('renders shell html with escaped title and nonce-protected script', () => {
    const html = artifactShellHtml(
      {
        id: 'abc',
        version: 2,
        pinned: false,
        api: '/a/abc',
        base: '/a/',
        home: '/a/abc/',
        token: 'shell-tok',
        title: '<Title> & "quotes"',
        comments: true,
      },
      'nonce-123',
    )
    expect(html).toContain('&lt;Title&gt; &amp; &quot;quotes&quot;')
    expect(html).toContain('<script nonce="nonce-123">')
    expect(html).toContain('"comments":true')
  })

  it('validates and relays downloads through the viewer shell', async () => {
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
        api: '/a/downid',
        token: 'page-tok',
        caps: { downloads: {} },
        version: 1,
        pinned: false,
        home: '/a/downid/',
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
      String,
      Array,
      Uint8Array,
      ArrayBuffer,
      TextEncoder,
      Blob,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        save: (input: Record<string, unknown>) => Promise<{ status: string }>
      }>
    }
    const dl = await claude.use('downloads')
    expect(dl).toBeTruthy()
    await expect(dl.save({ filename: 'clip.mov', data: 'x' })).rejects.toMatchObject({
      code: 'not_signed',
    })
    await expect(dl.save({ filename: 'tool.exe', data: 'x' })).rejects.toMatchObject({
      code: 'rejected_extension',
    })
    await expect(dl.save({ filename: 'a.txt', data: 'x', request: 'r1' })).rejects.toMatchObject({
      code: 'request_unknown',
    })
    await expect(dl.save({ filename: 'a.txt', data: '' })).rejects.toMatchObject({
      code: 'bad_request',
    })
    const pending = dl.save({ filename: '..\\a:b?.txt', data: 'hello' })
    const msg = posted[0]!
    expect(msg).toMatchObject({
      source: 'magpie-page',
      t: 'save',
      filename: '_a_b_.txt',
      size: 5,
    })
    const req = msg.req as number
    expect(
      listeners.message!({
        source: parent,
        data: { magpie: 'artifact-shell', t: 'save-response', req, status: 'saved' },
      }),
    ).toBeUndefined()
    await expect(pending).resolves.toEqual({ status: 'saved' })
    const refused = dl.save({ filename: 'b.txt', data: 'x' })
    const req2 = posted[1]!.req as number
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'save-response',
        req: req2,
        status: 'declined',
      },
    })
    await expect(refused).rejects.toMatchObject({ code: 'declined' })
    expect(ARTIFACT_SHELL_JS).toContain('save-response')
    expect(ARTIFACT_SHELL_JS).toContain('dlgSave')
  })
})

describe('Magpie Artifacts comment edit', () => {
  it('edits an owner comment in place, marks edited, and refuses agent replies', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>edit</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const thread = await startCommentThread(id, { text: 'before' })
    const cid = thread.comments[0]!.id
    const edited = await editCommentThread(id, thread.id, cid, 'after')
    expect(edited.text).toBe('after')
    expect(edited.edited).toBeTruthy()
    const listed = await listCommentThreads(id)
    expect(listed[0]!.comments[0]).toMatchObject({ id: cid, text: 'after', edited: edited.edited })
    await expect(editCommentThread(id, thread.id, cid, '')).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(editCommentThread(id, thread.id, 'missing', 'x')).rejects.toMatchObject({
      code: 'not_found',
    })
    const agentThread = await startCommentThread(id, {
      text: 'question',
      agent: 'claude',
      sent: true,
    })
    const reply = await replyCommentThread(id, agentThread.id, {
      text: 'agent answer',
      agent: 'claude',
    })
    await expect(
      editCommentThread(id, agentThread.id, reply.comment.id, 'tampered'),
    ).rejects.toMatchObject({ code: 'not_granted' })
    expect(ARTIFACT_SHELL_JS).toContain('"edit",{tid:t.id,cid:c.id,text:ta.value}')
    expect(ARTIFACT_SHELL_JS).toContain('c.edited?" · edited"')
  })
})

describe('Magpie Artifacts pin drag reposition', () => {
  it('moves a thread anchor by clamping coordinates and preserving its path', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>pins</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const thread = await startCommentThread(id, {
      text: 'pin note',
      anchor: { path: '#hero', name: 'Hero', x: 0.2, y: 0.3 },
    })
    const moved = await moveCommentThread(id, thread.id, { x: 1.4, y: -0.2 })
    expect(moved.anchor).toEqual({ path: '#hero', name: 'Hero', x: 1, y: 0 })
    const listed = await listCommentThreads(id)
    expect(listed[0]!.anchor).toEqual(moved.anchor)
    await expect(moveCommentThread(id, thread.id, null)).rejects.toMatchObject({ code: 'invalid' })
    await expect(moveCommentThread(id, 'missing', { x: 0.5, y: 0.5 })).rejects.toMatchObject({
      code: 'not_found',
    })
    expect(ARTIFACT_SHELL_JS).toContain('"anchor",{tid:t.id,anchor:')
    expect(ARTIFACT_SHELL_JS).toContain('b.addEventListener("pointerdown"')
    expect(ARTIFACT_SHELL_JS).toContain('showPinHover')
    expect(ARTIFACT_SHELL_JS).toContain('b.addEventListener("mouseenter"')
    expect(ARTIFACT_SHELL_JS).toContain('left+hw>vw-8')
    expect(artifactShellHtml({ id: 'a', title: 't', html: 'x' } as never, 'n')).toContain(
      'id="pinhover"',
    )
  })
})
