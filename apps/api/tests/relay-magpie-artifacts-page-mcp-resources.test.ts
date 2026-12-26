import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

const hubMock = vi.hoisted(() => ({
  listHubTools: vi.fn(async () => ({ tools: [], byName: new Map(), errors: [] })),
  callHubTool: vi.fn(async () => ({ content: [] })),
  listHubResources: vi.fn(async () => ({
    resources: [{ uri: 'file:///a.txt', name: 'a.txt', mimeType: 'text/plain' }],
  })),
  readHubResource: vi.fn(async (_server: string, uri: string) => ({
    contents: [{ uri, mimeType: 'text/plain', text: 'hello' }],
  })),
  listHubPrompts: vi.fn(async () => ({
    prompts: [{ name: 'summarize', description: 'Summarize' }],
  })),
  getHubPrompt: vi.fn(async (_server: string, _name: string, args: Record<string, unknown>) => ({
    messages: [{ role: 'user', content: { type: 'text', text: JSON.stringify(args) } }],
  })),
  McpHubDisabledError: class McpHubDisabledError extends Error {},
  readLibraryDocumentForHub: vi.fn(() => ({
    mcpHub: true,
    mcpNoTrack: false,
    mcpServers: [
      {
        name: 'demo',
        transport: 'http' as const,
        command: '',
        args: [],
        env: {},
        url: 'http://127.0.0.1:1/mcp',
        headers: {},
        enabled: true,
        agents: [],
      },
    ],
  })),
}))

vi.mock('../src/services/relay-mcp-hub.js', () => hubMock)

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-pagemcp-res-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  vi.clearAllMocks()
  hubMock.readLibraryDocumentForHub.mockImplementation(() => ({
    mcpHub: true,
    mcpNoTrack: false,
    mcpServers: [
      {
        name: 'demo',
        transport: 'http' as const,
        command: '',
        args: [],
        env: {},
        url: 'http://127.0.0.1:1/mcp',
        headers: {},
        enabled: true,
        agents: [],
      },
    ],
  }))
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

