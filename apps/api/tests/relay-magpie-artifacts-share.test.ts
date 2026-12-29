import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  artifactsDir,
  publishArtifact,
  readArtifactMeta,
} from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  listArtifactAssets,
  readArtifactAsset,
  uploadArtifactAsset,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  ConfiguredShareSite,
  EffectiveShareSite,
  SetShareSite,
  allowShareAddressRate,
  createShareInviteLink,
  fetchShareBundle,
  importSharedArtifact,
  parseShareUrl,
  readShareBundle,
  resolveSharedArtifact,
  revokeShareInviteLink,
  sharedArtifact,
  shareInviteTokenValid,
  unshareArtifact,
} from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-'))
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

function textOf(r: { content?: Array<Record<string, unknown>> }): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

async function newServer() {
  const server = Fastify()
  await server.register(magpieArtifactsPageRoutes)
  await server.listen({ host: '127.0.0.1', port: 0 })
  const addr = server.addresses()[0] as { port: number }
  const base = `http://127.0.0.1:${addr.port}`
  process.env.RELAY_MAGPIE_PUBLIC_URL = base
  return { server, base }
}

describe('artifact share store, ACL and invite links', () => {
  it('shares latest version, keeps the same link, updates version and stops sharing', async () => {
    const caller = { dir: root }
    const pub = await publishArtifact(
      {
        html: '<title>Share Me</title><h1>v1</h1>',
        description: 'first share',
        capabilities: { db: {} },
      },
      caller,
    )
    const id = pub.meta.id
    const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
    expect(shared.isError).not.toBe(true)
    const out = shared.structuredContent as {
      shared: boolean
      shareId: string
      url: string
      version: number
    }
    expect(out.shared).toBe(true)
    expect(out.shareId).toMatch(/^[A-Za-z0-9_-]{16,64}$/)
    expect(out.url).toContain(`/s/${out.shareId}`)
    expect(out.version).toBe(1)
    expect(existsSync(join(root, 'artifacts', id, 'share.json'))).toBe(true)
    const record = await sharedArtifact(id)
    expect(record?.artifactId).toBe(id)
    expect(record?.data).toBe(true)

    const again = await callArtifactsMcpTool('share_artifact', { id }, caller)
    expect((again.structuredContent as { shareId: string }).shareId).toBe(out.shareId)

    const pub2 = await callArtifactsMcpTool(
      'publish_artifact',
      { id, html: '<title>Share Me</title><h1>v2</h1>', capabilities: { db: {} } },
      caller,
    )
    expect(pub2.isError).not.toBe(true)
    const pub2Out = pub2.structuredContent as {
      version: number
      share?: { shareId: string; url: string; version: number }
    }
    expect(pub2Out.version).toBe(2)
    // 已分享制品发布新版本：结果直接点名分享链接并同步到新版本。
    expect(pub2Out.share).toEqual({ shareId: out.shareId, url: out.url, version: 2 })
    expect(textOf(pub2)).toContain(`shared: ${out.url} (v2)`)
    expect((await sharedArtifact(id))?.version).toBe(2)
    const read = await callArtifactsMcpTool('read_artifact', { id }, caller)
    expect((read.structuredContent as { share?: unknown }).share).toEqual({
      shareId: out.shareId,
      url: out.url,
      version: 2,
    })
    expect(textOf(read)).toContain(`shared: ${out.url} (v2)`)
    const listed = await callArtifactsMcpTool('list_artifacts', { scope: 'shared' }, caller)
    const listedItems = (listed.structuredContent as { artifacts: Array<{ id: string }> }).artifacts
    expect(listedItems.find((a) => a.id === id)).toMatchObject({
      share: { shareId: out.shareId, url: out.url, version: 2 },
    })
    expect(textOf(listed)).toContain(`shared: ${out.url} (v2)`)
    const refreshed = await callArtifactsMcpTool('share_artifact', { id }, caller)
    expect((refreshed.structuredContent as { url: string; version: number }).url).toBe(out.url)
    expect((refreshed.structuredContent as { version: number }).version).toBe(2)
    expect(textOf(refreshed)).toContain('shows version 2')

    const pinned = await callArtifactsMcpTool('share_artifact', { id: `${id}@1` }, caller)
    expect(pinned.isError).toBe(true)
    expect(textOf(pinned)).toContain('without @1')

    const stop = await callArtifactsMcpTool('share_artifact', { id, stop: true }, caller)
    expect(stop.isError).not.toBe(true)
    expect(stop.structuredContent).toMatchObject({ shared: false, id })
    expect(existsSync(join(root, 'artifacts', id, 'share.json'))).toBe(false)
    expect(await sharedArtifact(id)).toBeNull()
    const readAfter = await callArtifactsMcpTool('read_artifact', { id }, caller)
    expect((readAfter.structuredContent as { share?: unknown }).share).toBeUndefined()
    expect(textOf(readAfter)).not.toContain('shared:')
    const index = JSON.parse(
      readFileSync(join(root, 'artifacts', 'shares-index.json'), 'utf8'),
    ) as { shares: Record<string, string> }
    expect(index.shares[out.shareId]).toBeUndefined()

    const stopAgain = await callArtifactsMcpTool(
      'share_artifact',
      { id, action: 'unshare' },
      caller,
    )
    expect(textOf(stopAgain)).toContain("isn't shared")
    // 已取消分享的制品继续发布新版本，不会被自动刷新重新分享。
    await publishArtifact({ id, html: '<title>Share Me</title><h1>v3</h1>' }, caller)
    expect(await sharedArtifact(id)).toBeNull()
  })

  it('keeps publish, read and list working when share.json is corrupt', async () => {
    const caller = { dir: root }
    const pub = await publishArtifact({ html: '<title>Broken</title><h1>v1</h1>' }, caller)
    const id = pub.meta.id
    const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
    expect(shared.isError).not.toBe(true)
    const shareId = (shared.structuredContent as { shareId: string }).shareId
    writeFileSync(join(root, 'artifacts', id, 'share.json'), '{broken', 'utf8')

    const pub2 = await callArtifactsMcpTool(
      'publish_artifact',
      { id, html: '<title>Broken</title><h1>v2</h1>' },
      caller,
    )
    expect(pub2.isError).not.toBe(true)
    const pub2Out = pub2.structuredContent as {
      version: number
      share?: unknown
      shareError?: string
    }
    expect(pub2Out.version).toBe(2)
    expect(pub2Out.share).toBeUndefined()
    expect(pub2Out.shareError).toContain('share.json')
    expect(textOf(pub2)).toContain('shared: unreadable')

    const read = await callArtifactsMcpTool('read_artifact', { id }, caller)
    expect(read.isError).not.toBe(true)
    expect((read.structuredContent as { shareError?: string }).shareError).toContain('share.json')
    expect(textOf(read)).toContain('shared: unreadable')

    const listed = await callArtifactsMcpTool('list_artifacts', { scope: 'shared' }, caller)
    expect(listed.isError).not.toBe(true)
    const item = (
      listed.structuredContent as { artifacts: Array<{ id: string; shareError?: string }> }
    ).artifacts.find((a) => a.id === id)
    expect(item?.shareError).toContain('share.json')
    expect(textOf(listed)).toContain('shared: unreadable')

    // 明确的分享操作仍把损坏的 share.json 当错误，不另建第二个链接丢掉原令牌。
    const again = await callArtifactsMcpTool('share_artifact', { id }, caller)
    expect(again.isError).toBe(true)
    expect(textOf(again)).toContain('share.json')
    expect(readFileSync(join(root, 'artifacts', id, 'share.json'), 'utf8')).toBe('{broken')
    expect(shareId).toMatch(/^[A-Za-z0-9_-]{16,64}$/)
  })

  it('reads/updates access ACL and mints/revokes invite links with validation', async () => {
    const caller = { dir: root }
    const pub = await publishArtifact({ html: '<title>ACL</title>x' }, caller)
    const id = pub.meta.id
    await callArtifactsMcpTool('share_artifact', { id }, caller)

    const initial = await callArtifactsMcpTool('share_artifact', { id, action: 'access' }, caller)
    expect(initial.isError).not.toBe(true)
    expect(initial.structuredContent).toMatchObject({
      access: 'anyone',
      defaultRole: 'view',
      acl: [],
      requests: [],
      links: [],
    })

    const updated = await callArtifactsMcpTool(
      'share_artifact',
      {
        id,
        action: 'set_access',
        access: 'invited',
        default_role: 'comment',
        invite_email: 'Alice@Example.com ',
        invite_role: 'edit',
      },
      caller,
    )
    expect(updated.isError).not.toBe(true)
    const state = updated.structuredContent as {
      access: string
      defaultRole: string
      acl: Array<{ subject: string; role: string; label?: string }>
    }
    expect(state.access).toBe('invited')
    expect(state.defaultRole).toBe('comment')
    expect(state.acl).toMatchObject([
      { subject: 'alice@example.com', role: 'edit', label: 'alice@example.com' },
    ])

    const removed = await callArtifactsMcpTool(
      'share_artifact',
      { id, action: 'set_access', remove: 'ALICE@example.com' },
      caller,
    )
    expect((removed.structuredContent as { acl: unknown[] }).acl).toEqual([])

    for (const bad of [
      { id, action: 'set_access', access: 'everyone' },
      { id, action: 'set_access', default_role: 'owner' },
      { id, action: 'set_access', invite_email: 'not-an-email' },
      { id, action: 'nope' },
    ]) {
      const res = await callArtifactsMcpTool('share_artifact', bad, caller)
      expect(res.isError).toBe(true)
    }

    const linkRes = await callArtifactsMcpTool(
      'share_artifact',
      { id, action: 'invite_link', invite_role: 'interact', max_uses: 3, ttl_hours: 2 },
      caller,
    )
    expect(linkRes.isError).not.toBe(true)
    const link = linkRes.structuredContent as {
      id?: string
      token?: string
      url?: string
      role: string
      maxUses: number
      uses: number
      exp: number
    }
    expect(link.role).toBe('interact')
    expect(link.maxUses).toBe(3)
    expect(link.uses).toBe(0)
    expect(link.exp).toBeGreaterThan(Date.now())
    expect(link.url).toContain('?invite=')

    const record = (await sharedArtifact(id))!
    expect(shareInviteTokenValid(record, link.token!)).toBe(true)
    expect(shareInviteTokenValid(record, 'wrong-token')).toBe(false)
    const revoked = await revokeShareInviteLink(id, link.id!)
    expect(revoked.revoked).toBe(true)
    expect(shareInviteTokenValid((await sharedArtifact(id))!, link.token!)).toBe(false)

    const zeroUses = await createShareInviteLink(id, { role: 'view', maxUses: 0 })
    expect(zeroUses.maxUses).toBe(1)
    const extra = await createShareInviteLink(id, { role: 'view', maxUses: 1, ttlHours: 1 })
    expect(extra.maxUses).toBe(1)
  })
})

