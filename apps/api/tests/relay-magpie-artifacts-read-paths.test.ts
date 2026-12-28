import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-read-paths-'))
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

function textOf(r: { content?: Array<Record<string, unknown>> }): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

function structured<T = Record<string, unknown>>(r: { structuredContent?: unknown }): T {
  return r.structuredContent as T
}

const HTML = '<!doctype html><title>Read paths</title><p>hello paths</p>'

async function makeArtifact() {
  const pub = await publishArtifact(
    {
      html: HTML,
      capabilities: { assets: {} },
      files: {
        'app.js': { text: 'console.log("from-js")' },
        'data/info.json': { text: '{"a":1}' },
        'raw.bin': { base64: Buffer.from([0, 1, 2, 3]).toString('base64') },
      },
    },
    { dir: work },
  )
  return pub.meta.id
}

describe('read_artifact paths and out_dir', () => {
  it('advertises paths and out_dir and reads up to 256 files in one call', async () => {
    const def = ARTIFACTS_MCP_TOOLS.find((t) => t.name === 'read_artifact')!
    const props = (def.inputSchema as Record<string, unknown>).properties as Record<string, unknown>
    expect(props.paths).toBeTruthy()
    expect(props.out_dir).toBeTruthy()

    const id = await makeArtifact()
    const res = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: ['', 'app.js', 'data/info.json', 'raw.bin'] },
      { dir: work },
    )
    expect(res.isError).not.toBe(true)
    const text = textOf(res)
    expect(text).toContain('hello paths')
    expect(text).toContain('app.js:\nconsole.log("from-js")')
    expect(text).toContain('data/info.json:\n{"a":1}')
    expect(text).toContain('raw.bin (4 bytes, base64):')
    const data = structured<{
      files: Array<{ path: string; size: number; text?: string; base64?: string }>
    }>(res)
    expect(data.files.map((f) => f.path)).toEqual([
      'index.html',
      'app.js',
      'data/info.json',
      'raw.bin',
    ])
    expect(data.files[1]!.text).toBe('console.log("from-js")')
    expect(Buffer.from(data.files[3]!.base64 ?? '', 'base64')).toEqual(Buffer.from([0, 1, 2, 3]))

    const missing = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: ['app.js', 'nope.js'] },
      { dir: work },
    )
    expect(missing.isError).toBe(true)
    expect(textOf(missing)).toContain('has no file')

    const tooMany = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: Array.from({ length: 257 }, () => 'app.js') },
      { dir: work },
    )
    expect(tooMany.isError).toBe(true)
    expect(textOf(tooMany)).toContain('at most 256 files')

    const badShape = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: 'app.js' },
      { dir: work },
    )
    expect(badShape.isError).toBe(true)
    expect(textOf(badShape)).toContain('paths must be an array')
  })

  it('writes files to out_dir and refuses overwriting changed contents', async () => {
    const id = await makeArtifact()
    const caller = { dir: work }
    const first = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: ['index.html', 'app.js', 'data/info.json'], out_dir: 'export' },
      caller,
    )
    expect(first.isError).not.toBe(true)
    expect(readFileSync(join(work, 'export', 'index.html'), 'utf8')).toBe(HTML)
    expect(readFileSync(join(work, 'export', 'app.js'), 'utf8')).toBe('console.log("from-js")')
    expect(readFileSync(join(work, 'export', 'data', 'info.json'), 'utf8')).toBe('{"a":1}')
    expect(textOf(first)).toContain('written 3 files to')
    const firstData = structured<{ files: Array<{ outFile?: string }> }>(first)
    expect(firstData.files).toHaveLength(3)
    expect(firstData.files[0]!.outFile).toBe(join(work, 'export', 'index.html'))

    const same = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: ['index.html', 'app.js'], out_dir: 'export' },
      caller,
    )
    expect(same.isError).not.toBe(true)

    await publishArtifact({ id, html: '<!doctype html><title>v2</title><p>changed</p>' })
    const changed = await callArtifactsMcpTool(
      'read_artifact',
      { id, paths: ['index.html'], out_dir: 'export' },
      caller,
    )
    expect(changed.isError).toBe(true)
    expect(textOf(changed)).toContain("isn't written over")
    expect(readFileSync(join(work, 'export', 'index.html'), 'utf8')).toBe(HTML)
  })

  it('supports a single path or the page with out_dir and a single file without it', async () => {
    const id = await makeArtifact()
    const caller = { dir: work }
    const page = await callArtifactsMcpTool('read_artifact', { id, out_dir: 'one-page' }, caller)
    expect(page.isError).not.toBe(true)
    expect(readFileSync(join(work, 'one-page', 'index.html'), 'utf8')).toBe(HTML)
    expect(structured<{ path?: string }>(page).path).toBe('index.html')

    const one = await callArtifactsMcpTool(
      'read_artifact',
      { id, path: 'app.js', out_dir: 'one-file' },
      caller,
    )
    expect(one.isError).not.toBe(true)
    expect(readFileSync(join(work, 'one-file', 'app.js'), 'utf8')).toBe('console.log("from-js")')

    const plain = await callArtifactsMcpTool('read_artifact', { id, path: 'app.js' }, caller)
    expect(plain.isError).not.toBe(true)
    expect(textOf(plain)).toContain('--- file app.js')

    const hidden = await callArtifactsMcpTool(
      'read_artifact',
      { id, path: 'app.js', out_dir: '.git' },
      caller,
    )
    expect(hidden.isError).toBe(true)
    expect(textOf(hidden)).toContain('hidden folder')
    expect(existsSync(join(work, '.git'))).toBe(false)
  })

  it('writes a read asset into out_dir with a content-type extension', async () => {
    const id = await makeArtifact()
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 9, 8, 7, 6])
    writeFileSync(join(work, 'pic.png'), png)
    const up = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, root: work, file_path: 'pic.png' },
      { dir: work },
    )
    expect(up.isError).not.toBe(true)
    const assetId = structured<{ assets: Array<{ id: string }> }>(up).assets[0]!.id

    const out = await callArtifactsMcpTool(
      'read_artifact',
      { id, asset_id: `/_blob/${assetId}`, out_dir: 'asset-out' },
      { dir: work },
    )
    expect(out.isError).not.toBe(true)
    const file = join(work, 'asset-out', `${assetId}.png`)
    expect(existsSync(file)).toBe(true)
    expect(readFileSync(file)).toEqual(png)
    expect(textOf(out)).toContain('written to')

    const readBack = await callArtifactsMcpTool(
      'read_artifact',
      { id, asset_id: assetId },
      { dir: work },
    )
    expect(readBack.isError).not.toBe(true)
    expect(textOf(readBack)).toContain('type: image/png')

    writeFileSync(join(work, 'notes.md'), '# notes')
    const upMd = await callArtifactsMcpTool(
      'publish_artifact',
      { id, asset: true, root: work, file_path: 'notes.md' },
      { dir: work },
    )
    expect(upMd.isError).not.toBe(true)
    const assets = structured<{ assets: Array<{ id: string }> }>(upMd).assets
    const mdId = assets.find((x) => x.id !== assetId)!.id
    const mdOut = await callArtifactsMcpTool(
      'read_artifact',
      { id, asset_id: mdId, out_dir: 'asset-md' },
      { dir: work },
    )
    expect(mdOut.isError).not.toBe(true)
    expect(readFileSync(join(work, 'asset-md', `${mdId}.md`), 'utf8')).toBe('# notes')
  })
})
