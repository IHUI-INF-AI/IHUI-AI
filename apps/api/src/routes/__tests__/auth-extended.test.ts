// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import cookie from '@fastify/cookie'
import type { Redis } from 'ioredis'
import { createHash } from 'node:crypto'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5399/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.REDIS_URL ??= 'redis://127.0.0.1:6399/0'
})

const pkceMocks = vi.hoisted(() => ({
  findSessionByCode: vi.fn(),
  markSessionUsed: vi.fn(),
  createAuditLog: vi.fn(),
  findUserById: vi.fn(),
  saveRefreshToken: vi.fn(),
  signAccessToken: vi.fn(),
  signRefreshToken: vi.fn(),
}))

vi.mock('../../db/oauth-queries.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    findSessionByCode: pkceMocks.findSessionByCode,
    markSessionUsed: pkceMocks.markSessionUsed,
    createAuditLog: pkceMocks.createAuditLog,
  }
})

vi.mock('../../db/queries.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    findUserById: pkceMocks.findUserById,
    saveRefreshToken: pkceMocks.saveRefreshToken,
  }
})

vi.mock('@ihui/auth', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    signAccessToken: pkceMocks.signAccessToken,
    signRefreshToken: pkceMocks.signRefreshToken,
    // 2026-11-11:生产 authenticateInner 已改 fail-closed——getTokenBlacklist() 返回 null
    // 即判 token「已吊销」⇒ 401。测试环境 createBlacklist 内部 new IORedis 恒连不上 ⇒ null
    // ⇒ 合法 token 被 401。覆盖为内存假黑名单(has 恒 false)。不回退生产 fail-closed 语义。
    createBlacklist: vi.fn(() => ({
      async has() {
        return false
      },
      async add() {},
      async revoke() {},
    })),
  }
})

// 2026-08-06 修复:auth.ts P2-14 安全加固新增 getUserStatus 查询,
// mock 返回 status=1(active),避免 401 '用户不存在'
vi.mock('../../db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))

import { authExtendedRoutes } from '../auth-extended.js'
import {
  OAUTH_CONSENT_KEY_PREFIX,
  OAUTH_CONSENT_TTL_SECONDS,
} from '../../services/oauth-consent.js'

/**
 * 发起期同意记录的 Redis 内存替身:通用回调在查/建用户前会一次性消费
 * `oauth:consent:<state>`。本文件里的回调用例考的是"未配置 / 参数校验",
 * 不是同意闸本身,所以按真实流程预置记录而不是绕过闸门。
 */
class FakeRedis {
  private readonly store = new Map<string, { value: string; expiresAt: number | null }>()

  async set(key: string, value: string, _ex?: string, ttlSeconds?: number): Promise<'OK'> {
    this.store.set(key, {
      value,
      expiresAt: typeof ttlSeconds === 'number' ? Date.now() + ttlSeconds * 1000 : null,
    })
    return 'OK'
  }

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key)
    if (!entry) return null
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key)
      return null
    }
    return entry.value
  }

  async del(key: string): Promise<number> {
    return this.store.delete(key) ? 1 : 0
  }

  clear(): void {
    this.store.clear()
  }
}

const consentRedis = new FakeRedis()

/** 预置一条发起期同意记录(模拟客户端跳转厂商前调过 /auth/oauth/consent)。 */
async function seedConsent(platform: string, state = 'fake'): Promise<void> {
  await consentRedis.set(
    OAUTH_CONSENT_KEY_PREFIX + state,
    JSON.stringify({ platform, agreementAccepted: true, createdAt: new Date().toISOString() }),
    'EX',
    OAUTH_CONSENT_TTL_SECONDS,
  )
}