describe('self-hosted share site, bundles and import', () => {
  it('serves shared page, supporting files, assets and bundle over HTTP and imports a local copy', async () => {
    const { server, base } = await newServer()
    try {
      const caller = { dir: root, agent: 'codex' }
      const pub = await publishArtifact(
        {
          html: '<title>Shop</title><h1>v1</h1><script src="app.js"></script>',
          description: 'demo share',
          files: {
            'app.js': { text: 'window.shop = 1\n' },
            'frag.html': { text: '<p>fragment helper</p>' },
            'full.html': { text: '<!doctype html><html><body><p>whole helper</p></body></html>' },
          },
          capabilities: { db: {}, desktop: {}, comments: {} },
        },
        caller,
      )
      const id = pub.meta.id
      const asset = await uploadArtifactAsset(id, Buffer.from([1, 2, 3, 4]), 'image/png')
      const assetId = asset.asset.id
      const pdf = await uploadArtifactAsset(id, Buffer.from('%PDF-1.4\n'), 'application/pdf')
      const pub2 = await publishArtifact(
        {
          id,
          html: `<title>Shop</title><h1>v2</h1><script src="app.js"></script><img src="/_blob/${assetId}">`,
          capabilities: { db: {}, desktop: {}, comments: {} },
        },
        caller,
      )
      expect(pub2.version.n).toBe(2)
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      expect((shared.structuredContent as { url: string }).url).toBe(`${base}/s/${shareId}`)

      const redirect = await server.inject({ method: 'GET', url: `/s/${shareId}` })
      expect(redirect.statusCode).toBe(302)
      expect(redirect.headers.location).toBe(`/s/${shareId}/`)

      const page = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(page.statusCode).toBe(200)
      expect(page.headers['content-type']).toContain('text/html')
      expect(String(page.headers['content-security-policy'])).toContain('sandbox')
      expect(String(page.headers['cache-control'])).toContain('no-transform')
      expect(page.body).toContain(`/s/${shareId}/_blob/${assetId}`)
      expect(page.body).toContain('v2')
      // 分享页与本地页同口径：无 doctype 的片段补全文档头，完整文档原样返回。
      expect(page.body).toContain('<!doctype html>')
      expect(page.body).toContain('<meta name="viewport"')
      expect(page.body).toContain('<meta property="og:title" content="Shop">')
      expect(page.body).toContain(
        `<meta property="og:image" content="${base}/s/${shareId}/og.svg">`,
      )
      expect(page.body).toContain(`<meta property="og:url" content="${base}/s/${shareId}/">`)
      expect(page.body).toContain('<meta name="twitter:card" content="summary_large_image">')
      const og = await server.inject({ method: 'GET', url: `/s/${shareId}/og.svg` })
      expect(og.statusCode).toBe(200)
      expect(og.headers['content-type']).toContain('image/svg+xml')
      expect(String(og.headers['cache-control'])).toContain('no-transform')
      expect(og.body).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"')
      expect(og.body).toContain('>Shop<')
      expect(
        (await server.inject({ method: 'GET', url: '/s/not-a-share/og.svg' })).statusCode,
      ).toBe(404)
      const frag = await server.inject({ method: 'GET', url: `/s/${shareId}/frag.html` })
      expect(frag.statusCode).toBe(200)
      expect(frag.body).toContain('<!doctype html>')
      expect(frag.body).toContain('<meta name="viewport"')
      expect(frag.body).toContain('<p>fragment helper</p>')
      const full = await server.inject({ method: 'GET', url: `/s/${shareId}/full.html` })
      expect(full.statusCode).toBe(200)
      expect(full.body.match(/<!doctype html>/gi)).toHaveLength(1)
      expect(full.body).toContain('<p>whole helper</p>')

      const js = await server.inject({ method: 'GET', url: `/s/${shareId}/app.js` })
      expect(js.statusCode).toBe(200)
      expect(js.headers['content-type']).toContain('javascript')
      expect(String(js.headers['cache-control'])).toContain('no-transform')
      expect(js.body).toContain('window.shop = 1')

      const assetRes = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/_blob/${assetId}`,
      })
      expect(assetRes.statusCode).toBe(200)
      expect(assetRes.headers['content-type']).toBe('image/png')
      expect(String(assetRes.headers['cache-control'])).toContain('no-transform')
      expect(String(assetRes.headers['content-security-policy'])).toContain('sandbox')
      expect([...assetRes.rawPayload]).toEqual([1, 2, 3, 4])

      const pdfRes = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/_blob/${pdf.asset.id}`,
      })
      expect(pdfRes.statusCode).toBe(200)
      expect(pdfRes.headers['content-type']).toBe('application/pdf')
      // 与上游一致：PDF 不加沙箱 CSP，其余共享资产一律不透明源沙箱。
      expect(pdfRes.headers['content-security-policy']).toBeUndefined()

      const missing = await server.inject({ method: 'GET', url: `/s/${shareId}/nope.js` })
      expect(missing.statusCode).toBe(404)
      const bad = await server.inject({ method: 'GET', url: `/s/not-a-share/` })
      expect(bad.statusCode).toBe(404)

      const bundleRes = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/bundle`,
      })
      expect(bundleRes.statusCode).toBe(200)
      const bundle = bundleRes.json() as {
        title: string
        description: string
        version: number
        capabilities: Record<string, unknown>
        files: Array<{ path: string; contentBase64: string }>
        assets: Array<{ id: string; contentType: string; contentBase64: string }>
      }
      expect(bundle.title).toBe('Shop')
      expect(bundle.description).toBe('demo share')
      expect(bundle.version).toBe(2)
      expect(bundle.capabilities).toEqual({ db: {}, comments: {} })
      expect(bundle.files.map((f) => f.path).sort()).toEqual([
        'app.js',
        'frag.html',
        'full.html',
        'index.html',
      ])
      expect(bundle.assets).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: assetId,
            contentType: 'image/png',
            contentBase64: Buffer.from([1, 2, 3, 4]).toString('base64'),
          }),
          expect.objectContaining({
            id: pdf.asset.id,
            contentType: 'application/pdf',
            contentBase64: Buffer.from('%PDF-1.4\n').toString('base64'),
          }),
        ]),
      )
      expect(bundle.assets).toHaveLength(2)

      const imported = await callArtifactsMcpTool(
        'share_artifact',
        { action: 'import', url: `${base}/s/${shareId}` },
        caller,
      )
      expect(imported.isError).not.toBe(true)
      const importedOut = imported.structuredContent as {
        id: string
        version: number
        title: string
      }
      expect(importedOut.title).toBe('Shop')
      expect(importedOut.version).toBe(1)
      const importedMeta = await readArtifactMeta(importedOut.id)
      expect(importedMeta.description).toBe('demo share')
      expect(importedMeta.versions[0]!.files.map((f) => f.path)).toEqual([
        'app.js',
        'frag.html',
        'full.html',
      ])
      expect(importedMeta.versions[0]!.capabilities).toEqual({ db: {}, comments: {} })
      const copiedAsset = await readArtifactAsset(importedOut.id, assetId)
      expect(copiedAsset.asset.id).toBe(assetId)
      expect(copiedAsset.asset.contentType).toBe('image/png')
      expect([...copiedAsset.bytes]).toEqual([1, 2, 3, 4])

      const missingUrl = await callArtifactsMcpTool('share_artifact', { action: 'import' }, caller)
      expect(missingUrl.isError).toBe(true)
      expect(textOf(missingUrl)).toContain('requires url')

      const foreign = await callArtifactsMcpTool(
        'share_artifact',
        { action: 'import', url: 'https://evil.example/s/aaaaaaaaaaaaaaaaaaaa' },
        caller,
      )
      expect(foreign.isError).toBe(true)
      expect(textOf(foreign)).toContain('must point at this deployment')

      await callArtifactsMcpTool('share_artifact', { id, stop: true }, caller)
      const gone = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(gone.statusCode).toBe(404)
    } finally {
      await server.close()
    }
  })

  it('takes the shared link down and cleans share state when deleting a shared artifact', async () => {
    const { server } = await newServer()
    try {
      const caller = { dir: root }
      const pub = await publishArtifact(
        {
          html: '<title>Delete shared</title><h1>bye</h1>',
          capabilities: { db: {}, comments: {} },
        },
        caller,
      )
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const before = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(before.statusCode).toBe(200)

      const deleted = await callArtifactsMcpTool('delete_artifact', { id }, caller)
      expect(deleted.isError).not.toBe(true)
      expect(deleted.structuredContent).toMatchObject({ deleted: true, id })
      expect(existsSync(join(root, 'artifacts', id))).toBe(false)
      expect(await resolveSharedArtifact(shareId)).toBeNull()
      const index = JSON.parse(
        readFileSync(join(root, 'artifacts', 'shares-index.json'), 'utf8'),
      ) as { shares: Record<string, string> }
      expect(index.shares[shareId]).toBeUndefined()
      const after = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(after.statusCode).toBe(404)
    } finally {
      await server.close()
    }
  })

  it('rates share bundle and asset requests per address per hour', async () => {
    const now = 1_800_000_000_000
    expect(await allowShareAddressRate('203.0.113.9', 'assets', 2, now, process.env)).toBe(true)
    expect(await allowShareAddressRate('203.0.113.9', 'assets', 2, now, process.env)).toBe(true)
    expect(await allowShareAddressRate('203.0.113.9', 'assets', 2, now, process.env)).toBe(false)
    expect(await allowShareAddressRate('203.0.113.10', 'assets', 2, now, process.env)).toBe(true)
    expect(
      await allowShareAddressRate('203.0.113.9', 'assets', 2, now + 3600_001, process.env),
    ).toBe(true)

    const { server } = await newServer()
    try {
      const caller = { dir: root }
      const pub = await publishArtifact(
        { html: '<title>Rate limited</title><p>hi</p>', capabilities: {} },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      for (let i = 0; i < 120; i++) {
        const ok = await server.inject({ method: 'GET', url: `/api/shares/${shareId}/bundle` })
        expect(ok.statusCode).toBe(200)
      }
      const limited = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/bundle`,
      })
      expect(limited.statusCode).toBe(429)
      expect(limited.body).toContain('too many bundle requests')
    } finally {
      await server.close()
    }
  })

  it('removes the half-created artifact when a shared asset cannot be copied', async () => {
    process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://share.example'
    const fakeFetch = (async () =>
      new Response(
        JSON.stringify({
          title: 'Broken assets',
          description: '',
          version: 1,
          capabilities: {},
          files: [
            {
              path: 'index.html',
              contentBase64: Buffer.from('<h1>broken</h1>').toString('base64'),
            },
          ],
          assets: [
            {
              id: 'a'.repeat(40),
              contentType: 'application/x-msdownload',
              contentBase64: Buffer.from('nope').toString('base64'),
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch

    await expect(
      importSharedArtifact(
        'https://share.example/s/aaaaaaaaaaaaaaaaaaaa',
        '',
        undefined,
        process.env,
        fakeFetch,
      ),
    ).rejects.toThrow(/couldn't copy the shared asset/)
    const dir = artifactsDir()
    expect(readdirSync(dir).filter((name) => existsSync(join(dir, name, 'meta.json')))).toEqual([])
  })

  it('enforces invited-only access, invite tokens, usage limits and view compatibility', async () => {
    const { server, base } = await newServer()
    try {
      const caller = { dir: root }
      const pub = await publishArtifact(
        {
          html: '<title>Private</title><p>v1</p><script src="app.js"></script>',
          files: { 'app.js': { text: '1' } },
        },
        caller,
      )
      const id = pub.meta.id
      const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      await callArtifactsMcpTool(
        'share_artifact',
        { id, action: 'set_access', access: 'invited' },
        caller,
      )

      const blocked = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(blocked.statusCode).toBe(403)
      expect(blocked.body).toContain('invite')
      const blockedPage = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { accept: 'text/html,application/xhtml+xml' },
      })
      expect(blockedPage.statusCode).toBe(403)
      expect(blockedPage.body).toContain('<title>Shared page</title>')
      expect(blockedPage.body).toContain('<meta property="og:title" content="Shared page">')
      expect(blockedPage.body).toContain(
        `<meta property="og:image" content="${base}/s/${shareId}/og.svg">`,
      )
      expect(blockedPage.body).not.toContain('Private')
      const privateOg = await server.inject({ method: 'GET', url: `/s/${shareId}/og.svg` })
      expect(privateOg.statusCode).toBe(200)
      expect(privateOg.headers['content-type']).toContain('image/svg+xml')
      expect(privateOg.body).toContain('Shared page')
      expect(privateOg.body).not.toContain('Private')

      const link = await createShareInviteLink(id, { role: 'view', maxUses: 1 })
      const token = link.token!

      const opened = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?invite=${encodeURIComponent(token)}`,
      })
      expect(opened.statusCode).toBe(200)
      expect(opened.body).toContain('<meta property="og:title" content="Shared page">')
      expect(opened.body).not.toContain('<meta property="og:title" content="Private">')
      const setCookies = opened.headers['set-cookie']
      const cookie = (Array.isArray(setCookies) ? setCookies : [String(setCookies ?? '')])
        .map((v) => String(v).split(';')[0]!)
        .find((v) => v.startsWith(`magpie_share_${shareId}=`))
      expect(cookie).toBeTruthy()

      const fileWithCookie = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/app.js`,
        headers: { cookie },
      })
      expect(fileWithCookie.statusCode).toBe(200)

      const blockedBundle = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/bundle`,
      })
      expect(blockedBundle.statusCode).toBe(403)

      const firstImport = await fetchShareBundle(`${base}/s/${shareId}`, token)
      expect(firstImport.title).toBe('Private')
      expect(firstImport.files.length).toBe(2)
      const second = await server.inject({
        method: 'GET',
        url: `/api/shares/${shareId}/bundle`,
        headers: { 'x-magpie-invite': token },
      })
      expect(second.statusCode).toBe(403)

      // 最后一次已用过的邀请仍允许浏览器查看页面（不超过 maxUses 的上界）
      const stillView = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?invite=${encodeURIComponent(token)}`,
      })
      expect(stillView.statusCode).toBe(200)

      const record = (await sharedArtifact(id))!
      record.links[0]!.exp = Date.now() - 1000
      writeFileSync(
        join(root, 'artifacts', id, 'share.json'),
        JSON.stringify(record, null, 2),
        'utf8',
      )
      const expired = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/?invite=${encodeURIComponent(token)}`,
      })
      expect(expired.statusCode).toBe(403)

      const unshared = await unshareArtifact(id)
      expect(unshared.removed).toBe(true)
      expect(await resolveSharedArtifact(shareId)).toBeNull()
      await expect(readShareBundle(shareId)).rejects.toMatchObject({ code: 'not_found' })
    } finally {
      await server.close()
    }
  })

  it('parses share URLs and rejects malformed or non-own origins', async () => {
    expect(parseShareUrl('https://aizhs.top/s/abcdefghijklmnop#invite=tok')).toEqual({
      origin: 'https://aizhs.top',
      shareId: 'abcdefghijklmnop',
      inviteToken: 'tok',
      pathKind: 's',
    })
    expect(parseShareUrl('https://usemagpie.ai/a/abcdefghijklmnop?invite=q')).toMatchObject({
      shareId: 'abcdefghijklmnop',
      inviteToken: 'q',
      pathKind: 'a',
    })
    expect(() => parseShareUrl('ftp://x/s/abcdefghijklmnop')).toThrow()
    expect(() => parseShareUrl('http://share.invalid/s/abcdefghijklmnop')).toThrow(/plain http/)
    expect(() => parseShareUrl('http://8.8.8.8:8787/a/abcdefghijklmnop')).toThrow(/plain http/)
    expect(parseShareUrl('http://127.0.0.1:8802/s/abcdefghijklmnop').origin).toBe(
      'http://127.0.0.1:8802',
    )
    expect(() => parseShareUrl('https://x/not-share/abcdefghijklmnop')).toThrow()
    expect(() => parseShareUrl('https://x/s/short')).toThrow()
    process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://share.aizhs.top'
    await expect(
      fetchShareBundle('https://other.example/s/abcdefghijklmnop', ''),
    ).rejects.toMatchObject({ code: 'bad_request' })
    const assets = await listArtifactAssets('aaaaaaaaaaaaaaaaaaaaaaaaaa')
    expect(assets.assets).toEqual([])
  })

  it('configures a custom share site for new links without rewriting existing shares', async () => {
    const prevSite = process.env.MAGPIE_SHARE_SITE
    const prevPub = process.env.RELAY_MAGPIE_PUBLIC_URL
    const caller = { dir: root }
    try {
      delete process.env.MAGPIE_SHARE_SITE
      process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://default.example'
      expect(EffectiveShareSite()).toBe('https://default.example')

      await expect(SetShareSite('http://share.example.com')).rejects.toMatchObject({
        code: 'bad_request',
      })
      await expect(SetShareSite('ftp://share.example.com')).rejects.toMatchObject({
        code: 'bad_request',
      })
      expect(await SetShareSite('http://127.0.0.1:8802/')).toBe('http://127.0.0.1:8802')
      expect(ConfiguredShareSite()).toBe('http://127.0.0.1:8802')
      expect(existsSync(join(root, 'artifacts', 'share_site.json'))).toBe(true)

      const first = await publishArtifact({ html: '<title>Site A</title><p>one</p>' }, caller)
      const firstShare = await callArtifactsMcpTool('share_artifact', { id: first.meta.id }, caller)
      const firstOut = firstShare.structuredContent as { url: string; shareId: string }
      expect(firstOut.url).toBe(`http://127.0.0.1:8802/s/${firstOut.shareId}`)

      const setSite = await callArtifactsMcpTool(
        'share_artifact',
        { action: 'set_share_site', site: 'https://share.example.com/base/' },
        caller,
      )
      expect(setSite.isError).not.toBe(true)
      expect(setSite.structuredContent).toMatchObject({
        site: 'https://share.example.com/base',
        configured: 'https://share.example.com/base',
        envOverride: false,
      })

      const second = await publishArtifact({ html: '<title>Site B</title><p>two</p>' }, caller)
      const secondShare = await callArtifactsMcpTool(
        'share_artifact',
        { id: second.meta.id },
        caller,
      )
      const secondOut = secondShare.structuredContent as { url: string; shareId: string }
      expect(secondOut.url).toBe(`https://share.example.com/base/s/${secondOut.shareId}`)
      expect((await sharedArtifact(first.meta.id))?.url).toBe(firstOut.url)

      process.env.MAGPIE_SHARE_SITE = 'https://env.example.com/'
      const info = await callArtifactsMcpTool('share_artifact', { action: 'share_site' }, caller)
      expect(info.structuredContent).toMatchObject({
        site: 'https://env.example.com',
        configured: 'https://share.example.com/base',
        envOverride: true,
      })

      const bad = await callArtifactsMcpTool(
        'share_artifact',
        { action: 'set_share_site', site: 'javascript:alert(1)' },
        caller,
      )
      expect(bad.isError).toBe(true)

      const cleared = await callArtifactsMcpTool(
        'share_artifact',
        { action: 'set_share_site', site: '' },
        caller,
      )
      expect(cleared.structuredContent).toMatchObject({
        site: 'https://env.example.com',
        configured: '',
      })
      expect(existsSync(join(root, 'artifacts', 'share_site.json'))).toBe(false)
      delete process.env.MAGPIE_SHARE_SITE
      expect(EffectiveShareSite()).toBe('https://default.example')
    } finally {
      if (prevSite === undefined) delete process.env.MAGPIE_SHARE_SITE
      else process.env.MAGPIE_SHARE_SITE = prevSite
      if (prevPub === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
      else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPub
    }
  })

  it('keeps configured share sites strict and follows only same-host redirects when importing', async () => {
    const prevSite = process.env.MAGPIE_SHARE_SITE
    const prevPub = process.env.RELAY_MAGPIE_PUBLIC_URL
    const caller = { dir: root }
    try {
      delete process.env.MAGPIE_SHARE_SITE
      process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://default.example'
      mkdirSync(join(root, 'artifacts'), { recursive: true })
      writeFileSync(join(root, 'artifacts', 'share_site.json'), '{"url": "https://share.exam')
      expect(ConfiguredShareSite()).toBe('')
      expect(() => EffectiveShareSite()).toThrow(/share_site\.json/)
      process.env.MAGPIE_SHARE_SITE = 'http://share.invalid'
      expect(() => EffectiveShareSite()).toThrow(/MAGPIE_SHARE_SITE/)
      delete process.env.MAGPIE_SHARE_SITE
      await SetShareSite('')
      expect(EffectiveShareSite()).toBe('https://default.example')

      const calls: string[] = []
      const bundle = {
        title: 'Moved',
        version: 2,
        capabilities: {},
        files: [{ path: 'index.html', contentBase64: Buffer.from('<p>ok</p>').toString('base64') }],
      }
      const fakeFetch = (async (input: Parameters<typeof fetch>[0]) => {
        const url = String(input)
        calls.push(url)
        if (calls.length === 1) {
          return new Response('', {
            status: 302,
            headers: { location: '/api/shares/abcdefghijklmnop/bundle?moved=1' },
          })
        }
        return new Response(JSON.stringify(bundle), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }) as typeof fetch
      const got = await fetchShareBundle(
        'https://default.example/s/abcdefghijklmnop',
        'tok',
        process.env,
        fakeFetch,
      )
      expect(got.title).toBe('Moved')
      expect(calls).toEqual([
        'https://default.example/api/shares/abcdefghijklmnop/bundle',
        'https://default.example/api/shares/abcdefghijklmnop/bundle?moved=1',
      ])

      for (const location of [
        'https://evil.example/api/shares/abcdefghijklmnop/bundle',
        'http://default.example/api/shares/abcdefghijklmnop/bundle',
      ]) {
        const redirected: string[] = []
        const crossFetch = (async (input: Parameters<typeof fetch>[0]) => {
          redirected.push(String(input))
          return new Response('', { status: 302, headers: { location } })
        }) as typeof fetch
        await expect(
          fetchShareBundle(
            'https://default.example/s/abcdefghijklmnop',
            '',
            process.env,
            crossFetch,
          ),
        ).rejects.toMatchObject({ code: 'share_failed' })
        expect(redirected).toHaveLength(1)
      }

      process.env.MAGPIE_SHARE_SITE = 'http://share.invalid'
      const blocked = await publishArtifact({ html: '<title>No plain</title><p>x</p>' }, caller)
      const failedShare = await callArtifactsMcpTool(
        'share_artifact',
        { id: blocked.meta.id },
        caller,
      )
      expect(failedShare.isError).toBe(true)
      expect(await sharedArtifact(blocked.meta.id)).toBeNull()
    } finally {
      if (prevSite === undefined) delete process.env.MAGPIE_SHARE_SITE
      else process.env.MAGPIE_SHARE_SITE = prevSite
      if (prevPub === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
      else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPub
    }
  })
})
