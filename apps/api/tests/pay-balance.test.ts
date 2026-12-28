// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * POST /pay/balance 离线回归（2026-12-06 立）。
 *
 * 余额支付没有第三方回调兜底，最怕的是「钱扣了订单没结清」或「订单结清了钱没扣」。
 * 本测试用假 db 把 route 的四个关键分支钉死，不连库、不需要可支付账号：
 *  ① pending 单：置 paid + 扣余额 + 写流水 + 调激活，四件事同一事务；
 *  ② 已 paid：幂等回执，不再扣款、不再写流水；
 *  ③ 余额不足：402，订单仍 pending，余额与流水都不变；
 *  ④ 激活失败：钱已扣、订单已 paid，回执 activated=false 并带 warning，不能回滚成未付。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const USER_ID = '00000000-0000-4000-8000-000000000bal'

const state = vi.hoisted(() => ({
  order: null as Record<string, unknown> | null,
  account: { balanceCents: 0 },
  flows: [] as Array<Record<string, unknown>>,
  readQueue: [] as unknown[][],
}))

const activation = vi.hoisted(() => ({ activate: vi.fn() }))

vi.mock('../src/plugins/auth.js', () => ({
  checkAuth: async (request: { userId?: string }) => {
    request.userId = USER_ID
    return true
  },
}))

vi.mock('../src/services/order-service.js', () => ({
  activateOrderSubscription: activation.activate,
}))

vi.mock('../src/services/coupon-service.js', () => ({
  assertCouponUsable: vi.fn(),
  calcCouponDiscount: vi.fn(),
  redeemCoupon: vi.fn(),
  refundCoupon: vi.fn(),
}))

