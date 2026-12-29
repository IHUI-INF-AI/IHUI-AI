import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  artifactData,
  artifactFolder,
  deleteArtifact,
  publishArtifact,
} from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { ArtifactRoomHub } from '../src/services/relay-magpie-artifacts-room.js'
import { getServerState, syncServerOps } from '../src/services/relay-magpie-artifacts-server.js'
import {
  attachSharedRoomSocket,
  shareRuntimeToken,
} from '../src/services/relay-magpie-artifacts-share-live.js'
import { shareStoreFolder } from '../src/services/relay-magpie-artifacts-share-store.js'
import {
  createShareAccessRequest,
  setShareAccess,
} from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let work = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-live-'))
  work = join(root, 'work')
  mkdirSync(work, { recursive: true })
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevPublic = process.env.RELAY_MAGPIE_PUBLIC_URL
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevPublic === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
  else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublic
  rmSync(root, { recursive: true, force: true })
})

async function newServer() {
  const server = Fastify()
  await server.register(magpieArtifactsPageRoutes)
  await server.listen({ host: '127.0.0.1', port: 0 })
  const addr = server.addresses()[0] as { port: number }
  const base = `http://127.0.0.1:${addr.port}`
  process.env.RELAY_MAGPIE_PUBLIC_URL = base
  return { server, base }
}

function runtimeConfigOf(html: string): Record<string, unknown> {
  const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(html)
  if (!m) throw new Error('runtime config missing')
  return JSON.parse(m[1]!) as Record<string, unknown>
}

async function dbCall(
  server: ReturnType<typeof Fastify>,
  shareId: string,
  token: string,
  body: Record<string, unknown>,
) {
  const res = await server.inject({
    method: 'POST',
    url: `/api/shares/${shareId}/rt/_api/db`,
    headers: { 'content-type': 'text/plain' },
    payload: JSON.stringify({ t: token, ...body }),
  })
  return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
}

