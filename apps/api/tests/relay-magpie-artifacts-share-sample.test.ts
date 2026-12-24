import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

vi.mock('../src/services/relay-upstream-forwarder.js', () => ({
  forwardToChannel: vi.fn(),
}))
vi.mock('../src/services/relay-model-catalog.js', () => ({
  listModelCatalog: vi.fn().mockResolvedValue([]),
}))

import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { resetArtifactSampleState } from '../src/services/relay-magpie-artifacts-sample-api.js'
import { setShareAccess } from '../src/services/relay-magpie-artifacts-share.js'
import { forwardToChannel } from '../src/services/relay-upstream-forwarder.js'

let root = ''
let prevDir: string | undefined
let prevModels: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-sample-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevModels = process.env.RELAY_MAGPIE_SAMPLE_MODELS
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_SAMPLE_MODELS = 'deepseek-chat,claude-sonnet-4+images'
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

function completion(content: string) {
  return {
    ok: true,
    response: new Response(
      JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  }
}

async function publishShared(capabilities: Record<string, unknown>) {
  const caller = { dir: root }
  const pub = await publishArtifact(
    { html: '<!doctype html><html><body>shared sample</body></html>', capabilities },
    caller,
  )
  const id = pub.meta.id
  const shared = await callArtifactsMcpTool('share_artifact', { id }, caller)
  const shareId = (shared.structuredContent as { shareId: string }).shareId
  return { id, shareId }
}

type PageConfig = {
  api: string
  token: string
  caps: Record<string, unknown>
}

async function pageConfig(
  app: FastifyInstance,
  shareId: string,
): Promise<{ cfg: PageConfig; cookie: string }> {
  const page = await app.inject({ method: 'GET', url: `/s/${shareId}/` })
  expect(page.statusCode).toBe(200)
  const marker = 'window.__MAGPIE_ARTIFACT__='
  const start = page.body.indexOf(marker)
  expect(start).toBeGreaterThanOrEqual(0)
  const end = page.body.indexOf(';</script>', start)
  expect(end).toBeGreaterThan(start)
  const cfg = JSON.parse(page.body.slice(start + marker.length, end)) as PageConfig
  const setCookie = page.headers['set-cookie']
  const cookie = (Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [])
    .map((v) => String(v).split(';')[0]!)
    .join('; ')
  return { cfg, cookie }
}

describe('shared page AI sampling', () => {
  it('samples through the forwarder for interact visitors, caches, and hides the capability below interact', async () => {
    vi.mocked(forwardToChannel).mockImplementation((async () => completion('Hello there')) as never)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const { id, shareId } = await publishShared({ sample: { images: true } })
    await setShareAccess(id, { defaultRole: 'interact' })

    const { cfg, cookie } = await pageConfig(app, shareId)
    expect(cfg.api).toBe(`/api/shares/${shareId}/rt`)
    expect(cfg.caps.sample).toEqual({ images: true })

    const res = await app.inject({
      method: 'POST',
      url: `/api/shares/${shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain', cookie },
      payload: JSON.stringify({ t: cfg.token, messages: [{ role: 'user', content: 'Say hi' }] }),
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/x-ndjson')
    const lines = res.body
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    expect(lines[0]).toEqual({ text: 'Hello there' })
    expect(lines[1].end.stop).toBe('end_turn')
    const call = vi.mocked(forwardToChannel).mock.calls[0]![0]!
    expect(call.model).toBe('claude-sonnet-4')
    expect(call.caller).toEqual({ agent: 'artifacts', name: 'artifacts' })
    expect((call.messages as Array<{ content: string }>)[0]!.content).toContain(
      'Your reply is shown on an interactive web page',
    )

    // 相同问题走缓存，不再请求渠道
    const again = await app.inject({
      method: 'POST',
      url: `/api/shares/${shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain', cookie },
      payload: JSON.stringify({ t: cfg.token, messages: [{ role: 'user', content: 'Say hi' }] }),
    })
    expect(again.statusCode).toBe(200)
    expect(vi.mocked(forwardToChannel)).toHaveBeenCalledTimes(1)
    expect(JSON.parse(again.body.trim().split('\n')[1]!).end.cached).toBe(true)

    // 降为 view 后页面配置不再暴露 sample，旧令牌直接调用也拒绝
    await setShareAccess(id, { defaultRole: 'view' })
    const readOnly = await pageConfig(app, shareId)
    expect(readOnly.cfg.caps.sample).toBeUndefined()
    const denied = await app.inject({
      method: 'POST',
      url: `/api/shares/${shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain', cookie },
      payload: JSON.stringify({ t: cfg.token, messages: [{ role: 'user', content: 'Say hi' }] }),
    })
    expect(denied.statusCode).toBe(403)
    expect(denied.json().error.code).toBe('not_granted')
  })

  it('rejects undeclared sample, bad tokens and caps a shared page at 20 calls an hour', async () => {
    vi.mocked(forwardToChannel).mockImplementation((async () => completion('ok')) as never)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)

    const undeclared = await publishShared({ db: {} })
    await setShareAccess(undeclared.id, { defaultRole: 'interact' })
    const undeclaredCfg = await pageConfig(app, undeclared.shareId)
    expect(undeclaredCfg.cfg.caps.sample).toBeUndefined()
    const noCap = await app.inject({
      method: 'POST',
      url: `/api/shares/${undeclared.shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({
        t: undeclaredCfg.cfg.token,
        messages: [{ role: 'user', content: 'hi' }],
      }),
    })
    expect(noCap.statusCode).toBe(403)
    expect(noCap.json().error.code).toBe('not_granted')

    const { id, shareId } = await publishShared({ sample: {} })
    await setShareAccess(id, { defaultRole: 'interact' })
    const { cfg } = await pageConfig(app, shareId)
    const bad = await app.inject({
      method: 'POST',
      url: `/api/shares/${shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: 'not-a-token', messages: [{ role: 'user', content: 'hi' }] }),
    })
    expect(bad.statusCode).toBe(403)
    expect(bad.json().error.code).toBe('not_granted')

    for (let i = 0; i < 20; i++) {
      const ok = await app.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/rt/sample`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({
          t: cfg.token,
          messages: [{ role: 'user', content: `call ${i}` }],
        }),
      })
      expect(ok.statusCode).toBe(200)
    }
    const limited = await app.inject({
      method: 'POST',
      url: `/api/shares/${shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: cfg.token, messages: [{ role: 'user', content: 'call 21' }] }),
    })
    expect(limited.statusCode).toBe(429)
    expect(limited.json().error.code).toBe('rate_limited')
  })

  it('forwards sample to view visitors only with sample.shared opt-in while keeping interact gate', async () => {
    vi.mocked(forwardToChannel).mockImplementation((async () => completion('ok')) as never)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)

    const plain = await publishShared({ sample: { images: true } })
    const plainCfg = await pageConfig(app, plain.shareId)
    expect(plainCfg.cfg.caps.sample).toBeUndefined()

    const opted = await publishShared({ sample: { shared: true, images: true } })
    const optedCfg = await pageConfig(app, opted.shareId)
    expect(optedCfg.cfg.caps.sample).toEqual({ shared: true, images: true })
    const denied = await app.inject({
      method: 'POST',
      url: `/api/shares/${opted.shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain', cookie: optedCfg.cookie },
      payload: JSON.stringify({
        t: optedCfg.cfg.token,
        messages: [{ role: 'user', content: 'Say hi' }],
      }),
    })
    expect(denied.statusCode).toBe(403)
    expect(denied.json().error.code).toBe('not_granted')
    await setShareAccess(opted.id, { defaultRole: 'interact' })
    const allowed = await app.inject({
      method: 'POST',
      url: `/api/shares/${opted.shareId}/rt/sample`,
      headers: { 'content-type': 'text/plain', cookie: optedCfg.cookie },
      payload: JSON.stringify({
        t: optedCfg.cfg.token,
        messages: [{ role: 'user', content: 'Say hi' }],
      }),
    })
    expect(allowed.statusCode).toBe(200)
  })
})
