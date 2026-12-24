import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  createShareInviteLink,
  setShareAccess,
  shareArtifactLatest,
} from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-oembed-'))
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

describe('Magpie Artifacts 分享页 oEmbed 与嵌入边界', () => {
  it('公开分享返回 oEmbed 卡片并允许外站内嵌，受邀分享不泄露且禁止内嵌', async () => {
    const published = await publishArtifact({
      html: '<!doctype html><title>Embed Artifact</title><h1>embed me</h1>',
      description: 'embed description',
    })
    const id = published.meta.id
    const share = await shareArtifactLatest(id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()

    const missing = await app.inject({ method: 'GET', url: '/api/oembed' })
    expect(missing.statusCode).toBe(400)

    const unknown = await app.inject({
      method: 'GET',
      url: `/api/oembed?url=${encodeURIComponent('https://share.test/s/aaaaaaaaaaaaaaaaaaaaaa/')}`,
    })
    expect(unknown.statusCode).toBe(404)

    const oembed = await app.inject({
      method: 'GET',
      url: `/api/oembed?url=${encodeURIComponent(share.url)}`,
    })
    expect(oembed.statusCode).toBe(200)
    expect(oembed.headers['access-control-allow-origin']).toBe('*')
    expect(oembed.headers['cache-control']).toContain('max-age=300')
    expect(oembed.json()).toMatchObject({
      version: '1.0',
      type: 'rich',
      provider_name: 'IHUI AI',
      title: 'Embed Artifact',
      description: 'embed description',
      url: `${share.url}/`,
      thumbnail_url: `${share.url}/og.svg`,
      width: 960,
      height: 640,
    })
    expect(oembed.json().html).toContain(`${share.url}/?embed=1`)
    expect(oembed.json().html).toContain('<iframe')

    const page = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/`,
    })
    expect(page.statusCode).toBe(200)
    expect(page.headers['content-security-policy']).toContain('frame-ancestors *')

    await setShareAccess(id, { access: 'invited' })

    const hidden = await app.inject({
      method: 'GET',
      url: `/api/oembed?url=${encodeURIComponent(share.url)}`,
    })
    expect(hidden.statusCode).toBe(404)

    const link = await createShareInviteLink(id, { role: 'view', maxUses: 1 }, process.env)
    const invitedPage = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/?invite=${encodeURIComponent(link.token || '')}`,
    })
    expect(invitedPage.statusCode).toBe(200)
    expect(invitedPage.headers['content-security-policy']).toContain("frame-ancestors 'none'")

    const gated = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/`,
      headers: { accept: 'text/html' },
    })
    expect(gated.statusCode).toBe(403)
    expect(gated.headers['content-security-policy']).toContain("frame-ancestors 'none'")
  })
})
