// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  artifactData,
  deleteArtifact,
  publishArtifact,
} from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  ENDPOINT_SCHEDULE_LAST_FILE,
  ENDPOINT_SCHEDULE_LOG_FILE,
  ENDPOINT_SCHEDULE_MAX_LOGS,
  listEndpointScheduleLogs,
  markEndpointScheduleRun,
  readEndpointScheduleLast,
  runDueEndpointSchedules,
} from '../src/services/relay-magpie-artifacts-endpoints.js'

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
    ReadableStream,
    FormData,
    URL,
    URLSearchParams,
    atob,
    btoa,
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

  it('supports headers, binary and multipart requests plus binary, text, JSON and streamed responses', async () => {
    const BINARY_HANDLER = `export default async function (req, ctx) {
  if (req.path === '/bin') return { status: 201, headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array([1, 2, 3, 255]) };
  if (req.path === '/sse') return new Response('data: one\\n\\ndata: two\\n\\n', { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  if (req.path === '/text') return new Response('hello plain', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  if (req.path === '/json') return new Response(JSON.stringify({ ok: 1 }), { status: 202, headers: { 'Content-Type': 'application/json' } });
  if (req.method === 'POST' && req.path === '/echo') {
    let raw = null;
    if (typeof req.bodyBase64 === 'string') {
      const bytes = await req.bytes();
      raw = { len: bytes.length, first: bytes[0] === undefined ? null : bytes[0], b64: req.bodyBase64, abLen: (await req.arrayBuffer()).byteLength };
    }
    let form = null;
    if (req.formFields || req.formFiles) {
      const fd = await req.formData();
      const all = Array.from(fd.entries());
      const file = fd.get('file');
      form = {
        name: fd.get('name'),
        has: fd.has('file'),
        filesLen: all.filter((e) => typeof e[1] !== 'string').length,
        fieldNames: all.filter((e) => typeof e[1] === 'string').map((e) => e[0]),
        file: file && typeof file === 'object' ? { name: file.name, type: file.type, size: file.size, text: await file.text() } : null,
      };
    }
    return { status: 200, headers: { 'X-Echo': '1' }, body: { headers: req.headers || null, json: req.body === undefined ? null : req.body, raw, form } };
  }
  return { status: 404, body: { error: 'nope' } };
}`
    const paths = {
      '/bin': { get: {} },
      '/sse': { get: {} },
      '/text': { get: {} },
      '/json': { get: {} },
      '/echo': { post: {} },
    }
    const art = await publishArtifact({
      html: '<!doctype html><title>Binary</title><p>b</p>',
      capabilities: { endpoints: { info: { title: 'B', version: '1' }, paths } },
      files: { '_endpoints.js': { text: BINARY_HANDLER } },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const nav = await app.inject({ method: 'GET', url: `/a/${art.meta.id}/` })
    const token = (
      JSON.parse(/window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav.body)![1]!) as {
        token: string
      }
    ).token
    const post = (body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${art.meta.id}/_api/endpoints`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, ...(body as Record<string, unknown>) }),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>

    const bin = json(await post({ method: 'GET', path: '/bin' })) as {
      status: number
      isBase64: boolean
      bodyBase64: string
      body: unknown
    }
    expect(bin).toMatchObject({
      status: 201,
      isBase64: true,
      bodyBase64: Buffer.from([1, 2, 3, 255]).toString('base64'),
      body: null,
    })
    const sse = json(await post({ method: 'GET', path: '/sse' })) as {
      status: number
      chunks: string[]
      body: unknown
    }
    expect(sse).toMatchObject({ status: 200, chunks: ['data: one\n\ndata: two\n\n'], body: null })
    expect(json(await post({ method: 'GET', path: '/text' }))).toMatchObject({
      status: 200,
      body: 'hello plain',
    })
    expect(json(await post({ method: 'GET', path: '/json' }))).toMatchObject({
      status: 202,
      body: { ok: 1 },
    })

    const echo = json(
      await post({
        method: 'POST',
        path: '/echo',
        headers: { 'X-Trace': 'Abc' },
        body: { n: 2 },
      }),
    ) as { body: { headers: Record<string, string>; json: unknown } }
    expect(echo.body).toMatchObject({ headers: { 'x-trace': 'Abc' }, json: { n: 2 } })
    const echoBin = json(
      await post({
        method: 'POST',
        path: '/echo',
        bodyBase64: Buffer.from([9, 8]).toString('base64'),
      }),
    ) as { body: { raw: Record<string, unknown> } }
    expect(echoBin.body.raw).toMatchObject({ len: 2, first: 9, abLen: 2 })
    const echoForm = json(
      await post({
        method: 'POST',
        path: '/echo',
        formFields: { name: 'demo' },
        formFiles: [
          {
            name: 'file',
            filename: 'a.txt',
            contentType: 'text/plain',
            dataBase64: Buffer.from('abc').toString('base64'),
          },
        ],
      }),
    ) as { body: { form: Record<string, unknown> } }
    expect(echoForm.body.form).toMatchObject({
      name: 'demo',
      has: true,
      filesLen: 1,
      fieldNames: ['name'],
      file: { name: 'a.txt', type: 'text/plain', size: 3, text: 'abc' },
    })

    expect(
      (
        await post({
          method: 'GET',
          path: '/bin',
          bodyBase64: 'AQ==',
        })
      ).statusCode,
    ).toBe(400)
    expect(
      (
        await post({
          method: 'POST',
          path: '/echo',
          body: { a: 1 },
          bodyBase64: 'AQ==',
        })
      ).statusCode,
    ).toBe(400)
    expect(
      (
        await post({
          method: 'POST',
          path: '/echo',
          headers: { 'bad header': 'x' },
        })
      ).statusCode,
    ).toBe(400)
    expect(
      (
        await post({
          method: 'POST',
          path: '/echo',
          formFiles: [
            {
              name: 'file',
              dataBase64: Buffer.alloc(512 * 1024 + 1).toString('base64'),
            },
          ],
        })
      ).statusCode,
    ).toBe(400)

    const runtime = runRuntime({ endpoints: { paths } }, (_url, init) => {
      const body = JSON.parse(init.body) as { path: string }
      if (body.path === '/bin') {
        return {
          status: 201,
          headers: { 'Content-Type': 'application/octet-stream' },
          body: null,
          bodyBase64: 'AQID/w==',
          isBase64: true,
        }
      }
      if (body.path === '/sse') {
        return {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
          body: null,
          chunks: ['data: one\n\n', 'data: two\n\n'],
        }
      }
      if (body.path === '/text') {
        return { status: 200, headers: { 'Content-Type': 'text/plain' }, body: 'hello plain' }
      }
      if (body.path === '/json') {
        return { status: 202, headers: { 'Content-Type': 'application/json' }, body: { ok: 1 } }
      }
      return { status: 200, body: {} }
    })
    const ep = (await (
      runtime.win.claude as { use: (n: string) => Promise<Record<string, unknown>> }
    ).use('endpoints')) as {
      fetch: (path: string, init?: Record<string, unknown>) => Promise<Response>
    }
    const binRes = await ep.fetch('/bin')
    expect(binRes.status).toBe(201)
    expect(binRes.headers.get('content-type')).toBe('application/octet-stream')
    expect([...new Uint8Array(await binRes.arrayBuffer())]).toEqual([1, 2, 3, 255])
    const sseRes = await ep.fetch('/sse')
    expect(sseRes.headers.get('content-type')).toBe('text/event-stream')
    expect(await sseRes.text()).toBe('data: one\n\ndata: two\n\n')
    const textRes = await ep.fetch('/text')
    expect(await textRes.text()).toBe('hello plain')
    const jsonRes = await ep.fetch('/json')
    expect(jsonRes.status).toBe(202)
    expect(await jsonRes.json()).toEqual({ ok: 1 })

    await ep.fetch('/echo', {
      method: 'POST',
      headers: { 'X-Token': 'Abc', 'Bad Header': 'skip' },
      body: new Uint8Array([9, 8]),
    })
    expect(runtime.calls.at(-1)?.body).toMatchObject({
      method: 'POST',
      path: '/echo',
      headers: { 'x-token': 'Abc' },
      bodyBase64: 'CQg=',
    })
    const fd = new FormData()
    fd.append('name', 'demo')
    fd.append('file', new Blob(['abc'], { type: 'text/plain' }), 'a.txt')
    await ep.fetch('/echo', { method: 'POST', body: fd })
    expect(runtime.calls.at(-1)?.body).toMatchObject({
      method: 'POST',
      path: '/echo',
      formFields: { name: 'demo' },
      formFiles: [
        {
          name: 'file',
          filename: 'a.txt',
          contentType: 'text/plain',
          dataBase64: 'YWJj',
        },
      ],
    })
    const big = new Uint8Array(524289)
    await expect(ep.fetch('/echo', { method: 'POST', body: big })).rejects.toMatchObject({
      code: 'invalid_request',
    })
    const bigFd = new FormData()
    bigFd.append('file', new Blob([big]), 'big.bin')
    await expect(ep.fetch('/echo', { method: 'POST', body: bigFd })).rejects.toMatchObject({
      code: 'invalid_request',
    })

    const called = await callArtifactsMcpTool(
      'artifact_endpoints',
      {
        id: art.meta.id,
        action: 'call_endpoint',
        method: 'POST',
        path: '/echo',
        headers: { 'X-Mcp': 'yes' },
        body_base64: 'CQg=',
      },
      {},
    )
    expect(called.isError).not.toBe(true)
    expect(called.structuredContent).toMatchObject({
      status: 200,
      body: { headers: { 'x-mcp': 'yes' }, raw: { len: 2, first: 9, abLen: 2 } },
    })
    await app.close()
  })

  it('validates declarative endpoint schedules and exposes list_schedules/run_schedule in MCP', async () => {
    await expect(
      publishArtifact({
        html: '<!doctype html><title>Bad sched</title>',
        capabilities: {
          endpoints: {
            paths: { '/tick': { get: {} } },
            schedules: [{ name: 'tick', path: '/tick', everySeconds: 0 }],
          },
        },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    await expect(
      publishArtifact({
        html: '<!doctype html><title>Dup sched</title>',
        capabilities: {
          endpoints: {
            paths: { '/tick': { get: {} } },
            schedules: [
              { name: 'tick', path: '/tick', everySeconds: 30 },
              { name: 'tick', path: '/tick', everySeconds: 60 },
            ],
          },
        },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })

    const art = await publishArtifact({
      html: '<!doctype html><title>Scheduled</title><p>s</p>',
      capabilities: {
        endpoints: {
          paths: { '/tick': { get: {} } },
          schedules: [{ name: 'tick', method: 'get', path: '/tick', everySeconds: 60 }],
        },
      },
      files: {
        '_endpoints.js': {
          text: 'export default (req) => ({ status: 200, body: { sched: req.headers["x-magpie-schedule"] || "" } })',
        },
      },
    })
    const id = art.meta.id
    const listed = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'get_endpoints' },
      {},
    )
    expect(listed.isError).not.toBe(true)
    expect(listed.structuredContent).toMatchObject({
      schedules: [{ name: 'tick', method: 'GET', path: '/tick', everySeconds: 60 }],
    })

    const before = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'list_schedules' },
      {},
    )
    expect(before.isError).not.toBe(true)
    expect(before.structuredContent).toMatchObject({
      schedules: [{ name: 'tick', method: 'GET', path: '/tick', everySeconds: 60 }],
      recentRuns: [],
    })

    const ran = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'run_schedule', schedule: 'tick' },
      {},
    )
    expect(ran.isError).not.toBe(true)
    expect(ran.structuredContent).toMatchObject({
      run: { schedule: 'tick', method: 'GET', path: '/tick', status: 200 },
      response: { status: 200, body: { sched: 'tick' } },
    })
    expect(typeof (ran.structuredContent as { run: { durationMs: unknown } }).run.durationMs).toBe(
      'number',
    )

    const after = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'list_schedules' },
      {},
    )
    const runs = (after.structuredContent as { recentRuns: Array<Record<string, unknown>> })
      .recentRuns
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({ schedule: 'tick', method: 'GET', path: '/tick', status: 200 })
    expect(typeof runs[0]!.ranAt).toBe('string')

    const missing = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'run_schedule', schedule: 'nope' },
      {},
    )
    expect(missing.isError).toBe(true)
    const unnamed = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'run_schedule' },
      {},
    )
    expect(unnamed.isError).toBe(true)
  })

  it('runs due declarative schedules once per interval across all local artifacts', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Due</title><p>d</p>',
      capabilities: {
        endpoints: {
          paths: { '/tick': { get: {} } },
          schedules: [{ name: 'tick', path: '/tick', everySeconds: 60 }],
        },
      },
      files: {
        '_endpoints.js': {
          text: 'export default (req) => ({ status: 200, body: { sched: req.headers["x-magpie-schedule"] } })',
        },
      },
    })
    await publishArtifact({
      html: '<!doctype html><title>No schedule</title><p>n</p>',
      capabilities: { endpoints: { paths: { '/ping': { get: {} } } } },
    })

    expect(await runDueEndpointSchedules(new Date())).toBe(1)
    const firstLogs = await listEndpointScheduleLogs(art.meta.id)
    expect(firstLogs).toHaveLength(1)
    expect(firstLogs[0]).toMatchObject({
      schedule: 'tick',
      method: 'GET',
      path: '/tick',
      status: 200,
    })

    expect(await runDueEndpointSchedules(new Date())).toBe(0)
    expect(await listEndpointScheduleLogs(art.meta.id)).toHaveLength(1)

    expect(await runDueEndpointSchedules(new Date(Date.now() + 61_000))).toBe(1)
    const laterLogs = await listEndpointScheduleLogs(art.meta.id)
    expect(laterLogs).toHaveLength(2)
    expect(laterLogs[1]).toMatchObject({ schedule: 'tick', status: 200 })
  })

  it('keeps last runs apart from the 50-entry log so a minutely schedule never re-runs the daily one', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Daily</title><p>d</p>',
      capabilities: {
        endpoints: {
          paths: { '/tick': { get: {} } },
          schedules: [
            { name: 'minutely', path: '/tick', everySeconds: 60 },
            { name: 'daily', path: '/tick', everySeconds: 86400 },
          ],
        },
      },
      files: {
        '_endpoints.js': {
          text: 'export default () => ({ status: 200, body: {} })',
        },
      },
    })
    const t0 = new Date('2026-12-25T00:00:00.000Z')
    expect(await runDueEndpointSchedules(t0)).toBe(2)
    const stored = await readEndpointScheduleLast(art.meta.id)
    expect([...stored.keys()].sort()).toEqual(['daily', 'minutely'])
    expect(stored.get('daily')).toBe(t0.getTime())

    // 写满 50 条 minutely 日志，把 daily 挤出日志；独立的上次运行文件仍记得 daily
    const folder = join(process.env.RELAY_MAGPIE_ARTIFACTS_DIR!, art.meta.id)
    const logs = Array.from({ length: ENDPOINT_SCHEDULE_MAX_LOGS }, (_, i) => ({
      schedule: 'minutely',
      method: 'GET',
      path: '/tick',
      status: 200,
      ranAt: new Date(t0.getTime() + (i + 1) * 60_000).toISOString(),
      durationMs: 1,
    }))
    writeFileSync(join(folder, ENDPOINT_SCHEDULE_LOG_FILE), JSON.stringify(logs))

    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 60 * 60_000))).toBe(1)
    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 25 * 60 * 60_000))).toBe(2)
    // 上次运行在未来（时钟曾不准）不压住计划：回拨后两个都跑
    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 60_000))).toBe(2)
    expect(existsSync(join(folder, ENDPOINT_SCHEDULE_LAST_FILE))).toBe(true)
  })

  it('waits instead of running every tick when last runs are unreadable, and recovers next interval', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Limited</title><p>l</p>',
      capabilities: {
        endpoints: {
          paths: { '/tick': { get: {} } },
          schedules: [
            { name: 'minutely', path: '/tick', everySeconds: 60 },
            { name: 'daily', path: '/tick', everySeconds: 86400 },
          ],
        },
      },
      files: {
        '_endpoints.js': {
          text: 'export default () => ({ status: 200, body: {} })',
        },
      },
    })
    const folder = join(process.env.RELAY_MAGPIE_ARTIFACTS_DIR!, art.meta.id)
    const t0 = new Date('2026-12-25T00:00:00.000Z')
    // 上次运行文件读不出来：等待，不每个 tick 重跑
    mkdirSync(join(folder, ENDPOINT_SCHEDULE_LAST_FILE))
    expect(await runDueEndpointSchedules(t0)).toBe(0)
    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 20_000))).toBe(0)
    rmSync(join(folder, ENDPOINT_SCHEDULE_LAST_FILE), { recursive: true, force: true })
    // 坏 JSON：本轮把已声明计划重置为现在并等待，下个间隔起只有 minutely 跑
    writeFileSync(join(folder, ENDPOINT_SCHEDULE_LAST_FILE), '{"daily":')
    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 60_000))).toBe(0)
    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 120_000))).toBe(1)
    expect(await runDueEndpointSchedules(new Date(t0.getTime() + 180_000))).toBe(1)
  })

  it('skips a schedule whose last-run record cannot be read or another artifact whose log is unreadable, and leaves deleted artifacts gone', async () => {
    const art = await publishArtifact({
      html: '<!doctype html><title>Broken log</title><p>b</p>',
      capabilities: {
        endpoints: {
          paths: { '/tick': { get: {} } },
          schedules: [{ name: 'tick', path: '/tick', everySeconds: 60 }],
        },
      },
      files: { '_endpoints.js': { text: 'export default () => ({ status: 200, body: {} })' } },
    })
    const folder = join(process.env.RELAY_MAGPIE_ARTIFACTS_DIR!, art.meta.id)
    // 没有上次运行文件时回落读日志；日志路径是目录（读失败）⇒ 等待不跑
    mkdirSync(join(folder, ENDPOINT_SCHEDULE_LOG_FILE))
    expect(await runDueEndpointSchedules(new Date('2026-12-25T00:00:00.000Z'))).toBe(0)

    // 运行结果晚到而制品已删除：不重建目录，写记录直接失败
    const doomed = await publishArtifact({
      html: '<!doctype html><title>Gone</title><p>g</p>',
      capabilities: {
        endpoints: {
          paths: { '/tick': { get: {} } },
          schedules: [{ name: 'tick', path: '/tick', everySeconds: 60 }],
        },
      },
      files: { '_endpoints.js': { text: 'export default () => ({ status: 200, body: {} })' } },
    })
    const doomedFolder = join(process.env.RELAY_MAGPIE_ARTIFACTS_DIR!, doomed.meta.id)
    await deleteArtifact(doomed.meta.id)
    await expect(
      markEndpointScheduleRun(doomed.meta.id, Date.now(), null, ['tick']),
    ).rejects.toBeTruthy()
    expect(existsSync(doomedFolder)).toBe(false)
  })

  it('validates JSON request bodies against OpenAPI requestBody schemas and components refs', async () => {
    const userSchema = {
      type: 'object',
      required: ['name', 'age'],
      additionalProperties: false,
      properties: {
        name: { type: 'string', minLength: 2 },
        age: { type: 'integer', minimum: 18 },
        role: { enum: ['admin', 'user'] },
        tags: { type: 'array', items: { type: 'string' }, maxItems: 2, uniqueItems: true },
        contact: {
          oneOf: [
            { type: 'string', minLength: 3 },
            {
              type: 'object',
              required: ['email'],
              properties: { email: { type: 'string' } },
              additionalProperties: false,
            },
          ],
        },
      },
    }
    const paths = {
      '/users': {
        post: {
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/NewUser' } } },
          },
        },
      },
      '/note': {
        post: {
          requestBody: {
            content: {
              'application/problem+json': {
                schema: { allOf: [{ type: 'string' }, { type: 'string', minLength: 2 }] },
              },
            },
          },
        },
      },
    }
    const art = await publishArtifact({
      html: '<!doctype html><title>Schema</title><p>s</p>',
      capabilities: { endpoints: { paths, components: { schemas: { NewUser: userSchema } } } },
      files: {
        '_endpoints.js': {
          text: 'export default (req) => ({ status: 200, body: { path: req.path, body: req.body === undefined ? null : req.body } })',
        },
      },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const nav = await app.inject({ method: 'GET', url: `/a/${art.meta.id}/` })
    const token = (
      JSON.parse(/window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(nav.body)![1]!) as {
        token: string
      }
    ).token
    const post = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${art.meta.id}/_api/endpoints`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, ...body }),
      })
    const json = (res: { body: string }): Record<string, unknown> =>
      JSON.parse(res.body) as Record<string, unknown>
    const errMessage = (res: { body: string }): string =>
      String(((json(res).error as { message?: unknown } | undefined)?.message ?? '') as string)

    const ok = await post({
      method: 'POST',
      path: '/users',
      body: { name: 'Ann', age: 18, role: 'user', tags: ['a'], contact: 'abc' },
    })
    expect(ok.statusCode).toBe(200)
    expect(json(ok)).toMatchObject({
      status: 200,
      body: { path: '/users', body: { name: 'Ann', age: 18 } },
    })

    const missing = await post({ method: 'POST', path: '/users' })
    expect(missing.statusCode).toBe(400)
    expect(json(missing)).toMatchObject({ error: { code: 'invalid_request' } })
    expect(json(missing)).toMatchObject({ error: { message: 'body: request body is required' } })

    const extra = await post({
      method: 'POST',
      path: '/users',
      body: { name: 'Ann', age: 20, extra: 1 },
    })
    expect(extra.statusCode).toBe(400)
    expect(json(extra)).toMatchObject({ error: { code: 'invalid_request' } })
    expect(errMessage(extra)).toContain('body.extra')

    const tooYoung = await post({
      method: 'POST',
      path: '/users',
      body: { name: 'Ann', age: 17 },
    })
    expect(tooYoung.statusCode).toBe(400)
    expect(errMessage(tooYoung)).toContain('body.age')

    const badOneOf = await post({
      method: 'POST',
      path: '/users',
      body: { name: 'Ann', age: 20, contact: { email: 3 } },
    })
    expect(badOneOf.statusCode).toBe(400)
    expect(errMessage(badOneOf)).toContain('body.contact')

    const dupTags = await post({
      method: 'POST',
      path: '/users',
      body: { name: 'Ann', age: 20, tags: ['a', 'a'] },
    })
    expect(dupTags.statusCode).toBe(400)
    expect(errMessage(dupTags)).toContain('body.tags')

    const optionalAbsent = await post({ method: 'POST', path: '/note' })
    expect(optionalAbsent.statusCode).toBe(200)
    expect(json(optionalAbsent)).toMatchObject({ status: 200, body: { path: '/note', body: null } })

    const tooShort = await post({ method: 'POST', path: '/note', body: 'x' })
    expect(tooShort.statusCode).toBe(400)
    expect(errMessage(tooShort)).toContain('body')

    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
