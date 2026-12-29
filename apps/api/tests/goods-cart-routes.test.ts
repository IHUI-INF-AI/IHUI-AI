// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const USER_ID = '11111111-1111-4111-8111-111111111111'

const q = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  findUserPreferences: vi.fn(),
  upsertUserPreference: vi.fn(),
  select: vi.fn(),
}))

vi.mock('../src/plugins/auth.js', () => ({ checkAuth: q.checkAuth }))
vi.mock('../src/db/index.js', () => ({ db: { select: q.select } }))
vi.mock('../src/db/user-preferences-queries.js', () => ({
  USER_PREFERENCE_GROUPS: { shoppingCart: 'shopping_cart' },
  findUserPreferences: q.findUserPreferences,
  upsertUserPreference: q.upsertUserPreference,
}))
vi.mock('@ihui/database', () => ({
  zhsProduct: {
    id: 'id',
    name: 'name',
    price: 'price',
    status: 'status',
    type: 'type',
    tokenAmount: 'tokenAmount',
    billingPeriod: 'billingPeriod',
    isRecurring: 'isRecurring',
    sort: 'sort',
  },
}))
vi.mock('drizzle-orm', () => ({
  and: (...args: unknown[]) => args,
  asc: (value: unknown) => value,
  eq: (...args: unknown[]) => args,
  inArray: (...args: unknown[]) => args,
  sql: (...args: unknown[]) => args,
}))

import { goodsRoutes } from '../src/routes/goods.js'

let app: FastifyInstance
const product = {
  id: 1,
  name: '月度会员',
  price: 100,
  status: 1,
  type: 'membership',
  tokenAmount: 1000,
  billingPeriod: 'month',
  isRecurring: true,
}

beforeAll(async () => {
  app = Fastify()
  await app.register(goodsRoutes, { prefix: '/api' })
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

beforeEach(() => {
  vi.clearAllMocks()
  q.checkAuth.mockImplementation(async (request: { userId?: string }) => {
    request.userId = USER_ID
    return true
  })
  q.findUserPreferences.mockResolvedValue({ list: [], total: 0 })
  q.upsertUserPreference.mockResolvedValue(undefined)
  q.select.mockReturnValue({ from: () => ({ where: () => Promise.resolve([product]) }) })
})

describe('购物车持久化接口', () => {
  it('首次读取:未初始化返回空列表与 initialized=false', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/goods/cart' })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ list: [], initialized: false, totalCount: 0, totalPrice: 0 })
  })

  it('已保存购物车:按存储顺序返回商品并汇总已选件数与金额', async () => {
    q.findUserPreferences.mockResolvedValue({
      list: [
        {
          id: 'p1',
          group: 'shopping_cart',
          key: 'items',
          value: JSON.stringify([{ productId: '1', quantity: 2, selected: true }]),
          updatedAt: new Date(),
        },
      ],
      total: 1,
    })
    const res = await app.inject({ method: 'GET', url: '/api/goods/cart' })
    expect(res.statusCode).toBe(200)
    const data = res.json().data
    expect(data.initialized).toBe(true)
    expect(data.list).toHaveLength(1)
    expect(data.list[0]).toMatchObject({ productId: '1', title: '月度会员', quantity: 2, selected: true })
    expect(data.totalCount).toBe(2)
    expect(data.totalPrice).toBe(200)
  })

  it('保存:合法条目落库并返回初始化后的列表', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/goods/cart',
      payload: { items: [{ productId: '1', quantity: 3, selected: false }] },
    })
    expect(res.statusCode).toBe(200)
    expect(q.upsertUserPreference).toHaveBeenCalledWith(
      USER_ID,
      'shopping_cart',
      'items',
      JSON.stringify([{ productId: '1', quantity: 3, selected: false }]),
    )
    expect(res.json().data.initialized).toBe(true)
    expect(res.json().data.totalCount).toBe(0)
  })

  it('保存校验:重复商品/越界数量/非数字编号统一 400 且不写库(空数组为合法清空)', async () => {
    const badPayloads = [
      { items: [{ productId: 'abc', quantity: 1, selected: true }] },
      { items: [{ productId: '1', quantity: 0, selected: true }] },
      { items: [{ productId: '1', quantity: 1, selected: true }, { productId: '1', quantity: 2, selected: true }] },
    ]
    for (const payload of badPayloads) {
      const res = await app.inject({
        method: 'PUT',
        url: '/api/goods/cart',
        payload: payload as never,
      })
      expect(res.statusCode, JSON.stringify(payload)).toBe(400)
    }
    expect(q.upsertUserPreference).not.toHaveBeenCalled()
  })

  it('保存校验:含已下架商品时拒绝写库', async () => {
    q.select.mockReturnValue({ from: () => ({ where: () => Promise.resolve([]) }) })
    const res = await app.inject({
      method: 'PUT',
      url: '/api/goods/cart',
      payload: { items: [{ productId: '1', quantity: 1, selected: true }] },
    })
    expect(res.statusCode).toBe(400)
    expect(q.upsertUserPreference).not.toHaveBeenCalled()
  })

  it('清空:写入空数组保留已初始化标记', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/api/goods/cart' })
    expect(res.statusCode).toBe(200)
    expect(q.upsertUserPreference).toHaveBeenCalledWith(USER_ID, 'shopping_cart', 'items', '[]')
    expect(res.json().data).toEqual({ list: [], initialized: true, totalCount: 0, totalPrice: 0 })
  })

  it('未登录:三个接口均 401 且零读写', async () => {
    q.checkAuth.mockImplementation(
      async (_request: unknown, reply: { status: (n: number) => { send: (b: unknown) => unknown } }) => {
        reply.status(401).send({ code: 401, message: '请先登录', data: null })
        return false
      },
    )
    for (const method of ['GET', 'PUT', 'DELETE'] as const) {
      const res = await app.inject({
        method,
        url: '/api/goods/cart',
        ...(method === 'PUT' ? { payload: { items: [] } } : {}),
      })
      expect(res.statusCode).toBe(401)
    }
    expect(q.findUserPreferences).not.toHaveBeenCalled()
    expect(q.upsertUserPreference).not.toHaveBeenCalled()
  })
})
