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
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-device-'))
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

describe('shared artifact visitor device sign-out (batch 409)', () => {
  it('revokes only the current device token and clears its cookies', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><title>Device</title><p>device</p>',
          capabilities: { db: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const vName = `magpie_visitor_${shareId}`
      const dName = `magpie_device_${shareId}`

      const first = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { accept: 'text/html' },
      })
      expect(first.statusCode).toBe(200)
      const visitor = cookieOf(first.headers as Record<string, unknown>, vName)
      const device1 = cookieOf(first.headers as Record<string, unknown>, dName)
      expect(visitor).toBeTruthy()
      expect(device1).toBeTruthy()
      const cfg1 = runtimeConfigOf(first.body)
      expect(String(cfg1.token).split('.')).toHaveLength(3)

      const second = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { accept: 'text/html', cookie: `${vName}=${visitor}` },
      })
      const device2 = cookieOf(second.headers as Record<string, unknown>, dName)
      expect(device2).toBeTruthy()
      expect(device2).not.toBe(device1)
      const cfg2 = runtimeConfigOf(second.body)

      const writeOld = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: cfg1.token, op: 'get', path: 'items/d1' }),
      })
      expect(writeOld.statusCode).toBe(200)

      const out = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${shareId}/visitors/me`,
        headers: { cookie: `${vName}=${visitor}; ${dName}=${device1}` },
      })
      expect(out.statusCode).toBe(200)
      expect(JSON.parse(out.body)).toMatchObject({ ok: true, revoked: true })
      const clearCookies = String(out.headers['set-cookie'] ?? '')
      expect(clearCookies).toContain(`magpie_device_${shareId}=;`)
      expect(clearCookies).toContain('Max-Age=0')

      const oldToken = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: cfg1.token, op: 'get', path: 'items/d1' }),
      })
      expect(oldToken.statusCode).toBe(403)

      const otherDevice = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/_api/db`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: cfg2.token, op: 'get', path: 'items/d1' }),
      })
      expect(otherDevice.statusCode).toBe(200)

      const again = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { accept: 'text/html' },
      })
      expect(again.statusCode).toBe(200)
      expect(cookieOf(again.headers as Record<string, unknown>, dName)).not.toBe(device1)
    } finally {
      await server.close()
    }
  })
})
