import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import type { FastifyInstance } from 'fastify'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  artifactFileSha,
  artifactsDir,
  publishArtifact,
  readArtifactMeta,
} from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_TSX_RUNNER_JS,
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  artifactLibManifest,
  readArtifactLib,
} from '../src/services/relay-magpie-artifacts-libs.js'
import { wrapStandaloneReactArtifact } from '../src/services/relay-magpie-artifacts-jsx.js'
import {
  sampleCacheKey,
  sampleWebSearchLimit,
  resetArtifactSampleState,
} from '../src/services/relay-magpie-artifacts-sample-api.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { readShareBundle } from '../src/services/relay-magpie-artifacts-share.js'

const hubMock = vi.hoisted(() => ({
  listHubTools: vi.fn(async () => ({
    tools: [] as Array<Record<string, unknown>>,
    byName: new Map<string, unknown>(),
    errors: [] as unknown[],
  })),
  callHubTool: vi.fn(async () => ({ content: [] })),
  listHubResources: vi.fn(async () => ({ resources: [] })),
  readHubResource: vi.fn(async (_server: string, uri: string) => ({
    contents: [{ uri, mimeType: 'text/plain', text: 'hello' }],
  })),
  listHubPrompts: vi.fn(async () => ({ prompts: [] })),
  getHubPrompt: vi.fn(async () => ({ messages: [] })),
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

const searchMock = vi.hoisted(() => ({
  searchWithEnabledPluginApis: vi.fn(),
}))

const forwardMock = vi.hoisted(() => ({
  forwardToChannel: vi.fn(),
}))

vi.mock('../src/services/relay-mcp-hub.js', () => hubMock)
vi.mock('../src/services/relay-plugin-search-service.js', () => searchMock)
vi.mock('../src/services/relay-upstream-forwarder.js', () => forwardMock)

let root = ''
let prevDir: string | undefined
const prevModels = process.env.RELAY_MAGPIE_SAMPLE_MODELS
const prevPublicUrl = process.env.RELAY_MAGPIE_PUBLIC_URL

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-b547-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_SAMPLE_MODELS = 'test-model'
  process.env.RELAY_MAGPIE_PUBLIC_URL = 'http://127.0.0.1:9999'
  vi.clearAllMocks()
  resetArtifactSampleState()
  hubMock.listHubTools.mockResolvedValue({ tools: [], byName: new Map(), errors: [] })
  hubMock.readLibraryDocumentForHub.mockReturnValue({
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
  })
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevModels === undefined) delete process.env.RELAY_MAGPIE_SAMPLE_MODELS
  else process.env.RELAY_MAGPIE_SAMPLE_MODELS = prevModels
  if (prevPublicUrl === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
  else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublicUrl
  rmSync(root, { recursive: true, force: true })
})

function sha(text: string | Buffer): string {
  return createHash('sha256').update(text).digest('hex')
}

function textOf(base64: string): string {
  return Buffer.from(base64, 'base64').toString('utf8')
}

function errCode(body: string): unknown {
  return (JSON.parse(body) as { error?: { code?: unknown } }).error?.code
}

async function makeApp(): Promise<FastifyInstance> {
  const app = Fastify()
  await app.register(magpieArtifactsPageRoutes)
  return app
}

function pageMcp(
  app: FastifyInstance,
  id: string,
  token: string,
  payload: Record<string, unknown>,
) {
  return app.inject({
    method: 'POST',
    url: `/a/${id}/_api/mcp`,
    headers: { 'content-type': 'text/plain' },
    payload: JSON.stringify({ t: token, ...payload }),
  })
}

function pagePublish(
  app: FastifyInstance,
  id: string,
  token: string,
  payload: Record<string, unknown>,
) {
  return app.inject({
    method: 'POST',
    url: `/a/${id}/_api/publish`,
    headers: { 'content-type': 'text/plain' },
    payload: JSON.stringify({ t: token, ...payload }),
  })
}

const ENDPOINTS_HANDLER = `export default async function (req) {
  if (req.path === '/boom') throw new Error('kaput endpoint')
  return { status: 200, body: { path: req.path, params: req.params || {}, query: req.query || null, body: req.body || null } }
}`

const TARGET_ENDPOINTS = {
  paths: {
    '/items/{id}': { get: { operationId: 'get_item', summary: 'Read item' } },
    '/items/{id}/secret': { get: { operationId: 'get_secret' } },
    '/items/all': { get: { operationId: 'get_all' } },
    '/of/{org}/{id}': { get: { operationId: 'get_of' } },
    '/a': { get: { operationId: 'twice', summary: 'First duplicate' } },
    '/b': { get: { operationId: 'twice', summary: 'Second duplicate' } },
    '/widgets': { post: { operationId: 'make_widget' } },
    '/boom': { get: { operationId: 'boom' } },
    '/hyphen': { get: { operationId: 'get-dash' } },
  },
}

const ALL_TOOLS = [
  'get_item',
  'get_secret',
  'get_all',
  'get_of',
  'twice',
  'make_widget',
  'boom',
  'get-dash',
]

describe('A. page MCP artifactServers endpoints', () => {
  it('lists, describes and calls another artifact endpoints with parameter safety and allowed checks', async () => {
    const target = await publishArtifact({
      html: '<!doctype html><title>Target API</title><p>target</p>',
      capabilities: { endpoints: TARGET_ENDPOINTS },
      files: { '_endpoints.js': { text: ENDPOINTS_HANDLER } },
    })
    const targetId = target.meta.id
    const page = await publishArtifact({
      html: '<!doctype html><title>Consumer</title><p>consumer</p>',
      capabilities: {
        mcp: {
          artifactServers: [
            {
              server: 'items',
              artifact: targetId,
              tools: ALL_TOOLS,
            },
          ],
        },
      },
    })
    const id = page.meta.id
    const shell = await artifactShellToken(id)
    const allowed = {
      kind: 'artifact',
      server: 'items',
      artifact: targetId,
      tools: ALL_TOOLS,
      resources: true,
      prompts: false,
    }
    const app = await makeApp()
    try {
      const list = await pageMcp(app, id, shell, { op: 'list' })
      expect(list.statusCode).toBe(200)
      const listed = JSON.parse(list.body) as {
        servers: Array<{ server: string; kind: string; tools: Array<{ name: string }> }>
        manifest: Array<{ server: string; kind: string; title?: string }>
      }
      const server = listed.servers.find((s) => s.server === 'items')
      expect(server?.kind).toBe('artifact')
      expect(server?.tools.map((t) => t.name)).toContain('get_item')
      expect(server?.tools.map((t) => t.name)).toContain('twice')
      expect(server?.tools.map((t) => t.name).filter((n) => n === 'twice')).toHaveLength(1)
      expect(listed.manifest.find((m) => m.server === 'items')?.title).toBe('Target API')

      const desc = await pageMcp(app, id, shell, {
        op: 'describe',
        server: 'items',
        tool: 'get_item',
        allowed,
      })
      expect(desc.statusCode).toBe(200)
      expect(JSON.parse(desc.body)).toMatchObject({ name: 'get_item' })

      const call = async (
        tool: string,
        input: Record<string, unknown>,
        extra: Record<string, unknown> = {},
        allow: Record<string, unknown> = allowed,
      ) =>
        pageMcp(app, id, shell, {
          op: 'call',
          server: 'items',
          tool,
          input,
          allowed: allow,
          ...extra,
        })

      const top = await call('get_item', { id: 'top', params: { id: 'nested' } })
      expect(top.statusCode).toBe(200)
      const out = (res: { body: string }): Record<string, unknown> =>
        (
          JSON.parse(res.body) as {
            result: { structuredContent: Record<string, unknown> }
          }
        ).result.structuredContent
      expect(out(top)).toMatchObject({ path: '/items/nested', params: { id: 'nested' } })
      const nested = await call('get_item', { params: { id: '42' } })
      expect(out(nested)).toMatchObject({ path: '/items/42', params: { id: '42' } })
      const numeric = await call('get_item', { id: 7 })
      expect(out(numeric)).toMatchObject({ path: '/items/7', params: { id: '7' } })
      const chinese = await call('get_item', { id: '你好' })
      expect(out(chinese)).toMatchObject({ params: { id: '你好' } })
      const pct = await call('get_item', { id: '100%' })
      expect(out(pct)).toMatchObject({ params: { id: '100%' } })

      const secret = await call('get_secret', { id: 's1' })
      expect(out(secret).path).toBe('/items/s1/secret')
      const all = await call('get_all', {})
      expect(out(all).path).toBe('/items/all')
      const of = await call('get_of', { org: 'acme', id: '9' })
      expect(out(of)).toMatchObject({
        path: '/of/acme/9',
        params: { org: 'acme', id: '9' },
      })
      const ofNested = await call('get_of', { params: { org: 'o', id: '1' } })
      expect(out(ofNested).path).toBe('/of/o/1')
      const twice = await call('twice', {})
      expect(out(twice).path).toBe('/a')
      const widget = await call('make_widget', { name: 'w', nested: { n: 1 } })
      expect(out(widget)).toMatchObject({
        path: '/widgets',
        body: { name: 'w', nested: { n: 1 } },
      })
      const hyphen = await call('get-dash', {})
      expect(out(hyphen).path).toBe('/hyphen')
      const watchOk = await call('get_item', { id: 'x' }, { watch: true })
      expect(watchOk.statusCode).toBe(200)
      const watchBad = await call('make_widget', { name: 'w' }, { watch: true })
      expect(watchBad.statusCode).toBe(400)
      const boom = await call('boom', {})
      expect(boom.statusCode).toBe(502)
      expect(errCode(boom.body)).toBe('tool_error')

      const rejects: Array<Record<string, unknown>> = [
        { id: 'all' },
        { id: 'a/b' },
        { id: 'a%2Fb' },
        { id: 'a?b' },
        { id: 'a#b' },
        { id: '..' },
        { id: '' },
        { id: ['a', 'b'] },
        {},
      ]
      for (const input of rejects) {
        const bad = await call('get_item', input)
        expect(bad.statusCode, `input ${JSON.stringify(input)}`).toBe(400)
        expect(errCode(bad.body)).toBe('bad_request')
      }

      const denyKind = await call(
        'get_item',
        { id: '1' },
        {},
        {
          ...allowed,
          kind: 'connector',
        },
      )
      expect(denyKind.statusCode).toBe(403)
      expect(errCode(denyKind.body)).toBe('approval_required')
      const denyTools = await call('get_item', { id: '1' }, {}, { ...allowed, tools: [] })
      expect(denyTools.statusCode).toBe(403)
      const denyTarget = await call(
        'get_item',
        { id: '1' },
        {},
        {
          ...allowed,
          artifact: 'a'.repeat(26),
        },
      )
      expect(denyTarget.statusCode).toBe(403)

      const resources = await pageMcp(app, id, shell, {
        op: 'list_resources',
        server: 'items',
        allowed,
      })
      expect(resources.statusCode).toBe(403)
      expect(errCode(resources.body)).toBe('not_in_manifest')
    } finally {
      await app.close()
    }
  })
})

describe('B. sample.webSearch budget, injection and cache key', () => {
  function parseLines(body: string): Array<Record<string, unknown>> {
    return body
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
  }

  function forwardReply(body: unknown) {
    return {
      ok: true,
      response: new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    }
  }

  function searchCall(id: string, query: string) {
    return {
      id,
      type: 'function',
      function: { name: 'magpie_web_search', arguments: JSON.stringify({ query }) },
    }
  }

  function forwardCall(content: string | null, toolCalls?: unknown[]) {
    return forwardReply({
      choices: [
        {
          message: {
            role: 'assistant',
            content,
            ...(toolCalls ? { tool_calls: toolCalls } : {}),
          },
          finish_reason: toolCalls ? 'tool_calls' : 'stop',
        },
      ],
      usage: { prompt_tokens: 2, completion_tokens: 3 },
    })
  }

  async function sample(
    app: FastifyInstance,
    id: string,
    token: string,
    body: Record<string, unknown>,
  ) {
    return app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: token, model: 'test-model', cache: { off: true }, ...body }),
    })
  }

  it('parses sample.webSearch limits and rejects invalid capabilities', async () => {
    expect(sampleWebSearchLimit({})).toBe(0)
    expect(sampleWebSearchLimit({ sample: {} })).toBe(0)
    expect(sampleWebSearchLimit({ sample: { webSearch: false } })).toBe(0)
    expect(sampleWebSearchLimit({ sample: { webSearch: true } })).toBe(5)
    expect(sampleWebSearchLimit({ sample: { webSearch: { maxSearches: 1 } } })).toBe(1)
    expect(sampleWebSearchLimit({ sample: { webSearch: { maxSearches: 20 } } })).toBe(20)
    expect(sampleWebSearchLimit({ sample: { webSearch: { maxSearches: 0 } } })).toBe(0)
    expect(sampleWebSearchLimit({ sample: { webSearch: { maxSearches: 21 } } })).toBe(0)
    expect(sampleWebSearchLimit({ sample: { webSearch: { maxSearches: 2.5 } } })).toBe(0)
    expect(sampleWebSearchLimit({ sample: { webSearch: { maxSearches: '5' } } })).toBe(0)
    expect(sampleWebSearchLimit({ sample: { webSearch: {} } })).toBe(5)

    for (const webSearch of [
      'yes',
      { maxSearches: 0 },
      { maxSearches: 21 },
      { maxSearches: 1.5 },
      [],
    ]) {
      await expect(
        publishArtifact({
          html: '<!doctype html><title>Bad caps</title>',
          capabilities: { sample: { webSearch } },
        }),
      ).rejects.toMatchObject({ code: 'bad_capabilities' })
    }
    expect(sampleCacheKey('id', { messages: [], webSearch: true })).not.toBe(
      sampleCacheKey('id', { messages: [], webSearch: false }),
    )
  })

  it('injects magpie_web_search tool, runs local plugin search and returns final text', async () => {
    const page = await publishArtifact({
      html: '<!doctype html><title>Search</title>',
      capabilities: { sample: { webSearch: true } },
    })
    const token = await artifactPageToken(page.meta.id)
    const forwarded: Array<Record<string, unknown>> = []
    forwardMock.forwardToChannel
      .mockImplementationOnce(async (body: Record<string, unknown>) => {
        forwarded.push(body)
        return forwardCall(null, [searchCall('s1', 'ai news')])
      })
      .mockImplementationOnce(async (body: Record<string, unknown>) => {
        forwarded.push(body)
        return forwardCall('Final answer')
      })
    searchMock.searchWithEnabledPluginApis.mockResolvedValue({
      source: 'tavily',
      results: [{ title: 'T', url: 'https://example.com', text: 'snippet' }],
    })
    const app = await makeApp()
    try {
      const res = await sample(app, page.meta.id, token, {
        messages: [{ role: 'user', content: 'hi' }],
        webSearch: true,
      })
      expect(res.statusCode).toBe(200)
      const lines = parseLines(res.body)
      expect(lines.some((l) => l.text === 'Final answer')).toBe(true)
      const end = lines.find((l) => l.end)?.end as { stop: string; truncated: boolean } | undefined
      expect(end?.stop).toBe('end_turn')
      expect(end?.truncated).toBe(false)

      expect(forwarded).toHaveLength(2)
      const first = forwarded[0]!
      const firstTools = first.tools as Array<{ function?: { name?: string } }> | undefined
      expect(firstTools?.some((t) => t.function?.name === 'magpie_web_search')).toBe(true)
      const firstMessages = first.messages as Array<{ role: string; content: string }>
      expect(firstMessages[0]!.role).toBe('system')
      expect(firstMessages[0]!.content).toContain('magpie_web_search')

      const second = forwarded[1]!
      const secondMessages = second.messages as Array<{
        role: string
        content?: string
        tool_call_id?: string
      }>
      const toolMsg = secondMessages.find((m) => m.role === 'tool' && m.tool_call_id === 's1')
      expect(toolMsg?.content).toContain('snippet')
      expect(searchMock.searchWithEnabledPluginApis).toHaveBeenCalledTimes(1)
      expect(searchMock.searchWithEnabledPluginApis.mock.calls[0]![0]).toBe('ai news')
      expect(searchMock.searchWithEnabledPluginApis.mock.calls[0]![1]).toBe(5)
    } finally {
      await app.close()
    }
  })

  it('returns a budget tool error without calling search again when maxSearches is exhausted', async () => {
    const page = await publishArtifact({
      html: '<!doctype html><title>Budget</title>',
      capabilities: { sample: { webSearch: { maxSearches: 1 } } },
    })
    const token = await artifactPageToken(page.meta.id)
    const forwarded: Array<Record<string, unknown>> = []
    forwardMock.forwardToChannel
      .mockImplementationOnce(async (body: Record<string, unknown>) => {
        forwarded.push(body)
        return forwardCall(null, [searchCall('s1', 'first')])
      })
      .mockImplementationOnce(async (body: Record<string, unknown>) => {
        forwarded.push(body)
        return forwardCall(null, [searchCall('s2', 'second')])
      })
      .mockImplementationOnce(async (body: Record<string, unknown>) => {
        forwarded.push(body)
        return forwardCall('done')
      })
    searchMock.searchWithEnabledPluginApis.mockResolvedValue({
      source: 'tavily',
      results: [{ title: 'One', url: 'https://example.com/1', text: 'first result' }],
    })
    const app = await makeApp()
    try {
      const res = await sample(app, page.meta.id, token, {
        messages: [{ role: 'user', content: 'hi' }],
        webSearch: true,
      })
      expect(res.statusCode).toBe(200)
      expect(parseLines(res.body).some((l) => l.text === 'done')).toBe(true)
      expect(forwarded).toHaveLength(3)
      expect(searchMock.searchWithEnabledPluginApis).toHaveBeenCalledTimes(1)
      const secondTools = forwarded[1]!.tools as unknown[] | undefined
      expect(
        (secondTools ?? []).some(
          (t) => (t as { function?: { name?: string } }).function?.name === 'magpie_web_search',
        ),
      ).toBe(false)
      const thirdMessages = forwarded[2]!.messages as Array<{
        role: string
        content?: string
        tool_call_id?: string
      }>
      const budget = thirdMessages.find((m) => m.role === 'tool' && m.tool_call_id === 's2')
      expect(budget?.content).toContain('budget')
    } finally {
      await app.close()
    }
  })

  it('does not inject the search tool when webSearch is not declared and reports search failure', async () => {
    const plain = await publishArtifact({
      html: '<!doctype html><title>Plain</title>',
      capabilities: { sample: {} },
    })
    const token = await artifactPageToken(plain.meta.id)
    const fwdPlain: Array<Record<string, unknown>> = []
    forwardMock.forwardToChannel.mockImplementationOnce(async (body: Record<string, unknown>) => {
      fwdPlain.push(body)
      return forwardCall('plain answer')
    })
    const app = await makeApp()
    try {
      const res = await sample(app, plain.meta.id, token, {
        messages: [{ role: 'user', content: 'hi' }],
        webSearch: true,
      })
      expect(res.statusCode).toBe(200)
      expect(JSON.stringify(parseLines(res.body))).toContain('plain answer')
      expect(fwdPlain[0]!.tools).toBeUndefined()
      expect((fwdPlain[0]!.messages as Array<{ content?: string }>)[0]!.content).not.toContain(
        'magpie_web_search',
      )

      const failing = await publishArtifact({
        html: '<!doctype html><title>Fail search</title>',
        capabilities: { sample: { webSearch: true } },
      })
      const failToken = await artifactPageToken(failing.meta.id)
      const fwdFail: Array<Record<string, unknown>> = []
      forwardMock.forwardToChannel
        .mockImplementationOnce(async (body: Record<string, unknown>) => {
          fwdFail.push(body)
          return forwardCall(null, [searchCall('f1', 'broken')])
        })
        .mockImplementationOnce(async (body: Record<string, unknown>) => {
          fwdFail.push(body)
          return forwardCall('Fallback')
        })
      searchMock.searchWithEnabledPluginApis.mockRejectedValue(new Error('network down'))
      const res2 = await sample(app, failing.meta.id, failToken, {
        messages: [{ role: 'user', content: 'hi' }],
        webSearch: true,
      })
      expect(res2.statusCode).toBe(200)
      expect(JSON.stringify(parseLines(res2.body))).toContain('Fallback')
      const secondMessages = fwdFail[1]!.messages as Array<{
        role: string
        content?: string
        tool_call_id?: string
      }>
      const failMsg = secondMessages.find((m) => m.role === 'tool' && m.tool_call_id === 'f1')
      expect(failMsg?.content).toContain('web search failed')
    } finally {
      await app.close()
    }
  })
})

