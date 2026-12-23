import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'

const { sentEmails } = vi.hoisted(() => ({ sentEmails: [] as Array<Record<string, unknown>> }))
vi.mock('../src/services/email-service.js', () => ({
  sendEmail: vi.fn(async (opts: Record<string, unknown>) => {
    sentEmails.push(opts)
    return { sent: true, stub: false, provider: 'smtp' }
  }),
}))

let root = ''
let work = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  sentEmails.length = 0
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-account-'))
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

function cookieOf(headers: Record<string, unknown>, name: string): string {
  const raw = headers['set-cookie']
  const all = Array.isArray(raw) ? raw.join('\n') : String(raw ?? '')
  const m = new RegExp(`${name}=([^;\\n]+)`).exec(all)
  return m?.[1] ?? ''
}

describe('cross-share email account (batch 410)', () => {
  it('recognizes a verified email account on another invited share and binds its ACL role', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const makeShared = async (title: string) => {
        const pub = await publishArtifact(
          {
            html: `<!doctype html><title>${title}</title><p>${title}</p>`,
            capabilities: { db: {} },
          },
          caller,
        )
        const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
        const shareId = (shared.structuredContent as { shareId: string }).shareId
        await callArtifactsMcpTool(
          'share_artifact',
          { id: pub.meta.id, action: 'set_access', access: 'invited' },
          caller,
        )
        return { pub, shareId }
      }

      const a = await makeShared('Account A')
      const b = await makeShared('Account B')
      const c = await makeShared('Account C')
      await callArtifactsMcpTool(
        'share_artifact',
        {
          id: a.pub.meta.id,
          action: 'set_access',
          invite_email: 'bob@example.com',
          invite_role: 'edit',
        },
        caller,
      )
      await callArtifactsMcpTool(
        'share_artifact',
        {
          id: b.pub.meta.id,
          action: 'set_access',
          invite_email: 'bob@example.com',
          invite_role: 'edit',
        },
        caller,
      )
      await callArtifactsMcpTool(
        'share_artifact',
        {
          id: c.pub.meta.id,
          action: 'set_access',
          invite_email: 'carol@example.com',
          invite_role: 'view',
        },
        caller,
      )

      const visitorA = 'accountvisitor00001'
      const send = await server.inject({
        method: 'POST',
        url: `/api/shares/${a.shareId}/visitors/email`,
        headers: { cookie: `magpie_visitor_${a.shareId}=${visitorA}` },
        payload: { email: 'bob@example.com' },
      })
      expect(send.statusCode).toBe(200)
      const challenge = (JSON.parse(send.body) as { challenge: string }).challenge
      const code = /\b(\d{6})\b/.exec(String(sentEmails[0]!.text ?? ''))![1]!
      const verify = await server.inject({
        method: 'POST',
        url: `/api/shares/${a.shareId}/visitors/email/verify`,
        headers: { cookie: `magpie_visitor_${a.shareId}=${visitorA}` },
        payload: { email: 'bob@example.com', code, challenge },
      })
      expect(verify.statusCode).toBe(200)
      const accountToken = cookieOf(verify.headers as Record<string, unknown>, 'magpie_account')
      expect(accountToken.split('.')).toHaveLength(3)

      const pageB = await server.inject({
        method: 'GET',
        url: `/s/${b.shareId}/`,
        headers: { accept: 'text/html', cookie: `magpie_account=${accountToken}` },
      })
      expect(pageB.statusCode).toBe(200)
      const visitorB = cookieOf(
        pageB.headers as Record<string, unknown>,
        `magpie_visitor_${b.shareId}`,
      )
      expect(visitorB).toBeTruthy()
      const cfgB = runtimeConfigOf(pageB.body)
      expect(cfgB.viewer).toMatchObject({ guest: false, owner: false, canEdit: true })
      const writeB = await server.inject({
        method: 'POST',
        url: `/api/shares/${b.shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({
          t: cfgB.token,
          op: 'set',
          path: 'items/account',
          data: { n: 12345 },
        }),
      })
      expect(writeB.statusCode).toBe(200)

      const pageC = await server.inject({
        method: 'GET',
        url: `/s/${c.shareId}/`,
        headers: { accept: 'text/html', cookie: `magpie_account=${accountToken}` },
      })
      expect(pageC.statusCode).toBe(403)

      const forged = `${accountToken.slice(0, accountToken.lastIndexOf('.') + 1)}${'0'.repeat(64)}`
      const forgedPage = await server.inject({
        method: 'GET',
        url: `/s/${b.shareId}/`,
        headers: { accept: 'text/html', cookie: `magpie_account=${forged}` },
      })
      expect(forgedPage.statusCode).toBe(403)

      const signOut = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${b.shareId}/visitors/me`,
        headers: {
          cookie: `magpie_account=${accountToken}; magpie_visitor_${b.shareId}=${visitorB}`,
        },
      })
      expect(signOut.statusCode).toBe(200)
      expect(JSON.parse(signOut.body)).toMatchObject({ ok: true, accountRevoked: true })
      const cleared = Array.isArray(signOut.headers['set-cookie'])
        ? signOut.headers['set-cookie'].join('\n')
        : String(signOut.headers['set-cookie'] ?? '')
      expect(cleared).toContain('magpie_account=;')

      const replay = await server.inject({
        method: 'GET',
        url: `/s/${b.shareId}/`,
        headers: { accept: 'text/html', cookie: `magpie_account=${accountToken}` },
      })
      expect(replay.statusCode).toBe(403)
    } finally {
      await server.close()
    }
  })
})
