import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'

let root = ''
let work = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-owner-'))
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
  process.env.RELAY_MAGPIE_PUBLIC_URL = `http://127.0.0.1:${addr.port}`
  return server
}

function runtimeConfigOf(html: string): Record<string, unknown> {
  const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(html)
  if (!m) throw new Error('runtime config missing')
  return JSON.parse(m[1]!) as Record<string, unknown>
}

describe('shared artifact owner link (batch 407)', () => {
  it('exchanges a one-time owner link for owner access even on an invited share', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Owner</title><p>owner</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', access: 'invited', default_role: 'view' },
        caller,
      )

      const linkRes = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'owner_link' },
        caller,
      )
      const link = linkRes.structuredContent as { url: string; expiresIn: number }
      expect(link.url).toContain(`/s/${shareId}?owner=1#owner=`)
      expect(link.expiresIn).toBeGreaterThan(0)
      const code = decodeURIComponent(link.url.split('#owner=')[1]!)

      const guestPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { accept: 'text/html' },
      })
      expect(guestPage.statusCode).toBe(403)
      expect(guestPage.body).toContain('data-magpie-owner-exchange')

      const exchangePage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?owner=1`,
        headers: { accept: 'text/html' },
      })
      expect(exchangePage.statusCode).toBe(200)
      expect(exchangePage.body).toContain('data-magpie-owner-exchange')
      expect(String(exchangePage.headers['content-security-policy'])).toContain('nonce-')

      const exchanged = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code }),
      })
      expect(exchanged.statusCode).toBe(200)
      const setCookie = String(exchanged.headers['set-cookie'] ?? '')
      const cookie = /magpie_visitor_([^=]+)=([^;]+)/.exec(setCookie)
      expect(cookie?.[2]).toBeTruthy()
      const cookieHeader = `magpie_visitor_${shareId}=${cookie![2]!}`

      const ownerPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: cookieHeader },
      })
      expect(ownerPage.statusCode).toBe(200)
      expect(ownerPage.body).not.toContain('data-magpie-owner-exchange')
      const cfg = runtimeConfigOf(ownerPage.body)
      expect(cfg.viewer).toMatchObject({ owner: true, guest: false, canEdit: true })
      const write = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: cfg.token, op: 'set', path: 'owner/item', data: { n: 1 } }),
      })
      expect(write.statusCode).toBe(200)

      const replay = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code }),
      })
      expect(replay.statusCode).toBe(400)

      const wrong = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code: 'not-a-real-owner-code-123' }),
      })
      expect(wrong.statusCode).toBe(400)

      const guestRuntime = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: 'nope.bad', op: 'set', path: 'x', data: { n: 1 } }),
      })
      expect(guestRuntime.statusCode).toBe(403)
    } finally {
      await server.close()
    }
  })
})
