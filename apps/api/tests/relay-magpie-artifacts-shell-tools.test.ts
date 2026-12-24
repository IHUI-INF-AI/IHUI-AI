import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-shell-tools-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

describe('Magpie Artifacts shell tools: version diff and DB browser', () => {
  it('exposes the diff drawer and DB browser in the viewer shell', () => {
    const html = artifactShellHtml(
      {
        id: 'a'.repeat(26),
        version: 2,
        pinned: false,
        api: '/a/x',
        base: '/a/',
        home: '/a/x/',
        token: 'tk',
        title: 'Tools',
      },
      'nonce',
    )
    expect(html).toContain('id="drawer"')
    expect(html).toContain('id="drawerClose"')
    expect(ARTIFACT_SHELL_JS).toContain('openDiffDrawer')
    expect(ARTIFACT_SHELL_JS).toContain('openDBBrowser')
    expect(ARTIFACT_SHELL_JS).toContain('Compare versions')
    expect(ARTIFACT_SHELL_JS).toContain('Browse data')
    expect(ARTIFACT_SHELL_JS).toContain('db_browse')
    expect(ARTIFACT_SHELL_JS).toContain('db_put')
    expect(ARTIFACT_SHELL_JS).toContain('db_delete')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()
  })

  it('diffs two versions, browses/puts/deletes DB docs and keeps the API shell-only', async () => {
    const v1 = await publishArtifact({
      html: '<!doctype html><title>Tools</title>\n<p>one</p>\n<p>same</p>\n<p>tail</p>',
      capabilities: { comments: {}, db: {} },
    })
    const id = v1.meta.id
    const v2 = await publishArtifact({
      id,
      html: '<!doctype html><title>Tools</title>\n<p>two</p>\n<p>same</p>\n<p>tail</p>\n<p>new</p>',
      capabilities: { comments: {}, db: {} },
    })
    expect(v2.meta.versions).toHaveLength(2)
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const pageDiff = await postJson(base, {
        t: pageToken,
        op: 'diff',
        version: 2,
        compareVersion: 1,
      })
      expect(pageDiff.status).toBe(403)
      expect((pageDiff.json.error as Record<string, unknown>).code).toBe('not_granted')

      const diff = await postJson(base, {
        t: shellToken,
        op: 'diff',
        version: 2,
        compareVersion: 1,
      })
      expect(diff.status).toBe(200)
      expect(diff.json.fromVersion).toBe(1)
      expect(diff.json.toVersion).toBe(2)
      const files = diff.json.files as Array<Record<string, unknown>>
      expect(files).toHaveLength(1)
      expect(files[0]!.name).toBe('index.html')
      expect(files[0]!.status).toBe('modified')
      const rows = files[0]!.rows as Array<Record<string, unknown>>
      expect(rows.some((r) => r.k === '-' && r.t === '<p>one</p>')).toBe(true)
      expect(rows.some((r) => r.k === '+' && r.t === '<p>two</p>')).toBe(true)

      const defaultCompare = await postJson(base, { t: shellToken, op: 'diff', version: 2 })
      expect(defaultCompare.status).toBe(200)
      expect(defaultCompare.json.fromVersion).toBe(1)
      const missingCompare = await postJson(base, {
        t: shellToken,
        op: 'diff',
        version: 2,
        compareVersion: 99,
      })
      expect(missingCompare.status).toBe(404)

      const pageBrowse = await postJson(base, { t: pageToken, op: 'db_browse' })
      expect(pageBrowse.status).toBe(403)

      const put = await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'items/a',
        data: { name: 'Alpha', count: 1 },
      })
      expect(put.status).toBe(200)
      expect(put.json).toMatchObject({ ok: true, path: 'items/a' })

      const putTwo = await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'books/b',
        data: { title: 'Beta' },
      })
      expect(putTwo.status).toBe(200)

      const browse = await postJson(base, { t: shellToken, op: 'db_browse' })
      expect(browse.status).toBe(200)
      expect(browse.json.total).toBe(2)
      expect((browse.json.docs as Array<Record<string, unknown>>).map((d) => d.path)).toEqual([
        'books/b',
        'items/a',
      ])
      const filtered = await postJson(base, {
        t: shellToken,
        op: 'db_browse',
        q: 'ITEMS',
      })
      expect(filtered.json.total).toBe(1)
      expect((filtered.json.docs as Array<Record<string, unknown>>)[0]).toMatchObject({
        path: 'items/a',
        data: { name: 'Alpha', count: 1 },
      })

      const badPut = await postJson(base, {
        t: shellToken,
        op: 'db_put',
        path: 'items/a',
        data: [1, 2],
      })
      expect(badPut.status).toBe(400)

      const del = await postJson(base, { t: shellToken, op: 'db_delete', path: 'items/a' })
      expect(del.status).toBe(200)
      const afterDel = await postJson(base, { t: shellToken, op: 'db_browse' })
      expect(afterDel.json.total).toBe(1)
      expect((afterDel.json.docs as Array<Record<string, unknown>>)[0]!.path).toBe('books/b')
      const delMissing = await postJson(base, {
        t: shellToken,
        op: 'db_delete',
        path: 'items/a',
      })
      expect(delMissing.status).toBe(404)
    } finally {
      await app.close()
    }
  })
})
