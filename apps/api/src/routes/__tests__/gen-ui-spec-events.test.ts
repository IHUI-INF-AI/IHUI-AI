// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/gen-ui/spec-events 的追加式事件测试：
 * - actor 只能由 request.userId 决定，payload 里的 actor 字段会被忽略；
 * - 生产 key 缺失时拒绝记录；
 * - 同一 spec 连续追加时版本递增，GET 按新到旧返回。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { createHash } from 'node:crypto'

const store = vi.hoisted(() => new Map<string, { id: string; key: string; value: string }>())
let nextId = 1

const mocks = vi.hoisted(() => ({
  findConfigByKey: vi.fn(),
  createConfig: vi.fn(),
  updateConfig: vi.fn(),
  findConfigsByKeyPrefix: vi.fn(),
  withSpecLock: vi.fn(async (_specId: string, fn: () => Promise<unknown>) => fn()),
  findUserById: vi.fn(),
}))

vi.mock('../../db/system-queries.js', () => ({
  findConfigByKey: mocks.findConfigByKey,
  createConfig: mocks.createConfig,
  updateConfig: mocks.updateConfig,
  findConfigsByKeyPrefix: mocks.findConfigsByKeyPrefix,
  withSpecLock: mocks.withSpecLock,
}))

vi.mock('../../db/queries.js', () => ({
  findUserById: mocks.findUserById,
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async (request: { userId?: string }) => {
    request.userId = 'admin-1'
  },
}))

import { genUiSpecEventsRoutes } from '../gen-ui-spec-events.js'

let app: FastifyInstance
const originalAuditSecret = process.env.GEN_UI_AUDIT_SECRET

beforeAll(async () => {
  process.env.GEN_UI_AUDIT_SECRET = 'gen-ui-test-audit-secret'
  app = Fastify()
  await app.register(genUiSpecEventsRoutes, { prefix: '/api/gen-ui' })
  await app.ready()
})

afterAll(async () => {
  await app.close()
  if (originalAuditSecret === undefined) delete process.env.GEN_UI_AUDIT_SECRET
  else process.env.GEN_UI_AUDIT_SECRET = originalAuditSecret
})

beforeEach(() => {
  store.clear()
  nextId = 1
  mocks.findConfigByKey.mockImplementation(async (key: string) => store.get(key))
  mocks.findConfigsByKeyPrefix.mockImplementation(async (prefix: string) =>
    Array.from(store.values()).filter((item) => item.key.startsWith(prefix)),
  )
  mocks.createConfig.mockImplementation(async (input: { key: string; value: string }) => {
    const row = { id: `cfg-${nextId++}`, key: input.key, value: input.value }
    store.set(row.key, row)
    return row
  })
  mocks.updateConfig.mockImplementation(
    async (id: string, patch: { value: string }) => {
      const row = Array.from(store.values()).find((item) => item.id === id)
      if (!row) return undefined
      row.value = patch.value
      return row
    },
  )
  mocks.findUserById.mockResolvedValue({ id: 'admin-1', nickname: '李春川', username: 'li' })
  store.set('admin_page_spec.ai.e2e_gen_widget', {
    id: `cfg-${nextId++}`,
    key: 'admin_page_spec.ai.e2e_gen_widget',
    value: '{"version":"1.0","id":"ai.e2e_gen_widget"}',
  })
})

