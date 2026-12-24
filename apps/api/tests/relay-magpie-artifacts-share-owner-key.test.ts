import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  createShareOwnerLink,
  exchangeShareOwnerCode,
  shareArtifactLatest,
} from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-share-owner-key-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevPublic = process.env.RELAY_MAGPIE_PUBLIC_URL
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://share.test'
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevPublic === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
  else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublic
  rmSync(root, { recursive: true, force: true })
})

async function ownerKeyFor(artifactId: string, shareId: string): Promise<string> {
  const link = await createShareOwnerLink(artifactId)
  const code = link.url.split('#owner=')[1] || ''
  const out = await exchangeShareOwnerCode(shareId, decodeURIComponent(code))
  return out.visitor
}

describe('Magpie Artifacts 店主 X-Owner-Key 与管理面板', () => {
  it('店主密钥可访问受邀分享与访问管理接口，普通访客 401', async () => {
    const published = await publishArtifact({
      html: '<!doctype html><article><h1>owner page</h1></article>',
    })
    const id = published.meta.id
    const share = await shareArtifactLatest(id)
    const ownerKey = await ownerKeyFor(id, share.id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()

    const page = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/`,
      headers: { 'x-owner-key': ownerKey },
    })
    expect(page.statusCode).toBe(200)
    expect(page.body).toContain('"owner":true')
    expect(page.body).toContain('id="mss-access-modal"')
    expect(page.body).toContain('访问管理')
    expect(page.body).toContain('X-Owner-Key')
    expect(page.body).toContain('已创建邀请链接')

    const noKey = await app.inject({
      method: 'GET',
      url: `/api/shares/${share.id}/access`,
    })
    expect(noKey.statusCode).toBe(401)

    const badKey = await app.inject({
      method: 'GET',
      url: `/api/shares/${share.id}/access`,
      headers: { 'x-owner-key': 'aaaaaaaaaaaaaaaaaaaaaaaa' },
    })
    expect(badKey.statusCode).toBe(401)

    const shown = await app.inject({
      method: 'GET',
      url: `/api/shares/${share.id}/access`,
      headers: { 'x-owner-key': ownerKey },
    })
    expect(shown.statusCode).toBe(200)
    expect(shown.json()).toMatchObject({ access: 'anyone', defaultRole: 'view' })

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/shares/${share.id}/access`,
      headers: { 'x-owner-key': ownerKey },
      payload: {
        access: 'invited',
        default_role: 'comment',
        comments: true,
        invite_email: 'friend@example.com',
        invite_role: 'edit',
      },
    })
    expect(patched.statusCode).toBe(200)
    expect(patched.json()).toMatchObject({
      access: 'invited',
      defaultRole: 'comment',
      comments: true,
      acl: [{ subject: 'friend@example.com', role: 'edit' }],
    })

    // 无需 Cookie，仅凭 X-Owner-Key 就能以店主身份打开受邀页面。
    const invitedWithKey = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/`,
      headers: { 'x-owner-key': ownerKey, accept: 'text/html' },
    })
    expect(invitedWithKey.statusCode).toBe(200)
    expect(invitedWithKey.body).toContain('owner page')

    const created = await app.inject({
      method: 'POST',
      url: `/api/shares/${share.id}/invite-links`,
      headers: { 'x-owner-key': ownerKey },
      payload: { role: 'view', maxUses: 2, ttlHours: 1 },
    })
    expect(created.statusCode).toBe(200)
    const link = created.json().link as { id: string; url: string }
    expect(link.id).toBeTruthy()
    expect(link.url).toContain('?invite=')

    const revoked = await app.inject({
      method: 'DELETE',
      url: `/api/shares/${share.id}/invite-links/${link.id}`,
      headers: { 'x-owner-key': ownerKey },
    })
    expect(revoked.statusCode).toBe(200)
    expect(revoked.json()).toMatchObject({ ok: true, revoked: true })
  })
})
