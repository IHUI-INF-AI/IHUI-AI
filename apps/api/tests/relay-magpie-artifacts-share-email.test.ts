import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { artifactFolder, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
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
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-email-'))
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

describe('shared artifact visitor email verification (batch 404)', () => {
  it('verifies an email once, grants the email ACL role, and reuses the account on another device', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Email</title><p>email</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const access = await callArtifactsMcpTool(
        'share_artifact',
        {
          id: pub.meta.id,
          action: 'set_access',
          access: 'invited',
          invite_email: 'Alice@Example.com ',
          invite_role: 'edit',
        },
        caller,
      )
      expect(access.isError).not.toBe(true)

      const guest = 'guestvisitor000000001'
      const cookie = `magpie_visitor_${shareId}=${guest}`
      const landing = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie, accept: 'text/html' },
      })
      expect(landing.statusCode).toBe(403)
      expect(landing.headers['content-security-policy']).toContain("script-src 'nonce-")
      expect(landing.body).toContain('id="ef"')
      expect(landing.body).toContain('id="cf"')
      expect(landing.body).toContain('/visitors/email')
      expect(landing.body).toContain('Verify email')
      expect(landing.body).toContain('Request access')
      const badEmail = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email`,
        headers: { cookie },
        payload: { email: 'not-an-email' },
      })
      expect(badEmail.statusCode).toBe(400)

      const asked = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email`,
        headers: { cookie },
        payload: { email: 'Alice@Example.com ' },
      })
      expect(asked.statusCode).toBe(200)
      const askedJson = JSON.parse(asked.body) as {
        ok: boolean
        mail: boolean
        expiresIn: number
        challenge: string
      }
      expect(askedJson).toMatchObject({ ok: true, mail: true, expiresIn: 600 })
      expect(askedJson.challenge).toMatch(/^[a-f0-9]+$/)
      expect(sentEmails).toHaveLength(1)
      expect(sentEmails[0]!.to).toBe('alice@example.com')
      const codeMatch = /\b(\d{6})\b/.exec(String(sentEmails[0]!.text ?? ''))
      expect(codeMatch).not.toBeNull()
      const code = codeMatch![1]!
      const wrongCode = code === '000000' ? '111111' : '000000'

      const wrong = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email/verify`,
        headers: { cookie },
        payload: { email: 'alice@example.com', code: wrongCode, challenge: askedJson.challenge },
      })
      expect(wrong.statusCode).toBe(400)

      const verified = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email/verify`,
        headers: { cookie },
        payload: { email: 'alice@example.com', code, challenge: askedJson.challenge },
      })
      expect(verified.statusCode).toBe(200)
      expect(JSON.parse(verified.body)).toMatchObject({
        ok: true,
        verified: true,
        visitor: guest,
      })
      const verifyCookies = Array.isArray(verified.headers['set-cookie'])
        ? verified.headers['set-cookie'].join('\n')
        : String(verified.headers['set-cookie'] ?? '')
      expect(verifyCookies).not.toContain(`magpie_visitor_${shareId}=`)
      expect(verifyCookies).toContain('magpie_account=')

      const page = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie },
      })
      expect(page.statusCode).toBe(200)
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.viewer).toMatchObject({
        id: `v-${guest}`,
        guest: false,
        canEdit: true,
        owner: false,
      })

      const second = 'secondvisitor00000002'
      const secondCookie = `magpie_visitor_${shareId}=${second}`
      const askedSecond = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email`,
        headers: { cookie: secondCookie },
        payload: { email: 'alice@example.com' },
      })
      expect(askedSecond.statusCode).toBe(200)
      const secondJson = JSON.parse(askedSecond.body) as { challenge: string }
      const secondCode = /\b(\d{6})\b/.exec(String(sentEmails[1]!.text ?? ''))![1]!
      const verifiedSecond = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email/verify`,
        headers: { cookie: secondCookie },
        payload: { email: 'alice@example.com', code: secondCode, challenge: secondJson.challenge },
      })
      expect(verifiedSecond.statusCode).toBe(200)
      expect(JSON.parse(verifiedSecond.body)).toMatchObject({ verified: true, visitor: guest })
      const setCookie = verifiedSecond.headers['set-cookie']
      const cookieText = Array.isArray(setCookie) ? setCookie.join('; ') : String(setCookie ?? '')
      expect(cookieText).toContain(`magpie_visitor_${shareId}=${guest}`)

      const secondPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { cookie: `magpie_visitor_${shareId}=${guest}` },
      })
      expect(secondPage.statusCode).toBe(200)
      expect(runtimeConfigOf(secondPage.body).viewer).toMatchObject({
        guest: false,
        canEdit: true,
      })

      for (let i = 0; i < 3; i++) {
        const more = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/visitors/email`,
          headers: { cookie },
          payload: { email: 'alice@example.com' },
        })
        expect(more.statusCode).toBe(200)
      }
      const limited = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email`,
        headers: { cookie },
        payload: { email: 'alice@example.com' },
      })
      expect(limited.statusCode).toBe(429)
      expect(limited.body).toContain('too many verification codes')
    } finally {
      await server.close()
    }
  })

  it('invalidates superseded codes, locks a challenge after five wrong tries, and rejects expired codes', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Security</title><p>security</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      await callArtifactsMcpTool(
        'share_artifact',
        {
          id: pub.meta.id,
          action: 'set_access',
          access: 'invited',
          invite_email: 'bob@example.com',
          invite_role: 'view',
        },
        caller,
      )
      const guest = 'securityvisitor00001'
      const cookie = `magpie_visitor_${shareId}=${guest}`
      const ask = async (email: string, index: number) => {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/visitors/email`,
          headers: { cookie },
          payload: { email },
        })
        expect(res.statusCode).toBe(200)
        const json = JSON.parse(res.body) as { challenge: string }
        const code = /\b(\d{6})\b/.exec(String(sentEmails[index]!.text ?? ''))![1]!
        return { challenge: json.challenge, code }
      }
      const verify = async (email: string, code: string, challenge: string) =>
        server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/visitors/email/verify`,
          headers: { cookie },
          payload: { email, code, challenge },
        })

      const first = await ask('bob@example.com', 0)
      const second = await ask('bob@example.com', 1)
      const superseded = await verify('bob@example.com', first.code, first.challenge)
      expect(superseded.statusCode).toBe(400)
      const latest = await verify('bob@example.com', second.code, second.challenge)
      expect(latest.statusCode).toBe(200)

      const third = await ask('bob@example.com', 2)
      const wrong = third.code === '000000' ? '111111' : '000000'
      for (let i = 0; i < 5; i++) {
        const res = await verify('bob@example.com', wrong, third.challenge)
        expect(res.statusCode).toBe(400)
      }
      const afterLock = await verify('bob@example.com', third.code, third.challenge)
      expect(afterLock.statusCode).toBe(400)

      const fourth = await ask('bob@example.com', 3)
      const sharePath = join(artifactFolder(pub.meta.id), 'share.json')
      const record = JSON.parse(readFileSync(sharePath, 'utf8')) as {
        emailChallenges: Array<{ id: string; exp: number }>
      }
      const target = record.emailChallenges.find((c) => c.id === fourth.challenge)
      expect(target).toBeTruthy()
      target!.exp = Date.now() - 1
      writeFileSync(sharePath, JSON.stringify(record, null, 2))
      const expired = await verify('bob@example.com', fourth.code, fourth.challenge)
      expect(expired.statusCode).toBe(400)
    } finally {
      await server.close()
    }
  })

  it('limits verification-code sends to 20 per network per hour (batch 408)', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Net</title><p>net</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      for (let i = 0; i < 20; i++) {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/visitors/email`,
          payload: { email: `net-user-${i}@example.com` },
        })
        expect(res.statusCode).toBe(200)
      }
      const blocked = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/visitors/email`,
        payload: { email: 'net-user-20@example.com' },
      })
      expect(blocked.statusCode).toBe(429)
      expect(sentEmails.length).toBe(20)
    } finally {
      await server.close()
    }
  })

  it('shares the 20/hour network code limit across different artifacts (batch 436)', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const ids: string[] = []
      for (const title of ['NetA', 'NetB']) {
        const pub = await publishArtifact(
          { html: `<!doctype html><title>${title}</title><p>${title}</p>` },
          caller,
        )
        const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
        ids.push((shared.structuredContent as { shareId: string }).shareId)
      }
      for (let i = 0; i < 20; i++) {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${ids[i % 2]}/visitors/email`,
          payload: { email: `cross-net-${i}@example.com` },
        })
        expect(res.statusCode).toBe(200)
      }
      const blocked = await server.inject({
        method: 'POST',
        url: `/api/shares/${ids[0]}/visitors/email`,
        payload: { email: 'cross-net-20@example.com' },
      })
      expect(blocked.statusCode).toBe(429)
      expect(blocked.body).toContain('too many verification codes from this network')
      expect(sentEmails.length).toBe(20)
    } finally {
      await server.close()
    }
  })

  it('caps verification code checks at 60/hour per network across artifacts (batch 436)', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const ids: string[] = []
      for (const title of ['CheckA', 'CheckB']) {
        const pub = await publishArtifact(
          { html: `<!doctype html><title>${title}</title><p>${title}</p>` },
          caller,
        )
        const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
        ids.push((shared.structuredContent as { shareId: string }).shareId)
      }
      const verify = (shareId: string) =>
        server.inject({
          method: 'POST',
          url: `/api/shares/${shareId}/visitors/email/verify`,
          headers: { cookie: `magpie_visitor_${shareId}=checkvisitor00000001` },
          payload: {
            email: 'check-user@example.com',
            code: '000000',
            challenge: 'abcdef0123456789',
          },
        })
      for (let i = 0; i < 60; i++) {
        const res = await verify(ids[i % 2]!)
        expect(res.statusCode).toBe(400)
      }
      const blocked = await verify(ids[1]!)
      expect(blocked.statusCode).toBe(429)
      expect(blocked.body).toContain('too many verification code checks from this network')
    } finally {
      await server.close()
    }
  })
})
