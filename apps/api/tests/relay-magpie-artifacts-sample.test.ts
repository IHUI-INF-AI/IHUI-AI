import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

vi.mock('../src/services/relay-upstream-forwarder.js', () => ({
  forwardToChannel: vi.fn(),
}))
vi.mock('../src/services/relay-model-catalog.js', () => ({
  listModelCatalog: vi.fn().mockResolvedValue([]),
}))

import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { forwardToChannel } from '../src/services/relay-upstream-forwarder.js'
import {
  acquireArtifactSampleSlot,
  allowArtifactSample,
  artifactSampleActive,
  artifactSampleRatePath,
  chooseSampleModel,
  normalizeSampleTurns,
  parseSampleModels,
  resetArtifactSampleState,
  sampleJsonOk,
  sampleTierOf,
  type SampleModel,
} from '../src/services/relay-magpie-artifacts-sample-api.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined
let prevModels: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-sample-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  prevModels = process.env.RELAY_MAGPIE_SAMPLE_MODELS
  process.env.RELAY_MAGPIE_SAMPLE_MODELS = 'deepseek-chat,claude-sonnet-4+images,gpt-4o-mini'
  resetArtifactSampleState()
  vi.mocked(forwardToChannel).mockReset()
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevModels === undefined) delete process.env.RELAY_MAGPIE_SAMPLE_MODELS
  else process.env.RELAY_MAGPIE_SAMPLE_MODELS = prevModels
  rmSync(root, { recursive: true, force: true })
})

