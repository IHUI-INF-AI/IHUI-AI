// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterAll, beforeAll, beforeEach, vi } from 'vitest'
import Fastify from 'fastify'

// Mock config 避免 env 校验触发 process.exit(1)
vi.mock('jose', () => ({ decodeJwt: () => ({}) }))
vi.mock('../src/config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    PORT: 8802,
    HOST: '0.0.0.0',
    LOG_LEVEL: 'silent',
    CORS_ORIGIN: 'http://localhost:8801',
    DATABASE_URL: 'postgres://localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!!',
    JWT_EXPIRES_IN: '7d',
    AI_SERVICE_URL: 'http://localhost:8803',
    CREDENTIALS_ENCRYPTION_KEY: 'a'.repeat(32),
  },
}))

// auth 链路(2026-10-30 起)在模块层自建 IORedis 客户端(吊销名单 + 按用户限流),
// 而这里把 REDIS_URL 指向没人监听的 6379 ⇒ 每条认证 inject 付两次重连退避(~10.2s),
// 137 条用例根本跑不完(实测 10 分钟只走完 28 条,红是超时不是断言)。
// 用仓内既有内存替身(先例 tests/auth-access-token-revocation.test.ts)。
const redisState = vi.hoisted(() => ({
  store: new Map<string, { value: string; expiresAt: number }>(),
  calls: [] as Array<{ cmd: string; args: unknown[] }>,
  failures: new Set<string>(),
}))
vi.mock('ioredis', async () => {
  const { makeFakeRedisClass } = await import('./helpers/fake-redis.js')
  return { default: makeFakeRedisClass(redisState) }
})

// Mock @ihui/auth：默认返回 admin（roleId=1），具体测试可覆盖
// 同时暴露 db 写操作的 returning/where mock，便于 404 场景用 mockResolvedValueOnce 覆盖
const {
  mockVerifyAccessToken,
  mockInsertReturning,
  mockUpdateReturning,
  mockDeleteReturning,
  mockSelectResult,
  rearmDbMockDefaults,
} = vi.hoisted(() => {
  // G-739②(2026-10-08)文件级 mock 复位:这些 mock 的 `mockResolvedValueOnce` 队列是
  // **全文件共享的 FIFO**,被 preHandler/形状闸提前 return 的用例不消费自己排进去的值,
  // 于是它漏进后面看起来无关的一条(实例见下方「DELETE 404 覆盖」段的注释)。
  // 默认实现只在这里写一次,复位时从**同一份登记表**取 —— 不得在 beforeEach 里另抄第二份
  // 默认值(两处算同一件事必然漂开,而漂开的表现是"复位把夹具改回了另一个形态")。
  type Armed = { mockResolvedValue(value: unknown): unknown; mockReset(): unknown }
  const rearmers: Array<() => void> = []
  function armed<F extends Armed>(fn: F, value: unknown): F {
    fn.mockResolvedValue(value)
    rearmers.push(() => {
      fn.mockReset()
      fn.mockResolvedValue(value)
    })
    return fn
  }
  const mockVerifyAccessToken = vi.fn()
  const mockInsertReturning = armed(vi.fn(), [{ id: 'mock-id' }])
  const mockUpdateReturning = armed(vi.fn(), [{ id: 'mock-id' }])
  // 2026-09-26:删除端点改为 `.returning({id})` 取库确认集合(`deleted` 由命中行数算真值)。
  // 旧夹具只给 `where: mockDeleteWhere`(await 得 undefined、链上没有 returning)⇒ 新写法
  // 一律 500,那是**夹具保真度不足**而不是代码写坏。这里让 `where()` 的返回值同时可 await
  // 且带 `.returning`,两种调用形态(`await …where(…)` 与 `…where(…).returning(…)`)都走得通。
  const mockDeleteReturning = armed(vi.fn(), [{ id: 'mock-id' }])
  const mockSelectResult = armed(vi.fn(), [])
  return {
    mockVerifyAccessToken,
    mockInsertReturning,
    mockUpdateReturning,
    mockDeleteReturning,
    mockSelectResult,
    rearmDbMockDefaults: () => rearmers.forEach((rearm) => rearm()),
  }
})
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
  signAccessToken: vi.fn().mockResolvedValue('mock-access-token'),
  signRefreshToken: vi.fn().mockResolvedValue('mock-refresh-token'),
  verifyAccessToken: mockVerifyAccessToken,
  createFamilyId: vi.fn().mockReturnValue('00000000-0000-4000-8000-000000000002'),
}))