describe('C. artifact.publish files ifMatch contentType base64 and mode boundaries', () => {
  it('validates file entries, reports shas and changed, and merges all-guarded publishes', async () => {
    const page = await publishArtifact({
      html: '<!doctype html><title>Publish</title><p>v1</p>',
      capabilities: { artifact: {}, assets: {} },
    })
    const id = page.meta.id
    const token = await artifactPageToken(id)
    const app = await makeApp()
    try {
      const v2 = await pagePublish(app, id, token, {
        files: {
          'a.txt': { text: 'one' },
          'b.bin': { base64: 'aGVsbG8=', contentType: 'application/octet-stream' },
        },
      })
      expect(v2.statusCode).toBe(200)
      expect(JSON.parse(v2.body)).toMatchObject({ version: 2 })

      const badBase64 = await pagePublish(app, id, token, {
        files: { 'bad.bin': { base64: 'not base64!' } },
      })
      expect(badBase64.statusCode).toBe(400)
      expect(errCode(badBase64.body)).toBe('invalid_content')
      expect(JSON.parse(badBase64.body).error.message).toContain("bad.bin: its bytes don't read")

      const both = await pagePublish(app, id, token, {
        files: { 'both.txt': { text: 'x', base64: 'eA==' } },
      })
      expect(both.statusCode).toBe(400)
      expect(JSON.parse(both.body).error.message).toContain('text or bytes, not both')

      const badType = await pagePublish(app, id, token, {
        files: { 'x.txt': { text: 'hi', contentType: 'application/octet-stream' } },
      })
      expect(badType.statusCode).toBe(400)
      expect(JSON.parse(badType.body).error.message).toContain('text goes as a text type')

      const badBare = await pagePublish(app, id, token, {
        files: { 'x.css': { text: 'body{}', contentType: 'Text/CSS' } },
      })
      expect(badBare.statusCode).toBe(400)
      expect(JSON.parse(badBare.body).error.message).toContain("isn't a bare media type")

      const badDeleteType = await pagePublish(app, id, token, {
        files: {
          'ghost.bin': {
            delete: true,
            contentType: 'text/plain; charset=utf-8',
            base64: '!!!',
          },
        },
      })
      expect(badDeleteType.statusCode).toBe(400)
      expect(JSON.parse(badDeleteType.body).error.message).toContain("isn't a bare media type")

      const ghostDelete = await pagePublish(app, id, token, {
        files: { 'ghost.bin': { delete: true, contentType: 'text/plain', base64: '!!!' } },
      })
      expect(ghostDelete.statusCode).toBe(200)
      expect(JSON.parse(ghostDelete.body)).toMatchObject({ version: 3 })

      const badIf = await pagePublish(app, id, token, {
        files: { 'a.txt': { text: 'x', ifMatch: 5 } },
      })
      expect(badIf.statusCode).toBe(400)
      expect(JSON.parse(badIf.body).error.message).toContain('ifMatch')

      const emptyFiles = await pagePublish(app, id, token, { files: {} })
      expect(emptyFiles.statusCode).toBe(400)
      expect(JSON.parse(emptyFiles.body).error.message).toContain('name the files that changed')

      const shaOne = sha('one')
      const shaHello = sha(Buffer.from('hello'))
      const v4 = await pagePublish(app, id, token, {
        files: {
          'a.txt': { text: 'two', ifMatch: shaOne },
          'b.bin': { delete: true, ifMatch: shaHello },
        },
      })
      expect(v4.statusCode).toBe(200)
      const v4Body = JSON.parse(v4.body) as Record<string, unknown>
      expect(v4Body.version).toBe(4)
      expect(v4Body.shas).toMatchObject({ 'a.txt': sha('two') })
      expect(Object.keys(v4Body.shas as Record<string, string>)).not.toContain('b.bin')
      expect('changed' in v4Body).toBe(true)

      const shaTwo = sha('two')
      const wrongIf = await pagePublish(app, id, token, {
        base: 1,
        files: {
          'a.txt': { text: 'bad', ifMatch: sha('nope') },
          'c.txt': { text: 'c', ifMatch: null },
        },
      })
      expect(wrongIf.statusCode).toBe(409)
      expect(errCode(wrongIf.body)).toBe('conflict')
      const wrongBody = JSON.parse(wrongIf.body) as {
        error: {
          live: number
          paths: Array<{ path: string; expected: string | null; actual: string | null }>
        }
      }
      expect(wrongBody.error.live).toBe(4)
      expect(wrongBody.error.paths).toEqual([
        { path: 'a.txt', expected: sha('nope'), actual: shaTwo },
      ])

      const partialStale = await pagePublish(app, id, token, {
        base: 1,
        files: {
          'e.txt': { text: 'e' },
          'f.txt': { text: 'f', ifMatch: null },
        },
      })
      expect(partialStale.statusCode).toBe(409)
      expect(JSON.parse(partialStale.body)).toMatchObject({ error: { live: 4 } })
      expect((await readArtifactMeta(id)).versions).toHaveLength(4)

      const v5 = await pagePublish(app, id, token, {
        base: 1,
        files: {
          'c.txt': { text: 'c', ifMatch: null },
          'd.txt': { text: 'd', ifMatch: null },
        },
      })
      expect(v5.statusCode).toBe(200)
      const v5Body = JSON.parse(v5.body) as { version: number; shas: Record<string, string> }
      expect(v5Body.version).toBe(5)
      expect(v5Body.shas['c.txt']).toBe(sha('c'))
      expect(v5Body.shas['d.txt']).toBe(sha('d'))
      expect(Object.keys(v5Body.shas)).not.toContain('a.txt')

      const indexSha = await artifactFileSha(id, 5, 'index.html')
      const cSha = await artifactFileSha(id, 5, 'c.txt')
      const v6 = await pagePublish(app, id, token, {
        files: {
          'index.html': {
            text: '<!doctype html><title>Publish v2</title><p>v2</p>',
            ifMatch: indexSha,
          },
          'c.txt': { delete: true, ifMatch: cSha },
        },
      })
      expect(v6.statusCode).toBe(200)
      const v6Body = JSON.parse(v6.body) as { version: number; shas: Record<string, string> }
      expect(v6Body.version).toBe(6)
      expect(v6Body.shas['index.html']).toBe(
        sha('<!doctype html><title>Publish v2</title><p>v2</p>'),
      )
      expect(Object.keys(v6Body.shas)).not.toContain('c.txt')

      const bothModes = await pagePublish(app, id, token, {
        base: 6,
        html: '<!doctype html><title>Nope</title>',
        files: { 'z.txt': { text: 'z' } },
      })
      expect(bothModes.statusCode).toBe(400)
      expect(errCode(bothModes.body)).toBe('invalid_content')
      const nullHtml = await pagePublish(app, id, token, { html: null })
      expect(nullHtml.statusCode).toBe(400)
      const nullHtmlFiles = await pagePublish(app, id, token, {
        html: null,
        files: { 'g.txt': { text: 'g' } },
      })
      expect(nullHtmlFiles.statusCode).toBe(200)
      expect(JSON.parse(nullHtmlFiles.body)).toMatchObject({ version: 7 })
    } finally {
      await app.close()
    }
  })
})

