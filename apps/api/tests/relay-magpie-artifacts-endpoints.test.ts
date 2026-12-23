import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'

const SELF_ID = 'a'.repeat(26)

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-endpoints-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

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
    fetch: async (url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as Record<string, unknown>
      calls.push({ url, body })
      const payload = fetchImpl ? fetchImpl(url, init) : {}
      return { status: 200, json: async () => payload, text: async () => JSON.stringify(payload) }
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
  return { win, calls }
}

const HANDLER = `export default async function (req, ctx) {
  if (req.method === 'GET' && req.path.startsWith('/items/')) {
    const doc = await ctx.db.get('items/' + req.params.id);
    if (!doc) return { status: 404, body: { error: 'missing' } };
    return { status: 200, headers: { 'X-Kind': 'item', 'Set-Cookie': 'sid=bad' }, body: { doc, query: req.query || null, viewer: req.viewer } };
  }
  if (req.method === 'POST' && req.path === '/items') {
    const id = req.body.id;
    await ctx.db.set('items/' + id, { name: req.body.name });
    const rows = await ctx.db.query('items', { where: [{ field: 'name', op: '==', value: req.body.name }] });
    return { status: 201, headers: { 'X-Count': String(rows.length) }, body: { id, rows } };
  }
  return { status: 404, body: { error: 'no handler' } };
}`

