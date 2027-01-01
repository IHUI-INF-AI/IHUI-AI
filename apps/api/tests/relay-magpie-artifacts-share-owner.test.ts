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
      expect(guestPage.body).toContain('data-ihui-fonts="v1"')
      expect(String(guestPage.headers['content-security-policy'])).toContain("font-src 'self'")

      const exchangePage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?owner=1`,
        headers: { accept: 'text/html' },
      })
      expect(exchangePage.statusCode).toBe(200)
      expect(exchangePage.body).toContain('data-magpie-owner-exchange')
      expect(exchangePage.body).toContain('data-ihui-fonts="v1"')
      expect(String(exchangePage.headers['content-security-policy'])).toContain('nonce-')
      expect(String(exchangePage.headers['content-security-policy'])).toContain(
        "style-src 'unsafe-inline'",
      )
      expect(String(exchangePage.headers['content-security-policy'])).toContain("font-src 'self'")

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

  it('exposes owner-authenticated share access and invite link management over HTTP', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact({ html: '<!doctype html><title>Manage</title>' }, caller)
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const linkRes = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'owner_link' },
        caller,
      )
      const link = linkRes.structuredContent as { url: string }
      const code = decodeURIComponent(link.url.split('#owner=')[1]!)
      const exchanged = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code }),
      })
      expect(exchanged.statusCode).toBe(200)
      const setCookie = String(exchanged.headers['set-cookie'] ?? '')
      const match = /magpie_visitor_([^=]+)=([^;]+)/.exec(setCookie)
      expect(match?.[2]).toBeTruthy()
      const cookieHeader = `magpie_visitor_${shareId}=${match![2]!}`

      const guestGet = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/access`,
      })
      expect(guestGet.statusCode).toBe(401)
      expect(JSON.parse(guestGet.body)).toMatchObject({
        ok: false,
        error: { code: 'owner_required' },
      })

      const missing = await server.inject({
        method: 'GET',
        url: '/api/shares/no-such-share-id-123456/access',
        headers: { cookie: cookieHeader },
      })
      expect(missing.statusCode).toBe(404)

      const before = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/access`,
        headers: { cookie: cookieHeader },
      })
      expect(before.statusCode).toBe(200)
      expect(JSON.parse(before.body)).toMatchObject({
        access: 'anyone',
        defaultRole: 'view',
        acl: [],
        links: [],
      })

      const patched = await server.inject({
        method: 'PATCH',
        url: `/api/shares/${shareId}/access`,
        headers: { cookie: cookieHeader, 'content-type': 'application/json' },
        payload: JSON.stringify({
          access: 'invited',
          default_role: 'interact',
          invite_email: 'friend@example.com',
          invite_role: 'view',
        }),
      })
      expect(patched.statusCode).toBe(200)
      const patchedState = JSON.parse(patched.body) as {
        access: string
        defaultRole: string
        acl: Array<{ subject: string; role: string }>
      }
      expect(patchedState.access).toBe('invited')
      expect(patchedState.defaultRole).toBe('interact')
      expect(patchedState.acl).toEqual([
        expect.objectContaining({ subject: 'friend@example.com', role: 'view' }),
      ])

      const badPatch = await server.inject({
        method: 'PATCH',
        url: `/api/shares/${shareId}/access`,
        headers: { cookie: cookieHeader, 'content-type': 'application/json' },
        payload: JSON.stringify({ defaultRole: 'owner' }),
      })
      expect(badPatch.statusCode).toBe(400)
      expect(JSON.parse(badPatch.body)).toMatchObject({
        ok: false,
        error: { code: 'bad_request' },
      })

      const invite = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/invite-links`,
        headers: { cookie: cookieHeader, 'content-type': 'application/json' },
        payload: JSON.stringify({ role: 'interact', max_uses: 2, ttl_hours: 1 }),
      })
      expect(invite.statusCode).toBe(200)
      const created = JSON.parse(invite.body) as {
        ok: boolean
        link: { id: string; token: string; role: string; maxUses: number; url: string }
      }
      expect(created.ok).toBe(true)
      expect(created.link).toMatchObject({ role: 'interact', maxUses: 2 })
      expect(created.link.url).toContain(`invite=${created.link.token}`)

      const listAfterInvite = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/access`,
        headers: { cookie: cookieHeader },
      })
      expect((JSON.parse(listAfterInvite.body) as { links: unknown[] }).links).toHaveLength(1)

      const revoke = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${shareId}/invite-links/${created.link.id}`,
        headers: { cookie: cookieHeader },
      })
      expect(revoke.statusCode).toBe(200)
      expect(JSON.parse(revoke.body)).toEqual({ ok: true, revoked: true })

      const guestInvite = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/invite-links`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ role: 'interact' }),
      })
      expect(guestInvite.statusCode).toBe(401)
    } finally {
      await server.close()
    }
  })
})
