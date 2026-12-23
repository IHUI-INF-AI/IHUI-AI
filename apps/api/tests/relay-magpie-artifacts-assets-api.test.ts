import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Blob } from 'node:buffer'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  ARTIFACT_UPLOAD_MOST,
  allowArtifactUpload,
  artifactPageToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-assets-api-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

describe('Magpie artifact page assets HTTP API and runtime parity', () => {
  it('serves upload/list DTOs with upstream usage fields and 100-item pagination', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Assets</title>',
      capabilities: { assets: {} },
    })
    const id = p.meta.id
    const token = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    try {
      const up = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/upload?t=${token}&type=text/plain`,
        headers: { 'content-type': 'text/plain' },
        payload: Buffer.from('hello'),
      })
      expect(up.statusCode).toBe(200)
      const uploaded = JSON.parse(up.body) as Record<string, unknown>
      expect(uploaded).toMatchObject({
        url: `/_blob/${String(uploaded.id)}`,
        sizeBytes: 5,
        contentType: 'text/plain',
      })
      expect(typeof uploaded.createdAt).toBe('string')

      const list = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'list' }),
      })
      expect(list.statusCode).toBe(200)
      const page = JSON.parse(list.body) as {
        assets: Array<Record<string, unknown>>
        usage: Record<string, number>
        next?: string
      }
      expect(page.assets).toHaveLength(1)
      expect(page.assets[0]).toMatchObject({
        id: uploaded.id,
        url: `/_blob/${String(uploaded.id)}`,
        contentType: 'text/plain',
        sizeBytes: 5,
        createdAt: uploaded.createdAt,
      })
      expect(page.usage).toMatchObject({
        files: 1,
        bytes: 5,
        maxFiles: 1000,
        maxBytes: 1 << 30,
      })
      expect(page.next).toBeUndefined()

      const manifest = Array.from({ length: 101 }, (_, i) => ({
        id: i.toString(16).padStart(40, '0'),
        size: 1,
        contentType: 'text/plain',
        created: '2026-12-24T00:00:00.000Z',
      }))
      writeFileSync(
        join(root, 'artifacts', id, 'assets.json'),
        JSON.stringify({ assets: manifest }),
      )
      const first = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'list' }),
      })
      const firstPage = JSON.parse(first.body) as { assets: unknown[]; next?: string }
      expect(firstPage.assets).toHaveLength(100)
      expect(firstPage.next).toBe('100')
      const second = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'list', cursor: '100' }),
      })
      const secondPage = JSON.parse(second.body) as { assets: unknown[]; next?: string }
      expect(secondPage.assets).toHaveLength(1)
      expect(secondPage.next).toBeUndefined()

      const badDelete = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'delete', ref: 'not-an-asset' }),
      })
      expect(badDelete.statusCode).toBe(400)
      expect(JSON.parse(badDelete.body)).toMatchObject({
        error: { code: 'invalid_request' },
      })
    } finally {
      await app.close()
    }
  })

  it('limits asset uploads to 60 a minute per artifact with persisted counting', async () => {
    const p = await publishArtifact({ html: '<title>Rate</title>', capabilities: { assets: {} } })
    const t0 = Date.now() + 120_000
    for (let i = 0; i < ARTIFACT_UPLOAD_MOST; i++) {
      expect(await allowArtifactUpload(p.meta.id, t0 + i)).toBe(true)
    }
    expect(await allowArtifactUpload(p.meta.id, t0 + ARTIFACT_UPLOAD_MOST)).toBe(false)
    expect(await allowArtifactUpload(p.meta.id, t0 + 61_000)).toBe(true)
  })

  it('validates upload arguments, auto-pages list and maps AssetsError in page runtime', async () => {
    const seen: Array<Record<string, unknown>> = []
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/abc',
        token: 'tok',
        caps: { assets: {} },
        version: 1,
        pinned: false,
        home: '/a/abc/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
    }
    const fetchMock = async (rawUrl: string, init: { body?: unknown }) => {
      const url = String(rawUrl)
      if (url.includes('/_api/upload')) {
        if (url.includes('image%2Fjpeg')) {
          return {
            status: 413,
            json: async () => {
              throw new Error('not json')
            },
          }
        }
        return {
          status: 200,
          json: async () => ({
            id: 'a1',
            url: '/_blob/a1',
            sizeBytes: 3,
            contentType: 'image/png',
          }),
        }
      }
      const body = JSON.parse(String(init.body)) as Record<string, unknown>
      seen.push(body)
      if (body.op === 'list') {
        if (!body.cursor) {
          return {
            status: 200,
            text: async () =>
              JSON.stringify({ assets: [{ id: 'a1' }], usage: { files: 2 }, next: '1' }),
          }
        }
        return {
          status: 200,
          text: async () => JSON.stringify({ assets: [{ id: 'a2' }], usage: { files: 2 } }),
        }
      }
      if (body.op === 'delete' && body.ref === 'gone') {
        return {
          status: 409,
          text: async () => JSON.stringify({ error: { code: 'revoked', message: 'gone' } }),
        }
      }
      return { status: 200, text: async () => JSON.stringify({ deleted: true }) }
    }
    const ctx = {
      window: win,
      fetch: fetchMock,
      Blob,
      setTimeout,
      setInterval,
      clearInterval,
      console,
      document: { querySelector: () => null },
      location: { reload: () => {} },
      Promise,
      Object,
      Array,
      JSON,
      String,
      Error,
      Uint8Array,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const assets = await claude.use('assets')

    const listed = (await (
      assets.list as () => Promise<{
        assets: Array<{ id: string }>
        usage: { files: number }
      }>
    )()) as { assets: Array<{ id: string }>; usage: { files: number } }
    expect(listed.assets.map((a) => a.id)).toEqual(['a1', 'a2'])
    expect(listed.usage.files).toBe(2)
    expect(Object.isFrozen(listed)).toBe(true)
    expect(Object.isFrozen(listed.assets[0])).toBe(true)
    expect(seen.filter((b) => b.op === 'list')).toHaveLength(2)
    expect(seen.filter((b) => b.op === 'list')[1]).toMatchObject({ cursor: '1' })

    await expect((assets.upload as (b: unknown) => Promise<unknown>)('nope')).rejects.toMatchObject(
      { name: 'AssetsError', code: 'invalid_request' },
    )
    await expect(
      (assets.upload as (b: unknown, o?: unknown) => Promise<unknown>)(
        new Blob(['x'], { type: 'image/png' }),
        { type: 3 },
      ),
    ).rejects.toMatchObject({ name: 'AssetsError', code: 'invalid_request' })
    await expect(
      (assets.upload as (b: unknown) => Promise<unknown>)(new Blob(['x'])),
    ).rejects.toMatchObject({ name: 'AssetsError', code: 'invalid_request' })
    const uploaded = await (assets.upload as (b: unknown) => Promise<Record<string, unknown>>)(
      new Blob(['png'], { type: 'image/png' }),
    )
    expect(uploaded).toEqual({
      id: 'a1',
      url: '/_blob/a1',
      sizeBytes: 3,
      contentType: 'image/png',
    })
    await expect(
      (assets.upload as (b: unknown, o?: unknown) => Promise<unknown>)(
        new Blob(['x'], { type: 'image/jpeg' }),
      ),
    ).rejects.toMatchObject({ name: 'AssetsError', code: 'too_large' })

    await expect((assets.delete as (r: unknown) => Promise<unknown>)('')).rejects.toMatchObject({
      name: 'AssetsError',
      code: 'invalid_request',
    })
    await expect((assets.delete as (r: string) => Promise<unknown>)('gone')).rejects.toMatchObject({
      name: 'AssetsError',
      code: 'quota_or_state',
    })
  })
})