describe('POST /api/gen-ui/spec-events', () => {
  it('actor 由服务端会话决定，payload 伪造的 actor 被忽略', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: {
        specId: 'ai.e2e_gen_widget',
        action: 'publish',
        source: 'ai-revise',
        actor: '伪造用户',
        model: 'agnes-3.0-flash',
        instruction: '只改标题',
        baseVersion: 3,
      },
    })
    expect(res.statusCode).toBe(201)
    const body = JSON.parse(res.body)
    expect(body.data.event).toMatchObject({
      version: 1,
      action: 'publish',
      source: 'ai-revise',
      actorId: 'admin-1',
      actorName: '李春川',
      model: 'agnes-3.0-flash',
      instruction: '只改标题',
      baseVersion: 3,
    })
    expect(body.data.event.specHash).toHaveLength(64)
    expect(body.data.event.signature).toMatch(/^hmac-sha256:[a-f0-9]{64}$/)
    expect(body.data.event.specHash).toBe(
      createHash('sha256')
        .update('{"version":"1.0","id":"ai.e2e_gen_widget"}')
        .digest('hex'),
    )
  })

  it('连续追加版本递增，GET 按新到旧返回', async () => {
    for (const action of ['publish', 'rollback'] as const) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/gen-ui/spec-events',
        payload: {
          specId: 'ai.e2e_gen_widget',
          action,
          source: action === 'rollback' ? 'rollback' : 'manual',
        },
      })
      expect(res.statusCode).toBe(201)
    }
    const res = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.data.total).toBe(2)
    expect(body.data.list.map((item: { version: number }) => item.version)).toEqual([2, 1])
    expect(body.data.integrity).toMatchObject({
      status: 'ok',
      eventCount: 2,
      chainBrokenAt: null,
    })
    expect(body.data.integrity.latestEventHash).toHaveLength(64)
    expect(body.data.list[0].prevHash).toBe(body.data.list[1].eventHash)
  })

  it('事件被改动或生产被绕过修改时，GET 会报出链断/过期', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: { specId: 'ai.e2e_gen_widget', action: 'publish', source: 'manual' },
    })
    expect(create.statusCode).toBe(201)

    const row = store.get('admin_page_spec_events.ai.e2e_gen_widget')
    expect(row).toBeTruthy()
    const parsed = JSON.parse(row!.value) as Array<Record<string, unknown>>
    parsed[0]!.actorName = '被篡改'
    row!.value = JSON.stringify(parsed)

    const tampered = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(tampered.body).data.integrity).toMatchObject({
      status: 'chain_broken',
      chainBrokenAt: 1,
    })

    // 恢复事件，但改生产内容：链本身正常，只是审计落后于生产
    const clean = JSON.parse(create.body).data.event
    row!.value = JSON.stringify([clean])
    const production = store.get('admin_page_spec.ai.e2e_gen_widget')
    expect(production).toBeTruthy()
    production!.value = '{"version":"1.0","id":"ai.e2e_gen_widget","title":"changed"}'
    const stale = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(stale.body).data.integrity).toMatchObject({ status: 'stale' })
  })

  it('没有生产 key 时拒绝记录', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: {
        specId: 'gen.not_published',
        action: 'publish',
        source: 'manual',
      },
    })
    expect(res.statusCode).toBe(409)
  })

  it('非法 specId / action 返回 400', async () => {
    const badId = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: { specId: 'bad id/../x', action: 'publish', source: 'manual' },
    })
    expect(badId.statusCode).toBe(400)
    const badAction = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: { specId: 'ai.e2e_gen_widget', action: 'delete', source: 'manual' },
    })
    expect(badAction.statusCode).toBe(400)
  })

  it('签名被改但哈希链未断时，报签名失败', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: { specId: 'ai.e2e_gen_widget', action: 'publish', source: 'manual' },
    })
    expect(create.statusCode).toBe(201)
    const row = store.get('admin_page_spec_events.ai.e2e_gen_widget')!
    const parsed = JSON.parse(row.value) as Array<Record<string, unknown>>
    parsed[0]!.signature = `hmac-sha256:${'0'.repeat(64)}`
    row.value = JSON.stringify(parsed)

    const res = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(res.body).data.integrity).toMatchObject({
      status: 'signature_invalid',
      signatureIssueAt: 1,
    })
  })

  it('签名事件之后出现未签名事件时，报删签名降级', async () => {
    for (const action of ['publish', 'rollback'] as const) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/gen-ui/spec-events',
        payload: { specId: 'ai.e2e_gen_widget', action, source: 'manual' },
      })
      expect(res.statusCode).toBe(201)
    }
    const row = store.get('admin_page_spec_events.ai.e2e_gen_widget')!
    const parsed = JSON.parse(row.value) as Array<Record<string, unknown>>
    delete parsed[0]!.signature
    row.value = JSON.stringify(parsed)

    const res = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(res.body).data.integrity).toMatchObject({
      status: 'signature_missing',
      signatureIssueAt: 2,
    })
  })

  it('事件已签名但锚点缺失或对不上时，报锚点异常', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: { specId: 'ai.e2e_gen_widget', action: 'publish', source: 'manual' },
    })
    expect(create.statusCode).toBe(201)

    store.delete('admin_page_spec_audit_anchor.ai.e2e_gen_widget')
    const missing = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(missing.body).data.integrity.status).toBe('anchor_missing')

    store.set('admin_page_spec_audit_anchor.ai.e2e_gen_widget', {
      id: 'cfg-anchor',
      key: 'admin_page_spec_audit_anchor.ai.e2e_gen_widget',
      value: JSON.stringify({
        version: 1,
        eventHash: 'f'.repeat(64),
        signature: `hmac-sha256:${'0'.repeat(64)}`,
        at: '2026-11-27T00:00:00.000Z',
      }),
    })
    const mismatch = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(mismatch.body).data.integrity.status).toBe('anchor_mismatch')
  })

  it('导出接口返回所有页面的已存事件', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events',
      payload: { specId: 'ai.e2e_gen_widget', action: 'publish', source: 'manual' },
    })
    expect(create.statusCode).toBe(201)

    const res = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events/export',
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.data.totalEvents).toBe(1)
    expect(body.data.pages[0]).toMatchObject({
      specId: 'ai.e2e_gen_widget',
      total: 1,
    })
    expect(body.data.pages[0].events[0].signature).toMatch(/^hmac-sha256:/)
  })

  it('审计缺失时人工补记，补记后拒绝重复补记', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events/reconcile',
      payload: { specId: 'ai.e2e_gen_widget' },
    })
    expect(first.statusCode).toBe(201)
    expect(JSON.parse(first.body).data.event).toMatchObject({
      version: 1,
      action: 'reconcile',
      source: 'manual',
      actorId: 'admin-1',
    })
    expect(JSON.parse(first.body).data.event.signature).toMatch(/^hmac-sha256:/)

    const audit = await app.inject({
      method: 'GET',
      url: '/api/gen-ui/spec-events?specId=ai.e2e_gen_widget',
    })
    expect(JSON.parse(audit.body).data.integrity.status).toBe('ok')

    const again = await app.inject({
      method: 'POST',
      url: '/api/gen-ui/spec-events/reconcile',
      payload: { specId: 'ai.e2e_gen_widget' },
    })
    expect(again.statusCode).toBe(409)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