it('enforces share db rules across view, interact, admin and owner identities', async () => {
  const { server } = await newServer()
  try {
    const caller = { dir: work, agent: 'claude' }
    const visitor = 'visitorAAAA0000000000'
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><head><title>Rules</title></head><body><p>rules</p></body></html>',
        capabilities: {
          db: {
            rules: [
              { path: 'public', read: 'view', write: 'interact' },
              { path: 'votes', read: 'view', write: 'owner' },
              { path: 'admin', read: 'admin', write: 'admin' },
              { path: 'inbox', read: 'interact', write: 'interact' },
            ],
          },
          endpoints: {
            paths: {
              '/who': { get: {} },
              '/read-secret': { get: {} },
              '/write-public': { post: {} },
              '/write-secret': { post: {} },
            },
          },
        },
        files: {
          '_endpoints.js': {
            text: [
              'export default async function (req, ctx) {',
              "  if (req.path === '/read-secret') {",
              "    const row = await ctx.db.get('admin/secret')",
              '    return { status: 200, body: { row } }',
              '  }',
              "  if (req.path === '/write-public') {",
              "    await ctx.db.set('public/from-endpoint', { ok: true })",
              '    return { status: 200, body: { ok: true } }',
              '  }',
              "  if (req.path === '/write-secret') {",
              "    await ctx.db.set('admin/from-endpoint', { ok: true })",
              '    return { status: 200, body: { ok: true } }',
              '  }',
              '  return { status: 200, body: { viewer: req.viewer } }',
              '}',
            ].join('\n'),
          },
        },
      },
      caller,
    )
    const id = pub.meta.id
    await artifactData(id, 'set', { path: 'public/p1', data: { v: 1 } })
    await artifactData(id, 'set', { path: 'votes/v1', data: { n: 1 } })
    await artifactData(id, 'set', { path: 'admin/secret', data: { s: 1 } })
    await artifactData(id, 'set', { path: 'data/users/owner/note', data: { mine: 1 } })
    await artifactData(id, 'set', { path: `data/users/v-${visitor}/note`, data: { theirs: 1 } })
    const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
    const shareId = (shared.structuredContent as { shareId: string }).shareId
    const cookie = `magpie_visitor_${shareId}=${visitor}`
    const page = await server.inject({
      method: 'GET',
      url: `/s/${shareId}/`,
      headers: { cookie },
    })
    expect(page.statusCode).toBe(200)
    const cfg = runtimeConfigOf(page.body)
    expect(cfg).toMatchObject({
      shared: true,
      viewer: { id: `v-${visitor}`, level: 'view', owner: false, guest: true },
    })
    const token = String(cfg.token)

    const db = async (body: Record<string, unknown>) => {
      const res = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain', cookie },
        payload: JSON.stringify({ t: token, ...body }),
      })
      return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
    }
    const ep = async (method: string, path: string) => {
      const res = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/endpoints`,
        headers: { 'content-type': 'text/plain', cookie },
        payload: JSON.stringify({ t: token, method, path }),
      })
      return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
    }

    // 只读角色：公开文档可读，受限前缀被隐藏，自己的 data/users 子树可见但不可写。
    expect((await db({ op: 'get', path: 'public/p1' })).json).toMatchObject({
      doc: { id: 'p1', data: { v: 1 } },
    })
    expect((await db({ op: 'get', path: 'admin/secret' })).json).toEqual({ doc: null })
    expect((await db({ op: 'get', path: 'data/users/owner/note' })).json).toEqual({ doc: null })
    expect((await db({ op: 'get', path: `data/users/v-${visitor}/note` })).json).toMatchObject({
      doc: { data: { theirs: 1 } },
    })
    expect((await db({ op: 'query', collection: 'admin' })).json).toEqual({ docs: [] })
    expect((await db({ op: 'query', collection: `data/users/v-${visitor}` })).json).toMatchObject({
      docs: [{ id: 'note' }],
    })
    expect(await db({ op: 'set', path: 'votes/v1', data: { n: 2 } })).toMatchObject({
      status: 400,
      json: {
        error: {
          code: 'invalid_argument',
          message: "this viewer can't write votes/v1",
        },
      },
    })
    expect(
      (await db({ op: 'set', path: `data/users/v-${visitor}/note`, data: { x: 1 } })).status,
    ).toBe(400)
    expect((await ep('GET', '/who')).json).toMatchObject({
      body: { viewer: { id: `v-${visitor}`, level: 'view', isOwner: false } },
    })
    expect((await ep('GET', '/read-secret')).json).toMatchObject({ body: { row: null } })
    const viewWrite = await ep('POST', '/write-public')
    expect(viewWrite.status).toBe(403)
    expect(viewWrite.json).toMatchObject({
      error: { code: 'not_permitted', message: 'sign in to call mutating endpoints' },
    })

    // interact：可写公开区与自己的子树，仍不能写 votes 或读 / 写 admin。
    await callArtifactsMcpTool(
      'share_artifact',
      { id, action: 'set_access', default_role: 'interact' },
      caller,
    )
    const pageInteract = await server.inject({
      method: 'GET',
      url: `/s/${shareId}/`,
      headers: { cookie },
    })
    expect(runtimeConfigOf(pageInteract.body)).toMatchObject({
      viewer: { id: `v-${visitor}`, level: 'interact' },
    })
    expect((await ep('GET', '/who')).json).toMatchObject({
      body: { viewer: { id: `v-${visitor}`, level: 'interact', isOwner: false } },
    })
    expect((await ep('POST', '/write-public')).json).toMatchObject({
      status: 200,
      body: { ok: true },
    })
    expect((await db({ op: 'get', path: 'public/from-endpoint' })).json).toMatchObject({
      doc: { data: { ok: true } },
    })
    expect(
      (await db({ op: 'set', path: `data/users/v-${visitor}/note`, data: { x: 2 } })).status,
    ).toBe(200)
    expect((await db({ op: 'set', path: 'votes/v1', data: { n: 2 } })).status).toBe(400)
    expect((await ep('GET', '/read-secret')).json).toMatchObject({ body: { row: null } })
    const interactSecret = await ep('POST', '/write-secret')
    expect(
      interactSecret.status === 200 ? interactSecret.json.status : interactSecret.status,
    ).not.toBe(200)
    expect((await db({ op: 'get', path: 'admin/from-endpoint' })).json).toEqual({ doc: null })

    // admin：可读写 admin 前缀与自己的子树，仍不能写仅 owner 可写的 votes。
    await callArtifactsMcpTool(
      'share_artifact',
      { id, action: 'set_access', default_role: 'admin' },
      caller,
    )
    const pageAdmin = await server.inject({
      method: 'GET',
      url: `/s/${shareId}/`,
      headers: { cookie },
    })
    expect(runtimeConfigOf(pageAdmin.body)).toMatchObject({
      viewer: { id: `v-${visitor}`, level: 'admin' },
    })
    expect((await ep('GET', '/who')).json).toMatchObject({
      body: { viewer: { id: `v-${visitor}`, level: 'admin', isOwner: false } },
    })
    expect((await db({ op: 'get', path: 'admin/secret' })).json).toMatchObject({
      doc: { data: { s: 1 } },
    })
    expect((await ep('GET', '/read-secret')).json).toMatchObject({
      body: { row: { id: 'secret', s: 1 } },
    })
    expect((await ep('POST', '/write-secret')).json).toMatchObject({
      status: 200,
      body: { ok: true },
    })
    expect((await db({ op: 'get', path: 'admin/from-endpoint' })).json).toMatchObject({
      doc: { data: { ok: true } },
    })
    expect((await db({ op: 'get', path: 'data/users/owner/note' })).json).toEqual({ doc: null })
    expect(
      (await db({ op: 'set', path: `data/users/v-${visitor}/note`, data: { x: 3 } })).status,
    ).toBe(200)
    expect((await db({ op: 'set', path: 'votes/v1', data: { n: 2 } })).status).toBe(400)

    // owner：通过店主链接兑换 Cookie，沿用 owner 身份，全部只读/受限前缀可读写。
    const ownerLink = await callArtifactsMcpTool(
      'share_artifact',
      { id, action: 'owner_link' },
      caller,
    )
    const ownerUrl = (ownerLink.structuredContent as { url: string }).url
    const code = /#owner=([A-Za-z0-9_-]+)/.exec(ownerUrl)?.[1] ?? ''
    expect(code).not.toBe('')
    const exchange = await server.inject({
      method: 'POST',
      url: `/api/shares/${shareId}/owner`,
      payload: { code },
    })
    expect(exchange.statusCode).toBe(200)
    const ownerVisitor = (JSON.parse(exchange.body) as { visitor: string }).visitor
    const ownerCookie = `magpie_visitor_${shareId}=${ownerVisitor}`
    const pageOwner = await server.inject({
      method: 'GET',
      url: `/s/${shareId}/`,
      headers: { cookie: ownerCookie },
    })
    expect(pageOwner.statusCode).toBe(200)
    const ownerCfg = runtimeConfigOf(pageOwner.body)
    expect(ownerCfg.viewer).toMatchObject({ id: 'owner', level: 'owner', owner: true })
    const ownerToken = String(ownerCfg.token)
    const ownerDb = async (body: Record<string, unknown>) => {
      const res = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain', cookie: ownerCookie },
        payload: JSON.stringify({ t: ownerToken, ...body }),
      })
      return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
    }
    expect((await ownerDb({ op: 'get', path: 'admin/secret' })).json).toMatchObject({
      doc: { data: { s: 1 } },
    })
    expect((await ownerDb({ op: 'get', path: 'data/users/owner/note' })).json).toMatchObject({
      doc: { data: { mine: 1 } },
    })
    expect((await ownerDb({ op: 'set', path: 'votes/v1', data: { n: 2 } })).status).toBe(200)
    expect((await ownerDb({ op: 'get', path: 'votes/v1' })).json).toMatchObject({
      doc: { data: { n: 2 } },
    })
    expect((await ownerDb({ op: 'get', path: 'admin/from-endpoint' })).json).toMatchObject({
      doc: { data: { ok: true } },
    })
  } finally {
    await server.close()
  }
})

describe('self-hosted live sharing runtime (batch 378)', () => {
  it('injects shared runtime config, serves db reads and gates writes by share role', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><html><head><title>Live</title></head><body><h1>live</h1></body></html>',
          capabilities: { db: {}, room: {} },
        },
        caller,
      )
      const id = pub.meta.id
      await artifactData(id, 'set', { path: 'items/a', data: { n: 1 } })
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId

      // 分享数据是创建分享时的快照副本；作者之后新写的数据不进入分享。
      await artifactData(id, 'set', { path: 'items/owner', data: { secret: 1 } })

      const page = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(page.statusCode).toBe(200)
      expect(page.body).toContain('window.__MAGPIE_ARTIFACT__=')
      const setCookie = page.headers['set-cookie']
      const cookieStr = Array.isArray(setCookie) ? setCookie.join('; ') : String(setCookie ?? '')
      expect(cookieStr).toContain(`magpie_visitor_${shareId}=`)
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.api).toBe(`/api/shares/${shareId}/rt`)
      expect(cfg.home).toBe(`/s/${shareId}/`)
      expect(cfg.caps).toMatchObject({ db: {}, room: {} })
      expect(cfg.caps).not.toHaveProperty('desktop')
      expect(cfg.viewer).toMatchObject({
        owner: false,
        guest: true,
        level: 'view',
        canEdit: false,
      })
      const token = String(cfg.token)
      expect(token).toContain('.')

      const got = await dbCall(server, shareId, token, { op: 'get', path: 'items/a' })
      expect(got.status).toBe(200)
      expect(got.json).toMatchObject({ doc: { id: 'a', path: 'items/a', data: { n: 1 } } })
      const snapshotOnly = await dbCall(server, shareId, token, {
        op: 'query',
        collection: 'items',
      })
      expect(snapshotOnly.status).toBe(200)
      expect(snapshotOnly.json.docs).toHaveLength(1)

      const denied = await dbCall(server, shareId, token, {
        op: 'set',
        path: 'items/a',
        data: { n: 2 },
      })
      expect(denied.status).toBe(400)
      expect(denied.json).toMatchObject({
        error: {
          code: 'invalid_argument',
          message: "this viewer can't write items/a",
        },
      })

      const badToken = await dbCall(server, shareId, 'nope.bad', { op: 'get', path: 'items/a' })
      expect(badToken.status).toBe(403)
      expect(badToken.json).toMatchObject({ error: { code: 'not_granted' } })

      const promote = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', default_role: 'interact' },
        caller,
      )
      expect(promote.isError).not.toBe(true)

      const page2 = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      const cfg2 = runtimeConfigOf(page2.body)
      expect(cfg2.viewer).toMatchObject({
        owner: false,
        guest: true,
        level: 'interact',
        canEdit: true,
      })
      const token2 = String(cfg2.token)

      const wrote = await dbCall(server, shareId, token2, {
        op: 'set',
        path: 'items/a',
        data: { n: 2 },
      })
      expect(wrote.status).toBe(200)
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({ n: 1 })
      const shareAfterWrite = await dbCall(server, shareId, token2, { op: 'get', path: 'items/a' })
      expect(shareAfterWrite.json).toMatchObject({ doc: { data: { n: 2 } } })

      const updated = await dbCall(server, shareId, token2, {
        op: 'update',
        path: 'items/a',
        data: { extra: { ok: true } },
      })
      expect(updated.status).toBe(200)
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({ n: 1 })
      expect(await artifactData(id, 'get', { path: 'items/a' })).not.toHaveProperty('extra')
      const shareAfterUpdate = await dbCall(server, shareId, token2, { op: 'get', path: 'items/a' })
      expect(shareAfterUpdate.json).toMatchObject({ doc: { data: { n: 2, extra: { ok: true } } } })

      const listed = await dbCall(server, shareId, token2, {
        op: 'query',
        collection: 'items',
      })
      expect(listed.status).toBe(200)
      expect(listed.json.docs).toHaveLength(1)

      const badOp = await dbCall(server, shareId, token2, { op: 'publish' })
      expect(badOp.status).toBe(400)
      expect(badOp.json).toMatchObject({ error: { code: 'capability_removed' } })

      const otherCall = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/publish`,
        headers: { 'content-type': 'text/plain' },
        payload: '{}',
      })
      expect(otherCall.statusCode).toBe(404)
    } finally {
      await server.close()
    }
  })

  it('refuses db runtime on a share whose page does not declare db and marks shared room peers guest', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Plain</title><p>plain</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const page = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.caps).toEqual({ user: { scopes: ['profile'] } })
      const res = await dbCall(server, shareId, String(cfg.token), { op: 'get', path: 'x/y' })
      expect(res.status).toBe(403)
      expect(res.json).toMatchObject({ error: { code: 'not_granted' } })

      const hub = new ArtifactRoomHub()
      const seen: Array<Record<string, unknown>> = []
      const conn = hub.connect(
        (payload) => seen.push(payload as Record<string, unknown>),
        null,
        'v-guest',
        'artifact-id',
        true,
      )
      hub.handleRaw(conn, JSON.stringify({ t: 'join', room: '' }))
      expect(
        hub
          .artifactRoomPeers('artifact-id', '')
          .some((p) => p.peer === 'v-guest' && p.guest === true),
      ).toBe(true)
      hub.disconnect(conn)
    } finally {
      await server.close()
    }
  })

  it('serves endpoints and server sync for shared pages with viewer identity and role gate', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Live API</title><p>api</p>',
          capabilities: {
            db: {},
            endpoints: {
              paths: {
                '/who': { get: {} },
                '/db-read': { get: {} },
                '/db-write': { post: {} },
              },
            },
            server: { scope: 'shared-demo' },
          },
          files: {
            '_endpoints.js': {
              text: [
                'export default async function (req, ctx) {',
                "  if (req.path === '/db-read') {",
                "    const row = await ctx.db.get('items/a')",
                '    return { status: 200, body: { row } }',
                '  }',
                "  if (req.path === '/db-write') {",
                "    await ctx.db.set('items/a', { source: 'endpoint' })",
                '    return { status: 200, body: { ok: true } }',
                '  }',
                '  return { status: 200, body: { viewer: req.viewer, envKeys: Object.keys(ctx.env) } }',
                '}',
              ].join('\n'),
            },
            '_server.js': {
              text: [
                'export default {',
                '  async reduce(st) {',
                "    const row = await db.get('items/a')",
                "    await db.set('items/server-note', { seen: row && row.source ? row.source : null })",
                '    return st',
                '  },',
                '  compute(st) { return { keys: Object.keys(st).length } },',
                '}',
              ].join('\n'),
            },
          },
        },
        caller,
      )
      const id = pub.meta.id
      await artifactData(id, 'set', { path: 'items/a', data: { source: 'owner' } })
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const page = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.caps).toMatchObject({
        endpoints: { paths: { '/who': { get: {} } } },
        server: { scope: 'shared-demo' },
      })
      const token = String(cfg.token)

      const rtCall = async (call: string, body: Record<string, unknown>) => {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/rt/_api/${call}`,
          headers: { 'content-type': 'text/plain' },
          payload: JSON.stringify({ t: token, ...body }),
        })
        return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
      }

      const whoView = await rtCall('endpoints', { method: 'GET', path: '/who' })
      expect(whoView.status).toBe(200)
      expect(whoView.json).toMatchObject({
        status: 200,
        body: { viewer: { id: expect.stringMatching(/^v-/), level: 'view', isOwner: false } },
      })

      // 分享端点里的 ctx.db 读写的是分享副本（种子来自作者快照），不是作者原数据。
      const endpointRead = await rtCall('endpoints', { method: 'GET', path: '/db-read' })
      expect(endpointRead.status).toBe(200)
      expect(endpointRead.json).toMatchObject({
        body: { row: { id: 'a', source: 'owner' } },
      })
      const endpointWriteDenied = await rtCall('endpoints', {
        method: 'POST',
        path: '/db-write',
      })
      expect(endpointWriteDenied.status).toBe(403)
      expect(endpointWriteDenied.json).toMatchObject({
        error: { code: 'not_permitted', message: 'sign in to call mutating endpoints' },
      })
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({
        source: 'owner',
      })

      const pushDenied = await rtCall('server', {
        op: 'push',
        ops: [{ kind: 'set', key: 'title', value: 'nope' }],
      })
      expect(pushDenied.status).toBe(403)
      expect(pushDenied.json).toMatchObject({ error: { code: 'not_granted' } })

      const snap0 = await rtCall('server', { op: 'get' })
      expect(snap0.status).toBe(200)
      expect(snap0.json).toMatchObject({ seq: 0 })

      await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', default_role: 'interact' },
        caller,
      )
      const page2 = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      const token2 = String(runtimeConfigOf(page2.body).token)
      const rtCall2 = async (call: string, body: Record<string, unknown>) => {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/rt/_api/${call}`,
          headers: { 'content-type': 'text/plain' },
          payload: JSON.stringify({ t: token2, ...body }),
        })
        return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
      }

      const whoInteract = await rtCall2('endpoints', { method: 'GET', path: '/who' })
      expect(whoInteract.status).toBe(200)
      expect(whoInteract.json).toMatchObject({
        body: { viewer: { level: 'interact', isOwner: false }, envKeys: [] },
      })

      const endpointWrite = await rtCall2('endpoints', { method: 'POST', path: '/db-write' })
      expect(endpointWrite.status).toBe(200)
      expect(endpointWrite.json).toMatchObject({ status: 200, body: { ok: true } })
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({
        source: 'owner',
      })
      const shareDb = await rtCall2('db', { op: 'get', path: 'items/a' })
      expect(shareDb.status).toBe(200)
      expect(shareDb.json).toMatchObject({ doc: { data: { source: 'endpoint' } } })

      const pushed = await rtCall2('server', {
        op: 'push',
        ops: [{ kind: 'set', key: 'title', value: 'shared write' }],
      })
      expect(pushed.status).toBe(200)
      expect(pushed.json).toMatchObject({ seq: 1, state: { title: 'shared write' } })
      // reducer 里的 db 读写分享副本，不碰作者数据。
      const shareReducerDb = await rtCall2('db', { op: 'get', path: 'items/server-note' })
      expect(shareReducerDb.json).toMatchObject({ doc: { data: { seen: 'endpoint' } } })
      await expect(artifactData(id, 'get', { path: 'items/server-note' })).rejects.toThrow()

      // server 状态同样隔离：作者制品的快照与写入不受分享访客影响，反之亦然。
      expect(await getServerState(id, 1)).toMatchObject({ seq: 0, state: {} })
      const ownerPush = await syncServerOps(id, 1, 0, [
        { kind: 'set', key: 'title', value: 'owner' },
      ])
      expect(ownerPush).toMatchObject({ seq: 1, state: { title: 'owner' } })
      expect(await artifactData(id, 'get', { path: 'items/server-note' })).toMatchObject({
        seen: 'owner',
      })
      const shareStill = await rtCall2('server', { op: 'get' })
      expect(shareStill.json).toMatchObject({ seq: 1, state: { title: 'shared write' } })

      const put = await rtCall2('server', {
        op: 'file_put',
        name: 'note.txt',
        contentType: 'text/plain',
        text: 'hello shared',
      })
      expect(put.status).toBe(200)
      expect(put.json).toMatchObject({ file: { name: 'note.txt' } })
      const del = await rtCall2('server', { op: 'file_delete', name: 'note.txt' })
      expect(del.status).toBe(200)
      expect(del.json).toMatchObject({ deleted: true })

      expect(existsSync(shareStoreFolder(id, shareId))).toBe(true)
      const stopped = await callArtifactsMcpTool('share_artifact', { id, stop: true }, caller)
      expect(stopped.isError).not.toBe(true)
      expect(existsSync(shareStoreFolder(id, shareId))).toBe(false)
      // 取消分享后，访客写入的分享副本数据整体回到作者制品。
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({
        source: 'endpoint',
      })
      expect(await artifactData(id, 'get', { path: 'items/server-note' })).toMatchObject({
        seen: 'endpoint',
      })
    } finally {
      await server.close()
    }
  })

  it('grants an invite link role on the shared runtime and keeps the invite cookie for runtime APIs', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Invite role</title><p>invite</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId

      const access = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', access: 'invited', default_role: 'view' },
        caller,
      )
      expect(access.isError).not.toBe(true)
      const invite = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'invite_link', invite_role: 'interact', max_uses: 1 },
        caller,
      )
      expect(invite.isError).not.toBe(true)
      const link = invite.structuredContent as {
        id: string
        url: string
        token: string
        role: string
      }
      expect(link.role).toBe('interact')
      expect(link.url).toContain(`?invite=${link.token}`)

      const blocked = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(blocked.statusCode).toBe(403)

      const page = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?invite=${encodeURIComponent(link.token)}`,
      })
      expect(page.statusCode).toBe(200)
      const cookies = page.headers['set-cookie']
      const cookieStr = Array.isArray(cookies) ? cookies.join('; ') : String(cookies ?? '')
      expect(cookieStr).toContain(`magpie_share_${shareId}=`)
      expect(cookieStr).toContain('Path=/;')
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.viewer).toMatchObject({ owner: false, guest: true, canEdit: true })
      const token = String(cfg.token)
      const body = JSON.stringify({ t: token, op: 'set', path: 'items/a', data: { n: 1 } })

      const withoutInvite = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: body,
      })
      expect(withoutInvite.statusCode).toBe(403)
      expect(JSON.parse(withoutInvite.body)).toMatchObject({ error: { code: 'not_granted' } })

      const withInvite = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: {
          'content-type': 'text/plain',
          cookie: `magpie_share_${shareId}=${encodeURIComponent(link.token)}`,
        },
        payload: body,
      })
      expect(withInvite.statusCode).toBe(200)
      const read = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: {
          'content-type': 'text/plain',
          cookie: `magpie_share_${shareId}=${encodeURIComponent(link.token)}`,
        },
        payload: JSON.stringify({ t: token, op: 'get', path: 'items/a' }),
      })
      expect(read.statusCode).toBe(200)
      expect(JSON.parse(read.body)).toMatchObject({ doc: { data: { n: 1 } } })

      const revoked = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'revoke_link', link_id: link.id },
        caller,
      )
      expect(revoked.isError).not.toBe(true)
      expect(revoked.structuredContent).toMatchObject({ id, revoked: true })
      const again = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'revoke_link', invite_token: link.token },
        caller,
      )
      expect(again.structuredContent).toMatchObject({ id, revoked: false })
      const revokedPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?invite=${encodeURIComponent(link.token)}`,
      })
      expect(revokedPage.statusCode).toBe(403)
      const revokedDb = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: {
          'content-type': 'text/plain',
          cookie: `magpie_share_${shareId}=${encodeURIComponent(link.token)}`,
        },
        payload: body,
      })
      expect(revokedDb.statusCode).toBe(403)
    } finally {
      await server.close()
    }
  })

  it('ends shared server SSE stream when the source artifact is deleted', async () => {
    const { server, base } = await newServer()
    try {
      const caller = { dir: work }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>SSE page</title><p>sse</p>',
          capabilities: { server: { scope: 'sse-demo' } },
        },
        caller,
      )
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const page = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      const token = String(runtimeConfigOf(page.body).token)
      const res = await fetch(
        `${base}/api/shares/${shareId}/rt/_api/server/events?t=${encodeURIComponent(token)}`,
      )
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('text/event-stream')
      const reader = res.body!.getReader()
      const dec = new TextDecoder()
      let acc = ''
      const start = Date.now()
      while (!acc.includes('"seq"')) {
        if (Date.now() - start > 3000) throw new Error(`server SSE timeout: ${acc}`)
        const { value, done } = await reader.read()
        if (done) break
        acc += dec.decode(value, { stream: true })
      }
      expect(acc).toContain('"seq"')
      await deleteArtifact(id)
      let ended = false
      const deadline = Date.now() + 3000
      while (Date.now() < deadline) {
        const { done } = await reader.read()
        if (done) {
          ended = true
          break
        }
      }
      expect(ended).toBe(true)
    } finally {
      await server.close()
    }
  })

  it('ends shared db and server SSE streams when sharing is stopped', async () => {
    const { server, base } = await newServer()
    try {
      const caller = { dir: work }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Stop SSE</title><p>stop</p>',
          capabilities: { db: {}, server: { scope: 'stop-demo' } },
        },
        caller,
      )
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const page = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      const token = String(runtimeConfigOf(page.body).token)
      const openSse = async (path: string, marker: string) => {
        const res = await fetch(
          `${base}/api/shares/${shareId}/rt/_api/${path}?t=${encodeURIComponent(token)}`,
        )
        expect(res.status).toBe(200)
        const reader = res.body!.getReader()
        const dec = new TextDecoder()
        let acc = ''
        const start = Date.now()
        while (!acc.includes(marker)) {
          if (Date.now() - start > 3000) throw new Error(`SSE timeout waiting ${marker}: ${acc}`)
          const { value, done } = await reader.read()
          if (done) break
          acc += dec.decode(value, { stream: true })
        }
        expect(acc).toContain(marker)
        return reader
      }
      const serverReader = await openSse('server/events', '"seq"')
      const dbReader = await openSse('events', ': connected')
      const stopped = await callArtifactsMcpTool('share_artifact', { id, stop: true }, caller)
      expect(stopped.isError).not.toBe(true)
      for (const reader of [serverReader, dbReader]) {
        let ended = false
        const deadline = Date.now() + 3000
        while (Date.now() < deadline) {
          const { done } = await reader.read()
          if (done) {
            ended = true
            break
          }
        }
        expect(ended).toBe(true)
      }
    } finally {
      await server.close()
    }
  })

  it('filters shared db event paths by viewer rules', async () => {
    const { server, base } = await newServer()
    try {
      const caller = { dir: work }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Filter SSE</title><p>filter</p>',
          capabilities: {
            db: {
              rules: [
                { path: 'public', read: 'view', write: 'interact' },
                { path: 'admin', read: 'admin', write: 'admin' },
              ],
            },
          },
        },
        caller,
      )
      const id = pub.meta.id
      await artifactData(id, 'set', { path: 'public/a', data: { n: 1 } })
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const visitor = 'visitorSSE00000000000'
      const cookie = `magpie_visitor_${shareId}=${visitor}`
      const page = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie },
      })
      const token = String(runtimeConfigOf(page.body).token)

      const ownerLink = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'owner_link' },
        caller,
      )
      const ownerCode =
        /#owner=([A-Za-z0-9_-]+)/.exec((ownerLink.structuredContent as { url: string }).url)?.[1] ??
        ''
      const exchange = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        payload: { code: ownerCode },
      })
      const ownerVisitor = (JSON.parse(exchange.body) as { visitor: string }).visitor
      const ownerCookie = `magpie_visitor_${shareId}=${ownerVisitor}`
      const ownerPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: ownerCookie },
      })
      const ownerToken = String(runtimeConfigOf(ownerPage.body).token)
      const ownerSet = async (path: string, n: number) => {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/rt/_api/db`,
          headers: { 'content-type': 'text/plain', cookie: ownerCookie },
          payload: JSON.stringify({ t: ownerToken, op: 'set', path, data: { n } }),
        })
        expect(res.statusCode).toBe(200)
      }

      const res = await fetch(
        `${base}/api/shares/${shareId}/rt/_api/events?t=${encodeURIComponent(token)}`,
        { headers: { cookie } },
      )
      expect(res.status).toBe(200)
      const reader = res.body!.getReader()
      const dec = new TextDecoder()
      let acc = ''
      const waitFor = async (needle: string) => {
        const deadline = Date.now() + 3000
        while (!acc.includes(needle)) {
          if (Date.now() > deadline) throw new Error(`SSE timeout waiting ${needle}: ${acc}`)
          const { value, done } = await reader.read()
          if (done) break
          acc += dec.decode(value, { stream: true })
        }
      }
      await waitFor(': connected')
      await ownerSet('public/a', 2)
      await waitFor('"paths":["public/a"]')
      await ownerSet('admin/secret', 1)
      await ownerSet('public/after', 3)
      await waitFor('"paths":["public/after"]')
      expect(acc).not.toContain('admin/secret')
      await reader.cancel()
    } finally {
      await server.close()
    }
  })

  it('closes shared room sockets when sharing stops', async () => {
    const caller = { dir: work }
    const pub = await publishArtifact(
      {
        html: '<!doctype html><title>Room stop</title><p>room</p>',
        capabilities: { room: {} },
      },
      caller,
    )
    const id = pub.meta.id
    const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
    const shareInfo = shared.structuredContent as { shareId: string; url: string }
    const shareId = shareInfo.shareId
    const token = await shareRuntimeToken(shareId, 'visitor-room-stop01')
    const closes: Array<{ code: number; reason: string }> = []
    const handlers = new Map<string, (...args: unknown[]) => void>()
    const socket = {
      send: () => {},
      close: (code: number, reason: string) => {
        closes.push({ code, reason })
      },
      on: (ev: string, fn: (...args: unknown[]) => void) => {
        handlers.set(ev, fn)
      },
    }
    await attachSharedRoomSocket(
      socket as never,
      {
        params: { shareId },
        query: { t: token },
        headers: {},
      } as never,
    )
    expect(closes).toEqual([])
    const stopped = await callArtifactsMcpTool('share_artifact', { id, stop: true }, caller)
    expect(stopped.isError).not.toBe(true)
    expect(closes).toContainEqual({ code: 4003, reason: 'sharing stopped' })
  })

  it('accepts visitor access requests and grants the ACL role to that visitor', async () => {
    const { server, base } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><html><head><title>ACL</title></head><body><h1>acl</h1></body></html>',
          capabilities: { db: {} },
        },
        caller,
      )
      const id = pub.meta.id
      await artifactData(id, 'set', { path: 'items/a', data: { n: 1 } })
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const invited = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', access: 'invited' },
        caller,
      )
      expect(invited.isError).not.toBe(true)

      const asked = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/access-request`,
        payload: { name: '访客甲', note: '请批准编辑' },
      })
      expect(asked.statusCode).toBe(200)
      const askedJson = JSON.parse(asked.body) as {
        ok: boolean
        request: { status: string; id: string }
      }
      expect(askedJson.ok).toBe(true)
      expect(askedJson.request.status).toBe('pending')
      const rawCookie = asked.headers['set-cookie']
      const cookieStr = Array.isArray(rawCookie) ? rawCookie.join('; ') : String(rawCookie ?? '')
      const match = new RegExp(`magpie_visitor_${shareId}=([^;]+)`).exec(cookieStr)
      expect(match).not.toBeNull()
      const visitor = match![1]!

      // 被邀请模式下未获批准的访客不能打开分享页；浏览器访问得到可提交申请的页面
      const landing = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: {
          accept: 'text/html',
          cookie: `magpie_visitor_${shareId}=${visitor}`,
        },
      })
      expect(landing.statusCode).toBe(403)
      expect(landing.headers['content-type']).toContain('text/html')
      expect(landing.headers['content-security-policy']).toContain("script-src 'nonce-")
      expect(landing.body).toContain('Request access')
      expect(landing.body).toContain(`/api/shares/`)
      expect(landing.body).not.toContain('ACL')
      const before = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
      })
      expect(before.statusCode).toBe(403)

      const access = await callArtifactsMcpTool('share_artifact', { id, action: 'access' }, caller)
      const accessState = access.structuredContent as {
        acl: Array<{ subject: string; role: string }>
        requests: Array<{ id: string; visitor: string; status: string; name: string }>
      }
      expect(accessState.requests).toContainEqual(
        expect.objectContaining({
          visitor,
          status: 'pending',
          name: '访客甲',
        }),
      )

      const approved = await callArtifactsMcpTool(
        'share_artifact',
        {
          id,
          action: 'set_access',
          request_id: askedJson.request.id,
          decision: 'approve',
          invite_role: 'edit',
        },
        caller,
      )
      const approvedState = approved.structuredContent as {
        acl: Array<{ subject: string; role: string }>
        requests: Array<{ visitor: string; status: string }>
      }
      expect(approvedState.acl).toContainEqual(
        expect.objectContaining({ subject: visitor, role: 'edit' }),
      )
      expect(approvedState.requests.find((r) => r.visitor === visitor)?.status).toBe('approved')

      const page = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
      })
      expect(page.statusCode).toBe(200)
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.viewer).toMatchObject({ canEdit: true, guest: true, name: '访客甲' })
      const token = String(cfg.token)
      const written = await dbCall(server, shareId, token, {
        op: 'set',
        path: 'items/a',
        data: { n: 9 },
      })
      expect(written.status).toBe(200)

      const removed = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', remove: visitor },
        caller,
      )
      const removedState = removed.structuredContent as {
        acl: Array<{ subject: string }>
      }
      expect(removedState.acl.some((entry) => entry.subject === visitor)).toBe(false)
      const after = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
      })
      expect(after.statusCode).toBe(403)
      const revoked = await dbCall(server, shareId, token, {
        op: 'get',
        path: 'items/a',
      })
      expect(revoked.status).toBe(403)
      expect(revoked.json).toMatchObject({ error: { code: 'not_granted' } })

      // 上游别名 /requests，以及主人拒绝：申请变 denied 且 ACL 被移除。
      const again = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/requests`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
        payload: { name: '访客甲' },
      })
      expect(again.statusCode).toBe(200)
      expect(JSON.parse(again.body)).toMatchObject({ ok: true, request: { status: 'pending' } })
      await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', invite_visitor: visitor, invite_role: 'view' },
        caller,
      )
      const stream = await fetch(
        `${base}/api/shares/${shareId}/rt/_api/events?t=${encodeURIComponent(token)}`,
      )
      expect(stream.status).toBe(200)
      const streamReader = stream.body!.getReader()
      const streamDec = new TextDecoder()
      let acc = ''
      const first = Date.now()
      while (!acc.includes(': connected')) {
        if (Date.now() - first > 3000) throw new Error('SSE timeout waiting for connected')
        const { value, done } = await streamReader.read()
        if (done) break
        acc += streamDec.decode(value, { stream: true })
      }
      expect(acc).toContain(': connected')

      // 无关的白名单变更不应关闭仍有权限的访客连接。
      const unrelated = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', invite_email: 'other@example.com', invite_role: 'view' },
        caller,
      )
      expect(unrelated.isError).not.toBe(true)
      const pendingRead = streamReader.read()
      const early = await Promise.race([
        pendingRead.then((r) => (r.done ? 'closed' : 'data')),
        new Promise<string>((resolve) => setTimeout(() => resolve('open'), 400)),
      ])
      expect(early).toBe('open')

      const denied = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', deny_visitor: visitor },
        caller,
      )
      const deniedState = denied.structuredContent as {
        acl: Array<{ subject: string }>
        requests: Array<{ visitor: string; status: string }>
      }
      expect(deniedState.acl.some((entry) => entry.subject === visitor)).toBe(false)
      expect(deniedState.requests.find((r) => r.visitor === visitor)?.status).toBe('denied')
      const streamEnded = await Promise.race([
        pendingRead.then((r) => r.done),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000)),
      ])
      expect(streamEnded).toBe(true)
      const deniedPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
      })
      expect(deniedPage.statusCode).toBe(403)

      const askedAgain = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/requests`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
        payload: { name: '访客甲' },
      })
      expect(askedAgain.statusCode).toBe(200)
      const againJson = JSON.parse(askedAgain.body) as { request: { id: string; status: string } }
      expect(againJson.request.status).toBe('pending')
      expect(againJson.request.id).toBe(askedJson.request.id)
      const reApproved = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', request_id: againJson.request.id, decision: 'approve' },
        caller,
      )
      const reApprovedState = reApproved.structuredContent as {
        acl: Array<{ subject: string; role: string; label?: string }>
        requests: Array<{ id: string; status: string }>
      }
      expect(reApprovedState.acl).toContainEqual(
        expect.objectContaining({ subject: visitor, role: 'view', label: '访客甲' }),
      )
      expect(reApprovedState.requests.find((r) => r.id === askedJson.request.id)?.status).toBe(
        'approved',
      )
      const deniedById = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', request_id: askedJson.request.id, decision: 'deny' },
        caller,
      )
      const deniedByIdState = deniedById.structuredContent as {
        acl: Array<{ subject: string }>
        requests: Array<{ id: string; status: string }>
      }
      expect(deniedByIdState.acl.some((entry) => entry.subject === visitor)).toBe(false)
      expect(deniedByIdState.requests.find((r) => r.id === askedJson.request.id)?.status).toBe(
        'denied',
      )
    } finally {
      await server.close()
    }
  })

  it('answers access requests as approved on an anyone share without queueing them', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Open</title><p>open</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const asked = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/access-request`,
        payload: { name: '公开访客' },
      })
      expect(asked.statusCode).toBe(200)
      expect(JSON.parse(asked.body)).toMatchObject({
        ok: true,
        request: { status: 'approved' },
      })
      const access = await callArtifactsMcpTool('share_artifact', { id, action: 'access' }, caller)
      const state = access.structuredContent as { requests: unknown[] }
      expect(state.requests).toHaveLength(0)
    } finally {
      await server.close()
    }
  })

  it('limits access requests to 20 per share and address per hour', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Limit</title><p>limit</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      for (let i = 0; i < 20; i++) {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/requests`,
          payload: { name: `访客${i}` },
        })
        expect(res.statusCode).toBe(200)
      }
      const limited = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/requests`,
        payload: { name: '超限访客' },
      })
      expect(limited.statusCode).toBe(429)
      expect(limited.body).toContain('too many access requests')
      const recordPath = join(artifactFolder(pub.meta.id), 'share.json')
      const record = JSON.parse(readFileSync(recordPath, 'utf8')) as {
        accessRequestNetSends?: Array<{ ipHash: string; at: number }>
      }
      expect(record.accessRequestNetSends).toHaveLength(20)
      expect(record.accessRequestNetSends?.every((e) => /^[0-9a-f]{64}$/.test(e.ipHash))).toBe(true)
      expect(JSON.stringify(record.accessRequestNetSends)).not.toContain('127.0.0.1')
    } finally {
      await server.close()
    }
  })

  it('keeps only the newest 500 access requests when the log overflows', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Trim</title><p>trim</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const recordPath = join(artifactFolder(pub.meta.id), 'share.json')
      const record = JSON.parse(readFileSync(recordPath, 'utf8')) as {
        access: string
        requests: Array<Record<string, unknown>>
      }
      record.access = 'invited'
      record.requests = Array.from({ length: 500 }, (_, i) => ({
        id: `seed-${String(i + 1).padStart(4, '0')}`,
        visitor: `seedvisitor${String(i + 1).padStart(8, '0')}`,
        name: `访客${i + 1}`,
        status: 'denied',
        created: i + 1,
      }))
      writeFileSync(recordPath, JSON.stringify(record, null, 2))
      const visitor = 'visitor-trim-0000000001'
      const res = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/requests`,
        headers: { cookie: `magpie_visitor_${shareId}=${visitor}` },
        payload: { name: '最新访客' },
      })
      expect(res.statusCode).toBe(200)
      expect(JSON.parse(res.body)).toMatchObject({
        ok: true,
        request: { status: 'pending' },
      })
      const after = JSON.parse(readFileSync(recordPath, 'utf8')) as {
        requests: Array<{
          id: string
          visitor: string
          name: string
          status: string
          created: number
        }>
      }
      expect(after.requests).toHaveLength(500)
      expect(after.requests.some((r) => r.id === 'seed-0001')).toBe(false)
      expect(after.requests.find((r) => r.visitor === visitor)).toMatchObject({
        status: 'pending',
        name: '最新访客',
      })
      const creates = after.requests.map((r) => r.created)
      expect(creates).toEqual([...creates].sort((a, b) => a - b))
    } finally {
      await server.close()
    }
  })

  it('share user.search returns owner, caller and authorized visitors without pending or emailed invitees', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact({
        html: '<!doctype html><html><head><title>Search</title></head><body><p>search</p></body></html>',
        capabilities: {},
        caller,
      } as never)
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const alice = 'visitorAlice000000001'
      const bob = 'visitorBob0000000001'
      const pending = 'visitorPending00000001'
      await setShareAccess(id, { access: 'invited', defaultRole: 'view' })
      await setShareAccess(id, { inviteEmail: 'hidden@example.com', inviteRole: 'view' })
      await setShareAccess(id, { inviteVisitor: alice, inviteRole: 'view' })
      const req = await createShareAccessRequest(shareId, bob, 'Bob Builder', 'let me in')
      await setShareAccess(id, {
        decideRequestId: req.id,
        decision: 'approve',
        inviteRole: 'view',
      })
      await createShareAccessRequest(shareId, pending, 'Pending Pat', 'waiting')

      const ownerLink = await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'owner_link' },
        caller,
      )
      const ownerUrl = (ownerLink.structuredContent as { url: string }).url
      const code = /#owner=([A-Za-z0-9_-]+)/.exec(ownerUrl)?.[1] ?? ''
      const exchange = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        payload: { code },
      })
      const ownerVisitor = (JSON.parse(exchange.body) as { visitor: string }).visitor

      const pageToken = async (visitor: string) => {
        const cookie = `magpie_visitor_${shareId}=${visitor}`
        const page = await server.inject({
          method: 'GET',
          url: `/s/${shareId}/`,
          headers: { cookie },
        })
        expect(page.statusCode).toBe(200)
        const cfg = runtimeConfigOf(page.body)
        return { cookie, cfg, token: String(cfg.token) }
      }
      const search = async (token: string, cookie: string, body: Record<string, unknown>) => {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/rt/search`,
          headers: { 'content-type': 'text/plain', cookie },
          payload: JSON.stringify({ t: token, ...body }),
        })
        return {
          status: res.statusCode,
          json: JSON.parse(res.body) as { users?: Array<Record<string, unknown>> },
        }
      }

      const owner = await pageToken(ownerVisitor)
      expect(owner.cfg).toMatchObject({ caps: { user: { scopes: ['profile'] } } })
      const ownerHits = await search(owner.token, owner.cookie, { query: '' })
      expect(ownerHits.status).toBe(200)
      expect(ownerHits.json.users).toEqual([
        { id: 'owner', name: 'Owner', guest: false },
        { id: `v-${alice}`, name: '', guest: true },
        { id: `v-${bob}`, name: 'Bob Builder', guest: true },
      ])

      const bobPage = await pageToken(bob)
      const bobHits = await search(bobPage.token, bobPage.cookie, { query: 'BOB', familiar: true })
      expect(bobHits.json.users).toEqual([{ id: `v-${bob}`, name: 'Bob Builder', guest: true }])
      const bobAll = await search(bobPage.token, bobPage.cookie, { query: '' })
      expect(bobAll.json.users?.map((u) => u.id)).toEqual(['owner', `v-${bob}`, `v-${alice}`])

      const tooLong = await search(owner.token, owner.cookie, { query: 'x'.repeat(101) })
      expect(tooLong.json).toEqual({ users: [] })
      const badToken = await search('nope', owner.cookie, { query: '' })
      expect(badToken.status).toBe(403)
    } finally {
      await server.close()
    }
  })
})