// 2026-08-06 修复:auth.ts P2-14 安全加固新增 getUserStatus 查询,
// mock 返回 status=1(active),避免 401 '用户不存在'
vi.mock('../src/db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))

// Mock db：Proxy-based chainable mock — 任意 db.select().from().where()... 链最终 await 走 mockSelectResult
function createChainableMock() {
  const thenFn = (resolve: (v: unknown) => void) => mockSelectResult().then(resolve)
  const make = (): Record<string, unknown> => {
    const proxy = new Proxy({} as Record<string, unknown>, {
      get(_target, prop: string) {
        if (prop === 'then') return thenFn
        return vi.fn().mockReturnValue(make())
      },
    })
    return proxy
  }
  return make()
}
vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    select: vi.fn(() => createChainableMock()),
    insert: vi.fn(() => ({ values: vi.fn(() => ({ returning: mockInsertReturning })) })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({ where: vi.fn(() => ({ returning: mockUpdateReturning })) })),
    })),
    delete: vi.fn(() => ({
      where: vi.fn(() => {
        // 同一次 where() 的产物既支持 await(旧写法)也支持 .returning(新写法),
        // 且共用同一个 mock ⇒ 用例里 mockResolvedValueOnce([]) 依旧能表达"库里没这一行"。
        const settled = mockDeleteReturning()
        return {
          then: (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
            settled.then(resolve, reject),
          returning: () => settled,
        }
      }),
    })),
    execute: vi.fn().mockResolvedValue([]),
  },
  dbRead: {},
  dbClient: {},
}))

import { adminMissingRoutes } from '../src/routes/admin-missing-routes.js'
import { adminContentOpsRoutes } from '../src/routes/admin-content-routes.js'
import { adminAuthEduRoutes } from '../src/routes/admin-auth-edu-routes.js'
import { adminMonitoringRoutes } from '../src/routes/admin-monitoring-routes.js'
import { adminShopRoutes } from '../src/routes/admin-shop-routes.js'

const ADMIN_TOKEN = 'Bearer admin-token'
const USER_TOKEN = 'Bearer user-token'

function mockAdmin() {
  mockVerifyAccessToken.mockResolvedValue({
    userId: '00000000-0000-4000-8000-000000000001',
    phone: '13800000001',
    familyId: '00000000-0000-4000-8000-000000000002',
    roleId: 1,
  })
}

function mockRegularUser() {
  mockVerifyAccessToken.mockResolvedValue({
    userId: '00000000-0000-4000-8000-000000000002',
    phone: '13800000002',
    familyId: '00000000-0000-4000-8000-000000000003',
    roleId: 0,
  })
}

