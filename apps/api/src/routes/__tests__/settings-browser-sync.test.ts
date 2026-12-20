// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'a'.repeat(32)
  process.env.REDIS_URL ??= 'redis://localhost:6379/0'
  process.env.NODE_ENV = 'test'
})

const { prefStore } = vi.hoisted(() => ({
  prefStore: {
    rows: [] as Array<{
      id: string
      userId: string
      group: string
      key: string
      value: string | null
      updatedAt: Date
    }>,
    seq: 0,
  },
}))

vi.mock('../../db/index.js', () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) },
}))
vi.mock('../../db/user-preferences-queries.js', () => ({
  findUserPreferences: vi.fn(async (userId: string, group: string) => ({
    list: prefStore.rows.filter((r) => r.userId === userId && r.group === group),
  })),
  upsertUserPreference: vi.fn(
    async (userId: string, group: string, key: string, value: string) => {
      const existing = prefStore.rows.find(
        (r) => r.userId === userId && r.group === group && r.key === key,
      )
      if (existing) {
        existing.value = value
        prefStore.seq += 1
        existing.updatedAt = new Date(2026, 11, 20, 10, 0, prefStore.seq)
        return existing
      }
      prefStore.seq += 1
      const row = {
        id: `pref-${prefStore.seq}`,
        userId,
        group,
        key,
        value,
        updatedAt: new Date(2026, 11, 20, 10, 0, prefStore.seq),
      }
      prefStore.rows.push(row)
      return row
    },
  ),
  deleteUserPreferencesByGroup: vi.fn(async (userId: string, group: string) => {
    prefStore.rows = prefStore.rows.filter((r) => !(r.userId === userId && r.group === group))
  }),
  deleteUserPreference: vi.fn(async () => undefined),
  USER_PREFERENCE_GROUPS: {
    notifications: 'notifications',
    privacy: 'privacy',
    preferences: 'preferences',
    appearance: 'appearance',
    sidebar: 'sidebar',
    browserSync: 'browser_sync',
  },
}))
vi.mock('../../db/export-tasks-queries.js', () => ({
  createExportTask: vi.fn(),
  findLatestExportTask: vi.fn().mockResolvedValue(null),
  completeExportTask: vi.fn(),
}))
vi.mock('../../db/learn-queries.js', () => ({
  findMyLessons: vi.fn().mockResolvedValue({ list: [] }),
}))
vi.mock('../../db/queries.js', () => ({
  isSystemAdminUser: vi.fn().mockResolvedValue(false),
  findUserById: vi.fn().mockResolvedValue(null),
}))
vi.mock('../../db/security-logs-queries.js', () => ({
  findSecurityLogs: vi.fn().mockResolvedValue({ list: [] }),
}))
vi.mock('../../db/authorizations-queries.js', () => ({
  findActiveSessions: vi.fn().mockResolvedValue({ list: [] }),
  revokeSession: vi.fn(),
}))
vi.mock('../../services/purge-user-pii.js', () => ({ purgeUserPii: vi.fn() }))
vi.mock('../../services/sms-notify.js', () => ({ sendNoticeSmsToPhone: vi.fn() }))
vi.mock('../../services/raw-retention-optout.js', () => ({ setRawRetentionOptOut: vi.fn() }))
vi.mock('../../services/code-index-egress-consent.js', () => ({ setCodeIndexEgressOptOut: vi.fn() }))

import settingsRoutes from '../user/settings-routes.js'

const sampleState = {
  version: 1,
  updatedAt: 1_800_000_000_000,
  bookmarks: [
    {
      id: 'bm-1',
      url: 'https://aizhs.top/',
      title: '智汇AI',
      createdAt: 1_799_000_000_000,
      updatedAt: 1_800_000_000_000,
    },
  ],
  history: [{ url: 'https://example.com/a', title: 'A', visitedAt: 1_799_500_000_000 }],
  preferences: {
    homePage: 'https://aizhs.top/',
    searchEngine: 'bing',
    blockAds: true,
    autofillEnabled: true,
    passwordSaveEnabled: false,
    preferredColorScheme: 'dark',
  },
  preferencesUpdatedAt: 1_800_000_000_000,
  bookmarkTombstones: { 'bm-old': 1_799_900_000_000 },
  historyTombstones: {},
  historyClearedAt: 0,
}