describe('D. hub outputSchema passthrough to page MCP', () => {
  const OUT_SCHEMA = {
    type: 'object',
    properties: { ok: { type: 'boolean' } },
    required: ['ok'],
  }

  it('exposes hub outputSchema in describe', async () => {
    hubMock.listHubTools.mockResolvedValue({
      tools: [
        {
          name: 'demo__echo',
          description: 'Echo',
          inputSchema: { type: 'object', properties: { text: { type: 'string' } } },
          outputSchema: OUT_SCHEMA,
        },
      ],
      byName: new Map([['demo__echo', { server: { name: 'demo' }, toolName: 'echo' }]]),
      errors: [],
    })
    const page = await publishArtifact({
      html: '<!doctype html><title>Schema</title>',
      capabilities: { mcp: { servers: [{ server: 'demo', tools: ['echo'] }] } },
    })
    const id = page.meta.id
    const shell = await artifactShellToken(id)
    const app = await makeApp()
    try {
      const list = await pageMcp(app, id, shell, { op: 'list' })
      expect(list.statusCode).toBe(200)
      expect(JSON.parse(list.body).servers.map((s: { server: string }) => s.server)).toContain(
        'demo',
      )
      expect(list.body).not.toContain('"outputSchema"')

      const desc = await pageMcp(app, id, shell, {
        op: 'describe',
        server: 'demo',
        tool: 'echo',
        allowed: { kind: 'connector', server: 'demo', tools: ['echo'] },
      })
      expect(desc.statusCode).toBe(200)
      expect(JSON.parse(desc.body)).toMatchObject({
        name: 'echo',
        description: 'Echo',
        outputSchema: OUT_SCHEMA,
      })
    } finally {
      await app.close()
    }
  })
})