describe('Magpie Artifacts endpoints capability', () => {
  it('validates endpoints declarations and exposes openapi/fetch in the runtime', async () => {
    const ok = await publishArtifact({
      html: '<!doctype html><title>Endpoints</title><p>x</p>',
      capabilities: {
        endpoints: {
          openapi: '3.1.0',
          info: { title: 'Demo', version: '1.0.0' },
          paths: { '/items/{id}': { get: { summary: 'read item' } } },
        },
      },
    })
    expect(ok.version.capabilities?.endpoints).toMatchObject({
      openapi: '3.1.0',
      info: { title: 'Demo', version: '1.0.0' },
      paths: { '/items/{id}': { get: { summary: 'read item' } } },
    })
    for (const bad of [
      { endpoints: { paths: [] } },
      { endpoints: { paths: { items: { get: {} } } } },
      { endpoints: { paths: { '/ok': [] } } },
      { endpoints: { entry: '' } },
      { endpoints: { entry: '../escape.js' } },
      { endpoints: { entry: '_api/db.js' } },
      { endpoints: { info: [] } },
    ]) {
      await expect(
        publishArtifact({ html: '<!doctype html><title>Bad</title>', capabilities: bad }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }

    const caps = {
      endpoints: {
        openapi: '3.1.0',
        info: { title: 'Demo', version: '1.0.0' },
        paths: { '/items/{id}': { get: {} } },
      },
    }
    const { win, calls } = runRuntime(caps, () => ({
      status: 201,
      headers: { 'X-Ok': '1', 'Set-Cookie': 'sid=bad' },
      body: { ok: true },
    }))
    const claude = win.claude as { use: (n: string) => Promise<Record<string, unknown> | null> }
    const ep = (await claude.use('endpoints')) as {
      openapi: () => Promise<Record<string, unknown>>
      fetch: (path: string, init?: Record<string, unknown>) => Promise<Response>
    }
    const spec = await ep.openapi()
    expect(Object.isFrozen(spec)).toBe(true)
    expect(spec).toMatchObject({ openapi: '3.1.0', paths: { '/items/{id}': { get: {} } } })

    const res = await ep.fetch('/items/a1', { query: { q: 'x' }, method: 'get' })
    expect(res.status).toBe(201)
    expect(res.headers.get('x-ok')).toBe('1')
    expect(res.headers.get('set-cookie')).toBeNull()
    expect(await res.json()).toEqual({ ok: true })
    expect(calls.at(-1)).toMatchObject({
      url: `/a/${SELF_ID}/_api/endpoints`,
      body: {
        t: 'tok',
        method: 'GET',
        path: '/items/a1',
        query: { q: 'x' },
      },
    })

    await expect(ep.fetch('items/a1')).rejects.toMatchObject({ code: 'invalid_request' })
    await expect(ep.fetch('/other')).rejects.toMatchObject({ code: 'invalid_request' })
    await expect(ep.fetch('/items/a1', { method: 'GET', body: { a: 1 } })).rejects.toMatchObject({
      code: 'invalid_request',
    })
    await expect(ep.fetch('/items/a1', { query: { q: 1 } })).rejects.toMatchObject({
      code: 'invalid_request',
    })

    const { win: plain } = runRuntime({})
    const none = await (plain.claude as { use: (n: string) => Promise<unknown> }).use('endpoints')
    expect(none).toBeNull()
  })

  it('runs endpoint handlers over HTTP with db access and exposes the MCP tool', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>API</title><p>api</p>',
      capabilities: {
        db: {},
        endpoints: {
          info: { title: 'API', version: '1' },
          paths: {
            '/items/{id}': { get: {} },
            '/items': { post: {} },
          },
        },
      },
      files: { '_endpoints.js': { text: HANDLER } },
    })
    await artifactData(art.meta.id, 'set', { path: 'items/a1', data: { name: 'A' } })
    const plain = await publishArtifact({
      html: '<!doctype html><title>Plain</title><p>plain</p>',
    })
    const broken = await publishArtifact({
      html: '<!doctype html><title>Broken</title><p>broken</p>',
      capabilities: { endpoints: { paths: { '/boom': { get: {} } } } },
      files: { '_endpoints.js': { text: 'export default function(){ throw new Error("kaput") }' } },
    })
    const custom = await publishArtifact({
      html: '<!doctype html><title>Custom</title><p>custom</p>',
      capabilities: {
        endpoints: { entry: 'handlers/ping.js', paths: { '/ping': { get: {} } } },
      },
      files: {
        'handlers/ping.js': {
          text: 'module.exports = (req) => ({ status: 200, body: { pong: req.path, params: req.params } })',
        },
      },
    })

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const tokenOf = async (id: string): Promise<string> => {
      const nav = await app.inject({ method: 'GET', url: `/a/${id}/` })
      const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav.body)
      if (!m) throw new Error('runtime config not found')
      return (JSON.parse(m[1]!) as { token: string }).token
    }
    const post = (id: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/endpoints`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>

    const id = art.meta.id
    const token = await tokenOf(id)
    const got = await post(id, {
      t: token,
      method: 'GET',
      path: '/items/a1',
      query: { q: 'x' },
    })
    expect(got.statusCode).toBe(200)
    expect(json(got)).toEqual({
      status: 200,
      headers: { 'X-Kind': 'item' },
      body: {
        doc: { id: 'a1', name: 'A' },
        query: { q: 'x' },
        viewer: { id: 'owner', level: 'owner', isOwner: true },
      },
    })

    const missing = await post(id, { t: token, path: '/items/zz' })
    expect(missing.statusCode).toBe(200)
    expect(json(missing)).toEqual({ status: 404, body: { error: 'missing' } })

    const created = await post(id, {
      t: token,
      method: 'POST',
      path: '/items',
      body: { id: 'b2', name: 'B' },
    })
    expect(created.statusCode).toBe(200)
    expect(json(created)).toMatchObject({
      status: 201,
      headers: { 'X-Count': '1' },
      body: { id: 'b2', rows: [{ id: 'b2', name: 'B' }] },
    })

    const undeclared = await post(id, { t: token, method: 'DELETE', path: '/items/a1' })
    expect(undeclared.statusCode).toBe(400)
    expect(json(undeclared)).toMatchObject({ error: { code: 'invalid_request' } })
    const getBody = await post(id, { t: token, method: 'GET', path: '/items', body: { x: 1 } })
    expect(getBody.statusCode).toBe(400)
    expect(json(getBody)).toMatchObject({ error: { code: 'invalid_request' } })
    const badPath = await post(id, { t: token, path: '/items/a 1' })
    expect(badPath.statusCode).toBe(400)
    expect(json(badPath)).toMatchObject({ error: { code: 'invalid_request' } })

    const wrongTok = await post(id, { t: 'wrong', path: '/items/a1' })
    expect(wrongTok.statusCode).toBe(403)
    expect(json(wrongTok)).toMatchObject({ error: { code: 'not_granted' } })
    const noCap = await post(plain.meta.id, {
      t: await tokenOf(plain.meta.id),
      path: '/anything',
    })
    expect(noCap.statusCode).toBe(403)
    expect(json(noCap)).toMatchObject({ error: { code: 'not_granted' } })

    const boom = await post(broken.meta.id, {
      t: await tokenOf(broken.meta.id),
      path: '/boom',
    })
    expect(boom.statusCode).toBe(502)
    expect(json(boom)).toMatchObject({ error: { code: 'tool_error' } })
    expect(String((json(boom).error as { message: string }).message)).toContain('kaput')

    const ping = await post(custom.meta.id, {
      t: await tokenOf(custom.meta.id),
      path: '/ping',
    })
    expect(ping.statusCode).toBe(200)
    expect(json(ping)).toMatchObject({ status: 200, body: { pong: '/ping', params: {} } })

    // MCP tool: get_endpoints / call_endpoint / run_script
    const listed = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'get_endpoints' },
      {},
    )
    expect(listed.isError).not.toBe(true)
    expect(listed.structuredContent).toMatchObject({
      id,
      version: 1,
      paths: { '/items/{id}': { get: {} } },
    })
    const called = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'call_endpoint', method: 'GET', path: '/items/a1' },
      {},
    )
    expect(called.isError).not.toBe(true)
    expect(called.structuredContent).toMatchObject({
      status: 200,
      body: { doc: { id: 'a1', name: 'A' } },
    })
    const scripted = await callArtifactsMcpTool(
      'artifact_endpoints',
      {
        id,
        action: 'run_script',
        code: "console.log('hi'); const d = await db.get('items/a1'); return { name: d.name };",
      },
      {},
    )
    expect(scripted.isError).not.toBe(true)
    expect(scripted.structuredContent).toMatchObject({
      result: { name: 'A' },
      logs: 'hi\n',
    })
    const failed = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'run_script', code: 'throw new Error("nope")' },
      {},
    )
    expect(failed.isError).toBe(true)
    expect(failed.structuredContent).toMatchObject({ error: 'nope' })

    await app.close()
  })
})
