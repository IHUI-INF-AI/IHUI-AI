// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import type { FastifyRequest } from 'fastify'

// Mock config:避免 env 校验触发 process.exit(1)
vi.mock('../src/config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!!',
    AI_SERVICE_URL: 'http://localhost:8803',
  },
}))

// Mock db:避免真实 DB 连接
vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    select: vi.fn(),
    update: vi.fn(),
  },
}))

import { resolveTenantIdentifier, isPublicPath } from '../src/plugins/tenant.js'

/** 构造最小 mock request，仅含 resolveTenantIdentifier 依赖的 headers + hostname。 */
function mockReq(opts: { header?: string; host?: string }): FastifyRequest {
  return {
    headers: opts.header !== undefined ? { 'x-tenant-id': opts.header } : {},
    hostname: opts.host ?? '',
  } as unknown as FastifyRequest
}

describe('resolveTenantIdentifier — X-Tenant-Id header 优先', () => {
  it('header UUID → 返回 UUID', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000'
    expect(resolveTenantIdentifier(mockReq({ header: id, host: '127.0.0.1' }))).toBe(id)
  })

  it('header slug → 返回 slug', () => {
    expect(resolveTenantIdentifier(mockReq({ header: 'acme', host: '127.0.0.1' }))).toBe('acme')
  })

  it('header 空白字符串 → 走 host 分支', () => {
    expect(resolveTenantIdentifier(mockReq({ header: '   ', host: '127.0.0.1' }))).toBeNull()
  })

  it('header 缺失 → 走 host 分支', () => {
    expect(resolveTenantIdentifier(mockReq({ host: '127.0.0.1' }))).toBeNull()
  })
})

describe('resolveTenantIdentifier — IP 地址不作为租户 slug（R12 回归防护）', () => {
  it('127.0.0.1 → null（修复前会被误解析为 slug "127"）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: '127.0.0.1' }))).toBeNull()
  })

  it('192.168.1.1 → null', () => {
    expect(resolveTenantIdentifier(mockReq({ host: '192.168.1.1' }))).toBeNull()
  })

  it('10.0.0.1 → null', () => {
    expect(resolveTenantIdentifier(mockReq({ host: '10.0.0.1' }))).toBeNull()
  })

  it('8.8.8.8 → null', () => {
    expect(resolveTenantIdentifier(mockReq({ host: '8.8.8.8' }))).toBeNull()
  })

  it('带端口的 IP 127.0.0.1:8801 → null', () => {
    expect(resolveTenantIdentifier(mockReq({ host: '127.0.0.1:8801' }))).toBeNull()
  })
})

describe('resolveTenantIdentifier — localhost / 短域名', () => {
  it('localhost → null（parts.length < 3）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'localhost' }))).toBeNull()
  })

  it('localhost:8801 → null', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'localhost:8801' }))).toBeNull()
  })

  it('example.com → null（parts.length < 3）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'example.com' }))).toBeNull()
  })
})

describe('resolveTenantIdentifier — 子域名解析', () => {
  it('foo.example.com → "foo"', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'foo.example.com' }))).toBe('foo')
  })

  it('acme.aizhs.top → "acme"', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'acme.aizhs.top' }))).toBe('acme')
  })

  it('带端口的子域名 foo.example.com:8802 → "foo"', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'foo.example.com:8802' }))).toBe('foo')
  })

  it('www.example.com → null（白名单）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'www.example.com' }))).toBeNull()
  })

  it('api.example.com → null（白名单）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'api.example.com' }))).toBeNull()
  })

  it('admin.example.com → null（白名单）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'admin.example.com' }))).toBeNull()
  })

  it('api-direct.aizhs.top → null（RN IPv6 直连入口，不能被当成租户 api-direct）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'api-direct.aizhs.top' }))).toBeNull()
  })

  it('api-direct.aizhs.top:443 → null（带端口同样放行）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'api-direct.aizhs.top:443' }))).toBeNull()
  })

  it('fast.aizhs.top:8443 → null（Web 公网直连边缘入口，不能被当成租户 fast）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'fast.aizhs.top:8443' }))).toBeNull()
  })

  it('direct.aizhs.top → null（RN Web 前门直连入口，不能被当成租户 direct）', () => {
    expect(resolveTenantIdentifier(mockReq({ host: 'direct.aizhs.top' }))).toBeNull()
  })
})

describe('resolveTenantIdentifier — header 优先级覆盖 host', () => {
  it('header + 子域名 host → header 优先', () => {
    expect(
      resolveTenantIdentifier(mockReq({ header: 'from-header', host: 'foo.example.com' })),
    ).toBe('from-header')
  })

  it('header + IP host → header 优先', () => {
    expect(resolveTenantIdentifier(mockReq({ header: 'from-header', host: '127.0.0.1' }))).toBe(
      'from-header',
    )
  })
})

describe('isPublicPath — 公开路径白名单（R15 补全）', () => {
  it('精确匹配 /api/health → true', () => {
    expect(isPublicPath('/api/health')).toBe(true)
  })

  it('/api/health/ready → true（子路径）', () => {
    expect(isPublicPath('/api/health/ready')).toBe(true)
  })

  it('/api/health?ts=1 → true（带 querystring）', () => {
    expect(isPublicPath('/api/health?ts=1')).toBe(true)
  })

  it('/api/auth/login → true（/api/auth/ 前缀）', () => {
    expect(isPublicPath('/api/auth/login')).toBe(true)
  })

  it('/api/auth/refresh → true', () => {
    expect(isPublicPath('/api/auth/refresh')).toBe(true)
  })

  it('/api/oauth/token → true（/api/oauth/ 前缀）', () => {
    expect(isPublicPath('/api/oauth/token')).toBe(true)
  })

  it('/api/payments/wechat/notify → true（/api/payments/ 前缀）', () => {
    expect(isPublicPath('/api/payments/wechat/notify')).toBe(true)
  })

  it('/api/csrf-token → true（精确匹配）', () => {
    expect(isPublicPath('/api/csrf-token')).toBe(true)
  })

  it('/api/configs → true（精确匹配）', () => {
    expect(isPublicPath('/api/configs')).toBe(true)
  })

  it('/docs → true', () => {
    expect(isPublicPath('/docs')).toBe(true)
  })

  it('/docs/json → true（子路径）', () => {
    expect(isPublicPath('/docs/json')).toBe(true)
  })

  it('/openapi.json → true', () => {
    expect(isPublicPath('/openapi.json')).toBe(true)
  })

  it('/api/admin/users → false（非公开）', () => {
    expect(isPublicPath('/api/admin/users')).toBe(false)
  })

  it('/api/users/profile → true（第一方用户面免租户，但仍需登录）', () => {
    // 2026-11-23 起 `/api/users` 列入 TENANT_BYPASS_PREFIX_PATHS：Web 端不发 X-Tenant-Id，
    // 严格模式下否则登录后仍 401。users.ts 每条路由仍自行 authenticate，免租户不等于免鉴权。
    expect(isPublicPath('/api/users/profile')).toBe(true)
  })

  it('/api/usersXYZ → false（租户豁免前缀边界防护）', () => {
    expect(isPublicPath('/api/usersXYZ')).toBe(false)
  })

  it('/api/authlogin → false（前缀边界防护）', () => {
    expect(isPublicPath('/api/authlogin')).toBe(false)
  })

  it('/api/healthxxx → false（前缀边界防护）', () => {
    expect(isPublicPath('/api/healthxxx')).toBe(false)
  })

  it('/api/csrf-token-xyz → false（精确匹配边界）', () => {
    expect(isPublicPath('/api/csrf-token-xyz')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
