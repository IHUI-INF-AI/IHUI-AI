import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'

let root = ''
let work = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-reads-'))
  work = join(root, 'work')
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function runtimeConfigOf(html: string): Record<string, unknown> {
  const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(html)
  if (!m) throw new Error('runtime config missing')
  return JSON.parse(m[1]!) as Record<string, unknown>
}

async function sharePublic(id: string, caller: { dir: string; agent: string }) {
  const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
  const shareId = (shared.structuredContent as { shareId?: string }).shareId
  if (!shareId) throw new Error(`share_artifact failed: ${JSON.stringify(shared)}`)
  return shareId
}

describe('shared-page cross-share reads', () => {
  it('forwards only public share sources and serves read-only get/query on the target copy', async () => {
    const server = Fastify()
    await server.register(magpieArtifactsPageRoutes)
    const caller = { dir: work, agent: 'claude' }
    const visitor = 'visitorREADS000000000'
    try {
      const target = await publishArtifact(
        {
          html: '<!doctype html><html><body>target</body></html>',
          capabilities: {
            db: {
              rules: [
                { path: 'public', read: 'view', write: 'owner' },
                { path: 'private', read: 'owner', write: 'owner' },
              ],
            },
          },
        },
        caller,
      )
      const targetId = target.meta.id
      await artifactData(targetId, 'set', { path: 'public/p1', data: { v: 1 } })
      await artifactData(targetId, 'set', { path: 'public/p2', data: { v: 2 } })
      await artifactData(targetId, 'set', { path: 'private/secret', data: { s: 1 } })
      await artifactData(targetId, 'set', {
        path: `data/users/v-${visitor}/note`,
        data: { mine: 1 },
      })
      const targetShareId = await sharePublic(targetId, caller)

      const invitedTarget = await publishArtifact(
        {
          html: '<!doctype html><html><body>invited target</body></html>',
          capabilities: { db: {} },
        },
        caller,
      )
      const invitedShareId = await sharePublic(invitedTarget.meta.id, caller)
      await callArtifactsMcpTool(
        'share_artifact',
        { id: invitedTarget.meta.id, action: 'set_access', access: 'invited' },
        caller,
      )

      const source = await publishArtifact(
        {
          html: '<!doctype html><html><body>source</body></html>',
          capabilities: {
            db: {},
            reads: {
              sources: {
                peer: targetShareId,
                invited: invitedShareId,
                raw: targetId,
                bogus: 'not a share id',
              },
            },
          },
        },
        caller,
      )
      const sourceShareId = await sharePublic(source.meta.id, caller)
      const page = await server.inject({ method: 'GET', url: `/s/${sourceShareId}/` })
      expect(page.statusCode).toBe(200)
      const cfg = runtimeConfigOf(page.body)
      expect(cfg.caps).toMatchObject({ reads: { sources: { peer: targetShareId } } })
      const readsCaps = (cfg.caps as { reads?: { sources?: Record<string, string> } }).reads
      expect(readsCaps?.sources).toEqual({ peer: targetShareId })
      const token = String(cfg.token)
      const reads = async (body: Record<string, unknown>) => {
        const res = await server.inject({
          method: 'POST',
          url: `/api/shares/${sourceShareId}/rt/_api/reads`,
          headers: { 'content-type': 'text/plain' },
          payload: JSON.stringify({ t: token, ...body }),
        })
        return { status: res.statusCode, json: JSON.parse(res.body) as Record<string, unknown> }
      }

      expect(await reads({ alias: 'peer', op: 'get', path: 'public/p1' })).toMatchObject({
        status: 200,
        json: { doc: { id: 'p1', data: { v: 1 } } },
      })
      expect(await reads({ alias: 'peer', op: 'get', path: 'private/secret' })).toEqual({
        status: 200,
        json: { doc: null },
      })
      expect(
        await reads({
          alias: 'peer',
          op: 'get',
          path: `data/users/v-${visitor}/note`,
        }),
      ).toEqual({ status: 200, json: { doc: null } })
      expect(
        await reads({ alias: 'peer', op: 'query', collection: 'public', orderBy: 'v' }),
      ).toMatchObject({
        status: 200,
        json: { docs: [{ id: 'p1' }, { id: 'p2' }] },
      })
      expect(await reads({ alias: 'peer', op: 'query', collection: 'private' })).toEqual({
        status: 200,
        json: { docs: [], partial: false },
      })
      expect(await reads({ alias: 'peer', op: 'set', path: 'public/p1', data: {} })).toEqual({
        status: 400,
        json: {
          error: {
            code: 'invalid_argument',
            message: 'reads is read-only: "set" is not supported',
          },
        },
      })
      expect((await reads({ alias: 'invited', op: 'get', path: 'public/p1' })).status).toBe(403)
      expect((await reads({ alias: 'raw', op: 'get', path: 'public/p1' })).status).toBe(403)
      expect(
        (
          await server.inject({
            method: 'POST',
            url: `/api/shares/${sourceShareId}/rt/_api/reads`,
            headers: { 'content-type': 'text/plain' },
            payload: JSON.stringify({
              t: 'bad-token',
              alias: 'peer',
              op: 'get',
              path: 'public/p1',
            }),
          })
        ).statusCode,
      ).toBe(403)

      await callArtifactsMcpTool(
        'share_artifact',
        { id: targetId, action: 'set_access', access: 'invited' },
        caller,
      )
      expect((await reads({ alias: 'peer', op: 'get', path: 'public/p1' })).status).toBe(403)
    } finally {
      await server.close()
    }
  })
})