describe('admin-missing-routes', () => {
  const server = Fastify({ logger: false, pluginTimeout: 60000 })

  // G-739②(2026-10-08):每条用例开始前,把 db 夹具复位回**声明处那一份**默认值。
  // 复位的是 Once 队列与调用历史,不改任何路由代码 —— 上一条用例排进去却因提前 return
  // 而没消费的 Once 值,从此不会漏到下一条用例头上冒充"库里真有这一行"。
  beforeEach(() => {
    rearmDbMockDefaults()
  })

  // 5 枚 admin 路由的注册+ready 在静机 <1.5s,但全量套件 700+ 文件并发抢 CPU 时
  // 可被顶过全局 15s hookTimeout(2026-10-22 全量回归 run3 即因此红一次)。
  // 只给这一条 hook 放宽预算,不动 vitest.config.ts 全局值;判据与断言一字未动。
  beforeAll(async () => {
    await server.register(adminMissingRoutes, { prefix: '/api/admin' })
    await server.register(adminContentOpsRoutes, { prefix: '/api/admin' })
    await server.register(adminAuthEduRoutes, { prefix: '/api/admin' })
    await server.register(adminMonitoringRoutes, { prefix: '/api/admin' })
    await server.register(adminShopRoutes, { prefix: '/api/admin' })
    await server.ready()
  }, 60_000)

  afterAll(async () => {
    await server.close()
  })

  // ===========================================================================
  // 1. 认证门控：未登录 → 401
  // ===========================================================================
  describe('认证门控', () => {
    it('GET /api/admin/about-us 未登录返回 401', async () => {
      const res = await server.inject({ method: 'GET', url: '/api/admin/about-us' })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/admin/advertise 未登录返回 401', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/advertise',
        body: { title: 'test' },
      })
      expect(res.statusCode).toBe(401)
    })

    it('PUT /api/admin/auth-role/:id 未登录返回 401', async () => {
      const res = await server.inject({
        method: 'PUT',
        url: '/api/admin/auth-role/123',
        body: { name: 'test' },
      })
      expect(res.statusCode).toBe(401)
    })

    it('DELETE /api/admin/courses/:id 未登录返回 401', async () => {
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/courses/123',
      })
      expect(res.statusCode).toBe(401)
    })
  })

  // ===========================================================================
  // 2. 授权门控：普通用户（roleId=0）→ 403
  // ===========================================================================
  describe('授权门控', () => {
    it('GET /api/admin/about-us 普通用户返回 403', async () => {
      mockRegularUser()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/about-us',
        headers: { authorization: USER_TOKEN },
      })
      expect(res.statusCode).toBe(403)
      const body = res.json()
      expect(body.code).toBe(403)
      expect(body.message).toContain('管理员')
    })

    it('POST /api/admin/advertise 普通用户返回 403', async () => {
      mockRegularUser()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/advertise',
        body: { title: 'test' },
        headers: { authorization: USER_TOKEN },
      })
      expect(res.statusCode).toBe(403)
    })

    it('DELETE /api/admin/shop/products/:id 普通用户返回 403', async () => {
      mockRegularUser()
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/shop/products/123',
        headers: { authorization: USER_TOKEN },
      })
      expect(res.statusCode).toBe(403)
    })
  })

  // ===========================================================================
  // 3. 空桩路由：admin 登录后返回空列表
  // ===========================================================================
  describe('空桩路由（admin）', () => {
    it('GET /api/admin/about-us 返回空列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/about-us',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.message).toBe('success')
      expect(body.data).toEqual({ list: [], total: 0, page: 1, pageSize: 20 })
    })

    it('GET /api/admin/auth-role 返回空列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/auth-role',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.data.list).toEqual([])
      expect(body.data.total).toBe(0)
    })

    it('GET /api/admin/system/login-logs 支持分页参数', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/system/login-logs?page=2&pageSize=10',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.data.page).toBe(2)
      expect(body.data.pageSize).toBe(10)
    })

    it('GET /api/admin/shop/withdrawals 返回空列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/shop/withdrawals',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.data.list).toEqual([])
      expect(body.data.total).toBe(0)
    })

    it('POST /api/admin/courses 创建返回 201', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/courses',
        body: { title: 'test course' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(201)
      const body = res.json()
      expect(body.data).toBeTruthy()
    })

    it('PUT /api/admin/edu/classes/:id 更新返回成功', async () => {
      mockAdmin()
      const classRow = {
        id: '00000000-0000-4000-8000-000000000123',
        termId: '00000000-0000-4000-8000-000000000321',
        name: 'updated',
        grade: null,
        businessLine: 'other',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        termName: '2026 春季学期',
        termStart: '2026-02-01',
        termEnd: '2026-06-30',
      }
      // 班级更新会先查记录是否存在,更新后再按真实表联查学期与学员数
      mockSelectResult.mockResolvedValueOnce([classRow])
      mockSelectResult.mockResolvedValueOnce([classRow])
      mockSelectResult.mockResolvedValueOnce([{ c: 0 }])
      const res = await server.inject({
        method: 'PUT',
        url: '/api/admin/edu/classes/00000000-0000-4000-8000-000000000123',
        body: { name: 'updated' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
    })

    it('DELETE /api/admin/monitor/alerts/:id 删除返回成功', async () => {
      mockAdmin()
      // monitor_alerts.id 为 uuid 主键(registerCrud 对非 UUID 直接 400),此处必须用真实 UUID 形态
      const alertId = '00000000-0000-4000-8000-000000000456'
      const res = await server.inject({
        method: 'DELETE',
        url: `/api/admin/monitor/alerts/${alertId}`,
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.data.deleted).toBe(true)
      expect(body.data.id).toBe(alertId)
    })

    it('DELETE /api/admin/auth-veri-codes/:id 删除返回成功', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-veri-codes/00000000-0000-4000-8000-000000000001',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
    })
  })

  // ===========================================================================
  // 4. 响应格式统一性验证
  // ===========================================================================
  describe('响应格式统一', () => {
    it('所有成功响应包含 code/message/data 三个字段', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/oss/files',
        headers: { authorization: ADMIN_TOKEN },
      })
      const body = res.json()
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
      expect(body).toHaveProperty('data')
      expect(body.code).toBe(0)
      expect(body.message).toBe('success')
    })

    it('错误响应包含 code/message 字段', async () => {
      mockRegularUser()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/oss/files',
        headers: { authorization: USER_TOKEN },
      })
      const body = res.json()
      expect(body).toHaveProperty('code')
      expect(body).toHaveProperty('message')
      expect(body.code).toBe(403)
    })
  })

  // ===========================================================================
  // 5. 有表路由（admin 认证 + mock db）
  // ===========================================================================
  describe('有表路由（admin + mock db）', () => {
    it('GET /api/admin/carousel 返回列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/carousel?page=1&pageSize=5',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('list')
      expect(body.data).toHaveProperty('total')
      expect(body.data).toHaveProperty('page')
      expect(body.data).toHaveProperty('pageSize')
    })

    it('GET /api/admin/ai-gc 返回列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/ai-gc',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.list).toEqual([])
    })

    it('GET /api/admin/comment-logs 返回列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/comment-logs',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
    })

    it('GET /api/admin/zhs-activity 返回列表', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'GET',
        url: '/api/admin/zhs-activity',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
    })

    it('DELETE /api/admin/carousel/:id 删除成功', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/carousel/00000000-0000-4000-8000-0000000000c1',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
    })

    it('POST /api/admin/carousel 创建成功', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/carousel',
        body: { position: 'home', imageUrl: 'https://example.com/img.png' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(201)
      const body = res.json()
      expect(body.code).toBe(0)
    })
  })

  // ===========================================================================
  // 6. 覆盖度：抽样验证各模块路由存在性
  // ===========================================================================
  describe('模块覆盖度抽样', () => {
    const moduleSamples: Array<{ method: 'GET'; url: string }> = [
      // 内容运营
      { method: 'GET', url: '/api/admin/about-us' },
      { method: 'GET', url: '/api/admin/advertise' },
      { method: 'GET', url: '/api/admin/contact' },
      { method: 'GET', url: '/api/admin/mobile-adapter' },
      { method: 'GET', url: '/api/admin/recommendation-config' },
      { method: 'GET', url: '/api/admin/news/information' },
      // 鉴权
      { method: 'GET', url: '/api/admin/auth-accounts' },
      { method: 'GET', url: '/api/admin/auth-find-info' },
      { method: 'GET', url: '/api/admin/auth-info' },
      { method: 'GET', url: '/api/admin/auth-sms-temp' },
      { method: 'GET', url: '/api/admin/auth-tokens' },
      { method: 'GET', url: '/api/admin/auth-user-margin' },
      { method: 'GET', url: '/api/admin/auth-user-vip' },
      { method: 'GET', url: '/api/admin/auth-veri-codes' },
      { method: 'GET', url: '/api/admin/auth-vip-level' },
      { method: 'GET', url: '/api/admin/member/blacklist' },
      { method: 'GET', url: '/api/admin/member/permissions' },
      { method: 'GET', url: '/api/admin/system/login-logs' },
      { method: 'GET', url: '/api/admin/system/operation-logs' },
      { method: 'GET', url: '/api/admin/user-roles' },
      { method: 'GET', url: '/api/admin/users/course-users' },
      // 教务
      { method: 'GET', url: '/api/admin/courses' },
      { method: 'GET', url: '/api/admin/edu/classes' },
      { method: 'GET', url: '/api/admin/edu/classes/schedules' },
      { method: 'GET', url: '/api/admin/finance/statistics' },
      { method: 'GET', url: '/api/admin/learn/materials' },
      { method: 'GET', url: '/api/admin/learn/plans' },
      { method: 'GET', url: '/api/admin/learn/reminds' },
      // 平台
      { method: 'GET', url: '/api/admin/api-groups' },
      { method: 'GET', url: '/api/admin/api-usage/day' },
      { method: 'GET', url: '/api/admin/api-usage/stats' },
      { method: 'GET', url: '/api/admin/api-usage/top' },
      { method: 'GET', url: '/api/admin/developer/agent' },
      { method: 'GET', url: '/api/admin/oauth/apps' },
      { method: 'GET', url: '/api/admin/oauth-audit/stats' },
      { method: 'GET', url: '/api/admin/oss/files' },
      // 监控
      { method: 'GET', url: '/api/admin/backend-health/events' },
      { method: 'GET', url: '/api/admin/db-opt/tables' },
      { method: 'GET', url: '/api/admin/event-bus/events' },
      { method: 'GET', url: '/api/admin/monitor/services' },
      { method: 'GET', url: '/api/admin/monitoring/services' },
      { method: 'GET', url: '/api/admin/performance-dashboard/stats' },
      { method: 'GET', url: '/api/admin/system/monitor/metrics' },
      // /api/admin/stats 已在 admin.ts 中实现，不在本文件测试范围
      // 商城
      { method: 'GET', url: '/api/admin/shop/funds/accounts' },
      { method: 'GET', url: '/api/admin/shop/products' },
      { method: 'GET', url: '/api/admin/shop/withdrawal-flow' },
      { method: 'GET', url: '/api/admin/shop/withdrawals' },
      // 相对路径
      { method: 'GET', url: '/api/admin/products' },
      { method: 'GET', url: '/api/admin/statistics' },
    ]

    moduleSamples.forEach(({ method, url }) => {
      it(`${method} ${url} admin 可访问返回 200`, async () => {
        mockAdmin()
        const res = await server.inject({
          method,
          url,
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        const body = res.json()
        expect(body.code).toBe(0)
      })
    })
  })

  // ===========================================================================
  // 7. 11 条升级路由的 POST/PUT/DELETE 覆盖
  //    每个写方法至少 1 成功 + 1 失败（POST/DELETE 失败=403 非 admin；PUT 失败=404 资源不存在）
  //
  //    夹具 id 形态不变式(2026-09-28 立,清这批红时定下):
  //      喂进 uuid 主键路由的 :id **必须**是合法 uuid(形如 00000000-0000-4000-8000-…)。
  //      理由不是洁癖:这些路由在进 SQL 之前有形状闸(utils/uuid.ts 的 isUuidString),
  //      非 uuid 会被**提前 400** 短路 —— 于是 (a) 断言 200/404 的用例恒红,
  //      (b) 更坏的是它让用例**根本没走到**被测的那段逻辑却照样可能绿:
  //          形状闸的 400 与 body 校验的 400 在响应上同形,本文件曾因此留过 4 枚假绿
  //          (见下方「参数校验」段那几条 400 用例),它们断言 body 非法,
  //          实际却是 id 闸门先落;body 校验被整体删掉它们也不会红。
  //          现状(G-739③):两条 PUT 用例除状态码外还钉死 `issues[0].code` + `path` 与
  //          "message 不得是 id 闸门那句",所以闸门替 body 校验落 400 时会红。
  //      (c) 提前 return 还会让该用例排队的 mockSelectResult/mockUpdateReturning 的
  //          Once 值**不被消费**而漏进后续用例 —— Once 队列是全文件共享的 FIFO,
  //          所以短路会污染后面看起来无关的红(复位该队列的 `beforeEach` 已就位,见上方 G-739②)。
  //          (实例:/auth-accounts DELETE 泄漏 [{id:'mock-id'}] → login-logs 的
  //           "不存在返回 404" 被读成 200;单独 -t 跑它是 404,即证明那枚红不属它自己)。
  //    例外(有意保留非 uuid 字面量,勿顺手"修"):
  //      ① 只断言 401/403 的门控用例 —— preHandler 在 handler 之前拒绝,:id 根本不参与;
  //      ② /system/login-logs/:id —— sys_logininfor.info_id 是 bigserial 整型主键,
  //         该路由**没有** uuid 闸,发整数才是正确形态(发 uuid 反而会 400/500)。
  // ===========================================================================
  describe('升级路由 POST/PUT/DELETE 覆盖', () => {
    // 1. /auth-accounts — DELETE
    describe('/auth-accounts', () => {
      it('should delete account successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-accounts/00000000-0000-4000-8000-000000000a01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-accounts/acc-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 2. /auth-info — PUT
    describe('/auth-info', () => {
      it('should update auth info successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-info/00000000-0000-4000-8000-000000000b01',
          body: { phone: '13900000001', authStatus: 'verified' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().code).toBe(0)
      })
      it('should return 404 when record not found', async () => {
        mockAdmin()
        mockUpdateReturning.mockResolvedValueOnce([])
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-info/00000000-0000-4000-8000-000000000bff',
          body: { phone: '13900000001' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(404)
        expect(res.json().code).toBe(404)
      })
    })

    // 3. /auth-role — POST + PUT + DELETE
    describe('/auth-role', () => {
      it('should create role successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/auth-role',
          body: { name: 'editor', displayName: '编辑', scope: 'self' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(201)
        expect(res.json().code).toBe(0)
      })
      it('should return 403 for non-admin user on POST', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/auth-role',
          body: { name: 'editor' },
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
      it('should update role successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-role/00000000-0000-4000-8000-000000000c01',
          body: { displayName: '编辑者' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().code).toBe(0)
      })
      it('should return 404 when role not found on PUT', async () => {
        mockAdmin()
        mockUpdateReturning.mockResolvedValueOnce([])
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-role/00000000-0000-4000-8000-000000000cff',
          body: { displayName: 'x' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(404)
      })
      it('should delete role successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-role/00000000-0000-4000-8000-000000000c01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user on DELETE', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-role/role-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 4. /auth-tokens — DELETE
    describe('/auth-tokens', () => {
      it('should delete token successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-tokens/00000000-0000-4000-8000-000000000d01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-tokens/sk-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 5. /auth-user-vip — DELETE
    describe('/auth-user-vip', () => {
      it('should delete user vip record successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-user-vip/00000000-0000-4000-8000-000000000e01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-user-vip/vip-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 6. /auth-vip-level — POST + PUT + DELETE
    describe('/auth-vip-level', () => {
      it('should create vip level successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/auth-vip-level',
          body: { levelName: '黄金', levelValue: 2, price: 30, durationDays: 30 },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(201)
        expect(res.json().code).toBe(0)
      })
      it('should return 403 for non-admin user on POST', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/auth-vip-level',
          body: { levelName: '黄金' },
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
      it('should update vip level successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-vip-level/00000000-0000-4000-8000-000000000f01',
          body: { price: 50, status: 1 },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().code).toBe(0)
      })
      it('should return 404 when vip level not found on PUT', async () => {
        mockAdmin()
        mockUpdateReturning.mockResolvedValueOnce([])
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-vip-level/00000000-0000-4000-8000-000000000fff',
          body: { price: 50 },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(404)
      })
      it('should delete vip level successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-vip-level/00000000-0000-4000-8000-000000000f01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user on DELETE', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-vip-level/lvl-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 7. /auth-sms-temp — POST + PUT + DELETE
    describe('/auth-sms-temp', () => {
      it('should create sms template successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/auth-sms-temp',
          body: { code: 'LOGIN_CODE', title: '登录验证码', content: '您的验证码是 {code}' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(201)
        expect(res.json().code).toBe(0)
      })
      it('should return 403 for non-admin user on POST', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/auth-sms-temp',
          body: { code: 'X' },
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
      it('should update sms template successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-sms-temp/00000000-0000-4000-8000-000000001a01',
          body: { content: '新内容 {code}', status: 0 },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().code).toBe(0)
      })
      it('should return 404 when sms template not found on PUT', async () => {
        mockAdmin()
        mockUpdateReturning.mockResolvedValueOnce([])
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/auth-sms-temp/00000000-0000-4000-8000-000000001aff',
          body: { status: 0 },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(404)
      })
      it('should delete sms template successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-sms-temp/00000000-0000-4000-8000-000000001a01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user on DELETE', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/auth-sms-temp/tpl-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 8. /user-roles — POST + DELETE
    describe('/user-roles', () => {
      it('should create user-role binding successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/user-roles',
          body: { userId: 'u-1', roleId: 'r-1' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(201)
        expect(res.json().code).toBe(0)
      })
      it('should return 403 for non-admin user on POST', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/user-roles',
          body: { userId: 'u-1', roleId: 'r-1' },
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
      it('should delete user-role binding successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/user-roles/00000000-0000-4000-8000-000000001b01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user on DELETE', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/user-roles/ur-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 9. /member/permissions — POST + PUT + DELETE
    describe('/member/permissions', () => {
      it('should create permission successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/member/permissions',
          body: {
            name: 'rbac:manage',
            displayName: 'RBAC 管理',
            resource: 'rbac',
            action: 'manage',
          },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(201)
        expect(res.json().code).toBe(0)
      })
      it('should return 403 for non-admin user on POST', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'POST',
          url: '/api/admin/member/permissions',
          body: { name: 'x', displayName: 'x', resource: 'x', action: 'x' },
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
      it('should update permission successfully (admin)', async () => {
        mockAdmin()
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/member/permissions/00000000-0000-4000-8000-000000001c01',
          body: { displayName: '权限管理' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().code).toBe(0)
      })
      it('should return 404 when permission not found on PUT', async () => {
        mockAdmin()
        mockUpdateReturning.mockResolvedValueOnce([])
        const res = await server.inject({
          method: 'PUT',
          url: '/api/admin/member/permissions/00000000-0000-4000-8000-000000001cff',
          body: { displayName: 'x' },
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(404)
      })
      it('should delete permission successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/member/permissions/00000000-0000-4000-8000-000000001c01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user on DELETE', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/member/permissions/perm-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 10. /system/operation-logs — DELETE
    describe('/system/operation-logs', () => {
      it('should delete operation log successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/system/operation-logs/00000000-0000-4000-8000-000000001d01',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/system/operation-logs/log-1',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })

    // 11. /system/login-logs — DELETE
    describe('/system/login-logs', () => {
      it('should delete login log successfully (admin)', async () => {
        mockAdmin()
        mockSelectResult.mockResolvedValueOnce([{ id: 'mock-id' }])
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/system/login-logs/123',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        expect(res.json().data.deleted).toBe(true)
      })
      it('should return 403 for non-admin user', async () => {
        mockRegularUser()
        const res = await server.inject({
          method: 'DELETE',
          url: '/api/admin/system/login-logs/123',
          headers: { authorization: USER_TOKEN },
        })
        expect(res.statusCode).toBe(403)
      })
    })
  })

  // ===========================================================================
  // 8. Zod body 校验失败测试（POST/PUT 缺少必填字段 → 400）
  // ===========================================================================
  describe('Zod body 校验失败', () => {
    it('POST /auth-role 缺少 name 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/auth-role',
        body: { displayName: '编辑' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
      expect(res.json().code).toBe(400)
    })

    it('POST /auth-role 缺少 displayName 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/auth-role',
        body: { name: 'editor' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    // G-739③(2026-10-08):只断状态码时,把 body 校验整段删掉这条也不会红——
    // uuid 形状闸与 body schema 的 400 在状态码上同形,必须同时钉死错误身份。
    // 实现侧 error() 信封只有 {code,message},无结构化 errorCode;字段路径内嵌在
    // zod 的 error.message(JSON 序列化的 issue 数组)里,按其真实结构逐字断言。
    it('PUT /auth-info body 非法字段返回 400(invalid_type/phone,body 校验产出)', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'PUT',
        url: '/api/admin/auth-info/00000000-0000-4000-8000-000000000b01',
        body: { phone: 12345 },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
      // 夹具 id 是合法 uuid,形状闸(auth-info.ts:78)结构上产不出这条 400
      expect(body.message).not.toBe('id 格式不正确')
      const issues = JSON.parse(body.message) as Array<{ code: string; path: string[] }>
      expect(issues).toHaveLength(1)
      expect(issues[0]!.code).toBe('invalid_type')
      expect(issues[0]!.path).toEqual(['phone'])
    })

    it('POST /auth-vip-level 缺少 levelName 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/auth-vip-level',
        body: { price: 30 },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    it('PUT /auth-vip-level levelName 空字符串返回 400(too_small/levelName,body 校验产出)', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'PUT',
        url: '/api/admin/auth-vip-level/00000000-0000-4000-8000-000000000f01',
        body: { levelName: '' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
      // 夹具 id 是合法 uuid,形状闸(auth-vip-level.ts:72)结构上产不出这条 400
      expect(body.message).not.toBe('id 格式不正确')
      const issues = JSON.parse(body.message) as Array<{ code: string; path: string[] }>
      expect(issues).toHaveLength(1)
      expect(issues[0]!.code).toBe('too_small')
      expect(issues[0]!.path).toEqual(['levelName'])
    })

    it('POST /auth-sms-temp 缺少 code 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/auth-sms-temp',
        body: { title: '验证码', content: '内容' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    it('POST /auth-sms-temp 缺少 content 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/auth-sms-temp',
        body: { code: 'LOGIN', title: '验证码' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    it('POST /user-roles 缺少 userId 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/user-roles',
        body: { roleId: 'r-1' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    it('POST /user-roles 缺少 roleId 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/user-roles',
        body: { userId: 'u-1' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    it('POST /member/permissions 缺少 name 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/member/permissions',
        body: { displayName: '权限', resource: 'rbac', action: 'manage' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    it('POST /member/permissions 缺少 resource 返回 400', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'POST',
        url: '/api/admin/member/permissions',
        body: { name: 'rbac:manage', displayName: '权限', action: 'manage' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
    })

    // G-739③ 收尾(2026-10-09):同段另两枚 PUT 400 此前仍只断状态码 —— 与上面两枚同理,
    // 夹具补正为合法 uuid 后 400 由 body 校验产出,但裸状态码分不出"参数错误"/形状闸/
    // 别的 400,删掉 body 校验这段仍可能被别的 400 蒙混;故同样按真实结构钉死错误身份。
    it('PUT /member/permissions name 空字符串返回 400(too_small/name,body 校验产出)', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'PUT',
        url: '/api/admin/member/permissions/00000000-0000-4000-8000-000000001c01',
        body: { name: '' },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
      // 夹具 id 是合法 uuid,形状闸(member-permissions.ts:65)结构上产不出这条 400
      expect(body.message).not.toBe('id 格式不正确')
      expect(body.message).not.toBe('参数错误')
      const issues = JSON.parse(body.message) as Array<{ code: string; path: string[] }>
      expect(issues).toHaveLength(1)
      expect(issues[0]!.code).toBe('too_small')
      expect(issues[0]!.path).toEqual(['name'])
    })

    it('PUT /auth-role name 类型错误返回 400(invalid_type/name,body 校验产出)', async () => {
      mockAdmin()
      const res = await server.inject({
        method: 'PUT',
        url: '/api/admin/auth-role/00000000-0000-4000-8000-000000000c01',
        body: { name: 12345 },
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
      // 夹具 id 是合法 uuid,形状闸(auth-role.ts:67)结构上产不出这条 400
      expect(body.message).not.toBe('id 格式不正确')
      expect(body.message).not.toBe('参数错误')
      const issues = JSON.parse(body.message) as Array<{ code: string; path: string[] }>
      expect(issues).toHaveLength(1)
      expect(issues[0]!.code).toBe('invalid_type')
      expect(issues[0]!.path).toEqual(['name'])
    })
  })

  // ===========================================================================
  // 9. DELETE 404 测试（资源不存在 → 404）
  // ===========================================================================
  describe('DELETE 404 覆盖', () => {
    it('DELETE /auth-accounts/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-accounts/00000000-0000-4000-8000-000000000afe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
      expect(res.json().code).toBe(404)
    })

    it('DELETE /auth-role/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-role/00000000-0000-4000-8000-000000000cfe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /auth-tokens/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-tokens/00000000-0000-4000-8000-000000000dfe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /auth-user-vip/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-user-vip/00000000-0000-4000-8000-000000000efe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /auth-vip-level/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-vip-level/00000000-0000-4000-8000-000000000ffe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /auth-sms-temp/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/auth-sms-temp/00000000-0000-4000-8000-000000001afe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /user-roles/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/user-roles/00000000-0000-4000-8000-000000001bfe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /member/permissions/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/member/permissions/00000000-0000-4000-8000-000000001cfe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    it('DELETE /system/operation-logs/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/system/operation-logs/00000000-0000-4000-8000-000000001dfe',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })

    // G-739② 的复位探针 —— **A/B 必须相邻,顺序本身就是判据**。
    // A 只往 Once 队列里排一条哨兵而不发任何请求(等价于任何被 preHandler/形状闸提前 return
    // 的用例:那条值永远不会被消费);B 直接问这把夹具"现在取到的是什么"。
    // 旧装置(无 beforeEach 复位)下 B 会拿到 A 的哨兵 ⇒ 红 —— 那正是本文件注释里那枚历史事故
    // (/auth-accounts 泄漏 → login-logs 的"不存在返回 404"被读成 200)的最小可复现形态;
    // 加了复位之后 B 只看得到声明处那一份默认值 `[]` ⇒ 绿。
    // 也就是说:这对用例只会因装置回退而翻红,不依赖任何路由实现细节,也不许被"顺手删掉"。
    it('A 只排入哨兵 Once 值、不发请求(该值因此不可能被本条消费)', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([{ id: 'leak-sentinel-must-not-survive' }])
      expect(mockSelectResult.mock.calls).toHaveLength(0)
    })

    it('B 下一条用例向夹具要到的必须是默认空结果,而不是上一条漏下来的哨兵', async () => {
      const row = await mockSelectResult()
      expect(row).toEqual([])
    })

    it('DELETE /system/login-logs/:id 不存在返回 404', async () => {
      mockAdmin()
      mockSelectResult.mockResolvedValueOnce([])
      const res = await server.inject({
        method: 'DELETE',
        url: '/api/admin/system/login-logs/999999',
        headers: { authorization: ADMIN_TOKEN },
      })
      expect(res.statusCode).toBe(404)
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