describe('E. assets storage failures map to 503 store_unavailable', () => {
  it('maps upload, list and delete storage failures to 503 while keeping validation errors 400', async () => {
    const page = await publishArtifact({
      html: '<!doctype html><title>Assets store</title>',
      capabilities: { assets: {} },
    })
    const id = page.meta.id
    const token = await artifactPageToken(id)
    const artDir = join(artifactsDir(), id)
    mkdirSync(artDir, { recursive: true })
    const app = await makeApp()
    try {
      const badRef = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'delete', ref: 'not-an-asset' }),
      })
      expect(badRef.statusCode).toBe(400)
      expect(errCode(badRef.body)).toBe('invalid_request')

      writeFileSync(join(artDir, 'assets'), 'not a directory')
      const upload = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/upload?t=${token}&type=text/plain`,
        headers: { 'content-type': 'text/plain' },
        payload: Buffer.from('hello'),
      })
      expect(upload.statusCode).toBe(503)
      expect(JSON.parse(upload.body)).toMatchObject({
        error: { code: 'store_unavailable' },
      })
      unlinkSync(join(artDir, 'assets'))

      writeFileSync(join(artDir, 'assets.json'), JSON.stringify({ assets: [null] }))
      const list = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'list' }),
      })
      expect(list.statusCode).toBe(503)
      expect(JSON.parse(list.body)).toMatchObject({
        error: { code: 'store_unavailable' },
      })

      const del = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/assets`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: token, op: 'delete', ref: 'a'.repeat(40) }),
      })
      expect(del.statusCode).toBe(503)
      expect(JSON.parse(del.body)).toMatchObject({
        error: { code: 'store_unavailable' },
      })
    } finally {
      await app.close()
    }
  })
})

