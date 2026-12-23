import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ARTIFACTS_MCP_TOOLS,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import { publishArtifact, readArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactAssetMimeForPath,
  listArtifactAssets,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-assets-mcp-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function textOf(r: { content?: Array<Record<string, unknown>> }): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

function structured<T = Record<string, unknown>>(r: { structuredContent?: unknown }): T {
  return r.structuredContent as T
}

describe('publish_artifact assets, delete assets and cross-artifact files', () => {
  it('uploads local assets through publish_artifact with inferred or overridden MIME', async () => {
    const work = join(root, 'work')
    mkdirSync(work, { recursive: true })
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])
    const font = Buffer.from('wOF2-test-font')
    writeFileSync(join(work, 'pic.png'), png)
    writeFileSync(join(work, 'font.woff2'), font)
    writeFileSync(join(work, 'blob.dat'), 'plain-data')
    const base = await callArtifactsMcpTool(
      'publish_artifact',
      { html: '<title>Assets page</title><p>assets</p>', capabilities: { assets: {} } },
      {},
    )
    expect(base.isError).toBeUndefined()
    const id = structured<{ id: string }>(base).id
    const uploaded = await callArtifactsMcpTool(
      'publish_artifact',
      {
        id,
        asset: true,
        root: work,
        file_path: 'pic.png',
        file_paths: ['font.woff2'],
      },
      {},
    )
    expect(uploaded.isError).toBeUndefined()
    const data = structured<{
      id: string
      assets: Array<Record<string, unknown>>
      usage: Record<string, number>
      note?: string
    }>(uploaded)
    expect(data.id).toBe(id)
    expect(data.assets).toHaveLength(2)
    expect(data.assets[0]!.contentType).toBe('image/png')
    expect(data.assets[0]!.sizeBytes).toBe(png.length)
    expect(data.assets[0]!.url).toBe(`/_blob/${data.assets[0]!.id}`)
    expect(data.assets[0]!.source).toBe('pic.png')
    expect(data.assets[1]!.contentType).toBe('font/woff2')
    expect(data.usage).toMatchObject({ files: 2, maxFiles: 1000, maxBytes: 1 << 30 })
    expect(data.usage!.bytes).toBe(png.length + font.length)
    expect(data.note).toBeUndefined()
    const withType = await callArtifactsMcpTool(
      'publish_artifact',
      {
        id,
        asset: true,
        root: work,
        file_path: 'blob.dat',
        content_type: 'text/plain',
      },
      {},
    )
    expect(withType.isError).toBeUndefined()
    const typed = structured<{
      assets: Array<Record<string, unknown>>
      usage: Record<string, number>
    }>(withType)
    expect(typed.assets[0]!.contentType).toBe('text/plain')
    expect(typed.assets[0]!.sizeBytes).toBe('plain-data'.length)
    expect(typed.usage.files).toBe(3)
    expect(typed.usage.bytes).toBe(png.length + font.length + 'plain-data'.length)
    const listed = await listArtifactAssets(id)
    expect(listed.assets).toHaveLength(3)
    expect(artifactAssetMimeForPath('A.JPEG')).toBe('image/jpeg')
    expect(artifactAssetMimeForPath('x.unknown')).toBe('')

    const read = await callArtifactsMcpTool(
      'read_artifact',
      { id, asset_id: `/_blob/${typed.assets[0]!.id}` },
      {},
    )
    expect(read.isError).toBeUndefined()
    expect(textOf(read)).toContain('type: text/plain')
    expect(textOf(read)).toContain('content:\nplain-data')
    expect(structured<{ content?: string }>(read).content).toBe('plain-data')

    const binaryRead = await callArtifactsMcpTool(
      'read_artifact',
      { id, asset_id: data.assets[0]!.id },
      {},
    )
    expect(binaryRead.isError).toBeUndefined()
    expect(textOf(binaryRead)).toContain('type: image/png')
    expect(textOf(binaryRead)).not.toContain('content:')
    expect(structured<{ content?: string }>(binaryRead).content).toBeUndefined()

    const missingRead = await callArtifactsMcpTool(
      'read_artifact',
      { id, asset_id: 'a'.repeat(40) },
      {},
    )
    expect(missingRead.isError).toBe(true)

    const noCap = await publishArtifact({ html: '<title>No cap</title><p>x</p>' })
    const noCapUpload = await callArtifactsMcpTool(
      'publish_artifact',
      { id: noCap.meta.id, asset: true, file_path: join(work, 'pic.png') },
      {},
    )
    expect(noCapUpload.isError).toBeUndefined()
    expect(textOf(noCapUpload)).toContain('does not declare the assets capability')
    expect(structured<{ note?: string }>(noCapUpload).note).toContain(
      'does not declare the assets capability',
    )

    const noExt = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, file_path: join(work, 'missing.png') },
      {},
    )
    expect(noExt.isError).toBe(true)
    writeFileSync(join(work, 'x.unknown'), 'x')
    const badExt = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, file_path: join(work, 'x.unknown') },
      {},
    )
    expect(badExt.isError).toBe(true)
    expect(textOf(badExt)).toContain('unsupported file extension')
    const badType = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, file_path: join(work, 'x.unknown'), content_type: 'application/x-nope' },
      {},
    )
    expect(badType.isError).toBe(true)
    expect(structured<{ code?: string }>(badType).code).toBe('unsupported_type')
    const noArgs = await callArtifactsMcpTool('publish_artifact', { id, asset: true }, {})
    expect(noArgs.isError).toBe(true)
    expect(textOf(noArgs)).toContain(
      'asset upload requires file_path, file_paths, or from_id + asset_ids',
    )
    const tooMany = Array.from({ length: 33 }, (_, i) => `f${i}.txt`)
    const manyRes = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, file_paths: tooMany },
      {},
    )
    expect(manyRes.isError).toBe(true)
    expect(textOf(manyRes)).toContain('at most 32 files per call')
    const badBool = await callArtifactsMcpTool('publish_artifact', { id, asset: 'yes' }, {})
    expect(badBool.isError).toBe(true)
    const dirAsFile = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, file_path: work },
      {},
    )
    expect(dirAsFile.isError).toBe(true)
  })

  it('copies assets between artifacts and deletes only selected assets', async () => {
    const work = join(root, 'copy-work')
    mkdirSync(work, { recursive: true })
    writeFileSync(join(work, 'a.txt'), 'alpha')
    writeFileSync(join(work, 'b.json'), '{"b":2}')
    const src = await publishArtifact({
      html: '<title>Source assets</title><p>src</p>',
      capabilities: { assets: {} },
    })
    const dst = await publishArtifact({
      html: '<title>Dest assets</title><p>dst</p>',
      capabilities: { assets: {} },
    })
    const up = await callArtifactsMcpTool(
      'publish_artifact',
      { id: src.meta.id, asset: true, root: work, file_paths: ['a.txt', 'b.json'] },
      {},
    )
    expect(up.isError).toBeUndefined()
    const ids = structured<{ assets: Array<{ id: string }> }>(up).assets.map((a) => a.id)

    const copied = await callArtifactsMcpTool(
      'publish_artifact',
      {
        id: dst.meta.id,
        asset: true,
        from_url: src.meta.id,
        asset_ids: [`/_blob/${ids[0]}`],
        asset_id: ids[1],
      },
      {},
    )
    expect(copied.isError).toBeUndefined()
    const copyData = structured<{
      assets: Array<{ id: string; copiedFrom: string; contentType: string }>
      usage: { files: number }
    }>(copied)
    expect(copyData.assets).toHaveLength(2)
    expect(copyData.assets[0]!.copiedFrom).toBe(ids[0])
    expect(copyData.assets[0]!.contentType).toBe('text/plain')
    expect(copyData.assets[1]!.copiedFrom).toBe(ids[1])
    expect(copyData.assets[1]!.contentType).toBe('application/json')
    expect(copyData.usage.files).toBe(2)
    expect(await listArtifactAssets(src.meta.id)).toMatchObject({
      assets: expect.arrayContaining([expect.objectContaining({ id: ids[0] })]),
    })
    expect((await listArtifactAssets(src.meta.id)).assets).toHaveLength(2)
    expect(await listArtifactAssets(dst.meta.id)).toMatchObject({
      assets: expect.arrayContaining([expect.objectContaining({ id: copyData.assets[0]!.id })]),
    })

    const missingSrc = await callArtifactsMcpTool(
      'publish_artifact',
      { id: dst.meta.id, asset: true, from_id: src.meta.id, asset_ids: ['f'.repeat(40)] },
      {},
    )
    expect(missingSrc.isError).toBe(true)
    expect(textOf(missingSrc)).toContain('not found')
    const noIds = await callArtifactsMcpTool(
      'publish_artifact',
      { id: dst.meta.id, asset: true, from_id: src.meta.id },
      {},
    )
    expect(noIds.isError).toBe(true)
    const badFrom = await callArtifactsMcpTool(
      'publish_artifact',
      { id: dst.meta.id, asset: true, from_id: 'not-an-artifact', asset_ids: [ids[0]] },
      {},
    )
    expect(badFrom.isError).toBe(true)
    const tooManyCopy = await callArtifactsMcpTool(
      'publish_artifact',
      {
        id: dst.meta.id,
        asset: true,
        from_id: src.meta.id,
        asset_ids: Array.from({ length: 33 }, () => ids[0]),
      },
      {},
    )
    expect(tooManyCopy.isError).toBe(true)
    expect(textOf(tooManyCopy)).toContain('at most 32 assets per copy call')

    const del = await callArtifactsMcpTool(
      'delete_artifact',
      {
        id: dst.meta.id,
        asset_ids: [copyData.assets[0]!.id, `/_blob/${copyData.assets[1]!.id}`, 'b'.repeat(40)],
      },
      {},
    )
    expect(del.isError).toBeUndefined()
    const delData = structured<{ id: string; deleted: string[]; not_found: string[] }>(del)
    expect(delData.id).toBe(dst.meta.id)
    expect(delData.deleted).toEqual([copyData.assets[0]!.id, copyData.assets[1]!.id])
    expect(delData.not_found).toEqual(['b'.repeat(40)])
    expect((await listArtifactAssets(dst.meta.id)).assets).toHaveLength(0)
    expect((await readArtifact(dst.meta.id)).artifact.title).toBe('Dest assets')

    const delOne = await callArtifactsMcpTool(
      'delete_artifact',
      { id: src.meta.id, asset_id: `/_blob/${ids[0]}` },
      {},
    )
    expect(delOne.isError).toBeUndefined()
    expect(structured<{ deleted: string[] }>(delOne).deleted).toEqual([ids[0]])
    expect((await listArtifactAssets(src.meta.id)).assets.map((a) => a.id)).toEqual([ids[1]])

    const whole = await callArtifactsMcpTool('delete_artifact', { id: dst.meta.id }, {})
    expect(whole.isError).toBeUndefined()
    expect(structured<{ deleted: boolean }>(whole).deleted).toBe(true)
  })

  it('copies files from another artifact version via files {artifact,path,version}', async () => {
    const src = await publishArtifact({
      html: '<title>Source</title><p>page one</p>',
      files: { 'note.txt': { text: 'note v1' }, 'nested/data.json': { text: '{"v":1}' } },
    })
    await publishArtifact({
      id: src.meta.id,
      files: { 'note.txt': { text: 'note v2' }, 'nested/data.json': { text: '{"v":2}' } },
    })
    const target = await publishArtifact({
      html: '<title>Target</title><p>target</p>',
      files: {
        'copy.html': { artifact: src.meta.id, path: 'index.html' },
        'old-note.txt': { artifact: src.meta.id, path: 'note.txt', version: 1 },
        'latest-note.txt': { artifact: `https://example.test/a/${src.meta.id}/`, path: 'note.txt' },
        'data.json': { artifact: src.meta.id, path: 'nested/data.json', version: 2 },
      },
    })
    const html = await readArtifact(target.meta.id, { path: 'copy.html' })
    expect(Buffer.from(html.fileBase64!, 'base64').toString('utf8')).toContain('page one')
    const note1 = await readArtifact(target.meta.id, { path: 'old-note.txt' })
    expect(Buffer.from(note1.fileBase64!, 'base64').toString('utf8')).toBe('note v1')
    const note2 = await readArtifact(target.meta.id, { path: 'latest-note.txt' })
    expect(Buffer.from(note2.fileBase64!, 'base64').toString('utf8')).toBe('note v2')
    const data = await readArtifact(target.meta.id, { path: 'data.json' })
    expect(Buffer.from(data.fileBase64!, 'base64').toString('utf8')).toBe('{"v":2}')

    const viaMcp = await callArtifactsMcpTool(
      'publish_artifact',
      {
        html: '<title>Target MCP</title><p>mcp</p>',
        files: { 'from-src.txt': { artifact: src.meta.id, path: 'note.txt', ver: 1 } },
      },
      {},
    )
    expect(viaMcp.isError).toBeUndefined()
    const mcpId = structured<{ id: string }>(viaMcp).id
    const copied = await readArtifact(mcpId, { path: 'from-src.txt' })
    expect(Buffer.from(copied.fileBase64!, 'base64').toString('utf8')).toBe('note v1')

    const badVer = await callArtifactsMcpTool(
      'publish_artifact',
      {
        html: '<title>Bad</title>',
        files: { 'x.txt': { artifact: src.meta.id, path: 'note.txt', version: 0 } },
      },
      {},
    )
    expect(badVer.isError).toBe(true)
    const badRef = await callArtifactsMcpTool(
      'publish_artifact',
      { html: '<title>Bad</title>', files: { 'x.txt': { artifact: 'nope', path: 'note.txt' } } },
      {},
    )
    expect(badRef.isError).toBe(true)
    const missingFile = await callArtifactsMcpTool(
      'publish_artifact',
      {
        html: '<title>Bad</title>',
        files: { 'x.txt': { artifact: src.meta.id, path: 'missing.txt' } },
      },
      {},
    )
    expect(missingFile.isError).toBe(true)
    expect(textOf(missingFile)).toContain('copy from')
    const missingVer = await callArtifactsMcpTool(
      'publish_artifact',
      {
        html: '<title>Bad</title>',
        files: { 'x.txt': { artifact: src.meta.id, path: 'note.txt', version: 9 } },
      },
      {},
    )
    expect(missingVer.isError).toBe(true)
    const neither = await callArtifactsMcpTool(
      'publish_artifact',
      { html: '<title>Bad</title>', files: { 'x.txt': { artifact: src.meta.id } } },
      {},
    )
    expect(neither.isError).toBe(true)
  })

  it('exposes the new asset and copy parameters in the MCP schemas', () => {
    const byName = new Map(
      (ARTIFACTS_MCP_TOOLS as unknown as Array<Record<string, unknown>>).map((t) => [
        t.name as string,
        t,
      ]),
    )
    const publishProps = Object.keys(
      ((byName.get('publish_artifact')!.inputSchema as Record<string, unknown>).properties ??
        {}) as Record<string, unknown>,
    )
    for (const key of [
      'asset',
      'file_paths',
      'from_id',
      'from_url',
      'asset_ids',
      'asset_id',
      'content_type',
    ]) {
      expect(publishProps).toContain(key)
    }
    const readProps = Object.keys(
      ((byName.get('read_artifact')!.inputSchema as Record<string, unknown>).properties ??
        {}) as Record<string, unknown>,
    )
    expect(readProps).toContain('asset_id')
    const deleteProps = Object.keys(
      ((byName.get('delete_artifact')!.inputSchema as Record<string, unknown>).properties ??
        {}) as Record<string, unknown>,
    )
    expect(deleteProps).toEqual(expect.arrayContaining(['id', 'asset_id', 'asset_ids']))
  })
})
