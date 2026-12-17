// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * GET/PUT /api/master/monetize-metrics 判据（2026-12-17 立）。
 * 钉住：读不到/没记过返回空 store；读回脏数据按 shared 单一真相源清洗；
 * 保存走 user_preferences 的 master_monetize_metrics 组；缺 store 或过大 400；未登录 401。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { authenticateMock, findUserPreferencesMock, upsertUserPreferenceMock } = vi.hoisted(() => ({
  authenticateMock: vi.fn(),
  findUserPreferencesMock: vi.fn(),
  upsertUserPreferenceMock: vi.fn(),
}))

vi.mock('../../plugins/auth.js', () => ({ authenticate: authenticateMock }))
vi.mock('../subagents-extended-routes.js', () => ({
  callAiService: vi.fn(),
  safeParseLlmJson: vi.fn(),
}))
vi.mock('../../db/user-preferences-queries.js', () => ({
  findUserPreferences: findUserPreferencesMock,
  upsertUserPreference: upsertUserPreferenceMock,
  USER_PREFERENCE_GROUPS: { masterMonetizeMetrics: 'master_monetize_metrics' },
}))

import { masterMonetizeRoutes } from '../master-monetize.js'

async function buildApp() {
  const app = Fastify()
  await app.register(masterMonetizeRoutes, { prefix: '/api/master' })
  return app
}

function login() {
  authenticateMock.mockImplementation(async (req: { userId?: string }) => {
    req.userId = 'u-1'
  })
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('GET/PUT /api/master/monetize-metrics', () => {
  it('没记过：返回空 store', async () => {
    login()
    findUserPreferencesMock.mockResolvedValue({ list: [], total: 0 })
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/master/monetize-metrics' })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.store).toEqual({ version: 1, items: [] })
    expect(findUserPreferencesMock).toHaveBeenCalledWith('u-1', 'master_monetize_metrics')
  })

  it('读回脏数据：坏条目丢掉、同名后者覆盖，不把读坏当报错', async () => {
    login()
    findUserPreferencesMock.mockResolvedValue({
      list: [
        {
          key: 'store',
          value: JSON.stringify({
            items: [
              {
                name: '口播稿代写助手',
                exposure: '1200',
                inquiries: 15,
                orders: 2,
                revenueYuan: '58',
              },
              { name: '坏条目', exposure: -1, inquiries: 0, orders: 0, revenueYuan: 0 },
            ],
          }),
        },
      ],
      total: 1,
    })
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/master/monetize-metrics' })
    expect(res.statusCode).toBe(200)
    const store = JSON.parse(res.body).data.store
    expect(store.items).toHaveLength(1)
    expect(store.items[0]).toMatchObject({
      name: '口播稿代写助手',
      exposure: 1200,
      revenueYuan: 58,
    })
  })

  it('保存：清洗后落库到 master_monetize_metrics/store，返回清洗后的 store', async () => {
    login()
    const app = await buildApp()
    const res = await app.inject({
      method: 'PUT',
      url: '/api/master/monetize-metrics',
      payload: {
        store: {
          items: [
            { name: '口播稿代写助手', exposure: 1200, inquiries: 15, orders: 2, revenueYuan: 58 },
            { name: '坏条目', exposure: -5, inquiries: 0, orders: 0, revenueYuan: 0 },
          ],
        },
      },
    })
    expect(res.statusCode).toBe(200)
    const store = JSON.parse(res.body).data.store
    expect(store.items).toHaveLength(1)
    expect(store.items[0]).toMatchObject({ name: '口播稿代写助手', exposure: 1200 })
    expect(upsertUserPreferenceMock).toHaveBeenCalledTimes(1)
    const [userId, group, key, value] = upsertUserPreferenceMock.mock.calls[0]!
    expect(userId).toBe('u-1')
    expect(group).toBe('master_monetize_metrics')
    expect(key).toBe('store')
    expect(JSON.parse(String(value))).toEqual(store)
  })

  it('缺 store 或数据过大一律 400，不落库', async () => {
    login()
    const app = await buildApp()
    const missing = await app.inject({
      method: 'PUT',
      url: '/api/master/monetize-metrics',
      payload: {},
    })
    expect(missing.statusCode).toBe(400)
    const huge = await app.inject({
      method: 'PUT',
      url: '/api/master/monetize-metrics',
      payload: { store: { items: [{ name: 'X'.repeat(70000), exposure: 1 }] } },
    })
    expect(huge.statusCode).toBe(400)
    expect(upsertUserPreferenceMock).not.toHaveBeenCalled()
  })

  it('未登录：401，不读也不写', async () => {
    authenticateMock.mockRejectedValue(Object.assign(new Error('未登录'), { statusCode: 401 }))
    const app = await buildApp()
    const getRes = await app.inject({ method: 'GET', url: '/api/master/monetize-metrics' })
    const putRes = await app.inject({
      method: 'PUT',
      url: '/api/master/monetize-metrics',
      payload: { store: { items: [] } },
    })
    expect(getRes.statusCode).toBe(401)
    expect(putRes.statusCode).toBe(401)
    expect(findUserPreferencesMock).not.toHaveBeenCalled()
    expect(upsertUserPreferenceMock).not.toHaveBeenCalled()
  })
})