describe('Magpie Artifacts page mcp resources and prompts', () => {
  it('serves list_resources/read_resource/list_prompts/get_prompt to the shell token', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>mcp resources</body></html>',
      capabilities: {
        mcp: {
          servers: [{ server: 'demo', tools: ['echo'], resources: true, prompts: true }],
        },
      },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const allowed = {
      kind: 'connector',
      artifact: '',
      tools: ['echo'],
      resources: true,
      prompts: true,
    }
    const post = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/mcp`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: shell, allowed, ...body }),
      })

    const listRes = await post({ op: 'list_resources', server: 'demo' })
    expect(listRes.statusCode).toBe(200)
    expect(listRes.json()).toEqual({
      result: { resources: [{ uri: 'file:///a.txt', name: 'a.txt', mimeType: 'text/plain' }] },
    })
    expect(hubMock.listHubResources).toHaveBeenCalledWith('demo', '')

    const readRes = await post({
      op: 'read_resource',
      server: 'demo',
      uri: 'file:///a.txt',
    })
    expect(readRes.statusCode).toBe(200)
    expect(readRes.json()).toEqual({
      result: { contents: [{ uri: 'file:///a.txt', mimeType: 'text/plain', text: 'hello' }] },
    })
    expect(hubMock.readHubResource).toHaveBeenCalledWith('demo', 'file:///a.txt', '')

    const prompts = await post({ op: 'list_prompts', server: 'demo' })
    expect(prompts.statusCode).toBe(200)
    expect(prompts.json()).toEqual({
      result: { prompts: [{ name: 'summarize', description: 'Summarize' }] },
    })

    const prompt = await post({
      op: 'get_prompt',
      server: 'demo',
      prompt: 'summarize',
      input: { topic: 'mcp' },
    })
    expect(prompt.statusCode).toBe(200)
    expect(prompt.json()).toEqual({
      result: { messages: [{ role: 'user', content: { type: 'text', text: '{"topic":"mcp"}' } }] },
    })
    expect(hubMock.getHubPrompt).toHaveBeenCalledWith('demo', 'summarize', { topic: 'mcp' }, '')

    const noArgs = await post({ op: 'get_prompt', server: 'demo', prompt: 'summarize' })
    expect(noArgs.statusCode).toBe(200)
    expect(hubMock.getHubPrompt).toHaveBeenLastCalledWith('demo', 'summarize', {}, '')

    const notInManifest = await post({ op: 'list_resources', server: 'other' })
    expect(notInManifest.statusCode).toBe(403)
    expect(notInManifest.json().error).toMatchObject({
      code: 'not_in_manifest',
      server: 'other',
    })
    const missingUri = await post({ op: 'read_resource', server: 'demo' })
    expect(missingUri.statusCode).toBe(400)
    expect(missingUri.json().error.code).toBe('bad_request')
    const missingPrompt = await post({ op: 'get_prompt', server: 'demo' })
    expect(missingPrompt.statusCode).toBe(400)
    const badArgs = await post({
      op: 'get_prompt',
      server: 'demo',
      prompt: 'summarize',
      input: ['x'],
    })
    expect(badArgs.statusCode).toBe(400)
    expect(badArgs.json().error.code).toBe('bad_request')

    hubMock.readHubResource.mockRejectedValueOnce(new Error('boom'))
    const failed = await post({ op: 'read_resource', server: 'demo', uri: 'file:///a.txt' })
    expect(failed.statusCode).toBe(502)
    expect(failed.json().error).toMatchObject({
      code: 'server_unavailable',
      server: 'demo',
      retryable: true,
    })

    await app.close()
    await deleteArtifact(id)
  })

  it('requires resources and prompts to be declared in the manifest before forwarding', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>mcp tools only</body></html>',
      capabilities: { mcp: { servers: [{ server: 'demo', tools: ['echo'] }] } },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const allowed = {
      kind: 'connector',
      artifact: '',
      tools: ['echo'],
      resources: true,
      prompts: true,
    }
    const post = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/mcp`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: shell, allowed, ...body }),
      })
    try {
      for (const body of [
        { op: 'list_resources', server: 'demo' },
        { op: 'read_resource', server: 'demo', uri: 'file:///a.txt' },
        { op: 'list_prompts', server: 'demo' },
        { op: 'get_prompt', server: 'demo', prompt: 'summarize', input: {} },
      ]) {
        const res = await post(body)
        expect(res.statusCode).toBe(403)
        expect(res.json().error).toMatchObject({ code: 'not_in_manifest', server: 'demo' })
      }
      expect(hubMock.listHubResources).not.toHaveBeenCalled()
      expect(hubMock.listHubPrompts).not.toHaveBeenCalled()
    } finally {
      await app.close()
      await deleteArtifact(id)
    }
  })

  it('exposes listResources/readResource/listPrompts/getPrompt as non-enumerable runtime methods', async () => {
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
        listResources: (server: string) => Promise<Record<string, unknown>>
        readResource: (server: string, uri: string) => Promise<Record<string, unknown>>
        listPrompts: (server: string) => Promise<Record<string, unknown>>
        getPrompt: (
          server: string,
          name: string,
          args?: Record<string, unknown>,
        ) => Promise<Record<string, unknown>>
        callTool: (
          server: string,
          tool: string,
          input?: unknown,
          opts?: Record<string, unknown>,
        ) => Promise<Record<string, unknown>>
      }>
    }
    const mcp = await claude.use('mcp')
    expect(Object.keys(mcp)).not.toContain('listResources')
    expect(Object.keys(mcp)).not.toContain('getPrompt')

    await expect(mcp.listResources('')).rejects.toMatchObject({ code: 'bad_request' })
    await expect(mcp.readResource('demo', '')).rejects.toMatchObject({ code: 'bad_request' })
    await expect(mcp.readResource('', 'file:///a')).rejects.toMatchObject({ code: 'bad_request' })
    await expect(mcp.listPrompts('')).rejects.toMatchObject({ code: 'bad_request' })
    await expect(mcp.getPrompt('demo', '')).rejects.toMatchObject({ code: 'bad_request' })
    expect(posted).toHaveLength(0)

    const reply = async (payload: Record<string, unknown>) => {
      const req = posted[posted.length - 1]!.req as number
      listeners.message!({
        source: parent,
        data: { magpie: 'artifact-shell', t: 'mcp-response', req, result: payload },
      })
    }

    const resP = mcp.listResources('demo')
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[0]).toMatchObject({
      source: 'magpie-page',
      t: 'mcp',
      op: 'list_resources',
      server: 'demo',
      ask: true,
    })
    await reply({ result: { resources: [{ uri: 'file:///a' }] } })
    await expect(resP).resolves.toEqual({ resources: [{ uri: 'file:///a' }] })
    expect(Object.isFrozen(await resP)).toBe(true)

    const readP = mcp.readResource('demo', 'file:///a')
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[1]).toMatchObject({
      op: 'read_resource',
      server: 'demo',
      uri: 'file:///a',
      ask: true,
    })
    await reply({ result: { contents: [{ uri: 'file:///a', text: 'hello' }] } })
    await expect(readP).resolves.toEqual({ contents: [{ uri: 'file:///a', text: 'hello' }] })

    const promptsP = mcp.listPrompts('demo')
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[2]).toMatchObject({ op: 'list_prompts', server: 'demo', ask: true })
    await reply({ result: { prompts: [{ name: 'summarize' }] } })
    await expect(promptsP).resolves.toEqual({ prompts: [{ name: 'summarize' }] })

    const promptP = mcp.getPrompt('demo', 'summarize', { topic: 'mcp' })
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[3]).toMatchObject({
      op: 'get_prompt',
      server: 'demo',
      prompt: 'summarize',
      input: { topic: 'mcp' },
      ask: true,
    })
    await reply({ result: { messages: [{ role: 'user' }] } })
    await expect(promptP).resolves.toEqual({ messages: [{ role: 'user' }] })

    const noArgP = mcp.getPrompt('demo', 'summarize')
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[4]).toMatchObject({ op: 'get_prompt', prompt: 'summarize', input: {} })
    await reply({})
    await expect(noArgP).resolves.toEqual({})

    // 已缓存工具结果在查看器拒绝该服务器授权后必须立刻失效，不能继续从缓存交付。
    const cacheOpts = { cache: { staleTime: 60000 } }
    const first = mcp.callTool('demo', 'echo', { q: 1 }, cacheOpts)
    await new Promise((r) => setTimeout(r, 0))
    expect(posted[5]).toMatchObject({ op: 'call', server: 'demo', tool: 'echo', input: { q: 1 } })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[5]!.req as number,
        result: {
          result: { content: [{ type: 'text', text: '{"ok":1}' }] },
          annotations: { readOnlyHint: true },
        },
      },
    })
    const firstRes = await first
    expect(firstRes).toMatchObject({ payload: { ok: 1 } })
    expect(firstRes.cache).toBeUndefined()
    const cached = await mcp.callTool('demo', 'echo', { q: 1 }, cacheOpts)
    expect(cached.cache).toMatchObject({ revalidating: false })
    expect(posted).toHaveLength(6)

    listeners.message!({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'grants', grants: { mcp: { demo: 'denied' } } },
    })
    const third = mcp.callTool('demo', 'echo', { q: 1 }, cacheOpts)
    await new Promise((r) => setTimeout(r, 0))
    expect(posted).toHaveLength(7)
    expect(posted[6]).toMatchObject({ op: 'call', server: 'demo', tool: 'echo', input: { q: 1 } })
    listeners.message!({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'mcp-response',
        req: posted[6]!.req as number,
        result: { result: { content: [{ type: 'text', text: '{"ok":2}' }] } },
      },
    })
    await expect(third).resolves.toMatchObject({ payload: { ok: 2 } })
  })
})