describe('F. offline Pele/Three r188 libs, standalone TSX and share bundling', () => {
  it('bundles Pele, Three r188, importmaps, JSX runner and licenses', () => {
    const manifest = artifactLibManifest()
    const pele = manifest.find((e) => e.name === 'pele.js')
    expect(pele).toMatchObject({ version: '1.13.0', global: 'pele' })
    const three = manifest.find((e) => e.name === 'three-188.js')
    expect(three).toMatchObject({ version: '0.188.0', global: 'THREE' })
    expect(manifest.find((e) => e.name === 'jsx.js')).toBeTruthy()

    const jsxData = readArtifactLib('jsx.js')!.data.toString('utf8')
    expect(jsxData).toContain('Sucrase')
    expect(jsxData).toContain('window.MagpieJSX')
    expect(jsxData).toContain('rewriteOfflineImports')

    const peleData = readArtifactLib('pele.js')!.data.toString('utf8')
    expect(peleData.startsWith('/*! Pele 1.13.0 | MIT License |')).toBe(true)
    expect(readArtifactLib('three-188.js')!.data.length).toBeGreaterThan(500_000)

    const importmap = JSON.parse(readArtifactLib('importmap.json')!.data.toString('utf8')) as {
      imports: Record<string, string>
    }
    expect(importmap.imports.pele).toBe('/a/_libs/esm-pele.mjs')
    expect(importmap.imports.three).toBe('/a/_libs/esm-three.mjs')
    const importmap188 = JSON.parse(
      readArtifactLib('importmap-three-188.json')!.data.toString('utf8'),
    ) as { imports: Record<string, string> }
    expect(importmap188.imports.three).toBe('/a/_libs/esm-three-188.mjs')

    const esmPele = readArtifactLib('esm-pele.mjs')!.data.toString('utf8')
    expect(esmPele).toContain('await __loadScript("pele.js")')
    for (const fn of ['render', 'mount', 'parse', 'detectType', 'supports', 'enableZoom']) {
      expect(esmPele).toContain(`export const ${fn} = __mod.${fn};`)
    }
    const esmThree = readArtifactLib('esm-three-188.mjs')!.data.toString('utf8')
    expect(esmThree).toContain('await __loadScript("three-188.js")')
    expect(esmThree).toContain('export const WebGLRenderer = __mod.WebGLRenderer;')

    const licenses = readFileSync(
      new URL(
        '../src/services/relay-magpie-artifacts-libs/third-party/THIRD_PARTY_LICENSES.txt',
        import.meta.url,
      ),
      'utf8',
    )
    expect(licenses).toContain('--- Pele v1.13.0 (MIT) ---')
    expect(licenses).toContain('Copyright (c) 2026 kepano')
    expect(licenses).toContain('Copyright (c) 2026 Lucide Icons and Contributors')
  })

  it('rewrites offline TSX imports in the browser runner and standalone server compilation', async () => {
    const seen: string[] = []
    const ctx: Record<string, unknown> = {
      Sucrase: {
        transform: (code: string, opts: { transforms?: string[] }) => {
          expect(opts.transforms).toContain('typescript')
          seen.push(code)
          return { code }
        },
      },
      document: {
        readyState: 'complete',
        querySelectorAll: () => [],
        addEventListener: () => {},
        createElement: () => ({ style: {}, setAttribute: () => {} }),
      },
      setTimeout: () => {},
    }
    ctx.window = ctx
    runInNewContext(ARTIFACT_TSX_RUNNER_JS, ctx)
    const api = runInNewContext('window.MagpieJSX', ctx) as {
      rewriteOfflineImports: (source: string) => string
      transform: (source: string, opts?: Record<string, unknown>) => string
    }
    expect(api).toBeTruthy()
    const rewrite = api.rewriteOfflineImports
    expect(rewrite('import * as pele from "pele"\nconst x = 1')).toContain(
      'var pele = (globalThis.pele || {});',
    )
    expect(rewrite('import pele from "pele"')).toContain('var pele = (globalThis.pele || {});')
    expect(rewrite('import * as mermaid from "mermaid"')).toContain(
      'const mermaid = (globalThis.mermaid || {});',
    )
    expect(rewrite('import React from "react"')).toContain(
      'const React = (globalThis.React || {});',
    )
    expect(rewrite('import { render as draw, mount } from "pele"')).toContain(
      'const { render: draw, mount } = (globalThis.pele || {});',
    )
    expect(rewrite('import { useState, useEffect as effect } from "react"')).toContain(
      'const { useState, useEffect: effect } = (globalThis.React || {});',
    )
    expect(rewrite('import { renderAsync } from "pele/lazy"')).toBe(
      'import { renderAsync } from "pele/lazy"',
    )
    const transformed = api.transform('import * as pele from "pele"\nconst n: number = 1')
    expect(transformed).toContain('var pele = (globalThis.pele || {});')
    expect(seen[0]).toContain('var pele = (globalThis.pele || {});')

    const compiled = await wrapStandaloneReactArtifact(
      [
        'import * as pele from "pele"',
        'export default function App() {',
        '  const svg = pele.render("graph TD; A-->B")',
        '  return <div dangerouslySetInnerHTML={{ __html: svg.svg || "" }} />',
        '}',
      ].join('\n'),
      'App.tsx',
    )
    expect(compiled).toContain('/a/_libs/pele.js')
    expect(compiled).not.toContain('/a/_libs/mermaid.js')

    const mermaidCompiled = await wrapStandaloneReactArtifact(
      [
        'import mermaid from "mermaid"',
        'export default function App() {',
        '  return <pre>{mermaid.version || "m"}</pre>',
        '}',
      ].join('\n'),
      'App.tsx',
    )
    expect(mermaidCompiled).toContain('/a/_libs/mermaid.js')
    expect(mermaidCompiled).not.toContain('/a/_libs/pele.js')
  })

  it('collects Pele offline libs on demand for script-tag and importmap share pages', async () => {
    const caller = { dir: root, agent: 'claude' }
    const scriptPub = await publishArtifact(
      {
        html: '<!doctype html><title>Pele script</title><script src="/a/_libs/pele.js"></script><div id="d"></div>',
        files: { 'other.html': { text: '<!doctype html><title>Other</title>' } },
      },
      caller,
    )
    const scriptShare = await callArtifactsMcpTool(
      'share_artifact',
      { id: scriptPub.meta.id },
      caller,
    )
    const scriptBundle = await readShareBundle(
      (scriptShare.structuredContent as { shareId: string }).shareId,
    )
    const scriptFiles = new Map(scriptBundle.files.map((f) => [f.path, f.contentBase64]))
    expect(scriptFiles.has('_libs/pele.js')).toBe(true)
    expect(scriptFiles.has('_libs/mermaid.js')).toBe(false)
    expect(textOf(scriptFiles.get('index.html')!)).not.toContain('/a/_libs/pele.js')
    expect(textOf(scriptFiles.get('index.html')!)).toContain('_libs/pele.js')

    const mapPub = await publishArtifact(
      {
        html: [
          '<!doctype html><title>Pele importmap</title>',
          '<script type="importmap">{"imports":{"pele":"/a/_libs/esm-pele.mjs"}}</script>',
          '<script type="module">import * as pele from "pele"; window.__p = pele;</script>',
        ].join('\n'),
      },
      caller,
    )
    const mapShare = await callArtifactsMcpTool('share_artifact', { id: mapPub.meta.id }, caller)
    const mapBundle = await readShareBundle(
      (mapShare.structuredContent as { shareId: string }).shareId,
    )
    const mapFiles = new Map(mapBundle.files.map((f) => [f.path, f.contentBase64]))
    expect(mapFiles.has('_libs/pele.js')).toBe(true)
    expect(mapFiles.has('_libs/esm-pele.mjs')).toBe(true)
    expect(mapFiles.has('_libs/mermaid.js')).toBe(false)
    expect(textOf(mapFiles.get('index.html')!)).not.toContain('/a/_libs/pele.js')
  })
})
