// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyError } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

vi.mock('jose', () => ({ decodeJwt: () => ({}) }))
vi.mock('@ihui/auth', () => ({
  // 2026-11-11 fail-closed:getTokenBlacklist() 返回 null 即判已吊销 ⇒ 401。
  // 覆盖为内存假黑名单(has 恒 false),不回退生产 fail-closed 语义。
  createBlacklist: vi.fn(() => ({
    async has() {
      return false
    },
    async add() {},
    async revoke() {},
  })),
  verifyAccessToken: vi
    .fn()
    .mockResolvedValue({ userId: '00000000-0000-4000-8000-000000000fee', roleId: 1 }),
}))

// 2026-08-06 修复:auth.ts P2-14 安全加固新增 getUserStatus 查询,
// mock 返回 status=1(active),避免 401 '用户不存在'
vi.mock('../src/db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))

// 2026-12-12:rate/convert 改为实时快照优先,测试固定快照,避免单测打外网。
vi.mock('../src/services/fx-rate-service.js', () => ({
  getFxSnapshot: vi.fn().mockResolvedValue({
    base: 'CNY',
    cnyPer: { USD: 6.67, USDT: 6.66 },
    perCny: { USD: 0.149925, USDT: 0.15015 },
    usdPer: { USD: 1, CNY: 6.67, USDT: 1.001501, EUR: 0.92, JPY: 147.5 },
    sources: { usdCny: 'test', usdtCny: 'test' },
    effectiveAt: '2026-12-12T00:00:00.000Z',
    effectiveAtSource: 'upstream',
    fetchedAt: '2026-12-12T00:00:00.000Z',
    ageSeconds: 0,
    marketStatus: 'open',
    stale: false,
    staleReasons: [],
    sourceDivergencePercent: 0.17,
    refreshing: false,
    ttlSeconds: 300,
  }),
  getFxQuote: vi.fn().mockImplementation(async (base: string, quote: string) => ({
    base,
    quote,
    rate: base === 'EUR' ? 7.25 : 6.67,
    inverse: 0.149925,
    source: 'test',
    effectiveAt: '2026-12-12T00:00:00.000Z',
    asOf: '2026-12-12T00:00:00.000Z',
    ageSeconds: 0,
    marketStatus: 'open',
    stale: false,
    staleReasons: [],
    kind: 'reference',
  })),
  getFxRefreshError: vi.fn(() => null),
  listFxCurrencies: vi.fn(() => [
    {
      code: 'USD',
      nameZh: '美元',
      nameEn: 'US Dollar',
      symbol: '$',
      decimals: 2,
      stablecoin: false,
    },
  ]),
}))

vi.mock('../src/db/index.js', () => {
  function createChain(result: unknown[] = [{ id: 'mock-id' }]) {
    const chain: {
      then: (resolve: (value: unknown[]) => unknown) => Promise<unknown>
      [m: string]: unknown
    } = {
      then: (resolve) => Promise.resolve(result).then(resolve),
    }
    for (const m of [
      'from',
      'where',
      'orderBy',
      'limit',
      'offset',
      'values',
      'set',
      'returning',
      'leftJoin',
    ]) {
      chain[m] = () => chain
    }
    return chain
  }
  return {
    db: {
      execute: vi.fn().mockResolvedValue([{ id: 'mock-id', count: 0 }]),
      select: vi.fn(() => createChain()),
      insert: vi.fn(() => createChain()),
      update: vi.fn(() => createChain()),
      delete: vi.fn(() => createChain()),
    },
    dbRead: {
      select: vi.fn(() => createChain()),
    },
  }
})

import {
  exchangeRatePublicRoutes,
  adminExchangeRateRoutes,
} from '../src/routes/admin-exchange-rate'
import { verifyAccessToken } from '@ihui/auth'

const AUTH_HEADERS = { authorization: 'Bearer mock-access-token' }
const MOCK_ID = 1

describe('exchange-rate routes', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    server.setErrorHandler((error: FastifyError, _request, reply) => {
      const statusCode =
        error.statusCode && error.statusCode >= 400 && error.statusCode < 600
          ? error.statusCode
          : 500
      reply.status(statusCode).send({
        code: statusCode,
        message: statusCode >= 500 ? '服务器错误' : error.message,
      })
    })
    await server.register(exchangeRatePublicRoutes, { prefix: '/api' })
    await server.register(adminExchangeRateRoutes, { prefix: '/api/admin' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  describe('公共路由（无需认证）', () => {
    it('GET /api/exchange-rates/rate 返回 200', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/exchange-rates/rate?from=USD&to=CNY',
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().code).toBe(0)
      expect(res.json().data.rate).toBe(6.67)
      expect(res.json().data.kind).toBe('reference')
      expect(res.json().data.disclaimer).toBe('参考汇率，非交易报价')
    })

    it('GET /api/exchange-rates/convert 返回 200', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/exchange-rates/convert?from=USD&to=CNY&amount=100',
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().code).toBe(0)
      expect(res.json().data.converted).toBe(667)
      expect(res.json().data.source).toBe('test')
    })

    it('GET /api/exchange-rates/rate 返回生效时间与市场状态', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/exchange-rates/rate?from=EUR&to=CNY',
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().data.effectiveAt).toBe('2026-12-12T00:00:00.000Z')
      expect(res.json().data.marketStatus).toBe('open')
      expect(res.json().data.staleReasons).toEqual([])
    })

    it('GET /api/exchange-rates/currencies 返回中文币种元数据', async () => {
      const res = await server.inject({ method: 'GET', url: '/api/exchange-rates/currencies' })
      expect(res.statusCode).toBe(200)
      expect(res.json().data.list[0]).toMatchObject({ code: 'USD', nameZh: '美元' })
    })

    it('GET /api/exchange-rates/status 返回诊断字段', async () => {
      const res = await server.inject({ method: 'GET', url: '/api/exchange-rates/status' })
      expect(res.statusCode).toBe(200)
      expect(res.json().data.effectiveAt).toBe('2026-12-12T00:00:00.000Z')
      expect(res.json().data.refreshing).toBe(false)
      expect(res.json().data.lastRefreshError).toBeNull()
    })
  })

  describe('401 未授权', () => {
    it('GET /api/admin/exchange-rates 未登录返回 401', async () => {
      const res = await server.inject({ method: 'GET', url: '/api/admin/exchange-rates' })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/admin/exchange-rates 未登录返回 401', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/exchange-rates',
        body: { fromCurrency: 'USD', toCurrency: 'CNY', rate: 7.2 },
      })
      expect(res.statusCode).toBe(401)
    })

    it('PUT /api/admin/exchange-rates/:id 未登录返回 401', async () => {
      const res = await server.inject({
        method: 'PUT',
        url: `/api/admin/exchange-rates/${MOCK_ID}`,
        body: { rate: 7.3 },
      })
      expect(res.statusCode).toBe(401)
    })

    it('DELETE /api/admin/exchange-rates/:id 未登录返回 401', async () => {
      const res = await server.inject({
        method: 'DELETE',
        url: `/api/admin/exchange-rates/${MOCK_ID}`,
      })
      expect(res.statusCode).toBe(401)
    })
  })

  describe('403 普通用户', () => {
    beforeEach(() => {
      vi.mocked(verifyAccessToken).mockResolvedValue({
        userId: '00000000-0000-4000-8000-000000000fee',
        phone: '13800000000',
        familyId: '00000000-0000-4000-8000-0000000000fa',
        roleId: 0,
      })
    })

    it('GET /api/admin/exchange-rates 普通用户返回 403', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/exchange-rates',
        headers: AUTH_HEADERS,
      })
      expect(res.statusCode).toBe(403)
    })

    it('POST /api/admin/exchange-rates 普通用户返回 403', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/exchange-rates',
        headers: AUTH_HEADERS,
        body: { fromCurrency: 'USD', toCurrency: 'CNY', rate: 7.2 },
      })
      expect(res.statusCode).toBe(403)
    })

    it('PUT /api/admin/exchange-rates/:id 普通用户返回 403', async () => {
      const res = await server.inject({
        method: 'PUT',
        url: `/api/admin/exchange-rates/${MOCK_ID}`,
        headers: AUTH_HEADERS,
        body: { rate: 7.3 },
      })
      expect(res.statusCode).toBe(403)
    })

    it('DELETE /api/admin/exchange-rates/:id 普通用户返回 403', async () => {
      const res = await server.inject({
        method: 'DELETE',
        url: `/api/admin/exchange-rates/${MOCK_ID}`,
        headers: AUTH_HEADERS,
      })
      expect(res.statusCode).toBe(403)
    })
  })

  describe('带管理员认证', () => {
    beforeEach(() => {
      vi.mocked(verifyAccessToken).mockResolvedValue({
        userId: '00000000-0000-4000-8000-000000000fee',
        phone: '13800000000',
        familyId: '00000000-0000-4000-8000-0000000000fa',
        roleId: 1,
      })
    })

    it('GET /api/admin/exchange-rates 返回 200', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/exchange-rates',
        headers: AUTH_HEADERS,
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().code).toBe(0)
    })

    it('POST /api/admin/exchange-rates 返回 201', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/exchange-rates',
        headers: AUTH_HEADERS,
        body: { fromCurrency: 'USD', toCurrency: 'CNY', rate: 7.2 },
      })
      expect(res.statusCode).toBe(201)
      expect(res.json().code).toBe(0)
    })

    it('PUT /api/admin/exchange-rates/:id 返回 200', async () => {
      const res = await server.inject({
        method: 'PUT',
        url: `/api/admin/exchange-rates/${MOCK_ID}`,
        headers: AUTH_HEADERS,
        body: { rate: 7.3 },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().code).toBe(0)
    })

    it('DELETE /api/admin/exchange-rates/:id 返回 200', async () => {
      const res = await server.inject({
        method: 'DELETE',
        url: `/api/admin/exchange-rates/${MOCK_ID}`,
        headers: AUTH_HEADERS,
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().code).toBe(0)
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