function completion(content: string | null, extra: Record<string, unknown> = {}) {
  return {
    ok: true,
    response: new Response(
      JSON.stringify({
        choices: [{ message: { content, ...extra }, finish_reason: 'stop' }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  }
}

async function publishWith(caps: Record<string, unknown>): Promise<string> {
  const pub = await publishArtifact({
    html: '<!doctype html><html><body>sample</body></html>',
    capabilities: caps,
  })
  return pub.meta.id
}

describe('Magpie Artifacts sample endpoint', () => {
  it('samples through the forwarder with the page token, caches plain calls and validates the input', async () => {
    vi.mocked(forwardToChannel).mockImplementation((async () => completion('Hello there')) as never)
    const id = await publishWith({ sample: { images: true } })
    const page = await artifactPageToken(id)
    const fromShell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)

    const pageHtml = await app.inject({
      method: 'GET',
      url: `/a/${id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(pageHtml.statusCode).toBe(200)
    expect(ARTIFACT_RUNTIME_JS).toContain('sample:!!(C.caps&&C.caps.sample)')
    expect(ARTIFACT_RUNTIME_JS).toContain('sample:sample')
    expect(ARTIFACT_RUNTIME_JS).toContain('sample.json')

    const res = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        messages: [{ role: 'user', content: 'Say hi' }],
        modelTier: 'default',
      }),
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/x-ndjson')
    const lines = res.body
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    expect(lines[0]).toEqual({ text: 'Hello there' })
    expect(lines[1].end.stop).toBe('end_turn')
    expect(lines[1].end.truncated).toBe(false)
    expect(lines[1].end.tier).toBe('default')
    const call = vi.mocked(forwardToChannel).mock.calls[0]![0]!
    expect(call.model).toBe('claude-sonnet-4')
    expect(call.endpoint).toBe('chat')
    expect(call.stream).toBe(false)
    expect(call.maxTokens).toBe(16000)
    expect(call.caller).toEqual({ agent: 'artifacts', name: 'artifacts' })
    const msgs = call.messages as Array<{ role: string; content: string }>
    expect(msgs[0]!.role).toBe('system')
    expect(msgs[0]!.content).toContain('Your reply is shown on an interactive web page')
    expect(msgs[1]).toEqual({ role: 'user', content: 'Say hi' })

    // 第二轮相同请求走缓存，不再请求渠道
    const again = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        messages: [{ role: 'user', content: 'Say hi' }],
        modelTier: 'default',
      }),
    })
    expect(vi.mocked(forwardToChannel)).toHaveBeenCalledTimes(1)
    const againLines = again.body
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    expect(againLines[1].end.cached).toBe(true)
    expect(againLines[1].end.content).toEqual([{ type: 'text', text: 'Hello there' }])

    // refresh 强制重问
    await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        messages: [{ role: 'user', content: 'Say hi' }],
        modelTier: 'default',
        cache: { refresh: true },
      }),
    })
    expect(vi.mocked(forwardToChannel)).toHaveBeenCalledTimes(2)

    // 外壳令牌不是页面令牌
    const shellTry = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: fromShell, messages: [{ role: 'user', content: 'x' }] }),
    })
    expect(shellTry.statusCode).toBe(403)
    expect(shellTry.json().error.code).toBe('not_granted')

    const bad = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: page, messages: [{ role: 'assistant', content: 'no user' }] }),
    })
    expect(bad.statusCode).toBe(400)
    expect(bad.json().error.code).toBe('invalid_request')

    const tooLong = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        messages: [{ role: 'user', content: 'a'.repeat(256 * 1024 + 1) }],
      }),
    })
    expect(tooLong.statusCode).toBe(413)
    expect(tooLong.json().error.code).toBe('prompt_too_large')

    const plainId = await publishWith({ sample: {} })
    const noImages = await app.inject({
      method: 'POST',
      url: `/a/${plainId}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: await artifactPageToken(plainId),
        messages: [{ role: 'user', content: 'look' }],
        images: [{ type: 'image/png', data: Buffer.from('png').toString('base64') }],
      }),
    })
    expect(noImages.statusCode).toBe(403)
    expect(noImages.json().error.code).toBe('images_unavailable')

    await app.close()
    await deleteArtifact(id)
    await deleteArtifact(plainId)
  })

  it('passes tools, images and JSON options to the channel and returns tool_use blocks', async () => {
    vi.mocked(forwardToChannel).mockResolvedValue({
      ok: true,
      response: new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: 'call_1',
                    type: 'function',
                    function: { name: 'lookup', arguments: '{"q":"x"}' },
                  },
                ],
              },
              finish_reason: 'tool_calls',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    } as never)
    const id = await publishWith({ sample: { images: true } })
    const page = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)

    const res = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        json: true,
        messages: [{ role: 'user', content: 'find x' }],
        tools: [
          {
            name: 'lookup',
            description: 'Look something up',
            inputSchema: { type: 'object', properties: { q: { type: 'string' } } },
          },
        ],
        last: true,
        model: 'claude-sonnet-4',
        effort: 'high',
        fast: 'off',
        webSearch: true,
        images: [{ type: 'image/png', data: Buffer.from('png').toString('base64') }],
      }),
    })
    expect(res.statusCode).toBe(200)
    const lines = res.body
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    expect(lines[0].end.stop).toBe('tool_use')
    expect(lines[0].end.content).toEqual([
      { type: 'tool_use', id: 'call_1', name: 'lookup', input: { q: 'x' } },
    ])
    const call = vi.mocked(forwardToChannel).mock.calls[0]![0]!
    expect(call.model).toBe('claude-sonnet-4')
    expect(call.responseFormat).toEqual({ type: 'json_object' })
    expect(call.reasoningEffort).toBe('high')
    expect(call.toolChoice).toEqual({ type: 'none' })
    expect(Array.isArray(call.tools)).toBe(true)
    expect((call.tools as Array<{ function: { name: string } }>)[0]!.function.name).toBe('lookup')
    const msgs = call.messages as Array<{ role: string; content: unknown }>
    expect(msgs[0]!.content).toContain('A program reads your reply as JSON')
    expect(msgs[0]!.content).toContain("The tools are the page's own functions")
    expect(Array.isArray(msgs[1]!.content)).toBe(true)
    const parts = msgs[1]!.content as Array<Record<string, unknown>>
    expect(parts[0]!.type).toBe('image_url')
    expect(String((parts[0]!.image_url as { url: string }).url)).toMatch(/^data:image\/png;base64,/)

    // 上游 429 额度错误映射为 rate_limited + usage_limit
    vi.mocked(forwardToChannel).mockResolvedValue({
      ok: false,
      reason: 'http',
      lastHttpStatus: 429,
      upstreamError: 'usage limit reached',
    } as never)
    const limited = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        messages: [{ role: 'user', content: 'another' }],
        model: 'claude-sonnet-4',
      }),
    })
    expect(limited.statusCode).toBe(429)
    expect(limited.json().error).toEqual({
      code: 'rate_limited',
      message: 'usage limit reached',
      reason: 'usage_limit',
    })

    // 截断结束标 truncated
    vi.mocked(forwardToChannel).mockResolvedValue({
      ok: true,
      response: new Response(
        JSON.stringify({
          choices: [{ message: { content: 'half' }, finish_reason: 'length' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    } as never)
    const cut = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: page,
        messages: [{ role: 'user', content: 'long one' }],
        model: 'claude-sonnet-4',
      }),
    })
    const cutLines = cut.body
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    expect(cutLines.at(-1).end.truncated).toBe(true)
    expect(cutLines.at(-1).end.stop).toBe('max_tokens')

    await app.close()
    await deleteArtifact(id)
  })

  it('checks turns, tiers, model choice, JSON probes and per-page limits', async () => {
    expect(() => normalizeSampleTurns({})).toThrowError(/empty/)
    expect(() =>
      normalizeSampleTurns({ messages: [{ role: 'assistant', content: 'x' }] }),
    ).toThrowError(/start and end on a user turn/)
    expect(() =>
      normalizeSampleTurns({ messages: [{ role: 'user', content: '   ' }] }),
    ).toThrowError(/empty/)
    expect(
      normalizeSampleTurns({
        messages: [
          { role: 'user', content: 'a' },
          { role: 'user', content: 'b' },
          { role: 'assistant', content: 'c' },
          { role: 'user', content: 'd' },
        ],
      }),
    ).toEqual([
      {
        role: 'user',
        blocks: [
          { type: 'text', text: 'a' },
          { type: 'text', text: 'b' },
        ],
      },
      { role: 'assistant', blocks: [{ type: 'text', text: 'c' }] },
      { role: 'user', blocks: [{ type: 'text', text: 'd' }] },
    ])

    expect(sampleTierOf('gpt-4o-mini')).toBe('quick')
    expect(sampleTierOf('claude-sonnet-4')).toBe('default')
    expect(sampleTierOf('claude-opus-4')).toBe('complex')
    expect(parseSampleModels('a, b+images, a, c')).toEqual([
      { id: 'a', tier: 'default', images: false },
      { id: 'b', tier: 'default', images: true },
      { id: 'c', tier: 'default', images: false },
    ])
    const models: SampleModel[] = [
      { id: 'deepseek-chat', tier: 'default', images: false },
      { id: 'claude-sonnet-4', tier: 'default', images: true },
      { id: 'claude-haiku', tier: 'quick', images: false },
    ]
    expect(chooseSampleModel(models, 'default', undefined, new Set(), false)?.model.id).toBe(
      'claude-sonnet-4',
    )
    expect(chooseSampleModel(models, 'complex', undefined, new Set(), true)?.model.id).toBe(
      'claude-sonnet-4',
    )
    expect(chooseSampleModel(models, 'default', 'claude-sonnet-4', new Set(), true)).toMatchObject({
      applied: 'claude-sonnet-4',
      tier: 'default',
    })
    expect(chooseSampleModel(models, 'default', undefined, new Set(), true)).not.toBeNull()
    const noImages = models.filter((m) => !m.images)
    expect(chooseSampleModel(noImages, 'default', undefined, new Set(), true)).toBeNull()

    expect(sampleJsonOk('{"a":1}')).toBe(true)
    expect(sampleJsonOk('here\n```json\n{"a":1}\n```')).toBe(true)
    expect(sampleJsonOk('prefix {"a":1} suffix')).toBe(true)
    expect(sampleJsonOk('not json')).toBe(false)

    const t0 = 5_000_000
    const rateId = 'aaaaaaaaaaaaaaaaaaaaaaaaaa'
    for (let i = 0; i < 60; i++) expect(await allowArtifactSample(rateId, t0 + i)).toBe(true)
    expect(await allowArtifactSample(rateId, t0 + 60)).toBe(false)
    const ratePath = artifactSampleRatePath(rateId)
    expect(existsSync(ratePath)).toBe(true)
    expect(JSON.parse(readFileSync(ratePath, 'utf8')).rate).toHaveLength(60)
    resetArtifactSampleState()
    expect(await allowArtifactSample(rateId, t0 + 61_000)).toBe(true)
    const after = JSON.parse(readFileSync(ratePath, 'utf8')).rate as number[]
    expect(after).toEqual([t0 + 61_000])

    // 同时 2 轮 + 等待 6 轮
    const r1 = await acquireArtifactSampleSlot('art-q')
    const r2 = await acquireArtifactSampleSlot('art-q')
    expect(artifactSampleActive('art-q')).toBe(2)
    const pending = Array.from({ length: 6 }, () => acquireArtifactSampleSlot('art-q'))
    await expect(acquireArtifactSampleSlot('art-q')).rejects.toMatchObject({ code: 'rate_limited' })
    r1()
    let rel = await pending[0]
    for (let i = 1; i < 6; i++) {
      rel!()
      rel = await pending[i]
    }
    rel!()
    const extra = await acquireArtifactSampleSlot('art-q')
    extra()
    r2()
    expect(artifactSampleActive('art-q')).toBe(0)
  })
})
