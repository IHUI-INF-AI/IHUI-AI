// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 财务域「平台共用、数据各自独立」闸门单测（2026-12-17）。
 *
 * 覆盖：
 *   · 归属过滤键 finOwnerId：管理员 null（全量）、普通用户本人 userId；
 *   · 路由归属分派：全局任务仅管理员、未登记路由默认拒绝、非法 id 直接 403（不打库）；
 *   · 源码契约：两个财务插件都挂 finGuard 且不再挂 finance 权限点，列表接口都传归属过滤。
 */
import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { FastifyRequest } from 'fastify'

vi.mock('../../plugins/auth.js', () => ({
  authenticate: vi.fn(async () => ({})),
  checkAuthOrInternalService: vi.fn(async () => true),
  requireActiveUser: vi.fn(async () => {}),
}))

vi.mock('../../plugins/internal-service-token.js', () => ({
  checkInternalServiceToken: vi.fn(async () => true),
  hasInternalServiceToken: () => false,
}))

vi.mock('../../plugins/require-permission.js', () => ({
  isSystemAdmin: (req: { jwtPayload?: { roleId?: number } }) => (req.jwtPayload?.roleId ?? 0) >= 1,
}))

vi.mock('../../db/index.js', () => ({ db: {} }))

import { enforceFinRouteOwnership, finOwnerId } from '../fin-ownership.js'

function fakeRequest(
  url: string,
  opts: {
    roleId?: number
    method?: string
    params?: Record<string, string>
    body?: Record<string, unknown>
    query?: Record<string, unknown>
  } = {},
): FastifyRequest {
  return {
    jwtPayload: { roleId: opts.roleId ?? 0, userId: 'u1' },
    userId: 'u1',
    method: opts.method ?? 'GET',
    url: `/api/fin-accounting${url}`,
    routeOptions: { url: `/api/fin-accounting${url}` },
    params: opts.params ?? {},
    body: opts.body ?? {},
    query: opts.query ?? {},
  } as unknown as FastifyRequest
}

async function codeOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p
    return undefined
  } catch (e) {
    return (e as { errorCode?: string }).errorCode
  }
}

describe('finOwnerId 归属过滤键', () => {
  it('管理员返回 null（全量）；普通登录用户返回本人 userId', () => {
    expect(finOwnerId(fakeRequest('/clients', { roleId: 1 }))).toBeNull()
    expect(finOwnerId(fakeRequest('/clients', { roleId: 0 }))).toBe('u1')
  })
})

describe('财务路由归属分派（非管理员）', () => {
  it('全局批处理/到期提醒只给管理员', async () => {
    expect(
      await codeOf(enforceFinRouteOwnership(fakeRequest('/filing-calendar/backfill', { method: 'POST' }))),
    ).toBe('FIN_SCOPE_ADMIN_ONLY')
    expect(
      await codeOf(enforceFinRouteOwnership(fakeRequest('/filing/deadlines/remind', { method: 'POST' }))),
    ).toBe('FIN_SCOPE_ADMIN_ONLY')
  })

  it('未登记路由默认拒绝；管理员不受限（原样放行）', async () => {
    expect(await codeOf(enforceFinRouteOwnership(fakeRequest('/some-future-route')))).toBe(
      'FIN_SCOPE_UNCOVERED',
    )
    expect(
      await codeOf(enforceFinRouteOwnership(fakeRequest('/some-future-route', { roleId: 1 }))),
    ).toBeUndefined()
  })

  it('列表/看板类接口放行到 handler（由服务层按归属过滤）', async () => {
    for (const url of ['/clients', '/ledgers', '/filing-tasks', '/filing/deadlines', '/filing/summary', '/filing/returns']) {
      expect(await codeOf(enforceFinRouteOwnership(fakeRequest(url)))).toBeUndefined()
    }
  })

  it('id 不是合法 UUID 时直接 403，不打库也不落到 500', async () => {
    expect(
      await codeOf(enforceFinRouteOwnership(fakeRequest('/clients/not-a-uuid', { params: { id: 'not-a-uuid' } }))),
    ).toBe('FIN_SCOPE_FORBIDDEN')
    expect(
      await codeOf(enforceFinRouteOwnership(fakeRequest('/ledgers/123', { params: { id: '123' } }))),
    ).toBe('FIN_SCOPE_FORBIDDEN')
    expect(
      await codeOf(
        enforceFinRouteOwnership(
          fakeRequest('/filing-tasks/bulk-derive', { method: 'POST', body: { taskIds: ['bad'] } }),
        ),
      ),
    ).toBe('FIN_SCOPE_FORBIDDEN')
  })
})

describe('源码契约：财务插件统一挂闸门、不再挂权限点、列表都传归属过滤', () => {
  const read = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8')

  it('两个财务路由插件都挂 finGuard，且不再出现 requirePermission(', () => {
    for (const rel of ['../fin-accounting.ts', '../fin-tax-routes.ts']) {
      const src = read(rel)
      expect(src).toContain("server.addHook('preHandler', finGuard)")
      expect(src).not.toContain('requirePermission(')
    }
  })

  it('列表/看板接口把 finOwnerId(request) 传进服务层过滤', () => {
    const acc = read('../fin-accounting.ts')
    const tax = read('../fin-tax-routes.ts')
    expect(acc).toContain('ownerUserId: finOwnerId(request)')
    expect(acc).toContain('listLedgers(q.clientId, finOwnerId(request))')
    // 申报任务列表 / 到期看板 / 汇总 / 申报表列表 / 申报表汇总
    expect((tax.match(/ownerUserId: finOwnerId\(request\)/g) ?? []).length).toBeGreaterThanOrEqual(5)
  })

  it('服务层列表查询都支持 ownerUserId 归属过滤', () => {
    const ledger = read('../../services/fin-accounting/ledger-service.ts')
    const tax = read('../../services/fin-accounting/tax-service.ts')
    const ret = read('../../services/fin-accounting/filing-return-service.ts')
    expect(ledger).toContain('eq(finClient.createdBy, params.ownerUserId)')
    expect(ledger).toContain('listLedgers(clientId?: string, ownerUserId?: string | null)')
    expect(tax).toContain('eq(finClient.createdBy, params.ownerUserId)')
    expect(ret).toContain('eq(finClient.createdBy, params.ownerUserId)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
