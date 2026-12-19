// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管服务端操作记录接口判据（2026-12-20）。
 *
 * 钉住：只查当前登录用户、固定资源类型 agent_definition、类别映射到动作白名单、
 * 响应只吐脱敏展示字段，以及审计链故障时明确报 503 而不是假装空记录。
 */
import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { masterRunsRoutes } from '../master-runs.js'

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  queryAuditLogs: vi.fn(),
}))

vi.mock('../../plugins/require-permission.js', () => ({ requireAuth: mocks.requireAuth }))
vi.mock('../../services/audit-log-service.js', () => ({ queryAuditLogs: mocks.queryAuditLogs }))

async function buildApp() {
  const app = Fastify()
  await app.register(masterRunsRoutes, { prefix: '/api/master' })
  return app
}

describe('GET /api/master/audit', () => {
  beforeEach(() => {
    mocks.requireAuth.mockReset()
    mocks.queryAuditLogs.mockReset()
    mocks.requireAuth.mockImplementation(async (request: { userId?: string }) => {
      request.userId = 'user-1'
    })
    mocks.queryAuditLogs.mockResolvedValue({
      list: [
        {
          id: 'log-1',
          action: 'agent.definition.updated',
          result: 'success',
          timestamp: '2026-12-20T02:00:00.000Z',
          metadata: {
            name: '周报助手',
            changeSummary: '调整了提示词',
            fromVersion: 2,
            toVersion: 3,
            requestId: 'secret-request-id',
            ip: '10.0.0.1',
            userAgent: 'secret-agent',
          },
        },
      ],
      total: 21,
      page: 1,
      pageSize: 20,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('只查当前用户与 agent_definition，并脱敏返回展示字段', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/master/audit?page=1&pageSize=20' })
    expect(res.statusCode).toBe(200)
    expect(mocks.queryAuditLogs).toHaveBeenCalledWith(
      { userId: 'user-1', resourceType: 'agent_definition', actions: undefined },
      1,
      20,
    )
    const body = JSON.parse(res.body)
    expect(body.data.total).toBe(21)
    expect(body.data.list[0]).toEqual({
      id: 'log-1',
      action: 'agent.definition.updated',
      result: 'success',
      timestamp: '2026-12-20T02:00:00.000Z',
      agentName: '周报助手',
      version: null,
      changeSummary: '调整了提示词',
      fromVersion: 2,
      toVersion: 3,
    })
    expect(res.body).not.toContain('secret-request-id')
    expect(res.body).not.toContain('10.0.0.1')
    await app.close()
  })

  it('类别筛选映射到固定动作白名单并传递翻页参数', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/master/audit?category=delete&page=2&pageSize=5',
    })
    expect(res.statusCode).toBe(200)
    expect(mocks.queryAuditLogs).toHaveBeenCalledWith(
      {
        userId: 'user-1',
        resourceType: 'agent_definition',
        actions: [
          'agent.definition.delete_requested',
          'agent.definition.delete_rejected',
          'agent.definition.deleted',
          'agent.definition.purge_requested',
          'agent.definition.purged',
        ],
      },
      2,
      5,
    )
    await app.close()
  })

  it('非法类别与超限页面大小在本地 400，不打审计查询', async () => {
    const app = await buildApp()
    const badCategory = await app.inject({
      method: 'GET',
      url: '/api/master/audit?category=everything',
    })
    const badSize = await app.inject({ method: 'GET', url: '/api/master/audit?pageSize=999' })
    expect(badCategory.statusCode).toBe(400)
    expect(badSize.statusCode).toBe(400)
    expect(mocks.queryAuditLogs).not.toHaveBeenCalled()
    await app.close()
  })

  it('审计链查询失败返回 503 与白话提示', async () => {
    mocks.queryAuditLogs.mockRejectedValueOnce(new Error('AUDIT_CHAIN_UNAVAILABLE'))
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/master/audit' })
    expect(res.statusCode).toBe(503)
    expect(JSON.parse(res.body).message).toContain('操作记录暂时读不到')
    await app.close()
  })
})
