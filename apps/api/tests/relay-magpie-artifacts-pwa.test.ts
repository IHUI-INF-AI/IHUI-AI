import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactAppIconPng,
  artifactAppManifest,
  artifactAppName,
  injectArtifactPwaHead,
} from '../src/services/relay-magpie-artifacts-pwa.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellCsp,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-pwa-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

describe('artifact PWA app assets', () => {
  it('builds manifests, short names and valid deterministic PNG icons', () => {
    const id = 'a'.repeat(26)
    expect(artifactAppName('', id)).toEqual({ name: id, shortName: id.slice(0, 24) })
    const long = '这是一个非常非常长的制品标题用于验证短名截断到二十四个字符'
    const named = artifactAppName(long, id)
    expect(named.name).toBe(long)
    expect(Array.from(named.shortName)).toHaveLength(24)

    const manifest = artifactAppManifest(long, id)
    expect(manifest).toMatchObject({
      id: `/a/${id}/`,
      name: long,
      short_name: Array.from(long).slice(0, 24).join(''),
      start_url: `/a/${id}/`,
      scope: `/a/${id}/`,
      display: 'standalone',
    })
    expect((manifest.icons as Array<{ sizes: string }>).map((i) => i.sizes)).toEqual([
      '192x192',
      '512x512',
    ])

    for (const size of [192, 512]) {
      const png = artifactAppIconPng('演示 App', id, size)
      expect(png.subarray(0, 8)).toEqual(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
      expect(png.readUInt32BE(16)).toBe(size)
      expect(png.readUInt32BE(20)).toBe(size)
      expect(png.equals(artifactAppIconPng('演示 App', id, size))).toBe(true)
    }

    const injected = injectArtifactPwaHead(
      '<!doctype html><html><head><title>x</title></head><body></body></html>',
      id,
      false,
    )
    expect(injected).toContain(`/a/${id}/_api/app.webmanifest`)
    expect(injected).toContain(`/a/${id}/_api/app-sw.js`)
    const pinned = injectArtifactPwaHead('<head></head>', id, true)
    expect(pinned).not.toContain('rel="manifest"')
    expect(pinned).not.toContain('serviceWorker')
    expect(pinned).toContain(`/a/${id}/_api/app-icon-192.png`)
  })

  it('serves manifest, icons and service worker only at the newest folder', async () => {
    const title = '我的生产力看板这是一个很长的标题超过二十四个字'
    const p = await publishArtifact({
      html: `<!doctype html><html><head><title>${title}</title></head><body>app</body></html>`,
      capabilities: {},
    })
    const id = p.meta.id
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)

    const manifestRes = await app.inject({
      method: 'GET',
      url: `/a/${id}/_api/app.webmanifest`,
    })
    expect(manifestRes.statusCode).toBe(200)
    expect(manifestRes.headers['content-type']).toContain('application/manifest+json')
    expect(manifestRes.headers['cache-control']).toBe('no-cache')
    const manifest = JSON.parse(manifestRes.body) as {
      name: string
      short_name: string
      start_url: string
    }
    expect(manifest.name).toBe(title)
    expect(manifest.short_name).toBe(Array.from(title).slice(0, 24).join(''))
    expect(Array.from(manifest.short_name).length).toBeLessThanOrEqual(24)
    expect(manifest.start_url).toBe(`/a/${id}/`)

    for (const size of [192, 512]) {
      const iconRes = await app.inject({
        method: 'GET',
        url: `/a/${id}/_api/app-icon-${size}.png`,
      })
      expect(iconRes.statusCode).toBe(200)
      expect(iconRes.headers['content-type']).toBe('image/png')
      expect(iconRes.rawPayload.readUInt32BE(16)).toBe(size)
      expect(iconRes.rawPayload.readUInt32BE(20)).toBe(size)
    }

    const swRes = await app.inject({ method: 'GET', url: `/a/${id}/_api/app-sw.js` })
    expect(swRes.statusCode).toBe(200)
    expect(swRes.headers['content-type']).toContain('text/javascript')
    expect(swRes.headers['service-worker-allowed']).toBe(`/a/${id}/`)
    expect(swRes.body).toContain('skipWaiting')
    expect(swRes.body).toContain('navigate')
    expect(swRes.body).toContain('暂时连不上 Magpie')
    expect(swRes.body).toContain('data:font/woff2;base64,')
    expect(swRes.body).toContain('HarmonyOS Sans SC')
    expect(swRes.body).toContain('h1{font-weight:400}')
    expect(swRes.body).toContain('navigator.onLine!==false')
    expect(swRes.body).not.toContain('fetch(e.request).catch')

    for (const asset of ['app.webmanifest', 'app-icon-192.png', 'app-sw.js']) {
      expect(
        (await app.inject({ method: 'GET', url: `/a/${id}@1/_api/${asset}` })).statusCode,
      ).toBe(404)
    }
    expect(
      (await app.inject({ method: 'GET', url: `/_blob/../_api/app.webmanifest` })).statusCode,
    ).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: `/a/not-an-id/_api/app.webmanifest` })).statusCode,
    ).toBe(404)

    const latest = await app.inject({ method: 'GET', url: `/a/${id}/` })
    expect(latest.statusCode).toBe(200)
    expect(latest.headers['content-security-policy']).toContain("manifest-src 'self'")
    expect(latest.headers['content-security-policy']).toContain("worker-src 'self'")
    expect(latest.body).toContain(`/a/${id}/_api/app.webmanifest`)
    expect(latest.body).toContain(`/a/${id}/_api/app-sw.js`)
    expect(latest.body).toContain(`rel="icon"`)

    const pinned = await app.inject({ method: 'GET', url: `/a/${id}@1/` })
    expect(pinned.statusCode).toBe(200)
    expect(pinned.body).toContain(`rel="icon"`)
    expect(pinned.body).not.toContain(`rel="manifest"`)
    expect(pinned.body).not.toContain('serviceWorker')
    await app.close()
  })

  it('offers install as app inside the viewer shell only for the newest version', async () => {
    const id = 'b'.repeat(26)
    const html = artifactShellHtml(
      {
        id,
        version: 2,
        pinned: false,
        api: `/a/${id}`,
        base: '/a/',
        home: `/a/${id}/`,
        token: 'tk',
        title: '安装演示',
        app: `/a/${id}/_api`,
      },
      'nonce',
    )
    expect(html).toContain(`<link rel="manifest" href="/a/${id}/_api/app.webmanifest">`)
    expect(html).toContain(`/a/${id}/_api/app-icon-192.png`)
    expect(html).toContain('id="installDlg"')
    expect(html).toContain('id="installOk"')
    expect(html).toContain('id="installCancel"')
    const pinnedHtml = artifactShellHtml(
      {
        id,
        version: 2,
        pinned: true,
        api: `/a/${id}@2`,
        base: '/a/',
        home: `/a/${id}/`,
        token: 'tk',
        title: '安装演示',
        app: `/a/${id}/_api`,
      },
      'nonce',
    )
    expect(pinnedHtml).not.toContain('rel="manifest"')

    expect(ARTIFACT_SHELL_JS).toContain('beforeinstallprompt')
    expect(ARTIFACT_SHELL_JS).toContain('appinstalled')
    expect(ARTIFACT_SHELL_JS).toContain('#install')
    expect(ARTIFACT_SHELL_JS).toContain('serviceWorker')
    expect(ARTIFACT_SHELL_JS).toContain('app-sw.js')
    expect(ARTIFACT_SHELL_JS).toContain('Add to Dock')
    const csp = artifactShellCsp('nonce')
    expect(csp).toContain("font-src 'self'")
    expect(csp).toContain("manifest-src 'self'")
    expect(csp).toContain("worker-src 'self'")

    const p = await publishArtifact({
      html: '<!doctype html><html><head><title>Shell App</title></head><body>app</body></html>',
      capabilities: {},
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const shell = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(shell.statusCode).toBe(200)
    expect(shell.headers['content-security-policy']).toContain("font-src 'self'")
    expect(shell.headers['content-security-policy']).toContain("manifest-src 'self'")
    expect(shell.headers['content-security-policy']).toContain("worker-src 'self'")
    expect(shell.body).toContain('data-ihui-fonts="v1"')
    expect(shell.body).toContain(
      `<link rel="manifest" href="/a/${p.meta.id}/_api/app.webmanifest">`,
    )
    expect(shell.body).toContain('id="installDlg"')
    const configOf = (body: string) =>
      JSON.parse(/window\.__MAGPIE_SHELL__=(\{.*?\});<\/script>/.exec(body)?.[1] || '{}') as {
        app?: string
        pinned?: boolean
      }
    const shellConfig = configOf(shell.body)
    expect(shellConfig.app).toBe(`/a/${p.meta.id}/_api`)
    expect(shellConfig.pinned).toBe(false)

    const pinnedShell = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}@1/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(pinnedShell.statusCode).toBe(200)
    expect(pinnedShell.body).not.toContain('rel="manifest"')
    const pinnedConfig = configOf(pinnedShell.body)
    expect(pinnedConfig.app).toBeUndefined()
    expect(pinnedConfig.pinned).toBe(true)
    await app.close()
  })
})
