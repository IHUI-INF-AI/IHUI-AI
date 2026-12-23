import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  ArtifactError,
  publishArtifact,
  resolveArtifactOutDir,
} from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'

let root = ''
let work = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-places-'))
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

describe('out_dir confinement', () => {
  it('resolves a relative out_dir under the caller folder and creates it', () => {
    const out = resolveArtifactOutDir('reports/today', work, { tmpDir: join(root, 'tmp') })
    expect(out).toBe(join(work, 'reports', 'today'))
    expect(existsSync(out)).toBe(true)
  })

  it('allows an absolute out_dir in the temporary folder', () => {
    const tmpBase = join(root, 'tmp')
    mkdirSync(tmpBase, { recursive: true })
    const out = resolveArtifactOutDir(join(tmpBase, 'magpie-out'), work, { tmpDir: tmpBase })
    expect(out).toBe(join(tmpBase, 'magpie-out'))
    expect(existsSync(out)).toBe(true)
  })

  it('refuses a folder outside the caller folder and the temporary folder', () => {
    const tmpBase = join(root, 'tmp')
    mkdirSync(tmpBase, { recursive: true })
    const outside = join(root, 'outside', 'nested')
    expect(() => resolveArtifactOutDir(outside, work, { tmpDir: tmpBase })).toThrow(ArtifactError)
    expect(() => resolveArtifactOutDir(outside, work, { tmpDir: tmpBase })).toThrow(
      /out_dir is a folder in/,
    )
    expect(existsSync(outside)).toBe(false)
  })

  it('refuses hidden folders inside the caller folder', () => {
    expect(() =>
      resolveArtifactOutDir(join(work, '.git', 'hooks'), work, { tmpDir: join(root, 'tmp') }),
    ).toThrow(/is in \.git: .*hidden folder/)
  })

  it('refuses a symbolic link pointing outside the caller folder', () => {
    const outside = join(root, 'outside-link-target')
    mkdirSync(outside, { recursive: true })
    const link = join(work, 'escape')
    try {
      symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir')
    } catch {
      return
    }
    expect(() =>
      resolveArtifactOutDir(join('escape', 'nested'), work, { tmpDir: join(root, 'tmp') }),
    ).toThrow(/out_dir is a folder in/)
    expect(existsSync(join(outside, 'nested'))).toBe(false)
  })

  it('refuses AppData under the simulated home directory', () => {
    const home = join(root, 'home')
    mkdirSync(home, { recursive: true })
    const target = join(home, 'AppData', 'Roaming', 'magpie-out')
    expect(() =>
      resolveArtifactOutDir(target, home, {
        tmpDir: join(root, 'tmp'),
        homeDir: home,
        platform: 'win32',
      }),
    ).toThrow(/out_dir is a folder in/)
    expect(existsSync(target)).toBe(false)
  })

  it('refuses Library under the simulated macOS home directory', () => {
    const home = join(root, 'home-mac')
    mkdirSync(home, { recursive: true })
    const target = join(home, 'Library', 'Caches', 'magpie-out')
    expect(() =>
      resolveArtifactOutDir(target, home, {
        tmpDir: join(root, 'tmp'),
        homeDir: home,
        platform: 'darwin',
      }),
    ).toThrow(/out_dir is a folder in/)
    expect(existsSync(target)).toBe(false)
  })
})

describe('artifact_data out_dir through MCP', () => {
  it('writes documents only to an allowed folder and reports refused folders', async () => {
    const pub = await publishArtifact(
      { html: '<title>Places</title><p>hi</p>', capabilities: { db: {} } },
      { dir: work },
    )
    const id = pub.meta.id
    const caller = { dir: work }

    const ok = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'set', path: 'notes/a', data: { x: 1 } },
      caller,
    )
    expect(ok.isError).not.toBe(true)
    const written = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/a', out_dir: 'export' },
      caller,
    )
    expect(written.isError).not.toBe(true)
    expect(existsSync(join(work, 'export', 'notes', 'a.json'))).toBe(true)

    const hidden = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/a', out_dir: '.git' },
      caller,
    )
    expect(hidden.isError).toBe(true)
    expect(hidden.content?.[0]?.text).toContain('hidden folder')
    expect(existsSync(join(work, '.git'))).toBe(false)

    const outside = join(homedir(), `magpie-out-dir-refused-${Date.now()}-${process.pid}`)
    const refused = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/a', out_dir: outside },
      caller,
    )
    expect(refused.isError).toBe(true)
    expect(refused.content?.[0]?.text).toContain('out_dir is a folder in')
    expect(existsSync(outside)).toBe(false)
    expect(dirname(outside)).toBe(homedir())
  })

  it('keeps identical out files readable and refuses overwriting changed contents', async () => {
    const pub = await publishArtifact(
      { html: '<title>Overwrite</title><p>hi</p>', capabilities: { db: {} } },
      { dir: work },
    )
    const id = pub.meta.id
    const caller = { dir: work }
    await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'set', path: 'notes/a', data: { x: 1 } },
      caller,
    )
    const first = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/a', out_dir: 'export' },
      caller,
    )
    expect(first.isError).not.toBe(true)
    const again = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/a', out_dir: 'export' },
      caller,
    )
    expect(again.isError).not.toBe(true)
    const file = join(work, 'export', 'notes', 'a.json')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ version: 1 })

    await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'set', path: 'notes/a', data: { x: 2 } },
      caller,
    )
    const changed = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/a', out_dir: 'export' },
      caller,
    )
    expect(changed.isError).toBe(true)
    expect(changed.content?.[0]?.text).toContain("isn't written over")
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({
      version: 1,
      data: { x: 1 },
    })
  })
})
