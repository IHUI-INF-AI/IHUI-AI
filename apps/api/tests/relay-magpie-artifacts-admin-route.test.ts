import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => undefined,
}))

import relayArtifactsAdminRoutes from '../src/routes/admin/relay-artifacts.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-admin-artifacts-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

describe('管理员 Magpie Artifacts 接口', () => {
  it('列表、元信息、复制与清空复用管理服务', async () => {
    const app = Fastify()
    await app.register(relayArtifactsAdminRoutes, { prefix: '/api/admin' })
    await app.ready()

    const published = await publishArtifact({
      html: '<!doctype html><title>Admin Artifact</title><p>one</p>',
      capabilities: { db: {} },
    })
    const id = published.meta.id
    await artifactData(id, 'set', { path: 'items/a.json', data: { ok: true } })

    const list = await app.inject({ method: 'GET', url: '/api/admin/relay/artifacts' })
    expect(list.statusCode).toBe(200)
    expect(list.headers['cache-control']).toBe('no-store')
    const listed = list.json() as {
      code: number
      data: { artifacts: Array<{ id: string; title: string; dbDocs: number }> }
    }
    expect(listed.code).toBe(0)
    expect(listed.data.artifacts[0]).toMatchObject({ id, title: 'Admin Artifact', dbDocs: 1 })

    const renamed = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/meta',
      payload: { id, title: 'Renamed', folder: 'reports', pinned: true, archived: true },
    })
    expect(renamed.statusCode).toBe(200)
    expect(renamed.json()).toMatchObject({
      code: 0,
      data: { id, title: 'Renamed', folder: 'reports', pinned: true, archived: true },
    })

    const filtered = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/artifacts?pinned=true&archived=true&folder=reports',
    })
    expect(filtered.statusCode).toBe(200)
    expect((filtered.json() as { data: { artifacts: unknown[] } }).data.artifacts).toHaveLength(1)

    const duplicated = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/duplicate',
      payload: { id },
    })
    expect(duplicated.statusCode).toBe(200)
    const dup = duplicated.json() as { code: number; data: { id: string; title: string } }
    expect(dup.code).toBe(0)
    expect(dup.data.id).not.toBe(id)
    expect(dup.data.title).toBe('Renamed (copy)')

    const cleared = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/clear',
      payload: { id, what: 'db' },
    })
    expect(cleared.statusCode).toBe(200)
    expect(cleared.json()).toMatchObject({
      code: 0,
      data: { cleared: 1, stats: { dbDocs: 0 } },
    })

    const missingId = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/meta',
      payload: { title: 'x' },
    })
    expect(missingId.statusCode).toBe(400)
    expect(missingId.headers['cache-control']).toBe('no-store')

    const badWhat = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/clear',
      payload: { id, what: 'all' },
    })
    expect(badWhat.statusCode).toBe(400)

    const notFound = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/duplicate',
      payload: { id: 'missing' },
    })
    expect(notFound.statusCode).toBe(404)
  })
})
