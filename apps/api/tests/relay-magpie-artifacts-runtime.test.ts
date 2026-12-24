import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  deleteArtifact,
  publishArtifact,
  readArtifactMeta,
} from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
  sanitizeSvg,
  verifyArtifactPageToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-rt-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function json(res: { body: string }): Record<string, unknown> {
  return JSON.parse(res.body) as Record<string, unknown>
}

function extractToken(html: string): string {
  const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(html)
  if (!m) throw new Error('runtime config not found')
  return (JSON.parse(m[1]!) as { token: string }).token
}

describe('artifact runtime token, injection and shim', () => {
  it('issues deterministic HMAC tokens, verifies them and sanitizes SVG', async () => {
    const a = await artifactPageToken('a'.repeat(26))
    const b = await artifactPageToken('a'.repeat(26))
    expect(a).toMatch(/^[a-f0-9]{64}$/)
    expect(a).toBe(b)
    expect(await verifyArtifactPageToken('a'.repeat(26), a)).toBe(true)
    expect(await verifyArtifactPageToken('a'.repeat(26), '0'.repeat(64))).toBe(false)
    expect(await verifyArtifactPageToken('a'.repeat(26), '')).toBe(false)

    const clean = sanitizeSvg(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><style>x</style><foreignObject>x</foreignObject><circle onclick="x" href="javascript:y" r="2"/></svg>',
      ),
    ).toString('utf8')
    expect(clean).toContain('<svg')
    expect(clean).toContain('<circle')
    expect(clean).not.toContain('script')
    expect(clean).not.toContain('foreignObject')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('javascript:')
    expect(() => sanitizeSvg(Buffer.from('<html></html>'))).toThrow()
  })

  it('runs the independent runtime shim in a VM with claude.use db and capability gating', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/abc',
        token: 'tok',
        caps: { db: {}, artifact: {}, assets: {} },
        version: 1,
        pinned: false,
        home: '/a/abc/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
    }
    const ctx = {
      window: win,
      fetch: async (url: string, init: { body: string }) => {
        const body = JSON.parse(init.body) as Record<string, unknown>
        calls.push({ url, body })
        if (body.op === 'get')
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ doc: { id: 't1', data: { n: 1 } } }),
          }
        if (body.op === 'query') {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                docs: [{ id: 't1', path: 'tasks/t1', data: { n: 1 }, version: 1, updated: 1 }],
              }),
          }
        }
        if (body.op === 'acquire') {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                lease: {
                  acquired: true,
                  version: 1,
                  expiresAt: '2026-12-23T00:00:00.000Z',
                  holder: 'a',
                },
              }),
          }
        }
        return { ok: true, status: 200, text: async () => '{}' }
      },
      setTimeout,
      setInterval,
      clearInterval,
      console,
      document: { querySelector: () => null },
      location: { reload: () => {} },
      Promise,
      Object,
      Array,
      JSON,
      String,
      Error,
      Uint8Array,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown> | null> }
    expect(await claude.use('comments')).toBeNull()
    expect(await claude.use('nope')).toBeNull()
    const perms = (await claude.use('permissions')) as {
      state: () => Promise<Record<string, unknown>>
    }
    expect(await perms.state()).toEqual({ db: 'granted', artifact: 'granted', assets: 'granted' })
    const user = (await claude.use('user')) as {
      isOwner: () => Promise<boolean>
      id: () => Promise<string>
    }
    expect(await user.isOwner()).toBe(true)
    expect(await user.id()).toBe('owner')

    const db = (await claude.use('db')) as {
      collection: (p: string) => {
        doc: (id: string) => {
          set: (d: Record<string, unknown>) => Promise<void>
          get: () => Promise<{ exists: boolean; data: () => { n: number } | undefined }>
        }
        get: () => Promise<{
          size: number
          empty: boolean
          docs: unknown[]
          docChanges: () => unknown[]
        }>
        where: (
          f: string,
          op: string,
          v: unknown,
        ) => {
          get: () => Promise<{
            size: number
            empty: boolean
            docs: unknown[]
            docChanges: () => unknown[]
          }>
        }
      }
    }
    const ref = db.collection('tasks').doc('t1') as unknown as {
      set: (d: Record<string, unknown>) => Promise<void>
      get: () => Promise<{ exists: boolean; data: () => { n: number } | undefined }>
      acquire: (o: Record<string, unknown>) => Promise<Record<string, unknown>>
    }
    await ref.set({ n: 1 })
    expect(calls.at(-1)).toMatchObject({
      url: '/a/abc/_api/db',
      body: { t: 'tok', op: 'set', path: 'tasks/t1', data: { n: 1 } },
    })
    const snap = await ref.get()
    expect(snap.exists).toBe(true)
    expect(snap.data()).toEqual({ n: 1 })
    const lease = await ref.acquire({ holder: 'a', ttlMs: 2000, data: { lock: 1 } })
    expect(lease).toMatchObject({ acquired: true, version: 1, holder: 'a' })
    expect(calls.at(-1)!.body).toMatchObject({
      op: 'acquire',
      path: 'tasks/t1',
      holder: 'a',
      ttlMs: 2000,
      data: { lock: 1 },
    })
    const q = await db.collection('tasks').where('n', '==', 1).get()
    expect(q.size).toBe(1)
    expect(q.empty).toBe(false)
    expect(Array.isArray(q.docChanges())).toBe(true)
    expect(calls.at(-1)!.body).toMatchObject({
      op: 'query',
      collection: 'tasks',
      where: [{ field: 'n', op: '==', value: 1 }],
    })

    const artifact = (await claude.use('self')) as {
      publish: (x: unknown) => Promise<{ version: number }>
      edit: () => Promise<never>
    }
    ctx.fetch = async (url: string, init: { body: string }) => {
      calls.push({ url, body: JSON.parse(init.body) as Record<string, unknown> })
      return { ok: true, status: 200, text: async () => JSON.stringify({ version: 2 }) }
    }
    // 使用同一 fetch 绑定：重新运行一份带新 fetch 的运行时
    const win2: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/abc',
        token: 'tok',
        caps: { artifact: { publish: false } },
        version: 1,
        pinned: true,
        home: '/a/abc/',
        viewer: { id: 'owner' },
      },
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, {
      ...ctx,
      window: win2,
      fetch: async () => ({ ok: true, status: 200, text: async () => '{}' }),
      setTimeout: (fn: () => void) => fn(),
    })
    const claude2 = win2.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const art2 = await claude2.use('artifact')
    await expect((art2.edit as () => Promise<never>)()).rejects.toThrow()
    await expect(
      (art2.publish as (x: unknown) => Promise<unknown>)('<!doctype html>x'),
    ).rejects.toThrow()
    expect(artifact).toBeTruthy()
  })
})

