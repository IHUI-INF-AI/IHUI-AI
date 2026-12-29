// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ARTIFACTS_MCP_TOOLS,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  ArtifactError,
  ARTIFACT_MAX_ICON,
  ARTIFACT_MAX_SESSION_CONTEXT,
  artifactsDir,
  listArtifactMetas,
  publishArtifact,
  readArtifact,
  setArtifactMeta,
} from '../src/services/relay-magpie-artifacts.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-publish-meta-'))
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

describe('publish_artifact metadata, version locks and targeted edits', () => {
  it('stores icon/session_context/pinned on publish and updates metadata without a new version', async () => {
    const longIcon = `${'  icon   '.repeat(10)}  `
    const longCtx = `  memo ${'x'.repeat(ARTIFACT_MAX_SESSION_CONTEXT)}  `
    const p = await publishArtifact({
      html: '<!doctype html><title>Meta page</title><p>hi</p>',
      title: 'Meta page',
      description: 'First desc',
      icon: longIcon,
      sessionContext: longCtx,
      pinned: true,
    })
    expect(p.meta.icon!.length).toBeLessThanOrEqual(ARTIFACT_MAX_ICON)
    expect(p.meta.icon!.endsWith('…') || !longIcon.includes('icon  icon')).toBe(true)
    expect(p.meta.icon).not.toMatch(/\s{2,}/)
    expect(Buffer.byteLength(p.meta.sessionContext!, 'utf8')).toBeLessThanOrEqual(
      ARTIFACT_MAX_SESSION_CONTEXT,
    )
    expect(p.meta.sessionContext!.startsWith('memo xxx')).toBe(true)
    expect(p.meta.pinned).toBe(true)
    expect(p.meta.versions).toHaveLength(1)

    const updated = await setArtifactMeta(p.meta.id, {
      title: 'Renamed   page',
      description: 'Second desc',
      icon: '',
      sessionContext: '  shorter memo  ',
      pinned: false,
    })
    expect(updated.title).toBe('Renamed page')
    expect(updated.description).toBe('Second desc')
    expect(updated.icon).toBeUndefined()
    expect(updated.sessionContext).toBe('shorter memo')
    expect(updated.pinned).toBeUndefined()
    expect(updated.versions).toHaveLength(1)
    const re = await readArtifact(p.meta.id)
    expect(re.artifact.title).toBe('Renamed page')
    expect(re.version.n).toBe(1)

    await expect(setArtifactMeta(p.meta.id, { title: '   ' })).rejects.toMatchObject({
      code: 'bad_title',
    })
    await expect(setArtifactMeta('not-an-id', { pinned: true })).rejects.toBeInstanceOf(
      ArtifactError,
    )
  })

  it('honors version locks, force and overwrite_unread on publish', async () => {
    const v1 = await publishArtifact({ html: '<title>A</title><p>one</p>' })
    const v2 = await publishArtifact({ id: v1.meta.id, html: '<title>A</title><p>two</p>' })
    expect(v2.version.n).toBe(2)
    await expect(
      publishArtifact({ id: v1.meta.id, html: '<title>A</title><p>stale</p>', version: 1 }),
    ).rejects.toMatchObject({ code: 'conflict' })

    const forced = await publishArtifact({
      id: v1.meta.id,
      html: '<title>A</title><p>forced</p>',
      version: 1,
      force: true,
    })
    expect(forced.version.n).toBe(3)
    expect(forced.html).toContain('forced')

    const overwritten = await publishArtifact({
      id: v1.meta.id,
      html: '<title>A</title><p>overwritten</p>',
      version: 1,
      overwriteUnread: true,
    })
    expect(overwritten.version.n).toBe(4)
    await expect(
      publishArtifact({ id: v1.meta.id, html: '<title>A</title><p>bad</p>', version: 0 }),
    ).rejects.toMatchObject({ code: 'bad_version' })
  })

  it('applies targeted edits to the page and supporting files with strict matching', async () => {
    const first = await publishArtifact({
      html: '<title>Edit</title><p>hello world</p><p>other</p>',
      files: {
        'app.js': { text: 'const x = 1\nconst y = 1\n' },
        'keep.css': { text: 'body{color:red}' },
      },
    })
    const id = first.meta.id
    const edited = await publishArtifact({
      id,
      edits: [
        { oldStr: 'hello world', newStr: 'hello magpie' },
        { path: 'app.js', oldStr: 'const y = 1', newStr: 'const y = 2' },
        { path: 'app.js', oldStr: 'const', newStr: 'let', replaceAll: true },
      ],
    })
    expect(edited.version.n).toBe(2)
    expect(edited.html).toContain('hello magpie')
    expect(edited.html).toContain('<p>other</p>')
    const app = await readArtifact(id, { path: 'app.js' })
    expect(Buffer.from(app.fileBase64!, 'base64').toString('utf8')).toBe('let x = 1\nlet y = 2\n')
    const keep = await readArtifact(id, { path: 'keep.css' })
    expect(Buffer.from(keep.fileBase64!, 'base64').toString('utf8')).toBe('body{color:red}')

    await expect(
      publishArtifact({ id, edits: [{ oldStr: '<p>', newStr: '<section>' }] }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({ id, edits: [{ oldStr: 'missing', newStr: 'x' }] }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({ id, edits: [{ path: 'nope.txt', oldStr: 'a', newStr: 'b' }] }),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      publishArtifact({ id, html: '<p>x</p>', edits: [{ oldStr: 'other', newStr: 'x' }] }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({ edits: [{ oldStr: 'a', newStr: 'b' }] } as never),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({ id, edits: [{ oldStr: '', newStr: 'x' }] }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    const bin = await publishArtifact({
      id,
      files: { 'image.bin': { base64: Buffer.from([0, 1, 2]).toString('base64') } },
    })
    await expect(
      publishArtifact({
        id: bin.meta.id,
        edits: [{ path: 'image.bin', oldStr: 'a', newStr: 'b' }],
      }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({
        id,
        edits: Array.from({ length: 101 }, () => ({ oldStr: 'a', newStr: 'b' })),
      }),
    ).rejects.toMatchObject({ code: 'bad_request' })
  })

  it('wires the new MCP schema, metadata-only updates, root paths and type icon precedence', async () => {
    const pub = ARTIFACTS_MCP_TOOLS.find((t) => t.name === 'publish_artifact')!
    const props = (pub.inputSchema as { properties: Record<string, unknown> }).properties
    for (const key of [
      'edits',
      'root',
      'force',
      'overwrite_unread',
      'icon',
      'session_context',
      'pin',
    ]) {
      expect(props[key]).toBeTruthy()
    }
    const p = await callArtifactsMcpTool(
      'publish_artifact',
      {
        html: '<title>MCP meta</title><p>a</p>',
        icon: 'rocket',
        session_context: 'remember this',
        pin: true,
      },
      {},
    )
    expect(textOf(p)).toContain('icon: rocket')
    expect(textOf(p)).toContain('session_context: remember this')
    const id = (p.structuredContent as { id: string }).id

    const metaOnly = await callArtifactsMcpTool(
      'publish_artifact',
      { id, icon: 'star', pin: false, session_context: '', title: 'MCP new title' },
      {},
    )
    expect(textOf(metaOnly)).toContain('Updated metadata for "MCP new title"')
    expect((metaOnly.structuredContent as Record<string, unknown>).metadataOnly).toBe(true)
    const re = await readArtifact(id)
    expect(re.artifact.title).toBe('MCP new title')
    expect(re.artifact.icon).toBe('star')
    expect(re.artifact.pinned).toBeUndefined()
    expect(re.artifact.sessionContext).toBeUndefined()
    expect(re.artifact.versions).toHaveLength(1)

    const rootDir = join(root, 'work')
    mkdirSync(rootDir, { recursive: true })
    writeFileSync(join(rootDir, 'page.html'), '<title>Root page</title><p>root</p>')
    writeFileSync(join(rootDir, 'data.txt'), 'from root')
    const rooted = await callArtifactsMcpTool(
      'publish_artifact',
      { root: rootDir, file_path: 'page.html', files: { 'data.txt': 'data.txt' } },
      {},
    )
    expect(textOf(rooted)).toContain('Root page')
    const rootId = (rooted.structuredContent as { id: string }).id
    const rootData = await readArtifact(rootId, { path: 'data.txt' })
    expect(Buffer.from(rootData.fileBase64!, 'base64').toString('utf8')).toBe('from root')

    const typed = await callArtifactsMcpTool(
      'publish_artifact',
      { type: 'docs', icon: 'custom', title: 'Typed' },
      {},
    )
    expect((typed.structuredContent as { icon?: string }).icon).toBe('custom')
    const badBool = await callArtifactsMcpTool(
      'publish_artifact',
      { html: '<p>x</p>', pin: 'yes' },
      {},
    )
    expect(badBool.isError).toBe(true)
    const badEdits = await callArtifactsMcpTool('publish_artifact', { id, edits: 'nope' }, {})
    expect(badEdits.isError).toBe(true)
  })

  it('stores the declared runtime contract version, validates it and carries it forward', async () => {
    const p1 = await callArtifactsMcpTool('publish_artifact', {
      html: '<title>Contract</title><p>one</p>',
      contract: '0.2.110',
    }, {})
    expect(p1.isError).not.toBe(true)
    expect(textOf(p1)).toContain('contract: 0.2.110')
    const id = (p1.structuredContent as { id: string }).id
    const r1 = await callArtifactsMcpTool('read_artifact', { id }, {})
    expect(textOf(r1)).toContain('contract: 0.2.110')
    expect((r1.structuredContent as { version: { contract?: string } }).version.contract).toBe(
      '0.2.110',
    )

    const p2 = await callArtifactsMcpTool('publish_artifact', {
      id,
      html: '<title>Contract</title><p>two</p>',
    }, {})
    expect(p2.isError).not.toBe(true)
    expect(p2.structuredContent).toMatchObject({ version: 2, contract: '0.2.110' })
    expect(textOf(p2)).toContain('contract: 0.2.110')

    for (const bad of ['0.3', 'v0.2.110', '0.2.110-beta']) {
      const res = await callArtifactsMcpTool('publish_artifact', {
        id,
        html: '<title>Contract</title><p>bad</p>',
        contract: bad,
      }, {})
      expect(res.isError).toBe(true)
      expect(textOf(res)).toContain("isn't a runtime contract version")
    }

    const p3 = await callArtifactsMcpTool('publish_artifact', {
      id,
      html: '<title>Contract</title><p>three</p>',
      contract: '0.2.111',
    }, {})
    expect(p3.isError).not.toBe(true)
    expect(p3.structuredContent).toMatchObject({ version: 3, contract: '0.2.111' })
    const shown = ARTIFACTS_MCP_TOOLS.find((t) => t.name === 'publish_artifact')
    expect(JSON.stringify(shown)).toContain('"contract"')
  })

  it('cleans abandoned version folders and keeps updated stamps strictly increasing', async () => {
    const spy = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000)
    try {
      const a = await publishArtifact({ html: '<title>A</title><p>1</p>' })
      const b = await publishArtifact({ html: '<title>B</title><p>1</p>' })
      const a2 = await publishArtifact({ id: a.meta.id, html: '<title>A</title><p>2</p>' })
      expect(a2.meta.updated > a.meta.updated).toBe(true)
      const listed = await listArtifactMetas()
      expect(listed.artifacts.map((m) => m.id)).toEqual([a.meta.id, b.meta.id])

      const folder = join(artifactsDir(), a.meta.id)
      mkdirSync(join(folder, '.v3.123.tmp'), { recursive: true })
      mkdirSync(join(folder, 'v9'), { recursive: true })
      await publishArtifact({ id: a.meta.id, html: '<title>A</title><p>3</p>' })
      expect(existsSync(join(folder, '.v3.123.tmp'))).toBe(false)
      expect(existsSync(join(folder, 'v9'))).toBe(false)
      expect(existsSync(join(folder, 'v3', 'index.html'))).toBe(true)
    } finally {
      spy.mockRestore()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
