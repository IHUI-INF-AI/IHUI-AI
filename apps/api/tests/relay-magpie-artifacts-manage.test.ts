import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsManageRoutes from '../src/routes/magpie-artifacts-manage.js'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  clearManagedArtifactStorage,
  duplicateManagedArtifact,
  listManagedArtifacts,
  updateManagedArtifactMeta,
} from '../src/services/relay-magpie-artifacts-manage.js'
import { uploadArtifactAsset } from '../src/services/relay-magpie-artifacts-runtime.js'
import { shareArtifactLatest } from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-manage-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

describe('Magpie Artifacts 管理操作', () => {
  it('lists artifacts with storage footprint, filters and metadata updates', async () => {
    const alpha = await publishArtifact({
      html: '<!doctype html><title>Alpha</title><p>one</p>',
      capabilities: { db: {} },
      files: { 'app.js': { text: 'console.log(1)' } },
    })
    const alphaId = alpha.meta.id
    const beta = await publishArtifact({
      html: '<!doctype html><title>Beta</title><p>two</p>',
    })
    const betaId = beta.meta.id
    await artifactData(alphaId, 'set', { path: 'notes/a.json', data: { a: 1 } })
    await uploadArtifactAsset(alphaId, Buffer.from('png-data'), 'image/png')
    await updateManagedArtifactMeta({
      id: alphaId,
      folder: 'work',
      archived: true,
      pinned: true,
    })
    const shared = await shareArtifactLatest(alphaId, process.env)

    const all = await listManagedArtifacts()
    expect(all.artifacts.map((a) => a.id)).toEqual([alphaId, betaId])
    const first = all.artifacts[0]!
    expect(first).toMatchObject({
      id: alphaId,
      pinned: true,
      folder: 'work',
      archived: true,
      versionCount: 1,
      latestVersion: 1,
      dbDocs: 1,
      assetFiles: 1,
      shared: shared.url,
      sharedVersion: 1,
    })
    expect(first.versionsBytes).toBeGreaterThan(0)
    expect(first.dbBytes).toBeGreaterThan(0)
    expect(first.assetBytes).toBeGreaterThan(0)
    expect(first.totalBytes).toBe(first.versionsBytes + first.dbBytes + first.assetBytes)
    expect(first.url).toContain(`/a/${alphaId}/`)

    const archived = await listManagedArtifacts(process.env, { archived: true })
    expect(archived.artifacts.map((a) => a.id)).toEqual([alphaId])
    const folder = await listManagedArtifacts(process.env, { folder: 'work' })
    expect(folder.artifacts.map((a) => a.id)).toEqual([alphaId])
    const unpinned = await listManagedArtifacts(process.env, { pinned: false })
    expect(unpinned.artifacts.map((a) => a.id)).toEqual([betaId])

    const cleared = await updateManagedArtifactMeta({
      id: alphaId,
      folder: '',
      archived: false,
      pinned: false,
    })
    expect(cleared.folder).toBe('')
    expect(cleared.archived).toBe(false)
    expect(cleared.pinned).toBe(false)
    await expect(updateManagedArtifactMeta({ id: alphaId, archived: 'yes' })).rejects.toThrow(
      /archived must be a boolean/,
    )
    await expect(updateManagedArtifactMeta({})).rejects.toThrow(/id is required/)
  })

  it('duplicates the latest page with supporting files and clears db/assets storage', async () => {
    const alpha = await publishArtifact({
      html: '<!doctype html><title>Alpha</title><p>hello</p>',
      description: 'first artifact',
      icon: 'sparkles',
      capabilities: { db: {} },
      files: { 'app.js': { text: 'console.log(1)' } },
    })
    const id = alpha.meta.id
    await artifactData(id, 'set', { path: 'notes/a.json', data: { a: 1 } })
    await uploadArtifactAsset(id, Buffer.from('png-data'), 'image/png')
    await updateManagedArtifactMeta({ id, folder: 'docs', archived: true })

    const dup = await duplicateManagedArtifact(id)
    expect(dup.id).not.toBe(id)
    expect(dup.title).toBe('Alpha (copy)')
    expect(dup.meta).toMatchObject({
      folder: 'docs',
      archived: true,
      description: 'first artifact',
      icon: 'sparkles',
    })
    const latest = dup.meta.versions[dup.meta.versions.length - 1]!
    expect(latest.n).toBe(1)
    expect(latest.files?.some((f) => f.path === 'app.js')).toBe(true)
    expect(dup.url).toContain(`/a/${dup.id}/`)

    const db = await clearManagedArtifactStorage(id, 'db')
    expect(db.cleared).toBe(1)
    expect(db.stats.dbDocs).toBe(0)
    expect(db.stats.assetFiles).toBe(1)
    const assets = await clearManagedArtifactStorage(id, 'assets')
    expect(assets.cleared).toBe(1)
    expect(assets.stats.assetFiles).toBe(0)
    await expect(clearManagedArtifactStorage(id, 'all')).rejects.toThrow(
      /what must be db or assets/,
    )
    await expect(clearManagedArtifactStorage('a'.repeat(26), 'db')).rejects.toThrow(/no artifact/)
  })

  it('rejects browser and unauthenticated requests on the management route', async () => {
    const app = Fastify()
    await app.register(magpieArtifactsManageRoutes)
    await app.ready()
    try {
      const browser = await app.inject({
        method: 'GET',
        url: '/api/magpie/artifacts',
        headers: { host: 'localhost', origin: 'https://evil.example' },
        remoteAddress: '127.0.0.1',
      })
      expect(browser.statusCode).toBe(403)
      expect(browser.headers['cache-control']).toBe('no-store')
      expect(browser.json()).toMatchObject({ code: 'browser_forbidden' })

      const noKey = await app.inject({
        method: 'POST',
        url: '/api/magpie/artifacts/meta',
        headers: { host: 'localhost', 'content-type': 'application/json' },
        payload: { id: 'x' },
        remoteAddress: '127.0.0.1',
      })
      expect(noKey.statusCode).toBe(401)
      expect(noKey.headers['cache-control']).toBe('no-store')
      expect(noKey.json()).toMatchObject({ code: 'gateway_key_required' })
    } finally {
      await app.close()
    }
  })
})
