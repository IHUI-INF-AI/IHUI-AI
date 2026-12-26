import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { normalizeArtifactMcpManifest } from '../src/services/relay-magpie-artifacts-mcp-manifest.js'
import { resolveArtifactPageMcpFileArgs } from '../src/services/relay-magpie-artifacts-page-mcp.js'

let root = ''
let prevDir: string | undefined
let prevLibrary: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-pagemcp-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevLibrary = process.env.RELAY_LIBRARY_CONFIG
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  const cfg = join(root, 'library.json')
  writeFileSync(cfg, JSON.stringify({ mcpHub: false, mcpNoTrack: true, mcpServers: [] }))
  process.env.RELAY_LIBRARY_CONFIG = cfg
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevLibrary === undefined) delete process.env.RELAY_LIBRARY_CONFIG
  else process.env.RELAY_LIBRARY_CONFIG = prevLibrary
  rmSync(root, { recursive: true, force: true })
})

describe('Magpie Artifacts page mcp capability', () => {
  it('validates and normalizes the mcp manifest on publish', async () => {
    expect(() => normalizeArtifactMcpManifest(null)).toThrow(/object/)
    expect(() => normalizeArtifactMcpManifest({ servers: [] })).toThrow(/1 to 32/)
    expect(() =>
      normalizeArtifactMcpManifest({
        servers: Array.from({ length: 33 }, (_, i) => ({ server: `s${i}`, tools: ['t'] })),
      }),
    ).toThrow(/1 to 32/)
    expect(() =>
      normalizeArtifactMcpManifest({ servers: [{ server: 'bad\nname', tools: ['t'] }] }),
    ).toThrow(/server/)
    expect(() =>
      normalizeArtifactMcpManifest({ servers: [{ server: 'demo', tools: [] }] }),
    ).toThrow(/1 to 128/)
    expect(() =>
      normalizeArtifactMcpManifest({ servers: [{ server: 'demo', tools: ['bad tool'] }] }),
    ).toThrow(/tools/)
    expect(() =>
      normalizeArtifactMcpManifest({
        servers: [
          { server: 'demo', tools: ['a'] },
          { server: 'demo', tools: ['b'] },
        ],
      }),
    ).toThrow(/twice/)
    expect(() =>
      normalizeArtifactMcpManifest({ servers: [{ server: 'demo', tools: ['a', 'a'] }] }),
    ).toThrow(/twice/)
    expect(
      normalizeArtifactMcpManifest({
        servers: [{ server: 'host:my_server-1', tools: ['echo', 'read_file'] }],
      }),
    ).toEqual({ servers: [{ server: 'host:my_server-1', tools: ['echo', 'read_file'] }] })
    expect(
      normalizeArtifactMcpManifest({
        servers: [{ server: 'demo', tools: [], resources: true }],
      }),
    ).toEqual({ servers: [{ server: 'demo', tools: [], resources: true }] })
    expect(
      normalizeArtifactMcpManifest({
        servers: [{ server: 'demo', prompts: true }],
      }),
    ).toEqual({ servers: [{ server: 'demo', tools: [], prompts: true }] })
    expect(
      normalizeArtifactMcpManifest({
        servers: [{ server: 'demo', tools: ['echo'], resources: true, prompts: true }],
      }),
    ).toEqual({
      servers: [{ server: 'demo', tools: ['echo'], resources: true, prompts: true }],
    })
    expect(() =>
      normalizeArtifactMcpManifest({
        servers: [{ server: 'demo', tools: ['echo'], resources: 'yes' }],
      }),
    ).toThrow(/resources must be a boolean/)
    expect(() =>
      normalizeArtifactMcpManifest({
        servers: [{ server: 'demo', tools: ['echo'], prompts: 1 }],
      }),
    ).toThrow(/prompts must be a boolean/)

    await expect(
      publishArtifact({ html: '<p>x</p>', capabilities: { mcp: { servers: [] } } }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>mcp</body></html>',
      capabilities: { mcp: { servers: [{ server: 'demo', tools: ['echo'] }] } },
    })
    expect(pub.version.capabilities).toEqual({
      mcp: { servers: [{ server: 'demo', tools: ['echo'] }] },
    })
    await deleteArtifact(pub.meta.id)
  })

  it('serves mcp list/describe/call only to the shell token and respects the manifest', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>mcp api</body></html>',
      capabilities: { mcp: { servers: [{ server: 'demo', tools: ['echo'] }] } },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const page = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const post = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/mcp`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })

    const pageDenied = await post({ t: page, op: 'list' })
    expect(pageDenied.statusCode).toBe(403)
    expect(pageDenied.json().error.code).toBe('not_granted')

    const list = await post({ t: shell, op: 'list' })
    expect(list.statusCode).toBe(200)
    expect(list.json()).toMatchObject({
      servers: [],
      manifest: [{ server: 'demo', tools: ['echo'] }],
    })
    expect(list.json().off).toMatch(/MCP router is off/)
    expect(list.json().fileArgs).toBeUndefined()

    const allowed = {
      kind: 'connector',
      artifact: '',
      tools: ['echo'],
      resources: false,
      prompts: false,
    }
    const notInManifest = await post({
      t: shell,
      op: 'describe',
      server: 'demo',
      tool: 'other',
      allowed: { ...allowed, tools: ['echo', 'other'] },
    })
    expect(notInManifest.statusCode).toBe(403)
    expect(notInManifest.json().error).toMatchObject({ code: 'not_in_manifest', server: 'demo' })

    const missingAllowed = await post({
      t: shell,
      op: 'call',
      server: 'demo',
      tool: 'echo',
      input: { text: 'hi' },
    })
    expect(missingAllowed.statusCode).toBe(403)
    expect(missingAllowed.json().error).toMatchObject({
      code: 'approval_required',
      server: 'demo',
      retryable: true,
    })

    const offCall = await post({
      t: shell,
      op: 'call',
      server: 'demo',
      tool: 'echo',
      input: { text: 'hi' },
      allowed,
    })
    expect(offCall.statusCode).toBe(404)
    expect(offCall.json().error).toMatchObject({ code: 'server_not_connected', server: 'demo' })

    const badOp = await post({ t: shell, op: 'nope' })
    expect(badOp.statusCode).toBe(400)
    expect(badOp.json().error.code).toBe('bad_request')

    const sh = await artifactShellHtml(
      {
        id,
        version: 1,
        pinned: false,
        api: `/a/${id}`,
        base: '/a/',
        home: `/a/${id}/`,
        token: shell,
        title: 'MCP',
        comments: false,
        mcp: { servers: [{ server: 'demo', tools: ['echo'] }] },
      },
      'nonce-mcp',
    )
    expect(sh).toContain('"mcp":{"servers":[{"server":"demo","tools":["echo"]}]}')
    expect(sh).toContain('id="mg"')
    expect(ARTIFACT_SHELL_JS).toContain('mcp-response')
    expect(ARTIFACT_SHELL_JS).toContain('mcpConsentBase')

    await app.close()
    await deleteArtifact(id)
  })

  it('runs callTool/listTools/describeTool through the page runtime message bridge', async () => {
    const posted: Record<string, unknown>[] = []
    const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const parent = {
      postMessage(m: Record<string, unknown>) {
        if (!m.__frame_embed_hello) posted.push(m)
      },
    }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/mcpid',
        token: 'page-tok',
        caps: { mcp: { servers: [{ server: 'demo', tools: ['echo'] }] } },
        version: 1,
        pinned: false,
        home: '/a/mcpid/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
      parent,
      addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
        if (type === 'message') {
          const prev = listeners.message
          listeners.message = (e) => {
            prev?.(e)
            fn(e)
          }
        } else {
          listeners[type] = fn
        }
      },
      getSelection: () => '',
    }
    const ctx = {
      window: win,
      document: {
        addEventListener() {},
        documentElement: { nodeType: 1, tagName: 'HTML' },
        querySelectorAll: () => [],
      },
      CSS: { escape: (s: string) => s },
      location: { reload() {} },
      setTimeout,
      clearTimeout,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      String,
      Array,
      Uint8Array,
      ArrayBuffer,
      TextEncoder,
      TextDecoder,
      Blob,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        callTool: (
          server: string,
          tool: string,
          input?: unknown,
          opts?: Record<string, unknown>,
        ) => Promise<Record<string, unknown>>
        listTools: (server?: string) => Promise<{ servers: Record<string, unknown>[] }>
        describeTool: (server: string, tool: string) => Promise<Record<string, unknown>>
        invalidate: (server?: string, tool?: string) => Promise<void>
      }>
    }
    const mcp = await claude.use('mcp')
    expect(mcp).toBeTruthy()
    await expect(mcp.callTool('demo', 'echo', { $file: 'abc' })).rejects.toMatchObject({
      code: 'capability_disabled',
    })

    const pendingCall = mcp.callTool('demo', 'echo', { text: 'hi' })
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[0]).toMatchObject({
      source: 'magpie-page',
      t: 'mcp',
      op: 'call',
      server: 'demo',
      tool: 'echo',
      input: { text: 'hi' },
    })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[0]!.req as number,
        result: {
          result: { content: [{ type: 'text', text: '{"ok":true}' }] },
          annotations: { readOnlyHint: true },
        },
      },
    })
    const called = await pendingCall
    expect(called).toMatchObject({ payload: { ok: true } })

    const pendingList = mcp.listTools()
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[1]).toMatchObject({ t: 'mcp', op: 'list' })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[1]!.req as number,
        result: {
          servers: [
            {
              server: 'demo',
              authStatus: 'connected',
              tools: [{ name: 'echo', description: 'Echo' }],
            },
          ],
        },
      },
    })
    await expect(pendingList).resolves.toEqual({
      servers: [
        {
          server: 'demo',
          kind: 'connector',
          authStatus: 'connected',
          tools: [{ name: 'echo', description: 'Echo' }],
        },
      ],
    })

    const pendingDescribe = mcp.describeTool('demo', 'echo')
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[2]).toMatchObject({ t: 'mcp', op: 'describe', server: 'demo', tool: 'echo' })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[2]!.req as number,
        result: { name: 'echo', description: 'Echo', inputSchema: { type: 'object' } },
      },
    })
    await expect(pendingDescribe).resolves.toEqual({
      name: 'echo',
      description: 'Echo',
      inputSchema: { type: 'object' },
    })
    await expect(mcp.invalidate('demo', 'echo')).resolves.toBeUndefined()
  })

  it('serves artifactServers manifests and forwards fileArgs from listTools', async () => {
    const posted: Record<string, unknown>[] = []
    const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const parent = {
      postMessage(m: Record<string, unknown>) {
        if (!m.__frame_embed_hello) posted.push(m)
      },
    }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/mcpid',
        token: 'page-tok',
        caps: { mcp: { artifactServers: [{ server: 'art', tools: ['sum'] }] } },
        version: 1,
        pinned: false,
        home: '/a/mcpid/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
      parent,
      addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
        if (type === 'message') {
          const prev = listeners.message
          listeners.message = (e) => {
            prev?.(e)
            fn(e)
          }
        } else {
          listeners[type] = fn
        }
      },
      getSelection: () => '',
    }
    const ctx = {
      window: win,
      document: {
        addEventListener() {},
        documentElement: { nodeType: 1, tagName: 'HTML' },
        querySelectorAll: () => [],
      },
      CSS: { escape: (s: string) => s },
      location: { reload() {} },
      setTimeout,
      clearTimeout,
      Promise,
      Map,
      Set,
      JSON,
      Object,
      Error,
      String,
      Array,
      Uint8Array,
      ArrayBuffer,
      TextEncoder,
      TextDecoder,
      Blob,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        callTool: (
          server: string,
          tool: string,
          input?: unknown,
          opts?: Record<string, unknown>,
        ) => Promise<Record<string, unknown>>
        listTools: (
          server?: string,
        ) => Promise<{ servers: Record<string, unknown>[]; fileArgs?: boolean }>
        invalidate: (server?: string, tool?: string) => Promise<void>
      }>
    }
    // 只有 artifactServers（没有 servers）时 mcp 能力也必须可用。
    const mcp = await claude.use('mcp')
    expect(mcp).toBeTruthy()
    const pendingList = mcp.listTools()
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[0]).toMatchObject({ t: 'mcp', op: 'list' })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[0]!.req as number,
        result: {
          servers: [
            {
              server: 'art',
              authStatus: 'connected',
              tools: [{ name: 'sum', description: 'Sum' }],
            },
          ],
          fileArgs: true,
        },
      },
    })
    await expect(pendingList).resolves.toEqual({
      servers: [
        {
          server: 'art',
          kind: 'connector',
          authStatus: 'connected',
          tools: [{ name: 'sum', description: 'Sum' }],
        },
      ],
      fileArgs: true,
    })

    // 指定 server 查询时不透传 fileArgs（与上游一致）。
    const pendingOne = mcp.listTools('art')
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[1]).toMatchObject({ t: 'mcp', op: 'list', server: 'art' })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[1]!.req as number,
        result: {
          servers: [
            {
              server: 'art',
              authStatus: 'connected',
              tools: [{ name: 'sum', description: 'Sum' }],
            },
          ],
          fileArgs: true,
        },
      },
    })
    await expect(pendingOne).resolves.toEqual({
      servers: [
        {
          server: 'art',
          kind: 'connector',
          authStatus: 'connected',
          tools: [{ name: 'sum', description: 'Sum' }],
        },
      ],
    })

    const pendingCall = mcp.callTool('art', 'sum', { a: 1, b: 2 })
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[2]).toMatchObject({
      source: 'magpie-page',
      t: 'mcp',
      op: 'call',
      server: 'art',
      tool: 'sum',
      input: { a: 1, b: 2 },
    })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[2]!.req as number,
        result: { result: { structuredContent: { total: 3 } } },
      },
    })
    await expect(pendingCall).resolves.toMatchObject({ payload: { total: 3 } })
    await expect(mcp.invalidate('art', 'sum')).resolves.toBeUndefined()
  })

  it('advertises fileArgs only when the version declares assets or files', async () => {
    const project = realpathSync.native(mkdtempSync(join(root, 'project-')))
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>files+mcp</body></html>',
      capabilities: {
        files: { project },
        mcp: { servers: [{ server: 'demo', tools: ['echo'] }] },
      },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const res = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/mcp`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: shell, op: 'list' }),
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().fileArgs).toBe(true)

    const assetsPub = await publishArtifact({
      html: '<!doctype html><html><body>assets+mcp</body></html>',
      capabilities: {
        assets: {},
        mcp: { servers: [{ server: 'demo', tools: ['echo'] }] },
      },
    })
    const res2 = await app.inject({
      method: 'POST',
      url: `/a/${assetsPub.meta.id}/_api/mcp`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: await artifactShellToken(assetsPub.meta.id),
        op: 'list',
      }),
    })
    expect(res2.statusCode).toBe(200)
    expect(res2.json().fileArgs).toBe(true)

    await app.close()
    await deleteArtifact(id)
    await deleteArtifact(assetsPub.meta.id)
  })

  it('resolves $file arguments from project files with consent and encoding rules', async () => {
    const project = join(root, 'project')
    mkdirSync(project)
    writeFileSync(join(project, 'note.txt'), 'hello $file')
    writeFileSync(join(project, 'raw.bin'), Buffer.from([0, 1, 2, 255]))
    const base = { hasAssets: false, filesDir: realpathSync.native(project) }

    await expect(
      resolveArtifactPageMcpFileArgs('art1', { $file: 'abc' }, { hasAssets: false }, 'demo'),
    ).rejects.toMatchObject({ code: 'capability_disabled', status: 403 })
    await expect(
      resolveArtifactPageMcpFileArgs('art1', { $file: { path: 'note.txt' } }, base, 'demo'),
    ).rejects.toMatchObject({ code: 'files_consent_required', status: 403 })
    await expect(
      resolveArtifactPageMcpFileArgs(
        'art1',
        { nested: [{ $file: { path: 'note.txt' } }], plain: 1 },
        { ...base, filesAllowed: true },
        'demo',
      ),
    ).resolves.toEqual({ nested: ['hello $file'], plain: 1 })
    await expect(
      resolveArtifactPageMcpFileArgs(
        'art1',
        { $file: { path: 'raw.bin' } },
        { ...base, filesAllowed: true },
        'demo',
      ),
    ).resolves.toBe(Buffer.from([0, 1, 2, 255]).toString('base64'))
    await expect(
      resolveArtifactPageMcpFileArgs(
        'art1',
        { $file: { path: 'note.txt', encoding: 'dataUrl' } },
        { ...base, filesAllowed: true },
        'demo',
      ),
    ).resolves.toBe(`data:text/plain;base64,${Buffer.from('hello $file').toString('base64')}`)
    await expect(
      resolveArtifactPageMcpFileArgs(
        'art1',
        { $file: { path: 'note.txt', asset: 'a'.repeat(40) } },
        { ...base, filesAllowed: true },
        'demo',
      ),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      resolveArtifactPageMcpFileArgs(
        'art1',
        { $file: { path: '../outside.txt' } },
        { ...base, filesAllowed: true },
        'demo',
      ),
    ).rejects.toMatchObject({ code: 'bad_request' })
  })
})
