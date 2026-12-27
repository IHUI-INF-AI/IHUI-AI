import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdminWithoutTotp: async () => undefined,
}))

import relayArtifactsAdminRoutes from '../src/routes/admin/relay-artifacts.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { shareArtifactLatest } from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined
let prevPublicUrl: string | undefined
let prevShareSite: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-admin-artifacts-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevPublicUrl = process.env.RELAY_MAGPIE_PUBLIC_URL
  prevShareSite = process.env.MAGPIE_SHARE_SITE
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://share.test'
  delete process.env.MAGPIE_SHARE_SITE
})

afterEach(() => {
  vi.unstubAllGlobals()
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevPublicUrl === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
  else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublicUrl
  if (prevShareSite === undefined) delete process.env.MAGPIE_SHARE_SITE
  else process.env.MAGPIE_SHARE_SITE = prevShareSite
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

  it('分享站点、内置类型模板与导入分享复用分享/类型服务', async () => {
    const app = Fastify()
    await app.register(relayArtifactsAdminRoutes, { prefix: '/api/admin' })
    await app.ready()

    const site0 = await app.inject({ method: 'GET', url: '/api/admin/relay/artifacts/share-site' })
    expect(site0.statusCode).toBe(200)
    expect(site0.json()).toMatchObject({
      code: 0,
      data: { site: 'https://share.test', configured: '', envOverride: false },
    })

    const saved = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-site',
      payload: { site: 'https://share.example.com/' },
    })
    expect(saved.statusCode).toBe(200)
    expect(saved.json()).toMatchObject({
      code: 0,
      data: { site: 'https://share.example.com', configured: 'https://share.example.com' },
    })

    const site1 = await app.inject({ method: 'GET', url: '/api/admin/relay/artifacts/share-site' })
    expect(site1.json()).toMatchObject({
      code: 0,
      data: { site: 'https://share.example.com', configured: 'https://share.example.com' },
    })

    const cleared = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-site',
      payload: { site: '' },
    })
    expect(cleared.json()).toMatchObject({
      code: 0,
      data: { configured: '', site: 'https://share.test' },
    })

    const badSite = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-site',
      payload: { site: 'http://share.example.com' },
    })
    expect(badSite.statusCode).toBe(400)

    const types = await app.inject({ method: 'GET', url: '/api/admin/relay/artifacts/types' })
    expect(types.statusCode).toBe(200)
    const typesBody = types.json() as {
      code: number
      data: { types: Array<{ id: string }>; guide: string }
    }
    expect(typesBody.code).toBe(0)
    expect(typesBody.data.types.length).toBeGreaterThanOrEqual(7)
    expect(typesBody.data.guide).toContain('docs')

    const docsOnly = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/artifacts/types?type=docs',
    })
    expect(docsOnly.statusCode).toBe(200)
    expect(docsOnly.json()).toMatchObject({
      code: 0,
      data: { types: [{ id: 'docs' }] },
    })

    const unknownType = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/artifacts/types?type=nope',
    })
    expect(unknownType.statusCode).toBe(400)

    const created = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/new',
      payload: { type: 'docs', title: 'Batch 506 Doc' },
    })
    expect(created.statusCode).toBe(200)
    const createdBody = created.json() as {
      code: number
      data: { id: string; title: string; version: number; url: string }
    }
    expect(createdBody.code).toBe(0)
    expect(createdBody.data.title).toBe('Batch 506 Doc')
    expect(createdBody.data.version).toBe(1)
    expect(createdBody.data.url).toBe(`https://share.test/a/${createdBody.data.id}/`)

    const badNew = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/new',
      payload: { type: 'nope' },
    })
    expect(badNew.statusCode).toBe(400)

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        status: 200,
        ok: true,
        headers: new Headers(),
        text: async () =>
          JSON.stringify({
            title: 'Imported Doc',
            description: 'from share',
            version: 3,
            capabilities: { db: {} },
            files: [
              {
                path: 'index.html',
                contentBase64: Buffer.from('<!doctype html><title>Imported Doc</title>').toString(
                  'base64',
                ),
              },
            ],
            assets: [],
          }),
      })),
    )
    const imported = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/import',
      payload: { url: 'https://share.test/s/abcdefghijklmnop#invite=invite-token' },
    })
    expect(imported.statusCode).toBe(200)
    const importedBody = imported.json() as {
      code: number
      data: { imported: boolean; id: string; title: string; version: number; url: string }
    }
    expect(importedBody.code).toBe(0)
    expect(importedBody.data).toMatchObject({
      imported: true,
      title: 'Imported Doc',
      version: 1,
    })
    expect(importedBody.data.url).toBe(`https://share.test/a/${importedBody.data.id}/`)

    const missingUrl = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/import',
      payload: {},
    })
    expect(missingUrl.statusCode).toBe(400)
  })

  it('分享访问 ACL、邀请链接与撤销复用分享服务', async () => {
    const app = Fastify()
    await app.register(relayArtifactsAdminRoutes, { prefix: '/api/admin' })
    await app.ready()

    const published = await publishArtifact({
      html: '<!doctype html><title>Access Artifact</title><p>acl</p>',
    })
    const id = published.meta.id

    const unshared = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, comments: true },
    })
    expect(unshared.statusCode).toBe(409)

    await shareArtifactLatest(id, undefined, undefined, {})

    const updated = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: {
        id,
        access: 'invited',
        default_role: 'comment',
        comments: true,
        invite_email: 'friend@example.com',
        invite_role: 'edit',
      },
    })
    expect(updated.statusCode).toBe(200)
    expect(updated.json()).toMatchObject({
      code: 0,
      data: {
        id,
        access: 'invited',
        defaultRole: 'comment',
        comments: true,
        acl: [{ subject: 'friend@example.com', role: 'edit', label: 'friend@example.com' }],
      },
    })

    const shown = await app.inject({
      method: 'GET',
      url: `/api/admin/relay/artifacts/share-access?id=${encodeURIComponent(id)}`,
    })
    expect(shown.statusCode).toBe(200)
    expect(shown.json()).toMatchObject({
      code: 0,
      data: { id, access: 'invited', defaultRole: 'comment' },
    })

    const invite = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, action: 'invite', role: 'view', max_uses: 2, ttl_hours: 1 },
    })
    expect(invite.statusCode).toBe(200)
    const inviteBody = invite.json() as {
      code: number
      data: { id: string; artifactId: string; url: string; role: string; maxUses: number }
    }
    expect(inviteBody.code).toBe(0)
    expect(inviteBody.data.artifactId).toBe(id)
    expect(inviteBody.data.role).toBe('view')
    expect(inviteBody.data.maxUses).toBe(2)
    expect(inviteBody.data.url).toContain('?invite=')

    const revoked = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, action: 'revoke', linkId: inviteBody.data.id },
    })
    expect(revoked.statusCode).toBe(200)
    expect(revoked.json()).toMatchObject({ code: 0, data: { id, revoked: true } })

    const again = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, action: 'revoke', linkId: inviteBody.data.id },
    })
    expect(again.json()).toMatchObject({ code: 0, data: { revoked: false } })

    const missingLink = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, action: 'revoke' },
    })
    expect(missingLink.statusCode).toBe(400)

    const badAction = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, action: 'weird' },
    })
    expect(badAction.statusCode).toBe(400)

    const badComments = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/artifacts/share-access',
      payload: { id, comments: 'yes' },
    })
    expect(badComments.statusCode).toBe(400)

    const missingId = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/artifacts/share-access',
    })
    expect(missingId.statusCode).toBe(400)
  })

  it('管理接口挂 requireAdminWithoutTotp（只免 TOTP，仍保留人用 JWT + 系统管理员校验）', () => {
    const src = readFileSync(
      fileURLToPath(new URL('../src/routes/admin/relay-artifacts.ts', import.meta.url)),
      'utf8',
    )
    expect(src).toContain(
      "import { requireAdminWithoutTotp } from '../../plugins/require-permission.js'",
    )
    expect(src).toContain("server.addHook('preHandler', requireAdminWithoutTotp)")
    expect(src).not.toMatch(/\brequireAdmin\b/)
  })
})