describe('停靠浏览器账号同步接口 /settings/browser-sync', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    app.decorateRequest('userId', '')
    app.addHook('preHandler', async (request) => {
      request.userId = 'u1'
    })
    await app.register(settingsRoutes)
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    prefStore.rows = []
    prefStore.seq = 0
  })

  it('首次 GET 返回空快照与 null 时间', async () => {
    const res = await app.inject({ method: 'GET', url: '/settings/browser-sync' })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ state: null, updatedAt: null })
  })

  it('PUT 写入后 GET 可读回，返回服务端 updatedAt', async () => {
    const put = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: JSON.stringify(sampleState), baseUpdatedAt: null },
    })
    expect(put.statusCode).toBe(200)
    expect(put.json().data.success).toBe(true)
    expect(typeof put.json().data.updatedAt).toBe('number')

    const get = await app.inject({ method: 'GET', url: '/settings/browser-sync' })
    expect(get.statusCode).toBe(200)
    expect(JSON.parse(get.json().data.state)).toEqual(sampleState)
    expect(get.json().data.updatedAt).toBe(put.json().data.updatedAt)
  })

  it('baseUpdatedAt 过期时返回 409 冲突，不用旧数据覆盖云端', async () => {
    const first = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: JSON.stringify(sampleState), baseUpdatedAt: null },
    })
    const updatedAt = first.json().data.updatedAt as number
    const changed = { ...sampleState, updatedAt: sampleState.updatedAt + 10 }
    const conflict = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: JSON.stringify(changed), baseUpdatedAt: updatedAt + 12345 },
    })
    expect(conflict.statusCode).toBe(409)
    expect(conflict.json().code).toBe(409)

    const get = await app.inject({ method: 'GET', url: '/settings/browser-sync' })
    expect(JSON.parse(get.json().data.state).updatedAt).toBe(sampleState.updatedAt)
  })

  it('非法 JSON、非法结构与非 http(s) 书签均返回 400', async () => {
    const badJson = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: '{bad-json' },
    })
    expect(badJson.statusCode).toBe(400)

    const badShape = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: JSON.stringify({ version: 2 }) },
    })
    expect(badShape.statusCode).toBe(400)

    const badUrl = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: {
        state: JSON.stringify({
          ...sampleState,
          bookmarks: [{ ...sampleState.bookmarks[0], url: 'javascript:alert(1)' }],
        }),
      },
    })
    expect(badUrl.statusCode).toBe(400)

    const badScheme = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: {
        state: JSON.stringify({
          ...sampleState,
          preferences: { ...sampleState.preferences, preferredColorScheme: 'sepia' },
        }),
      },
    })
    expect(badScheme.statusCode).toBe(400)
  })

  it('旧客户端快照缺少网站外观字段时仍可写入', async () => {
    const legacy = {
      ...sampleState,
      preferences: {
        homePage: sampleState.preferences.homePage,
        searchEngine: sampleState.preferences.searchEngine,
        blockAds: sampleState.preferences.blockAds,
        autofillEnabled: sampleState.preferences.autofillEnabled,
        passwordSaveEnabled: sampleState.preferences.passwordSaveEnabled,
      },
    }
    const put = await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: JSON.stringify(legacy), baseUpdatedAt: null },
    })
    expect(put.statusCode).toBe(200)
    expect(put.json().data.success).toBe(true)
  })

  it('DELETE 清空当前账号的云端快照', async () => {
    await app.inject({
      method: 'PUT',
      url: '/settings/browser-sync',
      payload: { state: JSON.stringify(sampleState), baseUpdatedAt: null },
    })
    const del = await app.inject({ method: 'DELETE', url: '/settings/browser-sync' })
    expect(del.statusCode).toBe(200)
    const get = await app.inject({ method: 'GET', url: '/settings/browser-sync' })
    expect(get.json().data).toEqual({ state: null, updatedAt: null })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
