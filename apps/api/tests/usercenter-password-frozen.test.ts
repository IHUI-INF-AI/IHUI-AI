// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-12-22 系统内置管理员密码冻结回归锁(usercenter 面)。
 * 2026-11-10 本地 admin 密码被改离权威口径的事故入口正是
 * PUT /api/admin/usercenter/users/:id/reset-password 返回 200;此文件钉死该入口
 * 与同文件 /password 入口对系统内置管理员一律 403 且不写库,普通用户不受影响。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify from 'fastify'

const state = vi.hoisted(() => ({
  systemAdminIds: new Set<string>(),
  users: new Map<string, Record<string, unknown>>(),
  updatePasswordCalls: 0,
  revokeCalls: [] as string[],
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async () => {}),
}))

vi.mock('../src/db/queries.js', () => ({
  findUserById: vi.fn(async (id: string) => state.users.get(id) ?? null),
  isSystemAdminUser: vi.fn(async (id: string) => state.systemAdminIds.has(id)),
  revokeAllUserRefreshTokens: vi.fn(async (id: string) => {
    state.revokeCalls.push(id)
  }),
}))

vi.mock('../src/db/usercenter-queries.js', () => ({
  findUsers: vi.fn(async () => ({ list: [], total: 0, page: 1, pageSize: 20 })),
  deleteUser: vi.fn(async () => []),
  updateUserPassword: vi.fn(async () => {
    state.updatePasswordCalls += 1
  }),
  updateUserStatus: vi.fn(),
  findDepartments: vi.fn(async () => []),
  findDepartmentById: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
  findUserCertificates: vi.fn(async () => []),
  createUserCertificate: vi.fn(),
  deleteUserCertificate: vi.fn(),
  getUserStatistics: vi.fn(),
  findUserByIdForUserCenter: vi.fn(),
  findUserByPhoneForUserCenter: vi.fn(),
  createUserForUserCenter: vi.fn(),
  updateUserForUserCenter: vi.fn(),
}))

vi.mock('../src/utils/password-crypto.js', () => ({
  hashPassword: vi.fn(async () => 'new-argon2-hash'),
  verifyPassword: vi.fn(async () => true),
}))

import { usercenterRoutes } from '../src/routes/usercenter.js'

const SYS = '00000000-0000-4000-8000-000000000001'

describe('系统内置管理员密码冻结(usercenter)', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(usercenterRoutes, { prefix: '/api/admin' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(() => {
    state.systemAdminIds.clear()
    state.users.clear()
    state.updatePasswordCalls = 0
    state.revokeCalls.length = 0
  })

  it('PUT /usercenter/users/:id/reset-password — 系统内置管理员 403 且不写库不吊销', async () => {
    state.systemAdminIds.add(SYS)
    state.users.set(SYS, { id: SYS, username: 'admin' })
    const res = await server.inject({
      method: 'PUT',
      url: `/api/admin/usercenter/users/${SYS}/reset-password`,
      payload: { newPassword: 'newpass123' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().message).toContain('系统内置管理员')
    expect(state.updatePasswordCalls).toBe(0)
    expect(state.revokeCalls).toEqual([])
  })

  it('PUT /usercenter/users/:id/password — 系统内置管理员 403 且不写库', async () => {
    state.systemAdminIds.add(SYS)
    state.users.set(SYS, { id: SYS, username: 'admin', passwordHash: 'argon2-hash' })
    const res = await server.inject({
      method: 'PUT',
      url: `/api/admin/usercenter/users/${SYS}/password`,
      payload: { oldPassword: 'oldpass123', newPassword: 'newpass123' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().message).toContain('系统内置管理员')
    expect(state.updatePasswordCalls).toBe(0)
  })

  it('PUT /usercenter/users/:id/reset-password — 普通用户仍可重置且吊销 refresh token', async () => {
    state.users.set(SYS, { id: SYS, username: 'normal-user' })
    const res = await server.inject({
      method: 'PUT',
      url: `/api/admin/usercenter/users/${SYS}/reset-password`,
      payload: { newPassword: 'newpass123' },
    })
    expect(res.statusCode).toBe(200)
    expect(state.updatePasswordCalls).toBe(1)
    expect(state.revokeCalls).toEqual([SYS])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