describe('artifact runtime HTTP api', () => {
  it('injects runtime only for navigations and serves db api with token, loopback and capability checks', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><html><head><title>App</title></head><body>v1</body></html>',
      capabilities: { db: {} },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const nav = await app.inject({ method: 'GET', url: `/a/${p.meta.id}/` })
    expect(nav.headers.vary).toBe('Sec-Fetch-Mode')
    expect(nav.body).toContain('window.__MAGPIE_ARTIFACT__=')
    expect(nav.body).toContain('window.claude')
    const token = extractToken(nav.body)
    const asFetch = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}/`,
      headers: { 'sec-fetch-mode': 'cors' },
    })
    expect(asFetch.body).not.toContain('window.__MAGPIE_ARTIFACT__=')
    expect(asFetch.body).toContain('v1')

    const postDb = (body: unknown, headers: Record<string, string> = {}) =>
      app.inject({
        method: 'POST',
        url: `/a/${p.meta.id}/_api/db`,
        headers: { 'content-type': 'text/plain', ...headers },
        payload: JSON.stringify(body),
      })
    expect((await postDb({ t: 'wrong', op: 'get', path: 'tasks/t1' })).statusCode).toBe(403)
    expect(
      (await postDb({ t: token, op: 'get', path: 'tasks/t1' }, { host: 'evil.example' }))
        .statusCode,
    ).toBe(403)
    expect((await postDb({ t: token, op: 'get', path: 'tasks/t1' })).statusCode).toBe(200)
    expect(
      json(
        await postDb({
          t: token,
          op: 'set',
          path: 'tasks/t1',
          data: { title: 'a', n: 2, done: false },
        }),
      ),
    ).toEqual({})
    await postDb({ t: token, op: 'set', path: 'tasks/t2', data: { title: 'b', n: 1, done: true } })
    const got = json(await postDb({ t: token, op: 'get', path: 'tasks/t1' }))
    expect(got).toMatchObject({
      doc: { id: 't1', data: { title: 'a', n: 2, done: false }, version: 1 },
    })
    const missing = json(await postDb({ t: token, op: 'get', path: 'tasks/none' }))
    expect(missing).toEqual({ doc: null })
    const query = json(
      await postDb({
        t: token,
        op: 'query',
        collection: 'tasks',
        where: [{ field: 'done', op: '==', value: false }],
        orderBy: 'n',
        desc: true,
        limit: 10,
      }),
    ) as { docs: Array<{ id: string; data: Record<string, unknown> }> }
    expect(query.docs).toHaveLength(1)
    expect(query.docs[0]).toMatchObject({ id: 't1', data: { title: 'a' } })
    await postDb({ t: token, op: 'update', path: 'tasks/t1', data: { done: true } })
    expect(json(await postDb({ t: token, op: 'get', path: 'tasks/t1' }))).toMatchObject({
      doc: { data: { done: true }, version: 2 },
    })
    await postDb({ t: token, op: 'delete', path: 'tasks/t2' })
    const after = json(await postDb({ t: token, op: 'get', path: 'tasks/t2' }))
    expect(after).toEqual({ doc: null })
    const missingHolder = await postDb({ t: token, op: 'acquire', path: 'tasks/lock' })
    expect(missingHolder.statusCode).toBe(400)
    const acquired = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/lock',
        holder: 'page-a',
        ttlMs: 2000,
        data: { n: 1 },
      }),
    ) as { lease: Record<string, unknown> }
    expect(acquired.lease).toMatchObject({ acquired: true, version: 1, holder: 'page-a' })
    expect(Number.isFinite(Date.parse(String(acquired.lease.expiresAt)))).toBe(true)
    const busy = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/lock',
        holder: 'page-b',
        ttlMs: 2000,
      }),
    ) as { lease: Record<string, unknown> }
    expect(busy.lease).toMatchObject({ acquired: false })
    expect(busy.lease.holder).toBeUndefined()
    const again = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/lock',
        holder: 'page-a',
        ttlMs: 2000,
        data: { m: 2 },
      }),
    ) as { lease: Record<string, unknown> }
    expect(again.lease).toMatchObject({ acquired: true, version: 2, holder: 'page-a' })
    expect(json(await postDb({ t: token, op: 'get', path: 'tasks/lock' }))).toMatchObject({
      doc: { data: { n: 1, m: 2 }, version: 2 },
    })
    const shortTtl = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/short',
        holder: 'page-a',
        ttlMs: 5,
      }),
    ) as { lease: Record<string, unknown> }
    const expMs = Date.parse(String(shortTtl.lease.expiresAt))
    expect(expMs - Date.now()).toBeGreaterThanOrEqual(800)
    expect(expMs - Date.now()).toBeLessThanOrEqual(2500)

    const noDb = await publishArtifact({ html: '<!doctype html><p>plain</p>', capabilities: {} })
    const noToken = await artifactPageToken(noDb.meta.id)
    const denied = await app.inject({
      method: 'POST',
      url: `/a/${noDb.meta.id}/_api/db`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: noToken, op: 'get', path: 'tasks/t1' }),
    })
    expect(denied.statusCode).toBe(403)
    expect(json(denied)).toMatchObject({ error: { code: 'not_granted' } })
    await app.close()
  })

  it('lets a page publish itself, resolve metadata, upload/list/delete assets and serve blobs', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Self</title><p>one</p>',
      capabilities: { artifact: {}, assets: {} },
    })
    const other = await publishArtifact({ html: '<title>Other Page</title>x' })
    const token = await artifactPageToken(p.meta.id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const post = (call: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${p.meta.id}/_api/${call}`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })

    const badHtml = await post('publish', { t: token, base: 1, html: '<p>no doctype</p>' })
    expect(badHtml.statusCode).toBe(400)
    expect(json(badHtml)).toMatchObject({ error: { code: 'invalid_content' } })
    const pub2 = await post('publish', {
      t: token,
      base: 1,
      html: '<!doctype html><title>Self</title><p>two</p>',
    })
    expect(pub2.statusCode).toBe(200)
    expect(json(pub2)).toEqual({ version: 2 })
    const stale = await post('publish', { t: token, base: 1, html: '<!doctype html><p>old</p>' })
    expect(stale.statusCode).toBe(409)
    expect(json(stale)).toMatchObject({ error: { code: 'conflict', live: 2 } })
    const files = await post('publish', {
      t: token,
      base: 2,
      files: {
        'app.js': { text: 'console.log(2)' },
        'logo.bin': { base64: Buffer.from([1, 2, 3]).toString('base64') },
      },
    })
    expect(files.statusCode).toBe(200)
    expect(json(files)).toEqual({ version: 3 })
    const read = await readArtifactMeta(p.meta.id)
    expect(read.versions.at(-1)!.agent).toBe('page')
    expect(
      read.versions
        .at(-1)!
        .files.map((f) => f.path)
        .sort(),
    ).toEqual(['app.js', 'logo.bin'])
    const delIndex = await post('publish', {
      t: token,
      base: 3,
      files: { 'index.html': { delete: true } },
    })
    expect(delIndex.statusCode).toBe(400)
    const removeFile = await post('publish', {
      t: token,
      base: 3,
      files: { 'app.js': { delete: true } },
    })
    expect(json(removeFile)).toEqual({ version: 4 })
    const pageV4 = await app.inject({ method: 'GET', url: `/a/${p.meta.id}@4/` })
    expect(pageV4.body).toContain('<p>two</p>')
    expect(pageV4.body).not.toContain('v1')

    const metaRes = await post('meta', {
      t: token,
      refs: [p.meta.id, `/a/${other.meta.id}`, `/artifact/whatever-${other.meta.id}`, 'not-a-ref'],
    })
    expect(json(metaRes)).toMatchObject({
      artifacts: {
        [p.meta.id]: { id: p.meta.id, title: 'Self', type: 'text/html' },
        [`/a/${other.meta.id}`]: { id: other.meta.id, title: 'Other Page' },
        [`/artifact/whatever-${other.meta.id}`]: { id: other.meta.id, title: 'Other Page' },
        'not-a-ref': { id: '', title: '', type: null },
      },
    })

    const up = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=text/plain`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('hello asset', 'utf8'),
    })
    expect(up.statusCode).toBe(200)
    expect(up.body).toContain('"id"')
    const asset = json(up) as { id: string; url: string; sizeBytes: number; contentType: string }
    expect(asset).toMatchObject({
      url: `/_blob/${asset.id}`,
      sizeBytes: 11,
      contentType: 'text/plain',
    })
    const blob = await app.inject({ method: 'GET', url: asset.url })
    expect(blob.statusCode).toBe(200)
    expect(blob.body).toBe('hello asset')
    expect(blob.headers['access-control-allow-origin']).toBe('*')
    expect(blob.headers['x-content-type-options']).toBe('nosniff')
    expect(blob.headers['content-security-policy']).toContain('sandbox')
    expect((await app.inject({ method: 'GET', url: '/_blob/not-valid' })).statusCode).toBe(404)

    const svgUp = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=${encodeURIComponent('image/svg+xml')}`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('<svg><script>alert(1)</script><circle r="2"/></svg>'),
    })
    expect(svgUp.statusCode).toBe(200)
    const svgAsset = json(svgUp) as { url: string }
    expect(typeof svgAsset.url).toBe('string')
    const svgBody = (await app.inject({ method: 'GET', url: svgAsset.url })).body
    expect(svgBody).toContain('<circle')
    expect(svgBody).not.toContain('script')
    const badType = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=application/x-msdownload`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('MZ'),
    })
    expect(badType.statusCode).toBe(415)
    const markupImg = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=image/png`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('<html><script>x</script></html>'),
    })
    expect(markupImg.statusCode).toBe(415)

    const list = await post('assets', { t: token, op: 'list' })
    expect((json(list) as { assets: unknown[] }).assets).toHaveLength(2)
    expect(json(await post('assets', { t: token, op: 'delete', ref: asset.url }))).toEqual({
      deleted: true,
    })
    expect(json(await post('assets', { t: token, op: 'delete', ref: asset.id }))).toEqual({
      deleted: false,
    })
    expect((await app.inject({ method: 'GET', url: asset.url })).statusCode).toBe(404)
    expect((await post('assets', { t: token, op: 'nope' })).statusCode).toBe(400)

    const noAssets = await publishArtifact({ html: '<title>No Assets</title>', capabilities: {} })
    const noAssetsToken = await artifactPageToken(noAssets.meta.id)
    const denied = await app.inject({
      method: 'POST',
      url: `/a/${noAssets.meta.id}/_api/upload?t=${noAssetsToken}&type=text/plain`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('x'),
    })
    expect(denied.statusCode).toBe(403)

    const noPublish = await publishArtifact({
      html: '<title>Read Only</title>',
      capabilities: { artifact: { publish: false } },
    })
    const noPublishToken = await artifactPageToken(noPublish.meta.id)
    const deniedPub = await app.inject({
      method: 'POST',
      url: `/a/${noPublish.meta.id}/_api/publish`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: noPublishToken, base: 1, html: '<!doctype html><p>x</p>' }),
    })
    expect(deniedPub.statusCode).toBe(403)
    expect(json(deniedPub)).toMatchObject({ error: { code: 'not_granted' } })
    await app.close()
  })

  it('streams data paths and version events over SSE with token checks', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Live</title><p>one</p>',
      capabilities: { db: {}, artifact: {} },
    })
    const token = await artifactPageToken(p.meta.id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })

    const bad = await fetch(`${addr}/a/${p.meta.id}/_api/events?t=wrong`)
    expect(bad.status).toBe(403)
    const plain = await publishArtifact({ html: '<!doctype html><p>plain</p>', capabilities: {} })
    const plainToken = await artifactPageToken(plain.meta.id)
    const denied = await fetch(`${addr}/a/${plain.meta.id}/_api/events?t=${plainToken}`)
    expect(denied.status).toBe(403)
    expect(((await denied.json()) as { error: { code: string } }).error.code).toBe('not_granted')

    const ctrl = new AbortController()
    const res = await fetch(`${addr}/a/${p.meta.id}/_api/events?t=${token}&v=1`, {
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
        if (Date.now() - start > 3000) throw new Error(`SSE timeout waiting ${part}: ${acc}`)
        const { value, done } = await reader.read()
        if (done) break
        acc += dec.decode(value, { stream: true })
      }
    }
    await waitFor(': connected')
    await publishArtifact({
      id: p.meta.id,
      html: '<!doctype html><title>Live</title><p>two</p>',
    })
    await waitFor('{"version":2}')

    acc = ''
    const write = await fetch(`${addr}/a/${p.meta.id}/_api/db`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ t: token, op: 'set', path: 'tasks/a', data: { n: 1 } }),
    })
    expect(write.status).toBe(200)
    await waitFor('"paths":["tasks/a"]')

    acc = ''
    await deleteArtifact(p.meta.id)
    await waitFor('data: {}')
    let ended = false
    const endStart = Date.now()
    while (Date.now() - endStart < 3000) {
      const { done } = await reader.read()
      if (done) {
        ended = true
        break
      }
    }
    expect(ended).toBe(true)

    ctrl.abort()
    await new Promise((resolve) => setTimeout(resolve, 50))
    await app.close()
  })

  it('derives user level, canEdit and capability names from shared viewer config', async () => {
    const mountUser = (shared: boolean, viewer: Record<string, unknown>) => {
      const win: Record<string, unknown> = {
        __MAGPIE_ARTIFACT__: {
          api: '/a/abc',
          token: 'tok',
          caps: { db: {}, artifact: {}, assets: {} },
          version: 1,
          pinned: false,
          home: '/a/abc/',
          shared,
          viewer,
        },
      }
      const ctx = {
        window: win,
        fetch: async () => ({ ok: false, status: 503, text: async () => '{}' }),
        setTimeout,
        setInterval,
        clearInterval,
        console,
        document: { querySelector: () => null },
        location: { reload: () => {} },
        Promise,
        Object,
        Array,
        JSON,
        String,
        Error,
        Uint8Array,
      }
      runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
      const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
      return claude.use('user')
    }
    const expectUser = async (
      shared: boolean,
      viewer: Record<string, unknown>,
      expected: {
        id: string
        owner: boolean
        canEdit: boolean
        can: Record<string, boolean>
      },
    ) => {
      const user = (await mountUser(shared, viewer)) as unknown as {
        id: () => Promise<string>
        isOwner: () => Promise<boolean>
        canEdit: () => Promise<boolean>
        can: (name: string) => Promise<boolean>
      }
      expect(await user.id()).toBe(expected.id)
      expect(await user.isOwner()).toBe(expected.owner)
      expect(await user.canEdit()).toBe(expected.canEdit)
      for (const [name, ok] of Object.entries(expected.can)) {
        expect(await user.can(name), name).toBe(ok)
      }
    }

    await expectUser(
      false,
      { id: 'owner', owner: true },
      {
        id: 'owner',
        owner: true,
        canEdit: true,
        can: {
          'data.write': true,
          'files.write': true,
          'assets.write': true,
          'people.add': true,
        },
      },
    )
    await expectUser(
      true,
      { id: 'v-a', level: 'view', owner: false },
      {
        id: 'v-a',
        owner: false,
        canEdit: false,
        can: {
          'data.write': false,
          'files.write': false,
          'assets.write': false,
          'people.add': false,
        },
      },
    )
    await expectUser(
      true,
      { id: 'v-a', level: 'interact', owner: false },
      {
        id: 'v-a',
        owner: false,
        canEdit: false,
        can: {
          'data.write': true,
          'files.write': false,
          'assets.write': false,
          'people.add': false,
        },
      },
    )
    await expectUser(
      true,
      { id: 'v-a', level: 'admin', owner: false },
      {
        id: 'v-a',
        owner: false,
        canEdit: true,
        can: {
          'data.write': true,
          'files.write': true,
          'assets.write': true,
          'people.add': true,
        },
      },
    )
    await expectUser(
      true,
      { id: 'owner', level: 'owner', owner: true },
      {
        id: 'owner',
        owner: true,
        canEdit: true,
        can: {
          'data.write': true,
          'files.write': true,
          'assets.write': true,
          'people.add': true,
        },
      },
    )
  })
})
