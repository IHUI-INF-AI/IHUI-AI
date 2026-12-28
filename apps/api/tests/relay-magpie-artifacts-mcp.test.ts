import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import Fastify from 'fastify'
import {
  ARTIFACTS_MCP_ENDPOINT,
  ARTIFACTS_MCP_TOOLS,
  buildMagpieArtifactsMcpDispatchConfig,
  buildMagpieArtifactsMcpServerCard,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  ARTIFACT_ID_RE,
  ArtifactError,
  artifactData,
  artifactPageUrl,
  artifactUrlBase,
  cleanArtifactPath,
  deleteArtifact,
  listArtifactMetas,
  newArtifactId,
  parseArtifactRef,
  publishArtifact,
  readArtifact,
  resolveArtifactLocalPath,
} from '../src/services/relay-magpie-artifacts.js'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { uploadArtifactAsset } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  resolveCommentThread,
  startCommentThread,
} from '../src/services/relay-magpie-artifacts-comments.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-'))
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

describe('artifact refs, paths and store', () => {
  it('makes valid 26-char ids, parses refs and cleans supporting paths', () => {
    const id = newArtifactId()
    expect(id).toMatch(ARTIFACT_ID_RE)
    expect(id).toHaveLength(26)
    expect(parseArtifactRef(id)).toEqual({ id, version: 0 })
    expect(parseArtifactRef(`http://127.0.0.1:8802/a/${id}/`)).toEqual({ id, version: 0 })
    expect(parseArtifactRef(`/a/${id}@3/index.html`)).toEqual({ id, version: 3 })
    expect(parseArtifactRef('not-an-id')).toBeNull()
    expect(parseArtifactRef(`/a/${id}@0/`)).toBeNull()
    expect(cleanArtifactPath('./app.js')).toBe('app.js')
    expect(cleanArtifactPath('img//logo.png')).toBe('img/logo.png')
    for (const bad of ['', '../x', '/abs', 'a\\b', 'index.html', '_api/db', 'C:/x']) {
      expect(() => cleanArtifactPath(bad)).toThrow(ArtifactError)
    }
  })

  it('publishes a page, keeps prior files across versions, removes null files and guards stale bases', async () => {
    const dir = join(root, 'work')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, 'page.html'),
      '<!doctype html><html><head><title>销售 看板</title></head><body>v1</body></html>',
      'utf8',
    )
    writeFileSync(join(dir, 'app.js'), 'console.log(1)\n', 'utf8')
    const r1 = await publishArtifact(
      {
        filePath: 'page.html',
        description: 'Q1 dashboard',
        files: {
          'app.js': 'app.js',
          'data.json': { text: '{"a":1}' },
          'img/logo.bin': { base64: Buffer.from([1, 2, 3]).toString('base64') },
        },
        label: 'first',
        capabilities: { db: {} },
      },
      { dir, agent: 'codex' },
    )
    expect(r1.meta.title).toBe('销售 看板')
    expect(r1.version.n).toBe(1)
    expect(r1.version.agent).toBe('codex')
    expect(r1.version.files.map((f) => f.path)).toEqual(['app.js', 'data.json', 'img/logo.bin'])
    expect(r1.version.capabilities).toEqual({ db: {} })

    const r2 = await publishArtifact(
      {
        id: r1.meta.id,
        version: 1,
        html: '<title>New</title>v2',
        files: { 'data.json': null, 'more.txt': { text: 'ok' } },
      },
      { agent: 'claude' },
    )
    expect(r2.version.n).toBe(2)
    expect(r2.meta.title).toBe('New')
    expect(r2.version.files.map((f) => f.path)).toEqual(['app.js', 'img/logo.bin', 'more.txt'])
    expect(r2.version.capabilities).toEqual({ db: {} }) // 未传 capabilities 保留上一版
    expect(r2.version.label).toBeUndefined()

    const r3 = await publishArtifact({
      id: r1.meta.id,
      html: '<title>Three</title>',
      capabilities: {},
    })
    expect(r3.version.capabilities).toEqual({})

    await expect(
      publishArtifact({ id: r1.meta.id, version: 1, html: 'stale' }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await expect(publishArtifact({ id: r1.meta.id, version: 9, html: 'x' })).rejects.toMatchObject({
      code: 'conflict',
    })
    await expect(publishArtifact({ html: 'x', capabilities: { nope: {} } })).rejects.toMatchObject({
      code: 'bad_capabilities',
    })
    await expect(publishArtifact({})).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({ files: { 'a.txt': { text: 'x' } } }, {}, undefined),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({ html: 'x', files: { 'a.txt': { base64: '***' } } }),
    ).rejects.toMatchObject({ code: 'bad_file' })
    await expect(publishArtifact({ filePath: 'missing.html' }, { dir })).rejects.toMatchObject({
      code: 'bad_file',
    })
    await expect(publishArtifact({ filePath: 'rel.html' })).rejects.toMatchObject({
      code: 'bad_file',
    })
  })

  it('resolves ~ and file URLs and rejects non-files', () => {
    expect(resolveArtifactLocalPath('~/x.txt')).toMatch(/x\.txt$/)
    expect(resolveArtifactLocalPath(pathToFileURL(join(root, 'a b.html')).href)).toMatch(
      /a b\.html$/,
    )
    expect(() => resolveArtifactLocalPath('rel.txt')).toThrow(ArtifactError)
    expect(() => resolveArtifactLocalPath('', root)).toThrow(ArtifactError)
  })

  it('reads versions/files, lists newest first, searches and deletes', async () => {
    const a = await publishArtifact({
      html: '<title>Alpha Report</title>one',
      files: { 'a.txt': { text: 'hello' } },
    })
    const b = await publishArtifact({
      html: '<title>Beta Chart</title>two',
      description: 'metrics',
    })
    const r = await readArtifact(a.meta.id)
    expect(r.version.n).toBe(1)
    expect(r.html).toContain('one')
    const file = await readArtifact(a.meta.id, { path: 'a.txt' })
    expect(Buffer.from(file.fileBase64!, 'base64').toString('utf8')).toBe('hello')
    await expect(readArtifact(a.meta.id, { path: 'index.html' })).rejects.toMatchObject({
      code: 'bad_path',
    })
    await expect(readArtifact(a.meta.id, { version: 9 })).rejects.toMatchObject({
      code: 'not_found',
    })

    const listed = await listArtifactMetas()
    expect(listed.artifacts).toHaveLength(2)
    expect(listed.broken).toEqual([])
    expect(listed.artifacts[0]!.id).toBe(b.meta.id) // 后发布排在前面

    const deleted = await deleteArtifact(a.meta.id)
    expect(deleted.title).toBe('Alpha Report')
    await expect(readArtifact(a.meta.id)).rejects.toMatchObject({ code: 'not_found' })
    expect((await listArtifactMetas()).artifacts).toHaveLength(1)
    expect(readFileSync(`${root}/artifacts/${b.meta.id}/meta.json`, 'utf8')).toContain('Beta Chart')
  })

  it('stores data with get/list/query/set/update/str_replace/delete/batch and requires db capability', async () => {
    const noDb = await publishArtifact({ html: '<title>Plain</title>' })
    await expect(artifactData(noDb.meta.id, 'list')).rejects.toMatchObject({ code: 'no_db' })
    const p = await publishArtifact({
      html: '<title>App</title>',
      capabilities: { db: {} },
      files: { 'app.js': { text: 'x' } },
    })
    const id = p.meta.id
    await artifactData(id, 'set', {
      path: 'tasks/t1',
      data: { title: 'one', n: 2, done: false, nested: { a: 1 }, tags: ['x'] },
    })
    await artifactData(id, 'set', {
      path: 'tasks/t2',
      data: { title: 'two', n: 1, done: true, tags: ['x', 'y'] },
    })
    expect(await artifactData(id, 'list', {})).toEqual({ collections: ['tasks'] })
    const docs = (await artifactData(id, 'list', { path: 'tasks' })) as {
      documents: Array<{ id: string }>
    }
    expect(docs.documents.map((d) => d.id).sort()).toEqual(['t1', 't2'])
    await artifactData(id, 'update', {
      path: 'tasks/t1',
      data: { done: true, nested: { b: 2 }, tags: ['z'] },
    })
    const t1 = (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>
    expect(t1).toEqual({
      id: 't1',
      title: 'one',
      n: 2,
      done: true,
      nested: { a: 1, b: 2 },
      tags: ['z'],
    })

    const q = (await artifactData(id, 'query', {
      path: 'tasks',
      where: [{ field: 'done', op: '==', value: true }],
      order_by: 'n',
      desc: true,
      limit: 1,
    })) as Array<Record<string, unknown>>
    expect(q).toHaveLength(1)
    expect(q[0]).toMatchObject({ id: 't1', n: 2 })
    await expect(
      artifactData(id, 'query', { path: 'tasks', where: [{ field: 'n', op: 'nope', value: 1 }] }),
    ).rejects.toMatchObject({ code: 'bad_filter' })

    await artifactData(id, 'str_replace', {
      path: 'tasks/t1',
      old_str: '"title": "one"',
      new_str: '"title": "uno"',
    })
    expect(
      ((await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>).title,
    ).toBe('uno')
    await expect(
      artifactData(id, 'str_replace', {
        path: 'tasks/t1',
        old_str: '"not_there":',
        new_str: '"c":',
      }),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      artifactData(id, 'str_replace', { path: 'tasks/t1', old_str: '"n": 2', new_str: '"n":' }),
    ).rejects.toThrow()

    await artifactData(id, 'batch', {
      ops: [
        { op: 'set', path: 'notes/n1', data: { text: 'hi' } },
        { op: 'delete', path: 'tasks/t2' },
      ],
    })
    expect(await artifactData(id, 'get', { path: 'notes/n1' })).toMatchObject({ text: 'hi' })
    const before = JSON.stringify((await artifactData(id, 'list', { path: 'tasks' })) as unknown)
    await expect(
      artifactData(id, 'batch', {
        ops: [
          { op: 'set', path: 'notes/n2', data: { text: 'ok' } },
          { op: 'delete', path: 'tasks/missing' },
        ],
      }),
    ).rejects.toMatchObject({ code: 'not_found' })
    expect(JSON.stringify((await artifactData(id, 'list', { path: 'tasks' })) as unknown)).toBe(
      before,
    )
    await expect(artifactData(id, 'get', { path: 'tasks' })).rejects.toMatchObject({
      code: 'bad_path',
    })
    await expect(
      artifactData(id, 'update', { path: 'tasks/missing', data: { a: 1 } }),
    ).rejects.toMatchObject({ code: 'not_found' })
    await expect(
      artifactData(id, 'set', { path: 'tasks/t3', data: 'x' as never }),
    ).rejects.toMatchObject({ code: 'bad_data' })
    await expect(artifactData(id, 'nope', {})).rejects.toMatchObject({ code: 'bad_action' })
  })
})

describe('artifacts MCP tools', () => {
  it('exposes endpoint, card, thirteen tools and dispatch config', () => {
    expect(ARTIFACTS_MCP_ENDPOINT).toBe('/mcp/magpie/artifacts')
    expect(ARTIFACTS_MCP_TOOLS.map((t) => t.name)).toEqual([
      'publish_artifact',
      'artifact_guide',
      'read_artifact',
      'artifact_check',
      'artifact_comments',
      'artifact_room',
      'list_artifacts',
      'open_artifact',
      'artifact_data',
      'artifact_endpoints',
      'share_artifact',
      'artifact_repl',
      'delete_artifact',
    ])
    const card = buildMagpieArtifactsMcpServerCard() as {
      transport: { endpoint: string }
      tools: unknown[]
    }
    expect(card.transport.endpoint).toBe('/mcp/magpie/artifacts')
    expect(card.tools).toHaveLength(13)
    const cfg = buildMagpieArtifactsMcpDispatchConfig()
    const init = cfg.buildInitializeResult!({ protocolVersion: '2025-03-26' }) as {
      serverInfo: { name: string }
    }
    expect(init.serverInfo.name).toBe('ihui-magpie-artifacts')
    expect(artifactUrlBase({ PORT: '9999' })).toBe('http://127.0.0.1:9999')
    expect(artifactPageUrl('a'.repeat(26), 2, { PORT: '1' })).toBe(
      `http://127.0.0.1:1/a/${'a'.repeat(26)}@2/`,
    )
  })

  it('publishes/reads/lists/opens/guides/datas/shares/deletes through tools', async () => {
    const dir = join(root, 'work')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'page.html'), '<title>Tool Page</title><div>hi</div>', 'utf8')
    const caller = { dir, agent: 'codex' }
    const pub = await callArtifactsMcpTool(
      'publish_artifact',
      {
        file_path: 'page.html',
        description: 'demo',
        files: { 'app.js': { text: '1' } },
        capabilities: { db: {} },
      },
      caller,
    )
    expect(pub.isError).not.toBe(true)
    expect(textOf(pub)).toContain('Published "Tool Page" (v1)')
    const pubData = pub.structuredContent as { id: string; url: string; version: number }
    expect(pubData.version).toBe(1)
    expect(pubData.url).toContain(`/a/${pubData.id}/`)

    const upd = await callArtifactsMcpTool(
      'publish_artifact',
      { id: pubData.id, version: 1, html: '<title>Tool Page</title>v2' },
      caller,
    )
    expect(textOf(upd)).toContain('(v2)')
    const stale = await callArtifactsMcpTool(
      'publish_artifact',
      { id: pubData.id, version: 1, html: 'stale' },
      caller,
    )
    expect(stale.isError).toBe(true)
    expect(textOf(stale)).toContain('version 2')

    const read = await callArtifactsMcpTool('read_artifact', { id: pubData.id }, caller)
    expect(textOf(read)).toContain('version: 2 of 2')
    expect(textOf(read)).toContain('v2')
    expect(textOf(read)).toContain('assets: 0\nopen comments: 0')
    await uploadArtifactAsset(pubData.id, Buffer.from('logo'), 'image/png')
    const openThread = await startCommentThread(pubData.id, {
      text: 'please fix',
      version: 2,
      author: 'Li',
    })
    await startCommentThread(pubData.id, { text: 'old', version: 2, author: 'Li' })
    const resolvedThread = (await startCommentThread(pubData.id, {
      text: 'done',
      version: 2,
      author: 'Li',
    })) as typeof openThread
    await resolveCommentThread(pubData.id, openThread.id, true)
    await resolveCommentThread(pubData.id, resolvedThread.id, true)
    const summarized = await callArtifactsMcpTool('read_artifact', { id: pubData.id }, caller)
    expect(textOf(summarized)).toContain('assets: 1 (4 bytes)\nopen comments: 1')
    expect(summarized.structuredContent).toMatchObject({
      assets: { count: 1, bytes: 4 },
      openComments: 1,
    })
    const old = await callArtifactsMcpTool(
      'read_artifact',
      { id: `${pubData.id}@1`, path: 'app.js' },
      caller,
    )
    expect(textOf(old)).toContain('--- file app.js (1 bytes) ---\n1')

    const list = await callArtifactsMcpTool('list_artifacts', { query: 'demo' }, caller)
    expect(textOf(list)).toContain('Tool Page')
    const none = await callArtifactsMcpTool('list_artifacts', { query: 'nomatch' }, caller)
    expect(textOf(none)).toContain('No artifacts matched')

    const open = await callArtifactsMcpTool('open_artifact', { id: pubData.id, version: 1 }, caller)
    expect(textOf(open)).toContain('@1/')
    expect(open.structuredContent).toMatchObject({ browserOpened: false, version: 1 })

    const guide = await callArtifactsMcpTool('artifact_guide', {}, caller)
    expect(textOf(guide)).toContain('## db')
    const dbOnly = await callArtifactsMcpTool('artifact_guide', { capabilities: ['db'] }, caller)
    expect(textOf(dbOnly)).toContain('artifact_data actions')
    expect(textOf(dbOnly)).not.toContain('## Other declared')
    expect(textOf(guide)).toContain(
      'dictation, tts, sample, embed, reads, trace, endpoints, server, session, call, desktop and ui',
    )
    expect(textOf(guide)).toContain('room, network')
    const guideExpectations: Record<string, string> = {
      user: 'owner viewer',
      artifact: 'publish(html)',
      assets: 'upload(Blob',
      permissions: 'state(name?)',
      room: 'join(roomName)',
      network: 'origins()',
      paste: 'window.claude.use("paste").read()',
      comments: 'openComposer()',
      downloads: 'save({filename',
      files: 'list({path',
      mcp: 'callTool(',
      dictation: 'AnalyserNode',
      tts: 'window.claude.use("tts")',
      sample: 'sample.json()',
      embed: 'render(element',
      reads: 'source(alias)',
      trace: 'shows(target',
      endpoints: 'openapi()',
      server: 'sync()',
      session: 'onMessages(fn)',
      desktop: 'window.claude.use("desktop")',
    }
    for (const [capability, expected] of Object.entries(guideExpectations)) {
      const one = await callArtifactsMcpTool(
        'artifact_guide',
        { capabilities: [capability] },
        caller,
      )
      expect(textOf(one)).toContain(`## ${capability}`)
      expect(textOf(one)).toContain(expected)
      expect(textOf(one)).not.toContain('not implemented')
    }
    const badGuide = await callArtifactsMcpTool(
      'artifact_guide',
      { capabilities: ['nope'] },
      caller,
    )
    expect(badGuide.isError).toBe(true)

    const set = await callArtifactsMcpTool(
      'artifact_data',
      { id: pubData.id, action: 'set', path: 'items/i1', data: { n: 1 } },
      caller,
    )
    expect(textOf(set)).toContain('"ok": true')
    const got = await callArtifactsMcpTool(
      'artifact_data',
      { id: pubData.id, action: 'get', path: 'items/i1' },
      caller,
    )
    expect(textOf(got)).toContain('"n": 1')

    const share = await callArtifactsMcpTool('share_artifact', { id: pubData.id }, caller)
    expect(share.isError).not.toBe(true)
    expect(textOf(share)).toContain('/s/')
    expect((share.structuredContent as { shared?: boolean }).shared).toBe(true)

    const stop = await callArtifactsMcpTool(
      'share_artifact',
      { id: pubData.id, stop: true },
      caller,
    )
    expect(stop.isError).not.toBe(true)
    expect((stop.structuredContent as { shared?: boolean }).shared).toBe(false)

    const del = await callArtifactsMcpTool('delete_artifact', { id: pubData.id }, caller)
    expect(textOf(del)).toContain('Deleted artifact')
    expect((await callArtifactsMcpTool('read_artifact', { id: pubData.id }, caller)).isError).toBe(
      true,
    )
    expect((await callArtifactsMcpTool('unknown_tool', {}, caller)).isError).toBe(true)
    expect(
      (await callArtifactsMcpTool('publish_artifact', { file_path: 'rel.html' }, {})).isError,
    ).toBe(true)
  })
})