vi.mock('../src/db/index.js', async () => {
  const schema = await import('@ihui/database')

  function chain(rows: unknown[]) {
    const c: Record<string, unknown> = {
      then: (resolve: (v: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
    }
    for (const method of ['from', 'where', 'orderBy', 'limit', 'offset', 'innerJoin']) {
      c[method] = () => c
    }
    return c
  }

  const tx = {
    update: (table: unknown) => ({
      set: (patch: Record<string, unknown>) => ({
        where: () => ({
          returning: async () => {
            if (!state.order) return []
            if (table === schema.orders) {
              if (state.order.status !== 'pending') return []
              Object.assign(state.order, patch)
              return [{ id: state.order.id }]
            }
            if (table === schema.zhihuiValueAccounts) {
              const amount = Number(state.order.amount ?? 0)
              if (state.account.balanceCents < amount) return []
              state.account.balanceCents -= amount
              return [{ balance: state.account.balanceCents }]
            }
            return []
          },
        }),
      }),
    }),
    insert: () => ({
      values: async (value: Record<string, unknown>) => {
        state.flows.push(value)
      },
    }),
  }

  return {
    db: {
      transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
        // 真 PG 事务失败会整体回滚；假 db 必须复现这条语义，否则「扣款失败」
        // 会留下一个已被置 paid 的假订单，把回归测成假绿。
        const snapshot = {
          order: state.order ? { ...state.order } : null,
          account: { ...state.account },
          flows: [...state.flows],
        }
        try {
          return await fn(tx)
        } catch (e) {
          state.order = snapshot.order
          state.account = snapshot.account
          state.flows = snapshot.flows
          throw e
        }
      },
      update: vi.fn(),
      insert: vi.fn(),
    },
    dbRead: {
      select: () => chain(state.readQueue.shift() ?? []),
    },
  }
})

import { miniappPayRoutes } from '../src/routes/miniapp-pay-routes'

const ORDER = {
  id: 'order-1',
  orderNo: 'PAY20261206001',
  userId: USER_ID,
  status: 'pending',
  amount: 300,
  originalPrice: 300,
  discountAmount: 0,
  orderType: 2,
  paymentMethod: null,
  expiresAt: new Date(Date.now() + 10 * 60_000),
  paidAt: null,
}

async function buildServer() {
  const server = Fastify({ logger: false })
  await server.register(miniappPayRoutes, { prefix: '/api' })
  await server.ready()
  return server
}

function queueOrder() {
  state.readQueue.push([state.order])
}

describe('POST /api/pay/balance', () => {
  let server: Awaited<ReturnType<typeof buildServer>>

  beforeEach(async () => {
    state.order = { ...ORDER }
    state.account = { balanceCents: 1000 }
    state.flows = []
    state.readQueue = []
    activation.activate.mockReset()
    activation.activate.mockResolvedValue(undefined)
    server = await buildServer()
  })

  it('pending 单：置 paid + 扣余额 + 写流水 + 激活，四件事同一事务', async () => {
    queueOrder()
    queueOrder() // 事务后重读订单交给 activateOrderSubscription
    const res = await server.inject({
      method: 'POST',
      url: '/api/pay/balance',
      payload: { orderNo: ORDER.orderNo },
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data).toMatchObject({
      paid: true,
      orderNo: ORDER.orderNo,
      amount: 300,
      balance: 700,
      activated: true,
    })
    expect(state.order?.status).toBe('paid')
    expect(state.order?.paymentMethod).toBe('balance')
    expect(state.order?.paidAt).toBeInstanceOf(Date)
    expect(state.account.balanceCents).toBe(700)
    expect(state.flows).toHaveLength(1)
    expect(state.flows[0]).toMatchObject({
      userId: USER_ID,
      type: 'spend',
      source: 'wallet_consume',
      amountCents: -300,
      balanceAfterCents: 700,
      relatedOrderNo: ORDER.orderNo,
    })
    expect(activation.activate).toHaveBeenCalledTimes(1)
    await server.close()
  })

  it('已 paid：幂等回执，不再扣款、不再写流水、不再激活', async () => {
    state.order = { ...ORDER, status: 'paid', paymentMethod: 'balance' }
    state.readQueue.push([state.order])
    state.readQueue.push([{ balance: 700 }])
    const res = await server.inject({
      method: 'POST',
      url: '/api/pay/balance',
      payload: { orderNo: ORDER.orderNo },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      paid: true,
      orderNo: ORDER.orderNo,
      balance: 700,
      idempotent: true,
    })
    expect(state.account.balanceCents).toBe(1000)
    expect(state.flows).toHaveLength(0)
    expect(activation.activate).not.toHaveBeenCalled()
    await server.close()
  })

  it('余额不足：402，订单仍 pending，余额与流水都不变', async () => {
    state.account = { balanceCents: 100 }
    queueOrder()
    const res = await server.inject({
      method: 'POST',
      url: '/api/pay/balance',
      payload: { orderNo: ORDER.orderNo },
    })

    expect(res.statusCode).toBe(402)
    expect(state.order?.status).toBe('pending')
    expect(state.account.balanceCents).toBe(100)
    expect(state.flows).toHaveLength(0)
    expect(activation.activate).not.toHaveBeenCalled()
    await server.close()
  })

  it('非本人订单：403，不进入事务', async () => {
    state.order = { ...ORDER, userId: '00000000-0000-4000-8000-000000000other' }
    queueOrder()
    const res = await server.inject({
      method: 'POST',
      url: '/api/pay/balance',
      payload: { orderNo: ORDER.orderNo },
    })

    expect(res.statusCode).toBe(403)
    expect(state.order?.status).toBe('pending')
    expect(state.account.balanceCents).toBe(1000)
    expect(state.flows).toHaveLength(0)
    await server.close()
  })

  it('激活失败：钱已扣、订单已 paid，回执 activated=false 并带 warning', async () => {
    queueOrder()
    queueOrder()
    activation.activate.mockRejectedValueOnce(new Error('订阅服务超时'))
    const res = await server.inject({
      method: 'POST',
      url: '/api/pay/balance',
      payload: { orderNo: ORDER.orderNo },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      paid: true,
      orderNo: ORDER.orderNo,
      balance: 700,
      activated: false,
      warning: '权益发放延迟,请联系客服',
    })
    expect(state.order?.status).toBe('paid')
    expect(state.account.balanceCents).toBe(700)
    expect(state.flows).toHaveLength(1)
    await server.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
