// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 表结构巡检路由：GET 读回、POST 手动触发，均要求管理员。
 * 采集与定时器在 service 内，这里只验证路由接线与 manual 触发参数。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const service = vi.hoisted(() => ({
  getDriftPatrolStatus: vi.fn(),
  runDriftPatrolOnce: vi.fn(),
  startDriftPatrol: vi.fn(() => ({ stop: vi.fn() })),
}))

vi.mock('../../services/gen-ui-drift-patrol.js', () => service)

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async (request: { userId?: string }) => {
    request.userId = 'admin-1'
  },
}))

import { genUiDriftRoutes } from '../gen-ui-drift.js'

let app: FastifyInstance

beforeAll(async () => {
  app = Fastify()
  await app.register(genUiDriftRoutes, { prefix: '/api/gen-ui' })
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('表结构巡检路由', () => {
  it('GET /drift/patrol 返回开关与最近结果', async () => {
    service.getDriftPatrolStatus.mockResolvedValue({
      enabled: true,
      intervalMs: 300_000,
      last: {
        version: 1,
        checkedAt: '2026-11-28T01:03:58.719Z',
        trigger: 'scheduler',
        databasePages: 7,
        applicable: 7,
        blockingCount: 1,
        items: [{ specId: 'gen.e2e_drift_demo', status: 'error', blocking: true }],
      },
    })

    const response = await app.inject({ method: 'GET', url: '/api/gen-ui/drift/patrol' })
    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body)
    expect(body.data).toMatchObject({
      enabled: true,
      intervalMs: 300_000,
      last: { trigger: 'scheduler', blockingCount: 1 },
    })
  })

  it('POST /drift/patrol/run 以 manual 触发并返回结果', async () => {
    service.runDriftPatrolOnce.mockResolvedValue({
      version: 1,
      checkedAt: '2026-11-28T01:05:09.000Z',
      trigger: 'manual',
      durationMs: 51,
      databasePages: 6,
      applicable: 6,
      blockingCount: 0,
      warningCount: 6,
      items: [],
      error: null,
    })

    const response = await app.inject({ method: 'POST', url: '/api/gen-ui/drift/patrol/run' })
    expect(response.statusCode).toBe(200)
    expect(service.runDriftPatrolOnce).toHaveBeenCalledWith('manual')
    const body = JSON.parse(response.body)
    expect(body.data).toMatchObject({
      trigger: 'manual',
      durationMs: 51,
      databasePages: 6,
      blockingCount: 0,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
