import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-search-'))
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

function runtimeCtx(
  caps: Record<string, unknown>,
  fetchImpl: (url: string, init: { body: string }) => Promise<unknown>,
): { win: Record<string, unknown>; calls: Array<{ url: string; body: Record<string, unknown> }> } {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/abc',
      token: 'tok',
      caps,
      version: 1,
      pinned: true,
      home: '/a/abc/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, {
    window: win,
    fetch: async (url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as Record<string, unknown>
      calls.push({ url, body })
      return fetchImpl(url, init)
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
  })
  return { win, calls }
}

describe('artifact capability declaration for search', () => {
  it('validates artifact/self publish, search and kind fields', async () => {
    const ok = await publishArtifact({
      html: '<!doctype html><p>ok</p>',
      capabilities: { artifact: { publish: false, search: true, kind: 'live_doc' } },
    })
    expect(ok.meta.id).toBeTruthy()
    const okSelf = await publishArtifact({
      html: '<!doctype html><p>ok</p>',
      capabilities: { self: { search: true } },
    })
    expect(okSelf.meta.id).toBeTruthy()
    await expect(
      publishArtifact({
        html: '<!doctype html><p>bad</p>',
        capabilities: { artifact: { publish: 'no' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    await expect(
      publishArtifact({
        html: '<!doctype html><p>bad</p>',
        capabilities: { self: { search: 1 } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    await expect(
      publishArtifact({
        html: '<!doctype html><p>bad</p>',
        capabilities: { artifact: { kind: 'k'.repeat(65) } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    await expect(
      publishArtifact({
        html: '<!doctype html><p>bad</p>',
        capabilities: { artifact: { kind: 'bad\nname' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
  })
})

describe('artifact runtime search api', () => {
  it('searches titles, descriptions and ids, paginates 20 at a time and enforces declaration', async () => {
    const searcher = await publishArtifact({
      html: '<!doctype html><title>Searcher</title>',
      capabilities: { artifact: { search: true } },
    })
    const searcherSelf = await publishArtifact({
      html: '<!doctype html><title>Self searcher</title>',
      capabilities: { self: { search: true } },
    })
    const noSearch = await publishArtifact({
      html: '<!doctype html><title>No search</title>',
      capabilities: { artifact: {} },
    })
    const desc = await publishArtifact({
      html: '<!doctype html><title>Runbook</title>',
      description: 'unique-deployment-handbook',
    })
    await publishArtifact({
      html: '<!doctype html><title>Unrelated</title>',
      description: 'nothing here',
    })
    const plans: string[] = []
    for (let i = 0; i < 23; i += 1) {
      const p = await publishArtifact({
        html: `<!doctype html><title>Plan report ${i}</title>`,
        title: `Plan report ${i}`,
      })
      plans.push(p.meta.id)
    }
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const token = await artifactPageToken(searcher.meta.id)
    const post = (call: string, body: unknown, suffix = `/a/${searcher.meta.id}/_api/${call}`) =>
      app.inject({
        method: 'POST',
        url: suffix,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })

    const first = await post('search', { t: token, query: 'plan' })
    expect(first.statusCode).toBe(200)
    expect(first.headers['access-control-allow-origin']).toBe('*')
    expect(first.headers['cache-control']).toBe('no-store')
    const firstBody = json(first) as {
      entries: Array<{ id: string; title: string; type: string | null }>
      cursor?: string
    }
    expect(firstBody.entries).toHaveLength(20)
    expect(firstBody.cursor).toBe('20')
    expect(
      firstBody.entries.every((e) => e.type === null && e.title.startsWith('Plan report')),
    ).toBe(true)
    const second = await post('search', { t: token, query: 'plan', cursor: '20' })
    const secondBody = json(second) as { entries: Array<{ id: string }>; cursor?: string }
    expect(secondBody.entries).toHaveLength(3)
    expect(secondBody.cursor).toBeUndefined()
    expect(new Set([...firstBody.entries, ...secondBody.entries].map((e) => e.id))).toEqual(
      new Set(plans),
    )

    const badCursor = await post('search', { t: token, query: 'plan', cursor: 'not-a-number' })
    expect((json(badCursor) as { entries: unknown[] }).entries).toHaveLength(20)
    const beyond = await post('search', { t: token, query: 'plan', cursor: '999' })
    expect(json(beyond)).toEqual({ entries: [] })
    const signed = await post('search', { t: token, query: 'plan', cursor: '+20' })
    expect((json(signed) as { entries: unknown[] }).entries).toHaveLength(3)

    const byDesc = await post('search', { t: token, query: '  HANDBOOK ' })
    expect(json(byDesc)).toEqual({
      entries: [{ id: desc.meta.id, title: 'Runbook', type: null }],
    })
    const byId = await post('search', { t: token, query: desc.meta.id })
    expect((json(byId) as { entries: Array<{ id: string }> }).entries.map((e) => e.id)).toContain(
      desc.meta.id,
    )
    const typeIgnored = await post('search', { t: token, query: 'plan', type: 'slides' })
    expect((json(typeIgnored) as { entries: unknown[] }).entries).toHaveLength(20)
    expect(
      (
        json(await post('search', { t: token, query: 'no-such-thing-zz' })) as {
          entries: unknown[]
        }
      ).entries,
    ).toHaveLength(0)
    expect(json(await post('search', { t: token, query: 'a'.repeat(101) }))).toEqual({
      entries: [],
    })
    expect(json(await post('search', { t: token, query: '好'.repeat(34) }))).toEqual({
      entries: [],
    })
    expect(json(await post('search', { t: token, query: '好'.repeat(33) })).entries).toBeTruthy()

    const selfToken = await artifactPageToken(searcherSelf.meta.id)
    const selfRes = await post(
      'search',
      { t: selfToken, query: 'Runbook' },
      `/a/${searcherSelf.meta.id}/_api/search`,
    )
    expect(selfRes.statusCode).toBe(200)
    expect((json(selfRes) as { entries: unknown[] }).entries).toHaveLength(1)

    const denied = await post(
      'search',
      { t: await artifactPageToken(noSearch.meta.id), query: 'plan' },
      `/a/${noSearch.meta.id}/_api/search`,
    )
    expect(denied.statusCode).toBe(403)
    expect(json(denied)).toMatchObject({
      error: {
        code: 'not_granted',
        message: "this version of the page doesn't declare {artifact: {search: true}}",
      },
    })
    const badToken = await post('search', { t: '0'.repeat(64), query: 'plan' })
    expect(badToken.statusCode).toBe(403)
    await app.close()
  })
})

describe('artifact runtime shim artifact.search', () => {
  it('only exists when search: true is declared and mirrors upstream error fallbacks', async () => {
    const bare = runtimeCtx({ artifact: { publish: false } }, async () => ({
      ok: true,
      status: 200,
      text: async () => '{}',
    }))
    const bareArt = (await (
      bare.win.claude as { use: (n: string) => Promise<Record<string, unknown>> }
    ).use('artifact')) as Record<string, unknown>
    expect(bareArt.search).toBeUndefined()

    let response: unknown = {
      entries: [
        { id: 'id1', title: 'One', type: 'docs' },
        { id: 'id2', type: 5 },
        { id: '', title: 'skip' },
        null,
      ],
      cursor: '20',
    }
    let fail = false
    const { win, calls } = runtimeCtx({ artifact: { search: true, publish: false } }, async () => {
      if (fail) throw new Error('gone')
      return { ok: true, status: 200, text: async () => JSON.stringify(response) }
    })
    const claude = win.claude as { use: (n: string) => Promise<Record<string, unknown>> }
    const art = (await claude.use('artifact')) as {
      search: (
        q: unknown,
        o?: unknown,
      ) => Promise<{
        entries: Array<{ id: string; title: string; type: string | null }>
        cursor?: string
      }>
    }
    const ok = await art.search('plan', { type: 'docs', cursor: 'c1' })
    expect(ok).toEqual({
      entries: [
        { id: 'id1', title: 'One', type: 'docs' },
        { id: 'id2', title: '', type: null },
      ],
      cursor: '20',
    })
    expect(Object.isFrozen(ok)).toBe(true)
    expect(Object.isFrozen(ok.entries)).toBe(true)
    expect(Object.isFrozen(ok.entries[0])).toBe(true)
    expect(calls.at(-1)).toEqual({
      url: '/a/abc/_api/search',
      body: { t: 'tok', query: 'plan', type: 'docs', cursor: 'c1' },
    })
    response = { entries: [{ id: 'id1', title: 'One' }] }
    expect(Object.keys(await art.search('x', { type: '', cursor: '' }))).toEqual(['entries'])
    expect(Object.isFrozen(await art.search('x'))).toBe(true)
    expect((await art.search('x'.repeat(101))).entries).toEqual([])
    expect((await art.search(5)).entries).toEqual([])
    expect((await art.search('x', { type: 2 })).entries).toEqual([])
    expect((await art.search('x', { cursor: 2 })).entries).toEqual([])
    const n = calls.length
    expect((await art.search('x', { cursor: '' })).cursor).toBeUndefined()
    expect(calls.length).toBeGreaterThanOrEqual(n)

    fail = true
    expect(await art.search('x', { cursor: '20' })).toEqual({ entries: [], cursor: '20' })
    expect(await art.search('x')).toEqual({ entries: [] })
    fail = false
    response = {}
    expect(await art.search('x')).toEqual({ entries: [] })
  })
})