describe('artifact page route', () => {
  it('serves sandboxed pages and assets with CSP, cache, ETag, Range and traversal guards', async () => {
    const p = await publishArtifact({
      html: '<title>Page</title><h1>Hi</h1>',
      files: {
        'app.js': { text: 'console.log(42)\n' },
        'style.css': { text: 'body{color:red}' },
        'page2.html': { text: '<p>second</p>' },
        'full.html': {
          text: '<!doctype html><html><head><title>Full</title></head><body><p>full doc</p></body></html>',
        },
      },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const html = await app.inject({ method: 'GET', url: `/a/${p.meta.id}/` })
    expect(html.statusCode).toBe(200)
    expect(html.headers['content-security-policy']).toContain('sandbox allow-scripts')
    expect(html.headers['content-security-policy']).not.toContain('allow-same-origin')
    expect(html.headers['x-content-type-options']).toBe('nosniff')
    expect(html.headers['referrer-policy']).toBe('no-referrer')
    expect(html.headers['cache-control']).toBe('no-cache')
    expect(html.headers.etag).toBeTruthy()
    expect(html.body).toContain('<!doctype html>')
    expect(html.body).toContain('<h1>Hi</h1>')
    expect(html.body).toContain('<meta property="og:title" content="Page">')
    expect(html.body).toContain(`/a/${p.meta.id}/og.svg`)
    expect(html.body).toContain(`/a/${p.meta.id}/`)
    expect(html.body).toContain('<meta name="twitter:card" content="summary_large_image">')
    const og = await app.inject({ method: 'GET', url: `/a/${p.meta.id}/og.svg` })
    expect(og.statusCode).toBe(200)
    expect(og.headers['content-type']).toContain('image/svg+xml')
    expect(og.headers['cache-control']).toContain('no-transform')
    expect(og.body).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"')
    expect(og.body).toContain('>Page<')
    const ogPinned = await app.inject({ method: 'GET', url: `/a/${p.meta.id}@1/og.svg` })
    expect(ogPinned.statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: `/a/${p.meta.id}@9/og.svg` })).statusCode).toBe(
      404,
    )
    expect((await app.inject({ method: 'GET', url: '/a/not-an-id/og.svg' })).statusCode).toBe(404)
    const special = await publishArtifact({
      html: '<p>x</p>',
      title: 'A & <B> "D"',
      description: 'Desc "quoted" <tag>',
    })
    const specialPage = await app.inject({ method: 'GET', url: `/a/${special.meta.id}/` })
    expect(specialPage.body).toContain(
      '<meta property="og:title" content="A &amp; &lt;B&gt; &quot;D&quot;">',
    )
    expect(specialPage.body).toContain(
      '<meta property="og:description" content="Desc &quot;quoted&quot; &lt;tag&gt;">',
    )
    const specialOg = await app.inject({ method: 'GET', url: `/a/${special.meta.id}/og.svg` })
    expect(specialOg.body).toContain('A &amp; &lt;B&gt; &quot;D&quot;')
    expect(specialOg.body).toContain('Desc &quot;quoted&quot; &lt;tag&gt;')
    expect(specialOg.body).not.toContain('<B>')

    const notModified = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}/`,
      headers: { 'if-none-match': String(html.headers.etag) },
    })
    expect(notModified.statusCode).toBe(304)

    const pinned = await app.inject({ method: 'GET', url: `/a/${p.meta.id}@1/` })
    expect(pinned.headers['cache-control']).toContain('immutable')
    // 目录地址缺尾斜杠时先 302 到带斜杠地址，相对资源才不会解析到 /a/ 根下。
    const folder = await app.inject({ method: 'GET', url: `/a/${p.meta.id}` })
    expect(folder.statusCode).toBe(302)
    expect(folder.headers.location).toBe(`/a/${p.meta.id}/`)
    const folderPinned = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}@1?theme=dark`,
    })
    expect(folderPinned.statusCode).toBe(302)
    expect(folderPinned.headers.location).toBe(`/a/${p.meta.id}@1/?theme=dark`)
    const folderHead = await app.inject({ method: 'HEAD', url: `/a/${p.meta.id}` })
    expect(folderHead.statusCode).toBe(302)
    expect(folderHead.headers.location).toBe(`/a/${p.meta.id}/`)
    const js = await app.inject({ method: 'GET', url: `/a/${p.meta.id}/app.js` })
    expect(js.statusCode).toBe(200)
    expect(js.headers['content-type']).toContain('text/javascript')
    expect(js.headers['access-control-allow-origin']).toBe('*')
    expect(js.body).toContain('console.log(42)')

    const part = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}@1/style.css`,
      headers: { range: 'bytes=0-3' },
    })
    expect(part.statusCode).toBe(206)
    expect(part.headers['content-range']).toBe('bytes 0-3/15')
    expect(part.body).toBe('body')
    const badRange = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}@1/style.css`,
      headers: { range: 'bytes=99-100' },
    })
    expect(badRange.statusCode).toBe(416)

    const head = await app.inject({ method: 'HEAD', url: `/a/${p.meta.id}/app.js` })
    expect(head.statusCode).toBe(200)
    expect(head.headers['content-length']).toBe('16')
    expect(head.body).toBe('')

    const nested = await app.inject({ method: 'GET', url: `/a/${p.meta.id}@1/page2.html` })
    expect(nested.statusCode).toBe(200)
    expect(nested.body).toContain('<!doctype html>')
    expect(nested.body).toContain('<meta name="viewport"')
    expect(nested.body).toContain('<p>second</p>')
    // 已带 doctype 的完整文档原样返回，不重复包装。
    const fullDoc = await app.inject({ method: 'GET', url: `/a/${p.meta.id}@1/full.html` })
    expect(fullDoc.statusCode).toBe(200)
    expect(fullDoc.body).toBe(
      '<!doctype html><html><head><title>Full</title></head><body><p>full doc</p></body></html>',
    )

    expect((await app.inject({ method: 'GET', url: '/a/not-an-id/' })).statusCode).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: `/a/${p.meta.id}/missing.js` })).statusCode,
    ).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: `/a/${p.meta.id}/..%2Fmeta.json` })).statusCode,
    ).toBe(400)
    expect((await app.inject({ method: 'GET', url: `/a/${p.meta.id}/_api/db` })).statusCode).toBe(
      400,
    )
    expect((await app.inject({ method: 'GET', url: `/a/${p.meta.id}@9/` })).statusCode).toBe(404)
    await app.close()
  })

  it('filters list_artifacts by scope, icon query and opaque cursor', async () => {
    const caller = { dir: root, agent: 'claude' }
    const work = join(root, 'work')
    mkdirSync(work, { recursive: true })
    writeFileSync(join(work, 'pic.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]))
    const pub = async (args: Record<string, unknown>) => {
      const res = await callArtifactsMcpTool('publish_artifact', args, caller)
      expect(res.isError).not.toBe(true)
      return (res.structuredContent as { id: string }).id
    }
    const alphaId = await pub({
      title: 'Scope Alpha',
      html: '<!doctype html><title>Scope Alpha</title><p>a</p>',
      icon: 'rocket',
      pin: true,
      capabilities: { db: {}, assets: {} },
      files: { 'a.js': { text: '1' } },
    })
    const uploaded = await callArtifactsMcpTool(
      'publish_artifact',
      { id: alphaId, asset: true, file_path: join(work, 'pic.png') },
      caller,
    )
    expect(uploaded.isError).not.toBe(true)
    const organized = await callArtifactsMcpTool(
      'publish_artifact',
      { id: alphaId, folder: 'work', archived: true },
      caller,
    )
    expect(organized.isError).not.toBe(true)
    expect(organized.structuredContent).toMatchObject({
      metadataOnly: true,
      folder: 'work',
      archived: true,
    })
    expect(String(organized.content?.[0]?.text ?? '')).toContain('folder work')
    expect(String(organized.content?.[0]?.text ?? '')).toContain('archived')
    const betaId = await pub({
      title: 'Scope Beta',
      html: '<!doctype html><title>Scope Beta</title><p>b</p>',
    })
    const gammaId = await pub({
      title: 'Scope Gamma',
      html: '<!doctype html><title>Scope Gamma</title><p>c</p>',
    })
    expect(betaId).not.toBe(alphaId)
    expect(gammaId).not.toBe(alphaId)
    const shared = await callArtifactsMcpTool('share_artifact', { id: gammaId }, caller)
    expect(shared.isError).not.toBe(true)

    const idsOf = (res: { structuredContent?: unknown }) =>
      (res.structuredContent as { artifacts: Array<{ id: string }> }).artifacts.map((a) => a.id)

    const pinned = await callArtifactsMcpTool('list_artifacts', { scope: 'pinned' }, caller)
    expect(idsOf(pinned)).toEqual([alphaId])
    const archived = await callArtifactsMcpTool('list_artifacts', { scope: 'archived' }, caller)
    expect(idsOf(archived)).toEqual([alphaId])
    expect(
      (archived.structuredContent as { artifacts: Array<Record<string, unknown>> }).artifacts[0],
    ).toMatchObject({ folder: 'work', archived: true })
    const byFolder = await callArtifactsMcpTool('list_artifacts', { query: 'work' }, caller)
    expect(idsOf(byFolder)).toEqual([alphaId])
    const withFiles = await callArtifactsMcpTool('list_artifacts', { scope: 'files' }, caller)
    expect(idsOf(withFiles)).toEqual([alphaId])
    const withAssets = await callArtifactsMcpTool('list_artifacts', { scope: 'assets' }, caller)
    expect(idsOf(withAssets)).toEqual([alphaId])
    const sharedOnly = await callArtifactsMcpTool('list_artifacts', { scope: 'shared' }, caller)
    expect(idsOf(sharedOnly)).toEqual([gammaId])
    const mine = await callArtifactsMcpTool('list_artifacts', { scope: 'mine' }, caller)
    expect(idsOf(mine).sort()).toEqual([alphaId, betaId, gammaId].sort())
    const byIcon = await callArtifactsMcpTool('list_artifacts', { query: 'rocket' }, caller)
    expect(idsOf(byIcon)).toEqual([alphaId])

    const page1 = await callArtifactsMcpTool('list_artifacts', { query: 'Scope', limit: 2 }, caller)
    const first = page1.structuredContent as {
      total: number
      nextCursor?: string
      artifacts: Array<{ id: string }>
    }
    expect(first.total).toBe(3)
    expect(first.artifacts).toHaveLength(2)
    expect(first.nextCursor).toBeTruthy()
    const page2 = await callArtifactsMcpTool(
      'list_artifacts',
      { query: 'Scope', limit: 2, cursor: first.nextCursor },
      caller,
    )
    const second = page2.structuredContent as {
      total: number
      nextCursor?: string
      artifacts: Array<{ id: string }>
    }
    expect(second.artifacts).toHaveLength(1)
    expect(second.nextCursor).toBeUndefined()
    expect([...first.artifacts, ...second.artifacts].map((a) => a.id).sort()).toEqual(
      [alphaId, betaId, gammaId].sort(),
    )
    const badCursor = await callArtifactsMcpTool(
      'list_artifacts',
      { cursor: 'not-a-cursor' },
      caller,
    )
    expect(badCursor.isError).toBe(true)
    const badScope = await callArtifactsMcpTool('list_artifacts', { scope: 'weird' }, caller)
    expect(badScope.isError).toBe(true)
  })

  it('accepts url as an id alias and page_token as a list cursor', async () => {
    const caller = { dir: root, agent: 'claude' }
    const pub = async (title: string) => {
      const r = await publishArtifact({
        title,
        html: `<!doctype html><title>${title}</title><p>${title}</p>`,
        capabilities: { assets: {} },
      })
      return r.meta.id
    }
    const id = await pub('Alias One')
    await pub('Alias Two')
    await pub('Alias Three')
    const pageUrl = artifactPageUrl(id, 0)
    const uploaded = await uploadArtifactAsset(id, Buffer.from([1, 2, 3]), 'image/png')

    const read = await callArtifactsMcpTool('read_artifact', { url: pageUrl }, caller)
    expect(read.isError).not.toBe(true)
    expect((read.structuredContent as { artifact: { id: string } }).artifact.id).toBe(id)

    const assets = await callArtifactsMcpTool(
      'list_artifacts',
      { url: pageUrl, scope: 'assets' },
      caller,
    )
    expect(assets.isError).not.toBe(true)
    const assetRows = (assets.structuredContent as { assets: Array<{ id: string }> }).assets
    expect(assetRows.map((a) => a.id)).toEqual([uploaded.asset.id])

    const shared = await callArtifactsMcpTool('share_artifact', { url: pageUrl }, caller)
    expect(shared.isError).not.toBe(true)
    expect((shared.structuredContent as { shared: boolean; id: string }).shared).toBe(true)
    expect((shared.structuredContent as { id: string }).id).toBe(id)

    const first = await callArtifactsMcpTool('list_artifacts', { query: 'Alias', limit: 1 }, caller)
    const firstBody = first.structuredContent as { nextCursor?: string }
    expect(firstBody.nextCursor).toBeTruthy()
    const second = await callArtifactsMcpTool(
      'list_artifacts',
      { query: 'Alias', limit: 1, page_token: firstBody.nextCursor },
      caller,
    )
    expect(second.isError).not.toBe(true)
    const secondBody = second.structuredContent as { artifacts: Array<{ id: string }> }
    expect(secondBody.artifacts).toHaveLength(1)
    expect(secondBody.artifacts[0]!.id).not.toBe(
      (first.structuredContent as { artifacts: Array<{ id: string }> }).artifacts[0]!.id,
    )

    const listTool = ARTIFACTS_MCP_TOOLS.find((t) => t.name === 'list_artifacts')
    const props = (listTool?.inputSchema as { properties?: Record<string, unknown> }).properties
    expect(props?.page_token).toBeTruthy()
  })
})
