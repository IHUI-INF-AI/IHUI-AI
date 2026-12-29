// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterAll, beforeAll, vi, beforeEach } from 'vitest'
import cookie from '@fastify/cookie'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'

// =============================================================================
// Mock config 避免 env 校验触发 process.exit(1)
// =============================================================================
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

// =============================================================================
// Mock @ihui/auth：跳过真实 JWT 签发/验证，返回固定 token 与 payload
// =============================================================================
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
  verifyAccessToken: vi.fn().mockResolvedValue({
    userId: '00000000-0000-4000-8000-000000000001',
    phone: '13800000001',
    familyId: '00000000-0000-4000-8000-000000000002',
    roleId: 0,
  }),
  verifyRefreshToken: vi.fn().mockResolvedValue({
    userId: '00000000-0000-4000-8000-000000000001',
    phone: '13800000001',
    familyId: '00000000-0000-4000-8000-000000000002',
    roleId: 0,
  }),
  createFamilyId: vi.fn().mockReturnValue('00000000-0000-4000-8000-000000000002'),
  ACCESS_TOKEN_TTL_SECONDS: 15 * 60,
  REFRESH_TOKEN_TTL_SECONDS: 30 * 24 * 60 * 60,
}))

// 2026-08-06 修复:auth.ts P2-14 安全加固新增 getUserStatus 查询,
// mock 返回 status=1(active),避免 401 '用户不存在'
vi.mock('../src/db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))

// =============================================================================
// Mock password-crypto：避免真实 hash/verify 执行
// =============================================================================
vi.mock('../src/utils/password-crypto.js', () => ({
  hashPassword: vi.fn().mockResolvedValue('$argon2id$mockedhashvalue'),
  verifyPassword: vi.fn().mockResolvedValue(true),
  upgradeHashIfNeeded: vi.fn().mockResolvedValue(null),
}))

// =============================================================================
// Mock account-lockout：避免 Redis / 进程内计数跨测试用例干扰
// =============================================================================
vi.mock('../src/services/account-lockout.js', () => ({
  // 2026-11-19 补:auth.ts/auth-extended.ts 用 loginRateLimit 生成路由级限流档,
  // 手抄 mock 缺这条导出会让整包数百用例在模块加载期就崩(vitest "No export defined")。
  loginRateLimit: (max: number, timeWindow: string) => ({ max, timeWindow }),
  getLockRemainingMs: vi.fn().mockResolvedValue(0),
  recordLoginFailure: vi.fn().mockResolvedValue(3),
  clearLoginFailures: vi.fn().mockResolvedValue(undefined),
  ACCOUNT_LOCKOUT_CONFIG: {
    maxFailures: 20,
    lockDurationSec: 900,
    failureWindowSec: 900,
  },
}))

// =============================================================================
// Mock db/queries.js（用户相关查询）
// =============================================================================
vi.mock('../src/db/queries.js', () => ({
  findUserByPhone: vi.fn(),
  findUserByAccount: vi.fn(),
  findUserById: vi.fn(),
  findUserByEmail: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  saveRefreshToken: vi.fn().mockResolvedValue(undefined),
  findRefreshToken: vi.fn(),
  revokeRefreshToken: vi.fn().mockResolvedValue(undefined),
}))

// =============================================================================
// Mock db/user-preferences-queries.js
// =============================================================================
// 登录腿现在要读 IP 白名单：本文件不测白名单，交空表 = 未启用 = 放行
vi.mock('../src/db/user-preferences-queries.js', () => ({
  USER_PREFERENCE_GROUPS: { security: 'security' },
  findUserPreferences: vi.fn(async () => ({ list: [], total: 0 })),
  upsertUserPreference: vi.fn(),
  deleteUserPreference: vi.fn(),
}))

// =============================================================================
// Mock db/billing-queries.js
// =============================================================================
vi.mock('../src/db/billing-queries.js', () => ({
  findPlans: vi.fn(),
  findPlanById: vi.fn(),
  createOrder: vi.fn(),
  findOrdersByUser: vi.fn(),
  findOrderById: vi.fn(),
  updateOrderStatus: vi.fn(),
  createPayment: vi.fn(),
  findAllOrdersForAdmin: vi.fn(),
}))

// =============================================================================
// Mock db/content-queries.js
// =============================================================================
vi.mock('../src/db/content-queries.js', () => ({
  findAnnouncements: vi.fn(),
  findAnnouncementsAdmin: vi.fn(),
  findAnnouncementById: vi.fn(),
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  deleteAnnouncement: vi.fn(),
  findHelpCategories: vi.fn(),
  findHelpCategoryById: vi.fn(),
  findHelpCategoryBySlug: vi.fn(),
  createHelpCategory: vi.fn(),
  updateHelpCategory: vi.fn(),
  deleteHelpCategory: vi.fn(),
  findHelpArticles: vi.fn(),
  findHelpArticleBySlug: vi.fn(),
  findHelpArticleById: vi.fn(),
  createHelpArticle: vi.fn(),
  updateHelpArticle: vi.fn(),
  deleteHelpArticle: vi.fn(),
  incrementHelpArticleView: vi.fn().mockResolvedValue(undefined),
  findDocs: vi.fn(),
  findDocBySlug: vi.fn(),
  findDocById: vi.fn(),
  createDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  incrementDocView: vi.fn().mockResolvedValue(undefined),
  markAnnouncementRead: vi.fn().mockResolvedValue(undefined),
  findReadAnnouncementIds: vi.fn().mockResolvedValue([]),
  countUnreadAnnouncements: vi.fn(),
}))

// =============================================================================
// Mock db/rbac-queries.js（auth register/login 解析用户权限）
// =============================================================================
vi.mock('../src/db/rbac-queries.js', () => ({
  getUserPermissions: vi.fn().mockResolvedValue([]),
  checkPermission: vi.fn().mockResolvedValue(false),
  checkAnyPermission: vi.fn().mockResolvedValue(false),
  findUserRoles: vi.fn().mockResolvedValue([]),
}))

// =============================================================================
// Mock db/promotion-queries.js（auth register 邀请码 + billing 优惠券）
// =============================================================================
vi.mock('../src/db/promotion-queries.js', () => ({
  createInvitationCode: vi.fn(),
  findInvitationCodesByUser: vi.fn(),
  findInvitationByCode: vi.fn(),
  markInvitationUsed: vi.fn(),
  findInviteesByUser: vi.fn(),
  findActivities: vi.fn(),
  findActivityBySlug: vi.fn(),
  findActivityById: vi.fn(),
  createActivity: vi.fn(),
  updateActivity: vi.fn(),
  deleteActivity: vi.fn(),
  joinActivity: vi.fn(),
  leaveActivity: vi.fn(),
  findActivityParticipants: vi.fn(),
  createCoupon: vi.fn(),
  findCoupons: vi.fn(),
  findCouponByCode: vi.fn(),
  verifyCoupon: vi.fn(),
  incrementCouponUsedCount: vi.fn(),
}))

// =============================================================================
// Mock services/points-service.js（auth register 邀请奖励）
// =============================================================================
vi.mock('../src/services/points-service.js', () => ({
  earnPoints: vi.fn().mockResolvedValue(undefined),
  spendPoints: vi.fn().mockResolvedValue(undefined),
}))

// =============================================================================
// Mock services/risk-engine-service.js(F-378 注册风控查同 IP 近期命中数)
// 数据源不可用时 register 会 fail-closed 503;本文件测成功路径,桩成 0 命中 + 放行。
// =============================================================================
vi.mock('../src/services/risk-engine-service.js', () => ({
  evaluateLoginRisk: vi.fn().mockReturnValue({ action: 'ALLOW', hits: [] }),
  evaluateRisk: vi.fn().mockReturnValue({ action: 'ALLOW', hits: [], totalScore: 0, score: 0 }),
  recentRiskHitsByIp: vi.fn().mockResolvedValue(0),
}))

// =============================================================================
// 导入被测路由与 mock 函数（vi.mock 在导入前生效）
// =============================================================================
import { authRoutes } from '../src/routes/auth'
import { billingRoutes } from '../src/routes/billing'
import { contentRoutes } from '../src/routes/content'
import { hashPassword, verifyPassword } from '../src/utils/password-crypto.js'
import { findUserByPhone, findUserByAccount, createUser } from '../src/db/queries'
import { findPlans, findPlanById } from '../src/db/billing-queries'
import {
  findAnnouncements,
  findAnnouncementById,
  findHelpArticles,
  findHelpArticleBySlug,
  findDocs,
  findDocBySlug,
} from '../src/db/content-queries'
import { __test__ as codeStoreTest, putCodeEntry } from '../src/utils/code-store'
import type { User, Announcement } from '@ihui/database'
import type { PlanRow } from '../src/db/billing-queries'

/** G-876:register 只认 register 场景发出的短信码;夹具按发送端同口径备一枚。 */
async function seedRegisterCode(phone: string, code = '123456'): Promise<void> {
  const now = Date.now()
  await putCodeEntry(phone, {
    code,
    expiresAt: now + 10 * 60 * 1000,
    sentAt: now,
    scene: 'register',
  } as never)
}

// =============================================================================
// 常量与测试数据
// =============================================================================
const SAMPLE_UUID = '00000000-0000-4000-8000-000000000001'

const mockUser: User = {
  id: SAMPLE_UUID,
  phone: '13800000001',
  phoneLookup: null,
  emailLookup: null,
  email: null,
  username: null,
  passwordHash: '$2a$10$mockedhashvalue',
  nickname: '用户0001',
  avatar: null,
  bio: null,
  familyId: '00000000-0000-4000-8000-000000000002',
  roleId: 0,
  deptId: null,
  status: 1,
  gender: 0,
  isVip: 0,
  identityType: 'normal',
  level: 0,
  isSystemAdmin: false,
  inviteCode: null,
  parentId: null,
  birthday: null,
  twoFactorSecret: null,
  twoFactorEnabled: false,
  twoFactorBackupCodes: [],
  twoFactorEnabledAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const mockPlan: PlanRow = {
  id: SAMPLE_UUID,
  name: 'Pro',
  description: '专业版方案',
  price: 99,
  interval: 'month',
  features: ['feature1', 'feature2'],
  isActive: true,
  sortOrder: 1,
  isRecurring: true,
  billingPeriod: 'month',
  trialDays: 0,
  wechatPlanId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const mockAnnouncement: Announcement = {
  id: SAMPLE_UUID,
  title: '系统公告',
  content: '欢迎使用 IHUI AI',
  type: 'info',
  isPinned: false,
  isPublished: true,
  publishedAt: new Date(),
  expiresAt: null,
  platforms: [],
  createdBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const mockArticle = {
  id: SAMPLE_UUID,
  category: 'account',
  title: '账户帮助',
  slug: 'account-help',
  content: '账户相关帮助内容',
  sortOrder: 0,
  viewCount: 5,
  isPublished: true,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const mockDoc = {
  id: SAMPLE_UUID,
  category: 'guide',
  title: '入门指南',
  slug: 'getting-started',
  content: '快速上手指南',
  authorId: null,
  status: 'published',
  sortOrder: 0,
  viewCount: 10,
  createdAt: new Date(),
  updatedAt: new Date(),
}

// =============================================================================
// 测试套件
// =============================================================================
describe('success paths', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    // 与 server.ts 保持一致的错误处理器：将验证错误格式化为 { code, message }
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
    // 风控引擎 mock：测试环境默认放行
    server.decorate('riskEngine', {
      evaluateRisk: () => ({ action: 'ALLOW' as const, hits: [], totalScore: 0, score: 0 }),
    } as unknown as FastifyInstance['riskEngine'])
    // 注册埋点由 business-metrics 插件在生产 app 上装饰;本测试只挂 authRoutes,
    // 用 no-op 保持与生产同形(注册路由会同步调它,缺装饰器即 TypeError 500)。
    server.decorate('recordFunnel', () => {})
    // auth 路由依赖 reply.setCookie（setAuthCookies），测试 app 须注册 @fastify/cookie
    await server.register(cookie)
    server.register(authRoutes, { prefix: '/api/auth' })
    server.register(billingRoutes, { prefix: '/api' })
    server.register(contentRoutes, { prefix: '/api' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    // G-876:register 在短信通道未配置时 503;本文件测的是注册成功/409 业务路径,
    // 用代理档(指向死端口,不会真发)点亮「已配置」判据。
    process.env.SMS_API_BASE_URL = 'http://127.0.0.1:1'
    // 重置 password-crypto 默认实现（可能被前一个测试覆盖）
    vi.mocked(hashPassword).mockResolvedValue('$argon2id$mockedhashvalue')
    vi.mocked(verifyPassword).mockResolvedValue(true)
  })

  // ===========================================================================
  // auth 成功路径
  // ===========================================================================
  describe('auth routes', () => {
    it('POST /api/auth/register 成功注册返回 200 与 token', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(undefined)
      vi.mocked(createUser).mockResolvedValue(mockUser)
      await seedRegisterCode('13800000001')

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/register',
        body: { phone: '13800000001', password: 'password123', code: '123456' },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('accessToken')
      expect(body.data).toHaveProperty('refreshToken')
      expect(body.data.user.phone).toBe('13800000001')
      expect(body.data.user.id).toBe(SAMPLE_UUID)
    })

    it('POST /api/auth/register 重复手机号返回 409', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(mockUser)
      await seedRegisterCode('13800000001')

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/register',
        body: { phone: '13800000001', password: 'password123', code: '123456' },
      })
      expect(res.statusCode).toBe(409)
      const body = res.json()
      expect(body.code).toBe(409)
      expect(body.message).toContain('已注册')
    })

    it('POST /api/auth/register 缺少字段返回 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/register',
        body: { phone: '13800000001' },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    it('POST /api/auth/register 密码太短返回 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/register',
        body: { phone: '13800000001', password: '123' },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
      expect(body.message).toContain('密码')
    })

    it('POST /api/auth/login 成功登录返回 200 与 token', async () => {
      vi.mocked(findUserByAccount).mockResolvedValue(mockUser)
      vi.mocked(verifyPassword).mockResolvedValue(true)

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        body: { account: '13800000001', password: 'password123' },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('accessToken')
      expect(body.data).toHaveProperty('refreshToken')
      expect(body.data.user.phone).toBe('13800000001')
    })

    it('POST /api/auth/login 密码错误返回 401', async () => {
      vi.mocked(findUserByAccount).mockResolvedValue(mockUser)
      vi.mocked(verifyPassword).mockResolvedValue(false)

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        body: { account: '13800000001', password: 'wrongpassword' },
      })
      expect(res.statusCode).toBe(401)
      const body = res.json()
      expect(body.code).toBe(401)
      expect(body.message).toContain('密码错误')
    })

    it('POST /api/auth/login 用户不存在返回 401', async () => {
      vi.mocked(findUserByAccount).mockResolvedValue(undefined)

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        body: { account: '13900000000', password: 'password123' },
      })
      expect(res.statusCode).toBe(401)
      const body = res.json()
      expect(body.code).toBe(401)
    })

    it('POST /api/auth/login 缺少字段返回 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        body: { account: '13800000001' },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    // =====================================================================
    // 小程序别名路由(/login/password, /login/sms, /login/wechat)
    // =====================================================================
    it('POST /api/auth/login/password 成功登录返回 200 与 token', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(mockUser)
      vi.mocked(verifyPassword).mockResolvedValue(true)

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/password',
        body: { phone: '13800000001', password: 'password123' },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('accessToken')
      expect(body.data).toHaveProperty('refreshToken')
      expect(body.data.user.phone).toBe('13800000001')
    })

    it('POST /api/auth/login/password 密码错误返回 401', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(mockUser)
      vi.mocked(verifyPassword).mockResolvedValue(false)

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/password',
        body: { phone: '13800000001', password: 'wrongpassword' },
      })
      expect(res.statusCode).toBe(401)
      const body = res.json()
      expect(body.code).toBe(401)
      expect(body.message).toContain('密码错误')
    })

    it('POST /api/auth/login/password 用户不存在返回 401', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(undefined)

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/password',
        body: { phone: '13900000000', password: 'password123' },
      })
      expect(res.statusCode).toBe(401)
      const body = res.json()
      expect(body.code).toBe(401)
    })

    it('POST /api/auth/login/password 缺少字段返回 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/password',
        body: { phone: '13800000001' },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    it('POST /api/auth/login/sms 验证码正确成功登录', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(mockUser)
      // 手动注入验证码到 codeStore
      await putCodeEntry('13800000001', {
        code: '123456',
        expiresAt: Date.now() + 5 * 60 * 1000,
        sentAt: Date.now(),
      })

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/sms',
        body: { phone: '13800000001', code: '123456' },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('accessToken')
      expect(body.data.user.phone).toBe('13800000001')
      // 验证码应被消费(一次性)
      expect(await codeStoreTest.exists('13800000001')).toBe(false)
    })

    it('POST /api/auth/login/sms 验证码错误返回 401', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(mockUser)
      await putCodeEntry('13800000001', {
        code: '123456',
        expiresAt: Date.now() + 5 * 60 * 1000,
        sentAt: Date.now(),
      })

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/sms',
        body: { phone: '13800000001', code: '000000' },
      })
      expect(res.statusCode).toBe(401)
      const body = res.json()
      expect(body.code).toBe(401)
      expect(body.message).toContain('验证码错误')
    })

    // CWE-204 防用户枚举攻击:用户不存在时统一返回"验证码错误或已过期",
    // 攻击者无法通过响应区分"用户不存在"和"验证码错误"(2026-07-24 安全加固)
    it('POST /api/auth/login/sms 用户不存在返回 401', async () => {
      vi.mocked(findUserByPhone).mockResolvedValue(undefined)
      await putCodeEntry('13900000000', {
        code: '123456',
        expiresAt: Date.now() + 5 * 60 * 1000,
        sentAt: Date.now(),
      })

      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/sms',
        body: { phone: '13900000000', code: '123456' },
      })
      expect(res.statusCode).toBe(401)
      const body = res.json()
      expect(body.code).toBe(401)
      expect(body.message).toContain('验证码错误或已过期')
    })

    it('POST /api/auth/login/sms 缺少字段返回 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/sms',
        body: { phone: '13800000001' },
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    it('POST /api/auth/login/wechat 返回 501(未配置)', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/wechat',
        body: { code: 'wechat-auth-code' },
      })
      expect(res.statusCode).toBe(501)
      const body = res.json()
      expect(body.code).toBe(501)
      expect(body.message).toContain('微信移动应用登录未配置')
    })

    it('POST /api/auth/login/wechat 缺少 code 返回 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/auth/login/wechat',
        body: {},
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })
  })

  // ===========================================================================
  // billing 成功路径
  // ===========================================================================
  describe('billing routes', () => {
    it('GET /api/plans 成功获取方案列表返回 200', async () => {
      vi.mocked(findPlans).mockResolvedValue([mockPlan])

      const res = await server.inject({ method: 'GET', url: '/api/plans' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.plans).toHaveLength(1)
      expect(body.data.plans[0].name).toBe('Pro')
    })

    it('GET /api/plans/:id 成功获取方案详情返回 200', async () => {
      vi.mocked(findPlanById).mockResolvedValue(mockPlan)

      const res = await server.inject({
        method: 'GET',
        url: `/api/plans/${SAMPLE_UUID}`,
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.plan.id).toBe(SAMPLE_UUID)
      expect(body.data.plan.name).toBe('Pro')
    })

    it('GET /api/plans/:id 方案不存在返回 404', async () => {
      vi.mocked(findPlanById).mockResolvedValue(undefined)

      const res = await server.inject({
        method: 'GET',
        url: `/api/plans/${SAMPLE_UUID}`,
      })
      expect(res.statusCode).toBe(404)
      const body = res.json()
      expect(body.code).toBe(404)
      expect(body.message).toContain('不存在')
    })

    it('GET /api/plans/:id 非法 UUID 返回 400', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/plans/not-a-uuid',
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })
  })

  // ===========================================================================
  // content 成功路径
  // ===========================================================================
  describe('content routes', () => {
    it('GET /api/announcements 成功获取公告列表返回 200', async () => {
      vi.mocked(findAnnouncements).mockResolvedValue([mockAnnouncement])

      const res = await server.inject({ method: 'GET', url: '/api/announcements' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.list).toHaveLength(1)
      expect(body.data.list[0].title).toBe('系统公告')
    })

    it('GET /api/announcements/:id 公告不存在返回 404', async () => {
      vi.mocked(findAnnouncementById).mockResolvedValue(undefined)

      const res = await server.inject({
        method: 'GET',
        url: `/api/announcements/${SAMPLE_UUID}`,
      })
      expect(res.statusCode).toBe(404)
      const body = res.json()
      expect(body.code).toBe(404)
      expect(body.message).toContain('不存在')
    })

    it('GET /api/announcements/:id 非法 UUID 返回 400', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/announcements/not-a-uuid',
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    it('GET /api/help/articles 成功获取文章列表返回 200', async () => {
      vi.mocked(findHelpArticles).mockResolvedValue([mockArticle])

      const res = await server.inject({ method: 'GET', url: '/api/help/articles' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.list).toHaveLength(1)
      expect(body.data.list[0].title).toBe('账户帮助')
    })

    it('GET /api/help/articles 非法 category 返回 400', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/help/articles?category=invalid',
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    it('GET /api/help/articles/:slug 文章不存在返回 404', async () => {
      vi.mocked(findHelpArticleBySlug).mockResolvedValue(undefined)

      const res = await server.inject({
        method: 'GET',
        url: '/api/help/articles/nonexistent-slug',
      })
      expect(res.statusCode).toBe(404)
      const body = res.json()
      expect(body.code).toBe(404)
      expect(body.message).toContain('不存在')
    })

    it('GET /api/docs 成功获取文档列表返回 200', async () => {
      vi.mocked(findDocs).mockResolvedValue([mockDoc])

      const res = await server.inject({ method: 'GET', url: '/api/docs' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.list).toHaveLength(1)
      expect(body.data.list[0].title).toBe('入门指南')
    })

    it('GET /api/docs/:slug 文档不存在返回 404', async () => {
      vi.mocked(findDocBySlug).mockResolvedValue(undefined)

      const res = await server.inject({
        method: 'GET',
        url: '/api/docs/nonexistent-slug',
      })
      expect(res.statusCode).toBe(404)
      const body = res.json()
      expect(body.code).toBe(404)
      expect(body.message).toContain('不存在')
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
