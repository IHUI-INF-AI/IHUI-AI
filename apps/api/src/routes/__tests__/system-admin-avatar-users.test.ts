// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 系统内置管理员头像自助更换 — users 路由单测
 *
 * 口径(2026-12-06):
 * - 系统管理员本人可改头像,其余资料仍 403;
 * - 其他管理员不得替系统管理员改头像;
 * - 头像上传路由不再对系统管理员本人返回 403。
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import multipart from '@fastify/multipart'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const ADMIN_ID = '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35'
const OTHER_ADMIN_ID = 'a56b1204-e363-429c-b9da-5a1b59be2ad6'

const adminUser = {
  id: ADMIN_ID,
  username: 'admin',
  phone: '18643389808',
  email: '502319984@qq.com',
  nickname: '系统管理员',
  avatar: 'https://www.aizhs.top/images/default-avatar.jpg',
  bio: null,
  gender: 0,
  roleId: 1,
  status: 1,
  createdAt: new Date('2026-08-04T04:39:58.795Z'),
  updatedAt: new Date('2026-12-05T10:34:25.297Z'),
}

const { authenticate } = vi.hoisted(() => ({
  authenticate: vi.fn(async (request: { userId?: string; jwtPayload?: unknown }) => {
    request.userId = '30763d9f-a4c4-4f0c-84c3-16d6b8a67c35'
    request.jwtPayload = { roleId: 1 }
  }),
}))

vi.mock('../../plugins/auth.js', () => ({ authenticate }))
vi.mock('../../db/queries.js', () => ({
  findUserById: vi.fn(async (id: string) => (id === ADMIN_ID ? adminUser : null)),
  findUserByPhone: vi.fn(),
  isSystemAdminUser: vi.fn(async (id: string) => id === ADMIN_ID),
  updateUser: vi.fn(async (id: string, patch: Record<string, unknown>) => ({
    ...adminUser,
    id,
    ...patch,
    updatedAt: new Date('2026-12-06T13:10:00.000Z'),
  })),
  mergeUserAccounts: vi.fn(),
  revokeAllUserRefreshTokens: vi.fn(),
}))
vi.mock('../../db/social-queries.js', () => ({
  countFollowing: vi.fn(async () => 0),
  countFollowers: vi.fn(async () => 0),
  countFavorites: vi.fn(async () => 0),
}))
vi.mock('../../db/usercenter-queries.js', () => ({
  updateUserPassword: vi.fn(),
}))
vi.mock('../../db/index.js', () => ({ db: {} }))
vi.mock('../../utils/code-store.js', () => ({ verifyCode: vi.fn() }))
vi.mock('../../utils/password-crypto.js', () => ({
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
}))
vi.mock('@ihui/database', () => ({
  users: {},
  userDevices: {},
  userFollows: {},
}))

let uploadRoot = ''

describe('系统内置管理员头像自助更换', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    uploadRoot = mkdtempSync(join(tmpdir(), 'ihui-admin-avatar-'))
    process.env.UPLOAD_DIR = uploadRoot
    const { usersRoutes } = await import('../users.js')
    const { updateUser, isSystemAdminUser } = await import('../../db/queries.js')
    void updateUser
    void isSystemAdminUser
    app = Fastify({ logger: false })
    await app.register(multipart)
    await app.register(usersRoutes, { prefix: '/api/users' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    delete process.env.UPLOAD_DIR
    rmSync(uploadRoot, { recursive: true, force: true })
  })

  beforeEach(() => {
    vi.clearAllMocks()
    authenticate.mockImplementation(async (request: { userId?: string; jwtPayload?: unknown }) => {
      request.userId = ADMIN_ID
      request.jwtPayload = { roleId: 1 }
    })
  })

  it('PATCH 头像 → 放行并只写 avatar', async () => {
    const { updateUser } = await import('../../db/queries.js')
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/users/${ADMIN_ID}`,
      payload: { avatar: '/uploads/avatars/new-admin.png' },
    })
    expect(res.statusCode).toBe(200)
    expect(updateUser).toHaveBeenCalledWith(ADMIN_ID, {
      avatar: '/uploads/avatars/new-admin.png',
    })
  })

  it('PATCH 昵称 → 仍 403', async () => {
    const { updateUser } = await import('../../db/queries.js')
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/users/${ADMIN_ID}`,
      payload: { nickname: '新昵称' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().message).toMatch(/仅头像/)
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('其他管理员改系统管理员头像 → 403', async () => {
    authenticate.mockImplementationOnce(
      async (request: { userId?: string; jwtPayload?: unknown }) => {
        request.userId = OTHER_ADMIN_ID
        request.jwtPayload = { roleId: 1 }
      },
    )
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/users/${ADMIN_ID}`,
      payload: { avatar: '/uploads/avatars/other-admin.png' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().message).toMatch(/仅本人/)
  })

  it('POST 头像上传 → 系统管理员本人放行', async () => {
    const { updateUser } = await import('../../db/queries.js')
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4h8AAAAASUVORK5CYII=',
      'base64',
    )
    const boundary = '----ihui-admin-avatar-test'
    const payload = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="avatar.png"\r\nContent-Type: image/png\r\n\r\n`,
      ),
      png,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ])
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${ADMIN_ID}/avatar`,
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    })
    expect(res.statusCode).toBe(200)
    expect(updateUser).toHaveBeenCalledWith(
      ADMIN_ID,
      expect.objectContaining({ avatar: expect.stringMatching(/^\/uploads\/avatars\//) }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
