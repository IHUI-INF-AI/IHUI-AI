import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

const SELF_ID = 'a'.repeat(26)
const TARGET_ID = 'b'.repeat(26)

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-reads-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

class FakeEventSource {
  url: string
  onmessage: ((e: { data: string }) => void) | null = null
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  closed = false
  constructor(url: string) {
    this.url = url
    sources.push(this)
  }
  close() {
    this.closed = true
  }
}

const sources: FakeEventSource[] = []

function runRuntime(
  caps: Record<string, unknown>,
  fetchImpl?: (url: string, init: { body: string }) => unknown,
) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []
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
    parent: null,
    document: {
      readyState: 'complete',
      documentElement: { nodeType: 1, tagName: 'HTML', dataset: {}, style: {} },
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
    fetch: async (url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as Record<string, unknown>
      calls.push({ url, body })
      const payload = fetchImpl ? fetchImpl(url, init) : {}
      return { status: 200, json: async () => payload, text: async () => JSON.stringify(payload) }
    },
    EventSource: FakeEventSource,
    TextEncoder,
    AbortController,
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
  return { win, calls }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('Magpie Artifacts reads capability', () => {
  it('validates reads declarations and wires the runtime source/ref API', async () => {
    const ok = await publishArtifact({
      html: '<!doctype html><title>Reads</title><p>x</p>',
      capabilities: { reads: { sources: { inventory: TARGET_ID }, aliases: [TARGET_ID] } },
    })
    expect(ok.version.capabilities).toEqual({
      reads: { sources: { inventory: TARGET_ID }, aliases: [TARGET_ID] },
    })
    for (const bad of [
      { reads: { sources: [] } },
      { reads: { sources: { inventory: '' } } },
      { reads: { aliases: 'x' } },
      { reads: { aliases: [''] } },
      {
        reads: {
          sources: Object.fromEntries(Array.from({ length: 32 }, (_, i) => [`s${i}`, TARGET_ID])),
          aliases: [TARGET_ID],
        },
      },
    ]) {
      await expect(
        publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: bad }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }

    sources.length = 0
    let doc = { name: 'A', active: true }
    const { win, calls } = runRuntime(
      { reads: { sources: { inventory: TARGET_ID } } },
      (url, init) => {
        const body = JSON.parse(init.body) as Record<string, unknown>
        if (url.endsWith('/reads') && body.op === 'get') {
          return {
            doc: { id: 'a1', path: 'items/a1', data: doc, version: 1, updated: calls.length },
          }
        }
        if (url.endsWith('/reads') && body.op === 'query') {
          return {
            docs: [
              { id: 'a1', path: 'items/a1', data: doc, version: 1, updated: calls.length },
              {
                id: 'a2',
                path: 'items/a2',
                data: { name: 'B', active: false },
                version: 1,
                updated: 1,
              },
            ],
            partial: true,
          }
        }
        return {}
      },
    )
    const claude = win.claude as {
      use: (name: string) => Promise<{
        source: (alias: string) => {
          doc: (path: string) => {
            get: () => Promise<Record<string, unknown>>
            onSnapshot: (
              next: (s: Record<string, unknown>) => void,
              error?: (e: unknown) => void,
            ) => () => void
          }
          collection: (path: string) => {
            where: (
              f: string,
              op: string,
              v: unknown,
            ) => {
              orderBy: (
                f: string,
                d: string,
              ) => { limit: (n: number) => { get: () => Promise<Record<string, unknown>> } }
            }
          }
        }
      } | null>
    }
    const reads = await claude.use('reads')
    expect(reads).not.toBeNull()
    expect(() => reads!.source('nope')).toThrow(TypeError)
    const inv = reads!.source('inventory')
    const snap = await inv.doc('items/a1').get()
    expect(snap.exists).toBe(true)
    expect(snap.id).toBe('a1')
    expect((snap.data as () => unknown)()).toEqual({ name: 'A', active: true })
    const qs = await inv
      .collection('items')
      .where('active', '==', true)
      .orderBy('name', 'desc')
      .limit(5)
      .get()
    expect(qs.size).toBe(2)
    expect(calls.at(-1)!.body).toMatchObject({
      t: 'tok',
      alias: 'inventory',
      op: 'query',
      collection: 'items',
      where: [{ field: 'active', op: '==', value: true }],
      orderBy: 'name',
      desc: true,
      limit: 5,
    })

    const seen: Array<Record<string, unknown>> = []
    const off = inv.doc('items/a1').onSnapshot((s) => seen.push(s))
    await flush()
    expect(seen.length).toBe(1)
    const es = sources.at(-1)!
    expect(es.url).toBe(
      `/a/${SELF_ID}/_api/reads/events?t=tok&alias=${encodeURIComponent('inventory')}`,
    )
    const before = seen.length
    doc = { name: 'A2', active: true }
    es.onmessage?.({ data: JSON.stringify({ alias: 'inventory', paths: ['items/a1'] }) })
    await flush()
    expect(seen.length).toBe(before + 1)
    off()
    expect(es.closed).toBe(true)

    const { win: plain } = runRuntime({})
    const none = await (plain.claude as { use: (n: string) => Promise<unknown> }).use('reads')
    expect(none).toBeNull()
  })

  it('serves read-only get/query over HTTP, rejects mutations and unknown aliases', async () => {
    const target = await publishArtifact({
      html: '<!doctype html><title>Target</title><p>t</p>',
      capabilities: { db: {} },
    })
    await artifactData(target.meta.id, 'set', {
      path: 'items/a1',
      data: { name: 'A', active: true },
    })
    await artifactData(target.meta.id, 'set', {
      path: 'items/a2',
      data: { name: 'B', active: false },
    })
    const reader = await publishArtifact({
      html: '<!doctype html><title>Reader</title><p>r</p>',
      capabilities: { reads: { sources: { inventory: target.meta.id } } },
    })
    const aliased = await publishArtifact({
      html: '<!doctype html><title>Aliased</title><p>a</p>',
      capabilities: { reads: { aliases: [target.meta.id] } },
    })
    const plainTarget = await publishArtifact({
      html: '<!doctype html><title>No DB</title><p>n</p>',
    })
    const noDbReader = await publishArtifact({
      html: '<!doctype html><title>No DB Reader</title><p>n</p>',
      capabilities: { reads: { sources: { plain: plainTarget.meta.id } } },
    })
    const missingReader = await publishArtifact({
      html: '<!doctype html><title>Missing</title><p>m</p>',
      capabilities: { reads: { sources: { gone: 'c'.repeat(26) } } },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    expect(app.printRoutes()).toContain('reads/events')

    const tokenOf = async (id: string): Promise<string> => {
      const nav = await app.inject({ method: 'GET', url: `/a/${id}/` })
      const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav.body)
      if (!m) throw new Error('runtime config not found')
      return (JSON.parse(m[1]!) as { token: string }).token
    }
    const token = await tokenOf(reader.meta.id)
    const post = (id: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/reads`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>

    const got = await post(reader.meta.id, {
      t: token,
      alias: 'inventory',
      op: 'get',
      path: 'items/a1',
    })
    expect(got.statusCode).toBe(200)
    expect(json(got).doc).toMatchObject({
      id: 'a1',
      path: 'items/a1',
      data: { name: 'A', active: true },
      version: 1,
    })
    const missing = json(
      await post(reader.meta.id, { t: token, alias: 'inventory', op: 'get', path: 'items/none' }),
    )
    expect(missing).toEqual({ doc: null })
    const query = await post(reader.meta.id, {
      t: token,
      alias: 'inventory',
      op: 'query',
      collection: 'items',
      where: [{ field: 'active', op: '==', value: true }],
      orderBy: 'name',
      desc: false,
      limit: 1,
    })
    expect(query.statusCode).toBe(200)
    const qdocs = json(query).docs as Array<Record<string, unknown>>
    expect(qdocs.map((d) => d.id)).toEqual(['a1'])
    expect(qdocs[0]).toMatchObject({ path: 'items/a1', data: { name: 'A', active: true } })
    expect(json(query).partial).toBe(true)

    const mutate = await post(reader.meta.id, {
      t: token,
      alias: 'inventory',
      op: 'set',
      path: 'items/a1',
      data: { name: 'hacked' },
    })
    expect(mutate.statusCode).toBe(400)
    expect(json(mutate)).toMatchObject({ error: { code: 'invalid_argument' } })
    const unknown = await post(reader.meta.id, {
      t: token,
      alias: 'other',
      op: 'get',
      path: 'items/a1',
    })
    expect(unknown.statusCode).toBe(403)
    expect(json(unknown)).toMatchObject({ error: { code: 'not_granted' } })
    expect(
      (await post(reader.meta.id, { t: 'wrong', alias: 'inventory', op: 'get', path: 'items/a1' }))
        .statusCode,
    ).toBe(403)
    expect(
      (
        await post(target.meta.id, {
          t: await tokenOf(target.meta.id),
          alias: 'inventory',
          op: 'get',
          path: 'items/a1',
        })
      ).statusCode,
    ).toBe(403)

    const aliasId = aliased.meta.id
    const aliasToken = await tokenOf(aliasId)
    const viaAlias = await post(aliasId, {
      t: aliasToken,
      alias: target.meta.id,
      op: 'get',
      path: 'items/a1',
    })
    expect(viaAlias.statusCode).toBe(200)
    expect(json(viaAlias).doc).toMatchObject({ data: { name: 'A', active: true } })

    const noDbToken = await tokenOf(noDbReader.meta.id)
    const noDb = await post(noDbReader.meta.id, {
      t: noDbToken,
      alias: 'plain',
      op: 'get',
      path: 'items/a1',
    })
    expect(noDb.statusCode).toBe(403)
    expect(json(noDb)).toMatchObject({ error: { code: 'not_granted' } })
    const missingToken = await tokenOf(missingReader.meta.id)
    const gone = await post(missingReader.meta.id, {
      t: missingToken,
      alias: 'gone',
      op: 'get',
      path: 'items/a1',
    })
    expect(gone.statusCode).toBe(404)
    expect(json(gone)).toMatchObject({ error: { code: 'unavailable' } })

    const sseDenied = await app.inject({
      method: 'GET',
      url: `/a/${reader.meta.id}/_api/reads/events?t=${token}&alias=nope`,
    })
    expect(sseDenied.statusCode).toBe(403)
    expect(json(sseDenied)).toMatchObject({ error: { code: 'not_granted' } })
    const sseMissing = await app.inject({
      method: 'GET',
      url: `/a/${missingReader.meta.id}/_api/reads/events?t=${missingToken}&alias=gone`,
    })
    expect(sseMissing.statusCode).toBe(404)
    expect(json(sseMissing)).toMatchObject({ error: { code: 'unavailable' } })
    await app.close()
  })
})
