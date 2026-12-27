import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  deleteServerFile,
  getServerState,
  putServerFile,
  syncServerOps,
  watchServerSeq,
} from '../src/services/relay-magpie-artifacts-server.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-server-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

const REDUCER = `export default {
  reduce(st, op) {
    if (op.kind === 'custom' && op.key === 'bump') {
      return { ...st, bumps: (st.bumps || 0) + 1 };
    }
    return st;
  },
  compute(st) {
    return { total: Object.keys(st).length, bumps: st.bumps || 0 };
  }
}`

function runServerRuntime(
  app: { inject: (o: Record<string, unknown>) => Promise<{ statusCode: number; body: string }> },
  caps: Record<string, unknown>,
  token: string,
  artifactId: string,
) {
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: `/a/${artifactId}`,
      token,
      caps,
      version: 1,
      pinned: false,
      home: `/a/${artifactId}/`,
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent: null,
    document: {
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
    navigator: win.navigator,
    document: win.document,
    location: win.location,
    CSS: { escape: (s: string) => s },
    HTMLElement: class {},
    Headers,
    Response,
    AbortController,
    AbortSignal,
    fetch: async (url: string, init: { body: string; headers?: Record<string, string> }) => {
      const res = await app.inject({
        method: 'POST',
        url,
        headers: init.headers,
        payload: init.body,
      })
      return new Response(res.body, { status: res.statusCode })
    },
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
  return win
}

describe('Magpie Artifacts server capability', () => {
  it('validates server declarations and syncs journal/text/files/reducer with quotas', async () => {
    for (const bad of [
      { server: [] },
      { server: { scope: 1 } },
      { server: { entry: '' } },
      { server: { entry: '../escape.js' } },
      { server: { entry: '_api/server.js' } },
    ]) {
      await expect(
        publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: bad }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }

    const art = await publishArtifact({
      html: '<!doctype html><title>Server</title><p>sync</p>',
      capabilities: { server: { scope: 'demo' } },
      files: { '_server.js': { text: REDUCER } },
    })
    const id = art.meta.id
    expect(art.version.capabilities?.server).toBeTruthy()

    const first = await syncServerOps(id, 1, 0, [
      { kind: 'set', key: 'title', value: 'A' },
      { kind: 'set', key: 'gone', value: 1 },
      { kind: 'delete', key: 'gone' },
      { kind: 'merge', value: { x: 1, y: 2 } },
      { kind: 'merge', value: { y: null, z: 3 } },
      { kind: 'text', key: 'notes', textOp: { set: '你好' } },
      { kind: 'text', key: 'notes', textOp: { index: 1, delete: 0, insert: '世界' } },
      { kind: 'custom', key: 'bump' },
    ])
    expect(first.scope).toBe('demo')
    expect(first.seq).toBe(8)
    expect(first.state).toMatchObject({ title: 'A', x: 1, z: 3, bumps: 1 })
    expect(first.state).not.toHaveProperty('gone')
    expect(first.state).not.toHaveProperty('y')
    expect(first.texts.notes).toBe('你世界好')
    expect(first.computed).toMatchObject({ total: 4, bumps: 1 })
    expect(first.journal).toHaveLength(8)

    const repeat = await syncServerOps(id, 1, 0, [
      { id: 'op-same', kind: 'set', key: 'k', value: 1 },
      { id: 'op-same', kind: 'set', key: 'k', value: 2 },
    ])
    expect(repeat.seq).toBe(9)
    expect(repeat.state).toMatchObject({ k: 1 })
    const again = await syncServerOps(id, 1, 9, [
      { id: 'op-same', kind: 'set', key: 'k', value: 9 },
    ])
    expect(again.seq).toBe(9)
    expect(again.journal).toEqual([])
    expect(again.state).toMatchObject({ k: 1 })
    const since = await getServerState(id, 1, 8)
    expect(since.seq).toBe(9)
    expect(since.journal.map((op) => op.seq)).toEqual([9])

    const meta = await putServerFile(id, 1, 'draft.txt', undefined, 'hi')
    expect(meta).toMatchObject({
      name: 'draft.txt',
      text: 'hi',
      size: 2,
      contentType: 'text/plain',
    })
    const withFile = await getServerState(id, 1, 9)
    expect(withFile.seq).toBe(10)
    expect(withFile.files['draft.txt']?.text).toBe('hi')
    expect(await deleteServerFile(id, 1, 'draft.txt')).toBe(true)
    expect(await deleteServerFile(id, 1, 'draft.txt')).toBe(false)
    const afterDel = await getServerState(id, 1, 10)
    expect(afterDel.seq).toBe(11)
    expect(afterDel.files).toEqual({})

    await expect(
      syncServerOps(id, 1, 0, [{ kind: 'text', key: 'big', textOp: { set: 'x'.repeat(262145) } }]),
    ).rejects.toMatchObject({ code: 'quota_exceeded' })
    await expect(syncServerOps(id, 1, 0, [{ kind: 'unknown' }])).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    await expect(
      syncServerOps(id, 1, 0, [{ kind: 'text', textOp: { set: 'x' } }]),
    ).rejects.toMatchObject({ code: 'invalid_argument' })
    await expect(
      syncServerOps(
        id,
        1,
        0,
        Array.from({ length: 201 }, (_, i) => ({ kind: 'set', key: `k${i}`, value: i })),
      ),
    ).rejects.toMatchObject({ code: 'invalid_argument' })
    await expect(
      putServerFile(id, 1, 'big.txt', undefined, 'x'.repeat(262145)),
    ).rejects.toMatchObject({ code: 'too_large' })
    await expect(putServerFile(id, 1, '../escape.txt', undefined, 'hi')).rejects.toMatchObject({
      code: 'invalid_argument',
    })

    const plain = await publishArtifact({
      html: '<!doctype html><title>Plain</title>',
      capabilities: { server: {} },
    })
    await expect(
      syncServerOps(plain.meta.id, 1, 0, [
        { kind: 'set', key: 'large', value: 'x'.repeat(8 << 20) },
      ]),
    ).rejects.toMatchObject({ code: 'quota_exceeded' })

    const broken = await publishArtifact({
      html: '<!doctype html><title>Broken</title>',
      capabilities: { server: {} },
      files: {
        '_server.js': { text: 'export default function(){ throw new Error("bad reduce") }' },
      },
    })
    await expect(
      syncServerOps(broken.meta.id, 1, 0, [{ kind: 'set', key: 'a', value: 1 }]),
    ).rejects.toMatchObject({ code: 'reducer_error' })
  })

  it('transforms concurrent text splices with baseSeq operational transformation', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Server OT</title><p>sync</p>',
      capabilities: { server: {} },
    })
    const id = art.meta.id
    const seeded = await syncServerOps(id, 1, 0, [
      { kind: 'text', key: 't1', textOp: { set: 'abcdef' } },
      { kind: 'text', key: 't2', textOp: { set: 'abcdef' } },
      { kind: 'text', key: 't3', textOp: { set: 'abcdef' } },
      { kind: 'text', key: 't4', textOp: { set: 'abcdef' } },
    ])
    expect(seeded.seq).toBe(4)

    const applied = await syncServerOps(id, 1, seeded.seq, [
      {
        id: 'a-ins',
        kind: 'text',
        key: 't1',
        textOp: { index: 1, delete: 0, insert: 'X', baseSeq: 1 },
      },
      {
        id: 'b-ins',
        kind: 'text',
        key: 't1',
        textOp: { index: 4, delete: 0, insert: 'Y', baseSeq: 1 },
      },
      {
        id: 'a-del',
        kind: 'text',
        key: 't2',
        textOp: { index: 1, delete: 2, insert: '', baseSeq: 2 },
      },
      {
        id: 'b-del',
        kind: 'text',
        key: 't2',
        textOp: { index: 2, delete: 3, insert: '', baseSeq: 2 },
      },
      {
        id: 'a-cover',
        kind: 'text',
        key: 't3',
        textOp: { index: 1, delete: 3, insert: '', baseSeq: 3 },
      },
      {
        id: 'b-covered',
        kind: 'text',
        key: 't3',
        textOp: { index: 2, delete: 1, insert: '', baseSeq: 3 },
      },
      { id: 'a-set', kind: 'text', key: 't4', textOp: { set: 'zzz', baseSeq: 4 } },
      {
        id: 'b-after-set',
        kind: 'text',
        key: 't4',
        textOp: { index: 2, delete: 0, insert: 'Q', baseSeq: 4 },
      },
    ])

    expect(applied.texts.t1).toBe('aXbcdYef')
    expect(applied.texts.t2).toBe('af')
    expect(applied.texts.t3).toBe('aef')
    expect(applied.texts.t4).toBe('zzQz')
    const transformed = applied.journal.find((op) => op.id === 'b-ins')
    expect(transformed?.textOp).toEqual({ index: 5, delete: 0, insert: 'Y', baseSeq: 1 })
    const noShift = applied.journal.find((op) => op.id === 'a-ins')
    expect(noShift?.textOp).toEqual({ index: 1, delete: 0, insert: 'X', baseSeq: 1 })

    await expect(
      syncServerOps(id, 1, 0, [
        {
          kind: 'text',
          key: 't1',
          textOp: { index: 0, delete: 0, insert: '!', baseSeq: 'bad' as unknown as number },
        },
      ]),
    ).rejects.toMatchObject({ code: 'invalid_argument' })
  })

  it('serves server HTTP API, SSE seq notifications and the page runtime', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Server HTTP</title><p>sync</p>',
      capabilities: { server: {} },
    })
    const plain = await publishArtifact({
      html: '<!doctype html><title>No server</title>',
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const tokenOf = async (id: string): Promise<string> => {
      const nav = await app.inject({ method: 'GET', url: `/a/${id}/` })
      const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav.body)
      if (!m) throw new Error('runtime config not found')
      return (JSON.parse(m[1]!) as { token: string }).token
    }
    const id = art.meta.id
    const token = await tokenOf(id)
    const post = (artifactId: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${artifactId}/_api/server`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>

    const got = await post(id, { t: token, op: 'get' })
    expect(got.statusCode).toBe(200)
    expect(got.headers['access-control-allow-origin']).toBe('*')
    expect(json(got)).toMatchObject({ scope: 'artifact', seq: 0, state: {}, journal: [] })

    const pushed = await post(id, {
      t: token,
      op: 'push',
      sinceSeq: 0,
      ops: [
        { kind: 'set', key: 'count', value: 1 },
        { kind: 'text', key: 'notes', textOp: { set: 'hi' } },
      ],
    })
    expect(pushed.statusCode).toBe(200)
    expect(json(pushed)).toMatchObject({
      seq: 2,
      state: { count: 1 },
      texts: { notes: 'hi' },
      computed: { count: 1, keys: 1, seq: 2, textCount: 1 },
    })
    expect((json(pushed).journal as unknown[]).length).toBe(2)

    const badKind = await post(id, { t: token, op: 'push', ops: [{ kind: 'nope' }] })
    expect(badKind.statusCode).toBe(400)
    expect(json(badKind)).toMatchObject({ error: { code: 'invalid_argument' } })
    const tooMany = await post(id, {
      t: token,
      op: 'push',
      ops: Array.from({ length: 201 }, (_, i) => ({ kind: 'set', key: `k${i}`, value: i })),
    })
    expect(tooMany.statusCode).toBe(400)
    expect(json(tooMany)).toMatchObject({ error: { code: 'invalid_argument' } })
    const wrongTok = await post(id, { t: 'wrong', op: 'get' })
    expect(wrongTok.statusCode).toBe(403)
    expect(json(wrongTok)).toMatchObject({ error: { code: 'not_granted' } })
    const noCap = await post(plain.meta.id, { t: await tokenOf(plain.meta.id), op: 'get' })
    expect(noCap.statusCode).toBe(403)
    expect(json(noCap)).toMatchObject({ error: { code: 'not_granted' } })

    const filePut = await post(id, {
      t: token,
      op: 'file_put',
      name: 'draft.txt',
      text: 'hello',
    })
    expect(filePut.statusCode).toBe(200)
    expect(json(filePut)).toMatchObject({ file: { name: 'draft.txt', text: 'hello', size: 5 } })
    const fileGone = await post(id, { t: token, op: 'file_delete', name: 'draft.txt' })
    expect(json(fileGone)).toEqual({ deleted: true })
    const fileGone2 = await post(id, { t: token, op: 'file_delete', name: 'draft.txt' })
    expect(json(fileGone2)).toEqual({ deleted: false })
    const missingText = await post(id, { t: token, op: 'file_put', name: 'a.txt' })
    expect(missingText.statusCode).toBe(400)
    expect(json(missingText)).toMatchObject({ error: { code: 'invalid_argument' } })

    // SSE
    let watchedSeq = 0
    const off = watchServerSeq(id, (seq) => {
      watchedSeq = seq
    })
    await syncServerOps(id, 1, 0, [{ kind: 'set', key: 'watched', value: true }])
    expect(watchedSeq).toBeGreaterThan(0)
    off()

    const base = await app.listen({ port: 0, host: '127.0.0.1' })
    const ac = new AbortController()
    const events = await fetch(
      `${base}/a/${id}/_api/server/events?t=${encodeURIComponent(token)}`,
      {
        signal: ac.signal,
      },
    )
    expect(events.status).toBe(200)
    expect(events.headers.get('content-type')).toContain('text/event-stream')
    const reader = events.body!.getReader()
    const dec = new TextDecoder()
    let buf = ''
    const readUntil = async (needle: string) => {
      const deadline = Date.now() + 4000
      while (!buf.includes(needle)) {
        const left = deadline - Date.now()
        if (left <= 0) throw new Error(`SSE timeout waiting for ${needle}; got ${buf}`)
        const chunk = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('read timeout')), left),
          ),
        ])
        if (chunk.done) break
        buf += dec.decode(chunk.value, { stream: true })
      }
    }
    await readUntil('"seq":')
    const pushed2 = await post(id, {
      t: token,
      op: 'push',
      ops: [{ kind: 'set', key: 'sse', value: 1 }],
    })
    const seq2 = (json(pushed2) as { seq: number }).seq
    await readUntil(`"seq":${seq2}`)
    ac.abort()
    await reader.cancel().catch(() => {})
    await app.close()

    // Runtime against the real HTTP API
    const app2 = Fastify()
    await app2.register(magpieArtifactsPageRoutes)
    const art2 = await publishArtifact({
      html: '<!doctype html><title>Runtime server</title><p>sync</p>',
      capabilities: { server: {} },
    })
    const id2 = art2.meta.id
    const nav2 = await app2.inject({ method: 'GET', url: `/a/${id2}/` })
    const m2 = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav2.body)
    const token2 = (JSON.parse(m2![1]!) as { token: string }).token
    const win = runServerRuntime(app2, { server: {} }, token2, id2)
    const claude = win.claude as { use: (n: string) => Promise<Record<string, unknown> | null> }
    const srv = (await claude.use('server')) as {
      scope: string
      sync: () => Promise<Record<string, unknown>>
      state: () => Record<string, unknown>
      onState: (fn: (s: Record<string, unknown>) => void) => () => void
      journal: {
        append: (op: Record<string, unknown>) => Promise<unknown>
        list: (since?: number) => Array<{ seq?: number }>
        onAppend: (fn: (op: Record<string, unknown>) => void) => () => void
      }
      unsent: { count: () => number; list: () => unknown[] }
      computed: { get: (k: string) => unknown; all: () => Record<string, unknown> }
      text: {
        get: (k: string) => string
        set: (k: string, v: string) => Promise<unknown>
        splice: (k: string, i: number, d: number, ins: string) => Promise<unknown>
      }
      files: {
        list: () => Array<{ name: string; text?: string }>
        put: (n: string, t: string) => Promise<unknown>
        get: (n: string) => { text?: string } | null
        delete: (n: string) => Promise<boolean>
      }
      lazy: {
        load: (key: string, loader?: () => Promise<unknown> | unknown) => Promise<unknown>
        loaded: () => string[]
        invalidate: (key?: string) => void
      }
      digest: { hash: () => Promise<string>; verify: (expected: string) => Promise<boolean> }
      capture: {
        snapshot: () => {
          seq: number
          state: Record<string, unknown>
          computed: Record<string, unknown>
          texts: Record<string, string>
          files: Record<string, unknown>
          capturedAt: string
        }
        restore: (snap: unknown) => Promise<Record<string, unknown>>
      }
      follow: {
        follow: (peerId: string | null) => string | null
        unfollow: () => void
        following: () => string | null
        onFollow: (fn: (peerId: string | null) => void) => () => void
      }
    }
    expect(srv.scope).toBe('artifact')
    await srv.sync()
    await srv.journal.append({ kind: 'set', key: 'count', value: 1 })
    expect(srv.state().count).toBe(1)
    expect(srv.computed.get('count')).toBe(1)
    await srv.text.set('notes', 'Hello')
    await srv.text.splice('notes', 5, 0, ' world')
    const noteOps = (
      srv.journal.list() as Array<{
        kind?: string
        key?: string
        textOp?: { baseSeq?: number }
      }>
    ).filter((op) => op.kind === 'text' && op.key === 'notes')
    expect(noteOps[noteOps.length - 1]?.textOp?.baseSeq).toBeGreaterThan(0)
    expect(srv.text.get('notes')).toBe('Hello world')
    expect(srv.text.get('notes')).toBe('Hello world')
    const pushedFile = (await srv.files.put('draft.txt', 'hi')) as { name: string }
    expect(pushedFile.name).toBe('draft.txt')
    expect(srv.files.list().map((f) => f.name)).toContain('draft.txt')
    expect(srv.files.get('draft.txt')?.text).toBe('hi')
    expect(await srv.files.delete('draft.txt')).toBe(true)
    expect(srv.files.get('draft.txt')).toBeNull()
    expect(srv.unsent.count()).toBe(0)
    expect(srv.unsent.list()).toEqual([])
    expect(srv.journal.list().length).toBeGreaterThanOrEqual(3)
    let seen: Record<string, unknown> | null = null
    const offState = srv.onState((s) => {
      seen = s
    })
    await srv.journal.append({ kind: 'set', key: 'label', value: 'ok' })
    offState()
    expect(seen).toMatchObject({ label: 'ok' })

    const loader = () => Promise.resolve({ a: 1 })
    expect(await srv.lazy.load('cfg', loader)).toEqual({ a: 1 })
    expect(srv.lazy.load('cfg', loader)).toBe(srv.lazy.load('cfg', loader))
    expect(srv.lazy.loaded()).toEqual(['cfg'])
    expect(await srv.lazy.load('count')).toBe(1)
    expect(srv.lazy.loaded().sort()).toEqual(['cfg', 'count'])
    srv.lazy.invalidate('cfg')
    expect(srv.lazy.loaded()).toEqual(['count'])
    srv.lazy.invalidate()
    expect(srv.lazy.loaded()).toEqual([])

    const hash = await srv.digest.hash()
    expect(typeof hash).toBe('string')
    expect(hash.length).toBeGreaterThan(8)
    expect(await srv.digest.verify(hash)).toBe(true)
    expect(await srv.digest.verify('nope')).toBe(false)

    const snap = srv.capture.snapshot()
    expect(snap.seq).toBeGreaterThan(0)
    expect(snap.state.label).toBe('ok')
    expect(typeof snap.capturedAt).toBe('string')
    expect(Object.isFrozen(snap)).toBe(true)
    await srv.journal.append({ kind: 'set', key: 'afterSnap', value: 1 })
    expect(srv.state().afterSnap).toBe(1)
    await srv.capture.restore(snap)
    expect(srv.state().label).toBe('ok')
    expect(srv.state()).not.toHaveProperty('afterSnap')
    await expect(srv.capture.restore(null)).rejects.toMatchObject({ code: 'invalid_argument' })

    const follows: Array<string | null> = []
    const offFollow = srv.follow.onFollow((peer) => follows.push(peer))
    expect(srv.follow.follow('peer-1')).toBe('peer-1')
    expect(srv.follow.following()).toBe('peer-1')
    srv.follow.unfollow()
    offFollow()
    expect(srv.follow.following()).toBeNull()
    expect(follows).toEqual(['peer-1', null])
    await app2.close()
  })
})
