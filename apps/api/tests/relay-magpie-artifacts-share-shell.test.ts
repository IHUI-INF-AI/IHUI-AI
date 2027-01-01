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
  root = mkdtempSync(join(tmpdir(), 'magpie-share-shell-'))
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

describe('Magpie Artifacts 分享页访客外壳', () => {
  it('注入紧凑菜单、二维码、Remix 与源码查看，并支持 raw 与 embed 模式', async () => {
    const published = await publishArtifact({
      html: '<!doctype html><html><body><title>Shell Artifact</title><h1>shell page</h1></body></html>',
      files: { 'app.js': { text: 'console.log("hello shell")' } },
    })
    const id = published.meta.id
    const share = await shareArtifactLatest(id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()

    const page = await app.inject({ method: 'GET', url: `/s/${share.id}/` })
    expect(page.statusCode).toBe(200)
    const html = page.body
    expect(html).toContain('data-magpie-share-shell')
    expect(html).toContain('id="mss-more"')
    expect(html).toContain('aria-label="页面菜单"')
    expect(html).toContain('id="mss-remix-modal"')
    expect(html).toContain('id="mss-qr-modal"')
    expect(html).toContain('id="mss-source-modal"')
    expect(html).toContain('<svg')
    expect(html).toContain('magpie://artifacts/import?url=')
    expect(html).toContain('magpie artifacts import ')
    expect(html).toContain('app.js')
    expect(html).toContain('?raw=1')
    expect(html).toContain('data-mss-theme="dark"')
    expect(html).toContain('data-mss-width="400"')
    expect(html).not.toContain('&lt;script data-magpie-share-shell')
    const shellScript = html.match(/<script data-magpie-share-shell>([\s\S]*?)<\/script>/)
    expect(shellScript).toBeTruthy()
    expect(() => new Function(shellScript![1]!)).not.toThrow()

    const embed = await app.inject({ method: 'GET', url: `/s/${share.id}/?embed=1` })
    expect(embed.statusCode).toBe(200)
    expect(embed.body).not.toContain('data-magpie-share-shell')
    expect(embed.body).toContain('shell page')
    expect(embed.body).toContain('data-ihui-fonts="v1"')
    expect(embed.body).toContain('HarmonyOS Sans SC UI')
    expect(embed.body).toContain(`href="/s/${share.id}/_libs/fonts.css"`)

    const raw = await app.inject({ method: 'GET', url: `/s/${share.id}/index.html?raw=1` })
    expect(raw.statusCode, raw.body).toBe(200)
    expect(raw.headers['content-type']).toContain('text/plain')
    expect(raw.body).not.toContain('data-magpie-share-shell')
    expect(raw.body).toContain('shell page')

    const aux = await app.inject({ method: 'GET', url: `/s/${share.id}/app.js?raw=1` })
    expect(aux.statusCode).toBe(200)
    expect(aux.body).toContain('hello shell')

    await setShareAccess(id, { access: 'invited' })
    const link = await createShareInviteLink(id, { role: 'view', maxUses: 1 }, process.env)
    const invited = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/?invite=${encodeURIComponent(link.token || '')}`,
    })
    expect(invited.statusCode).toBe(200)
    expect(invited.body).toContain('"invite":"' + link.token)
    expect(invited.body).toContain('bundleHref')
    expect(invited.body).toContain('?invite=')
  })
})