describe('Auth Extended API', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    // 通用回调的同意闸需要 Redis;测试用内存替身(与 auth.ts QR 用例同模式)
    app.decorate('redis', consentRedis as unknown as Redis)
    // 2026-08-15 修复:auth 路由依赖 @fastify/cookie 提供的 reply.setCookie
    await app.register(cookie)
    await app.register(authExtendedRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  describe('Route registration', () => {
    it('should register the route plugin without throwing', () => {
      expect(app).toBeDefined()
    })
  })

  describe('公开端点（不依赖 db 的配置查询）', () => {
    // /auth/google/config 路由未注册,替代路由为 /auth/oauth-status(第 514 行),
    // 返回 8 平台配置状态。data.google 字段(boolean)等价于原期望的 data.configured。
    it('GET /api/auth/oauth-status 返回 200 与 google 配置字段', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/auth/oauth-status' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('google')
      expect(typeof body.data.google).toBe('boolean')
    })

    // 2026-10-27 登录呈现地区。判据函数另有单测(src/services/__tests__/login-region.test.ts),
    // 这条锁的是**接线**:边缘国家头能否真从请求走到响应、缓存头有没有真被关掉。
    // 没有这条,把 resolveLoginRegion 从路由里摘掉仍然全绿。
    it('GET /api/auth/oauth-status 带 loginRegion 三档与 no-store', async () => {
      const cn = await app.inject({
        method: 'GET',
        url: '/api/auth/oauth-status',
        headers: { 'cf-ipcountry': 'CN' },
      })
      // 这条响应带着"随访客 IP 而变"的字段 ⇒ 任何一层缓存住,首个访客的地区就发给后面所有人
      expect(cn.headers['cache-control']).toBe('no-store')
      expect(cn.json().data.loginRegion).toBe('domestic')
      expect(cn.json().data.loginRegionSource).toBe('cf-ipcountry')

      const us = await app.inject({
        method: 'GET',
        url: '/api/auth/oauth-status',
        headers: { 'cf-ipcountry': 'US' },
      })
      expect(us.json().data.loginRegion).toBe('overseas')

      // CF 的 XX 是"未知"哨兵;本用例来源是 127.0.0.1 ⇒ 整链判不出,必须是**显式 null**
      // (缺键与"这版后端还没有这个字段"要能分开 —— §0.3 不许把没判读成判过)。
      const xx = await app.inject({
        method: 'GET',
        url: '/api/auth/oauth-status',
        headers: { 'cf-ipcountry': 'XX' },
      })
      const data = xx.json().data
      expect(data).toHaveProperty('loginRegion')
      expect(data.loginRegion).toBeNull()
      expect(data.loginRegionSource).toBe('undetermined')
    })

    it('GET /api/sms-proxy/config 返回 200 与 provider 字段（dev 模式）', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/sms-proxy/config' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('configured')
      expect(body.data).toHaveProperty('provider')
    })

    it('GET /api/oauth/sms-config 返回 200 与 provider 字段', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/oauth/sms-config' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data).toHaveProperty('provider')
    })

    it('GET /api/oauth/sms-login 返回 200 与页面配置', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/oauth/sms-login' })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.page).toBe('sms-login')
      expect(body.data).toHaveProperty('smsConfigured')
      expect(body.data).toHaveProperty('sendCodeEndpoint')
      expect(body.data).toHaveProperty('verifyEndpoint')
    })

    it('GET /api/oauth/token/test 无 Bearer token 返回 401', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/oauth/token/test' })
      expect(res.statusCode).toBe(401)
    })

    it('GET /api/oauth/token/test 无效 token 返回 401', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/oauth/token/test',
        headers: { authorization: 'Bearer invalid-token' },
      })
      expect(res.statusCode).toBe(401)
    })

    it('POST /api/auth/pat 无 body 返回 400 参数错误', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/auth/pat' })
      expect(res.statusCode).toBe(400)
    })

    it('POST /api/auth/pat/async 无 body 返回 400 参数错误', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/auth/pat/async' })
      expect(res.statusCode).toBe(400)
    })

    it('POST /api/auth/pat 空 token 返回 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/pat',
        payload: { token: '' },
      })
      expect(res.statusCode).toBe(400)
    })
  })

  describe('Endpoints (401 without auth)', () => {
    const protectedEndpoints: Array<{
      method: 'GET' | 'POST' | 'PUT' | 'DELETE'
      url: string
      payload?: Record<string, unknown>
    }> = [
      { method: 'GET', url: '/api/auth/info' },
      { method: 'PUT', url: '/api/auth/profile', payload: {} },
      { method: 'PUT', url: '/api/auth/profile/password', payload: {} },
      { method: 'DELETE', url: '/api/auth/cancel' },
      {
        method: 'POST',
        url: '/api/auth/wechat/mini/phone?code=mock',
        payload: {},
      },
      {
        method: 'POST',
        url: '/api/auth/wechat/mini/rebind?code=mock',
        payload: {},
      },
      {
        method: 'GET',
        url: '/api/auth/oauth/authorize?client_id=mock&redirect_uri=http://localhost&state=s&scope=openid',
      },
      { method: 'POST', url: '/api/auth/oauth/apps/create', payload: {} },
      { method: 'GET', url: '/api/auth/oauth/apps/list' },
      { method: 'DELETE', url: '/api/auth/oauth/apps/mock-client-id' },
      { method: 'GET', url: '/api/auth/oauth/my-authorized' },
      { method: 'DELETE', url: '/api/auth/oauth/my-authorized/mock-session-id' },
      { method: 'GET', url: '/api/auth/bindings' },
      { method: 'DELETE', url: '/api/auth/bindings/mock-id' },
      { method: 'POST', url: '/api/auth/bindings/remove', payload: { uuid: 'u', platform: 'p' } },
      {
        method: 'POST',
        url: '/api/auth/bindings/oauth/start',
        payload: { platform: 'github', client: 'mobile-rn', origin: 'https://www.aizhs.top' },
      },
      {
        method: 'POST',
        url: '/api/auth/bindings/oauth/complete',
        payload: { platform: 'github', code: 'c', state: 's' },
      },
      { method: 'POST', url: '/api/auth/user-sk/create', payload: {} },
      { method: 'GET', url: '/api/auth/user-sk/list' },
      { method: 'PUT', url: '/api/auth/user-sk/mock-sk-id', payload: {} },
      { method: 'DELETE', url: '/api/auth/user-sk/mock-sk-id' },
      {
        method: 'POST',
        url: '/api/oauth/debug/create-test-session',
        payload: {},
      },
    ]

    for (const { method, url, payload } of protectedEndpoints) {
      it(`${method} ${url}`, async () => {
        const res = await app.inject({ method, url, payload })
        expect(res.statusCode).toBe(401)
      })
    }
  })

  describe('PKCE 安全校验', () => {
    const VALID_VERIFIER = 'valid-verifier'
    const VALID_CHALLENGE = createHash('sha256').update(VALID_VERIFIER).digest('base64url')
    const mockSession = {
      id: 'sess-1',
      code: 'test-code',
      isUsed: false,
      expiresAt: new Date(Date.now() + 60000),
      codeChallenge: VALID_CHALLENGE,
      codeChallengeMethod: 'S256',
      clientId: 'zhs_test_client',
      userId: 'user-1',
    }
    const mockUser = {
      id: 'user-1',
      phone: '13800000000',
      roleId: 0,
      familyId: 'fam-1',
    }

    beforeEach(() => {
      pkceMocks.findSessionByCode.mockResolvedValue({ ...mockSession })
      pkceMocks.markSessionUsed.mockResolvedValue(true)
      pkceMocks.createAuditLog.mockResolvedValue(undefined)
      pkceMocks.findUserById.mockResolvedValue({ ...mockUser })
      pkceMocks.saveRefreshToken.mockResolvedValue(undefined)
      pkceMocks.signAccessToken.mockResolvedValue('mock-access-token')
      pkceMocks.signRefreshToken.mockResolvedValue('mock-refresh-token')
    })

    it('client_id 不匹配返回 400(消息含 client_id)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/oauth/pkce/token',
        payload: {
          code: 'test-code',
          client_id: 'wrong-client',
          code_verifier: VALID_VERIFIER,
        },
      })
      expect(res.statusCode).toBe(400)
      expect(res.json().message).toContain('client_id')
    })

    it('code_verifier 错误返回 400(消息含 code_verifier)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/oauth/pkce/token',
        payload: {
          code: 'test-code',
          client_id: 'zhs_test_client',
          code_verifier: 'invalid-verifier',
        },
      })
      expect(res.statusCode).toBe(400)
      expect(res.json().message).toContain('code_verifier')
    })

    it('code_verifier 正确返回 200(timingSafeEqual 路径正常)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/oauth/pkce/token',
        payload: {
          code: 'test-code',
          client_id: 'zhs_test_client',
          code_verifier: VALID_VERIFIER,
        },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.code).toBe(0)
      expect(body.data.access_token).toBe('mock-access-token')
      expect(body.data.refresh_token).toBe('mock-refresh-token')
      expect(body.data.token_type).toBe('Bearer')
    })

    it('codeChallenge 长度不等时返回 400(不抛异常)', async () => {
      pkceMocks.findSessionByCode.mockResolvedValue({
        ...mockSession,
        codeChallenge: 'short',
      })
      const res = await app.inject({
        method: 'POST',
        url: '/api/oauth/pkce/token',
        payload: {
          code: 'test-code',
          client_id: 'zhs_test_client',
          code_verifier: VALID_VERIFIER,
        },
      })
      expect(res.statusCode).toBe(400)
      expect(res.json().message).toContain('code_verifier')
    })
  })

  // ============================================================================
  // 第三方登录统一回调 POST /api/auth/:platform/callback
  // 验证 4 扫码平台(微信/企业微信/钉钉/飞书)+ github + alipay 路由注册 + 参数校验 +
  // 未配置场景 + 平台枚举校验。承接上一 agent "下一步建议 — OAuthCallbackHandler 4 平台
  // code 交换联调",补全 /auth/:platform/callback 路由的测试覆盖。
  // ============================================================================
  describe('POST /api/auth/:platform/callback — 第三方登录统一回调', () => {
    const supportedPlatforms = [
      'wechat',
      'enterpriseWechat',
      'dingtalk',
      'feishu',
      'google',
      'github',
      'apple',
      'alipay',
    ] as const

    beforeEach(() => {
      consentRedis.clear()
    })

    it('路由注册:8 平台均返回非 404(参数缺失时 400,未配置时 503)', async () => {
      for (const platform of supportedPlatforms) {
        const res = await app.inject({
          method: 'POST',
          url: `/api/auth/${platform}/callback`,
          payload: {},
        })
        expect(res.statusCode, `${platform} should not 404`).not.toBe(404)
      }
    })

    it('参数校验:缺 code 返回 400 + 参数错误', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/wechat/callback',
        payload: {},
      })
      expect(res.statusCode).toBe(400)
      const body = res.json()
      expect(body.code).toBe(400)
    })

    it('参数校验:缺 state 返回 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/wechat/callback',
        payload: { code: 'fake-code' },
      })
      expect(res.statusCode).toBe(400)
    })

    it('平台枚举:不支持的 platform 返回 400 + "不支持的平台"', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/unknown_platform/callback',
        payload: { code: 'fake', state: 'fake' },
      })
      expect(res.statusCode).toBe(400)
      expect(res.json().message).toContain('不支持的平台')
    })

    it('微信未配置:返回 503 + "微信 OAuth 未配置"', async () => {
      await seedConsent('wechat')
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/wechat/callback',
        payload: { code: 'fake', state: 'fake' },
      })
      expect(res.statusCode).toBe(503)
      expect(res.json().message).toContain('微信')
    })

    it('企业微信未配置:返回 503 + "企业微信未配置"', async () => {
      await seedConsent('enterpriseWechat')
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/enterpriseWechat/callback',
        payload: { code: 'fake', state: 'fake' },
      })
      expect(res.statusCode).toBe(503)
      expect(res.json().message).toContain('企业微信')
    })

    it('钉钉未配置:返回 503 + "钉钉 OAuth 未配置"', async () => {
      await seedConsent('dingtalk')
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/dingtalk/callback',
        payload: { code: 'fake', state: 'fake' },
      })
      expect(res.statusCode).toBe(503)
      expect(res.json().message).toContain('钉钉')
    })

    it('飞书未配置:返回 503 + "飞书 OAuth 未配置"', async () => {
      await seedConsent('feishu')
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/feishu/callback',
        payload: { code: 'fake', state: 'fake' },
      })
      expect(res.statusCode).toBe(503)
      expect(res.json().message).toContain('飞书')
    })

    const unavailableProviders = [
      ['google', 'Google'],
      ['github', 'GitHub'],
      ['apple', 'Apple'],
      ['alipay', '支付宝'],
    ] as const
    for (const [platform, label] of unavailableProviders) {
      it(`${platform} 未配置:统一返回 503 且点名平台`, async () => {
        await seedConsent(platform)
        const res = await app.inject({
          method: 'POST',
          url: `/api/auth/${platform}/callback`,
          payload: { code: 'fake', state: 'fake' },
        })
        expect(res.statusCode).toBe(503)
        expect(res.json().message).toContain(label)
      })
    }

    it('GET 兼容版本:GET /api/auth/wechat/callback?code=fake&state=fake 同样可路由(转发到 POST)', async () => {
      // GET 侧只是注入式转发到 POST,state 一并带过去 ⇒ 同意闸在 POST 内同样生效
      await seedConsent('wechat')
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/wechat/callback?code=fake&state=fake',
      })
      // GET 版本内部转发到 POST handler,应返回相同结果(503 微信未配置)
      expect(res.statusCode).toBe(503)
      expect(res.json().message).toContain('微信')
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
