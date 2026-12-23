import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { ArtifactRoomHub } from '../src/services/relay-magpie-artifacts-room.js'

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
      expect(cfg.viewer).toMatchObject({ owner: false, guest: true, canEdit: false })
      const token = String(cfg.token)
      expect(token).toContain('.')

      const got = await dbCall(server, shareId, token, { op: 'get', path: 'items/a' })
      expect(got.status).toBe(200)
      expect(got.json).toMatchObject({ doc: { id: 'a', path: 'items/a', data: { n: 1 } } })

      const denied = await dbCall(server, shareId, token, {
        op: 'set',
        path: 'items/a',
        data: { n: 2 },
      })
      expect(denied.status).toBe(403)
      expect(denied.json).toMatchObject({ error: { code: 'not_granted' } })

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
      expect(cfg2.viewer).toMatchObject({ owner: false, guest: true, canEdit: true })
      const token2 = String(cfg2.token)

      const wrote = await dbCall(server, shareId, token2, {
        op: 'set',
        path: 'items/a',
        data: { n: 2 },
      })
      expect(wrote.status).toBe(200)
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({ n: 2 })

      const updated = await dbCall(server, shareId, token2, {
        op: 'update',
        path: 'items/a',
        data: { extra: { ok: true } },
      })
      expect(updated.status).toBe(200)
      expect(await artifactData(id, 'get', { path: 'items/a' })).toMatchObject({
        n: 2,
        extra: { ok: true },
      })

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
      expect(cfg.caps).toEqual({})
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
})
