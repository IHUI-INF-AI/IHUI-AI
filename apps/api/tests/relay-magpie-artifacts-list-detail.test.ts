import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  callArtifactsMcpTool,
  ARTIFACTS_MCP_TOOLS,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'

let root = ''
let work = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-list-detail-'))
  work = join(root, 'work')
  mkdirSync(work, { recursive: true })
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function structured<T = Record<string, unknown>>(r: { structuredContent?: unknown }): T {
  return r.structuredContent as T
}

describe('list_artifacts per-artifact files/assets detail', () => {
  it('lists one artifact files with sizes and sha256 and assets with usage and pagination', async () => {
    const def = ARTIFACTS_MCP_TOOLS.find((t) => t.name === 'list_artifacts')!
    const props = (def.inputSchema as Record<string, unknown>).properties as Record<string, unknown>
    expect(props.id).toBeTruthy()
    expect((props.scope as { enum?: string[] }).enum).toContain('public')

    const html = '<!doctype html><title>Detail</title><p>detail</p>'
    const pub = await publishArtifact(
      {
        html,
        capabilities: { assets: {} },
        files: { 'app.js': { text: 'console.log(1)' }, 'dir/x.txt': { text: 'hello' } },
      },
      { dir: work },
    )
    const id = pub.meta.id
    const caller = { dir: work }
    writeFileSync(join(work, 'a.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]))
    writeFileSync(join(work, 'b.txt'), 'plain')

    const files = await callArtifactsMcpTool('list_artifacts', { id, scope: 'files' }, caller)
    expect(files.isError).not.toBe(true)
    const filesData = structured<{
      id: string
      version: number
      files: Array<{ path: string; sizeBytes: number; sha256: string }>
    }>(files)
    expect(filesData.id).toBe(id)
    expect(filesData.version).toBe(1)
    expect(filesData.files.map((f) => f.path)).toEqual(['index.html', 'app.js', 'dir/x.txt'])
    expect(filesData.files[0]!.sha256).toBe(createHash('sha256').update(html).digest('hex'))
    expect(filesData.files[1]!.sizeBytes).toBe('console.log(1)'.length)
    expect(filesData.files[2]!.sha256).toBe(createHash('sha256').update('hello').digest('hex'))

    const up = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, root: work, file_paths: ['a.png', 'b.txt'] },
      caller,
    )
    expect(up.isError).not.toBe(true)
    const first = await callArtifactsMcpTool(
      'list_artifacts',
      { id, scope: 'assets', limit: 1 },
      caller,
    )
    expect(first.isError).not.toBe(true)
    const firstData = structured<{
      id: string
      assets: Array<{ id: string; url: string; contentType: string; sizeBytes: number }>
      usage: { files: number; bytes: number; maxFiles: number; maxBytes: number }
      next_cursor?: string
    }>(first)
    expect(firstData.id).toBe(id)
    expect(firstData.assets).toHaveLength(1)
    expect(firstData.assets[0]!.url).toBe(`/_blob/${firstData.assets[0]!.id}`)
    expect(firstData.usage.files).toBe(2)
    expect(firstData.usage.bytes).toBe(10)
    expect(firstData.usage.maxFiles).toBeGreaterThan(0)
    expect(firstData.next_cursor).toBe('1')

    const second = await callArtifactsMcpTool(
      'list_artifacts',
      { id, scope: 'assets', limit: 1, cursor: firstData.next_cursor },
      caller,
    )
    expect(second.isError).not.toBe(true)
    const secondData = structured<{
      assets: Array<{ id: string }>
      next_cursor?: string
    }>(second)
    expect(secondData.assets).toHaveLength(1)
    expect(secondData.assets[0]!.id).not.toBe(firstData.assets[0]!.id)
    expect(secondData.next_cursor).toBeUndefined()

    const missing = await callArtifactsMcpTool(
      'list_artifacts',
      { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaa', scope: 'files' },
      caller,
    )
    expect(missing.isError).toBe(true)
  })

  it('treats public as an alias of shared for artifact listing', async () => {
    const a = await publishArtifact({ html: '<title>Public A</title><p>a</p>' }, { dir: work })
    const b = await publishArtifact({ html: '<title>Private B</title><p>b</p>' }, { dir: work })
    await callArtifactsMcpTool('share_artifact', { id: a.meta.id }, { dir: work })
    const pub = await callArtifactsMcpTool('list_artifacts', { scope: 'public' }, { dir: work })
    expect(pub.isError).not.toBe(true)
    const data = structured<{ artifacts: Array<{ id: string }> }>(pub)
    expect(data.artifacts.map((x) => x.id)).toEqual([a.meta.id])
    expect(data.artifacts.some((x) => x.id === b.meta.id)).toBe(false)
  })
})
