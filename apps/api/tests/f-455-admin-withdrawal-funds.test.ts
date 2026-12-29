// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * F-455 回归锁(2026-11-13,缺陷票 docs/tickets/2026-11/findings-api.md#F-455)。
 *
 * 病灶:POST /api/admin/shop/withdrawals 直插 withdrawal_flows,不校验也不扣减用户可用余额
 * (还可自定 status);DELETE /:id 直接删行,申请时已扣的 token 与已冻结额双双蒸发。
 *
 * 本文件锁:
 *   ① 新增:事务内校验余额并 tokenQuantity -= amount / frozenQuantity += amount,写 CONSUME 负向流水;
 *   ② 余额不足:409,零写库(不建单、不扣款);
 *   ③ 新增时指定非 pending 状态:400,零写库(禁止凭空造出已完成提现单);
 *   ④ 删除 pending:按申请额退回可用余额并释放冻结;
 *   ⑤ 重复删除:200 deleted=false,不重复退款(幂等);
 *   ⑥ 已完成的提现单:409,不删除也不退款。
 *
 * 只 mock db / requireAdmin,用状态化假事务驱动真实路由,不连真实 PG。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import type { PgDialect } from 'drizzle-orm/pg-core'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
})

const H = vi.hoisted(() => ({
  userId: '11111111-1111-4111-8111-111111111111',
  adminId: '22222222-2222-4222-8222-222222222222',
  account: { balanceCents: 0, frozenCents: 0 },
  flows: [] as Array<Record<string, unknown>>,
  tokenFlows: [] as Array<Record<string, unknown>>,
  seq: 0,
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async (request: { userId?: string }) => {
    request.userId = H.adminId
  }),
}))

/**
 * 状态化假 DB:按 drizzle 表名分派,把 SQL 模板里的增减量落到内存账本,
 * 并复刻 DB 级 WHERE(token_quantity/frozen_quantity >= 阈值)的守卫语义。
 */
vi.mock('../src/db/index.js', async () => {
  const { PgDialect } = await import('drizzle-orm/pg-core')
  const dialect = new PgDialect()
  const tableName = (table: unknown): string =>
    (table as Record<symbol, string> | undefined)?.[Symbol.for('drizzle:Name')] ?? ''

  function compile(node: unknown) {
    return dialect.sqlToQuery(node as Parameters<PgDialect['sqlToQuery']>[0])
  }
  function numbersIn(node: unknown): number[] {
    return compile(node).params.filter((p): p is number => typeof p === 'number')
  }
  function stringsIn(node: unknown): string[] {
    return compile(node).params.filter((p): p is string => typeof p === 'string')
  }
  function applyExpr(expr: unknown, current: number): number {
    if (typeof expr === 'number') return expr
    if (!expr || typeof expr !== 'object') return current
    const compiled = compile(expr)
    const nums = compiled.params.filter((p): p is number => typeof p === 'number')
    const amount = nums.length > 0 ? nums[nums.length - 1]! : 0
    if (/\+\s*\$\d+/.test(compiled.sql)) return current + amount
    if (/-\s*\$\d+/.test(compiled.sql)) return current - amount
    return current
  }

  function selectRows(table: string): unknown[] {
    if (table === 'zhihui_value_accounts') return [{ userId: H.userId, ...H.account, updatedAt: new Date() }]
    if (table === 'withdrawal_flows') return H.flows.map((f) => ({ ...f }))
    return []
  }

  function tableQuery(table: string) {
    const settle = {
      for: () => settle,
      limit: async () => selectRows(table),
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(selectRows(table)).then(resolve, reject),
    }
    return {
      where: () => settle,
      for: () => settle,
      limit: async () => selectRows(table),
      then: settle.then,
    }
  }

  function applyMarginUpdate(values: Record<string, unknown>, condition: unknown): unknown[] {
    const cond = compile(condition)
    const threshold = numbersIn(condition)[0] ?? 0
    // DB 级 WHERE:守卫列余额不足 ⇒ 0 行(防超发)
    if (/balance_cents/.test(cond.sql) && H.account.balanceCents < threshold) return []
    if (/frozen_cents/.test(cond.sql) && H.account.frozenCents < threshold) return []
    const nextToken =
      values.balanceCents === undefined
        ? H.account.balanceCents
        : applyExpr(values.balanceCents, H.account.balanceCents)
    const nextFrozen =
      values.frozenCents === undefined
        ? H.account.frozenCents
        : applyExpr(values.frozenCents, H.account.frozenCents)
    if (nextToken < 0 || nextFrozen < 0) return []
    H.account.balanceCents = nextToken
    H.account.frozenCents = nextFrozen
    return [{ userId: H.userId, balanceCents: nextToken, frozenCents: nextFrozen }]
  }

  const db = {
    select: () => ({ from: (table: unknown) => tableQuery(tableName(table)) }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: (condition: unknown) => {
          const name = tableName(table)
          let rows: unknown[] = []
          if (name === 'zhihui_value_accounts') rows = applyMarginUpdate(values, condition)
          if (name === 'withdrawal_flows') {
            const ids = stringsIn(condition)
            const nums = numbersIn(condition)
            const flow = H.flows.find(
              (f) => ids.includes(f.id as string) && nums.includes(f.status as number),
            )
            if (flow) {
              Object.assign(flow, values)
              rows = [{ ...flow }]
            }
          }
          const pending = Promise.resolve(rows) as Promise<unknown[]> & {
            returning: (selector?: unknown) => Promise<unknown[]>
          }
          pending.returning = async (selector?: unknown) => {
            if (name !== 'zhihui_value_accounts' || !selector) return rows
            return rows.map((r) => ({
              balanceCents: (r as { balanceCents: number }).balanceCents,
            }))
          }
          return pending
        },
      }),
    }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        const name = tableName(table)
        const rows: unknown[] = []
        if (name === 'withdrawal_flows') {
          const row = { id: `flow-${++H.seq}`, createdAt: new Date(), ...values }
          H.flows.push(row)
          rows.push(row)
        } else if (name === 'zhihui_value_transactions') {
          H.tokenFlows.push(values)
        }
        const pending = Promise.resolve(rows) as Promise<unknown[]> & {
          returning: () => Promise<unknown[]>
        }
        pending.returning = async () => rows
        return pending
      },
    }),
    delete: (table: unknown) => ({
      where: async (condition: unknown) => {
        if (tableName(table) !== 'withdrawal_flows') return []
        const ids = stringsIn(condition)
        H.flows = H.flows.filter((f) => !ids.includes(f.id as string))
        return ids.map((id) => ({ id }))
      },
    }),
    execute: async () => [],
    transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  }
  return { db, dbRead: db, dbClient: {} }
})

import { adminShopRoutes, withdrawalStatusForAdmin } from '../src/routes/admin-shop-routes.js'

const AUTH = { authorization: 'Bearer admin-token' }

describe('F-455 管理端新增/删除提现单必须与资金动作对称', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(adminShopRoutes, { prefix: '/api/admin' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    H.account = { balanceCents: 0, frozenCents: 0 }
    H.flows = []
    H.tokenFlows = []
    H.seq = 0
  })

  const post = (payload: Record<string, unknown>) =>
    app.inject({
      method: 'POST',
      url: '/api/admin/shop/withdrawals',
      headers: AUTH,
      payload,
    })

  const del = (id: string) =>
    app.inject({
      method: 'DELETE',
      url: `/api/admin/shop/withdrawals/${id}`,
      headers: AUTH,
    })

  it('① 新增:可用余额扣减、等额冻结,并写 CONSUME 负向流水', async () => {
    H.account = { balanceCents: 1000, frozenCents: 0 }

    const res = await post({
      user: H.userId,
      amount: 300,
      channel: 'alipay',
      account: 'acc@alipay.com',
    })

    expect(res.statusCode).toBe(201)
    expect(H.account).toEqual({ balanceCents: 700, frozenCents: 300 })
    expect(H.flows).toHaveLength(1)
    expect(H.flows[0]).toMatchObject({
      userId: H.userId,
      amount: 300,
      originalAmount: 300,
      status: 0,
      method: 'alipay',
    })
    expect(String(H.flows[0]!.partnerTradeNo)).toMatch(/^ADMWD\d+-/)
    const ledger = H.tokenFlows.find((f) => f.description === '管理端提现申请')
    expect(ledger).toMatchObject({ type: 'transfer', source: 'withdraw', amountCents: -300, balanceAfterCents: 700 })
  })

  it('② 余额不足:409,且零写库(不建单、不扣款)', async () => {
    H.account = { balanceCents: 200, frozenCents: 0 }

    const res = await post({
      user: H.userId,
      amount: 300,
      channel: 'alipay',
      account: 'acc@alipay.com',
    })

    expect(res.statusCode).toBe(409)
    expect(res.json().code).toBe(409)
    expect(H.account).toEqual({ balanceCents: 200, frozenCents: 0 })
    expect(H.flows).toHaveLength(0)
    expect(H.tokenFlows).toHaveLength(0)
  })

  it('③ 新增时指定非 pending 状态:400,零写库', async () => {
    H.account = { balanceCents: 1000, frozenCents: 0 }

    const res = await post({
      user: H.userId,
      amount: 300,
      channel: 'alipay',
      account: 'acc@alipay.com',
      status: 'completed',
    })

    expect(res.statusCode).toBe(400)
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })
    expect(H.flows).toHaveLength(0)
  })

  it('④ 删除 pending:退回可用余额并释放冻结', async () => {
    H.account = { balanceCents: 700, frozenCents: 300 }
    H.flows = [
      {
        id: '33333333-3333-4333-8333-333333333333',
        userId: H.userId,
        amount: 300,
        fee: 0,
        originalAmount: 300,
        status: 0,
      },
    ]

    const res = await del('33333333-3333-4333-8333-333333333333')

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ id: '33333333-3333-4333-8333-333333333333', deleted: true })
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })
    expect(H.flows).toHaveLength(0)
  })

  it('⑤ 重复删除幂等:第二次 deleted=false,不再重复退款', async () => {
    H.account = { balanceCents: 700, frozenCents: 300 }
    H.flows = [
      {
        id: '44444444-4444-4444-8444-444444444444',
        userId: H.userId,
        amount: 300,
        fee: 0,
        originalAmount: 300,
        status: 0,
      },
    ]

    const first = await del('44444444-4444-4444-8444-444444444444')
    expect(first.statusCode).toBe(200)
    expect(first.json().data.deleted).toBe(true)
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })

    const second = await del('44444444-4444-4444-8444-444444444444')
    expect(second.statusCode).toBe(200)
    expect(second.json().data.deleted).toBe(false)
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })
  })

  it('⑥ 已完成的提现单:409,不删除也不退款', async () => {
    H.account = { balanceCents: 700, frozenCents: 300 }
    H.flows = [
      {
        id: '55555555-5555-4555-8555-555555555555',
        userId: H.userId,
        amount: 300,
        fee: 0,
        originalAmount: 300,
        status: 2,
      },
    ]

    const res = await del('55555555-5555-4555-8555-555555555555')

    expect(res.statusCode).toBe(409)
    expect(res.json().code).toBe(409)
    expect(H.account).toEqual({ balanceCents: 700, frozenCents: 300 })
    expect(H.flows).toHaveLength(1)
  })

  it('⑦ 驳回 pending:按毛额(到账额+手续费)退款,手续费不蒸发', async () => {
    // 申请 306：可用扣 306，冻结 300，手续费 6；驳回必须退 306，而不是只退 300。
    H.account = { balanceCents: 694, frozenCents: 300 }
    H.flows = [
      {
        id: '66666666-6666-4666-8666-666666666666',
        userId: H.userId,
        amount: 300,
        fee: 6,
        originalAmount: 306,
        status: 0,
      },
    ]

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/shop/withdrawals/66666666-6666-4666-8666-666666666666/reject',
      headers: AUTH,
      payload: { notes: '账户异常' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({ status: 'rejected' })
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })
    expect(H.flows[0]!.status).toBe(3)
    expect(H.flows[0]!.rejectReason).toBe('账户异常')
    expect(H.flows[0]!.failureKind).toBe('rejected')
    expect(H.flows[0]!.failedBy).toBe(H.adminId)
    expect(H.flows[0]!.failedAt).toBeInstanceOf(Date)
  })

  it('⑧ 已审批登记失败:按毛额退回可用余额,不再动已释放的冻结', async () => {
    // 审批后 frozen 已释放：可用 694、冻结 0；失败应退回 306，而不是只退 300。
    H.account = { balanceCents: 694, frozenCents: 0 }
    H.flows = [
      {
        id: '77777777-7777-4777-8777-777777777777',
        userId: H.userId,
        amount: 300,
        fee: 6,
        originalAmount: 306,
        status: 1,
      },
    ]

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/shop/withdrawals/77777777-7777-4777-8777-777777777777/fail',
      headers: AUTH,
      payload: { reason: '银行退回', returnReference: 'BANK-RET-20261129-001' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      status: 'failed',
      reason: '银行退回',
      failureReason: '银行退回',
      returnReference: 'BANK-RET-20261129-001',
    })
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })
    expect(H.flows[0]!.status).toBe(3)
    expect(H.flows[0]!.rejectReason).toBeNull()
    expect(H.flows[0]!.failureReason).toBe('银行退回')
    expect(H.flows[0]!.failureKind).toBe('payout_failed')
    expect(H.flows[0]!.returnReference).toBe('BANK-RET-20261129-001')
    expect(H.flows[0]!.failedBy).toBe(H.adminId)
    expect(H.flows[0]!.failedAt).toBeInstanceOf(Date)
  })

  it('⑨ 失败登记幂等,不重复退款;已完成单 409', async () => {
    H.account = { balanceCents: 694, frozenCents: 0 }
    H.flows = [
      {
        id: '88888888-8888-4888-8888-888888888888',
        userId: H.userId,
        amount: 300,
        fee: 6,
        originalAmount: 306,
        status: 1,
      },
    ]
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/admin/shop/withdrawals/88888888-8888-4888-8888-888888888888/fail',
          headers: AUTH,
          payload: { reason: '渠道拒绝', returnReference: 'CH-RET-20261129-001' },
        })
      ).statusCode,
    ).toBe(200)
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })

    const again = await app.inject({
      method: 'POST',
      url: '/api/admin/shop/withdrawals/88888888-8888-4888-8888-888888888888/fail',
      headers: AUTH,
      payload: { reason: '渠道拒绝' },
    })
    expect(again.statusCode).toBe(200)
    expect(again.json().data).toMatchObject({
      idempotent: true,
      status: 'failed',
      returnReference: 'CH-RET-20261129-001',
    })
    expect(H.account).toEqual({ balanceCents: 1000, frozenCents: 0 })

    H.account = { balanceCents: 700, frozenCents: 0 }
    H.flows = [
      {
        id: '99999999-9999-4999-8999-999999999999',
        userId: H.userId,
        amount: 300,
        fee: 6,
        originalAmount: 306,
        status: 2,
      },
    ]
    const completed = await app.inject({
      method: 'POST',
      url: '/api/admin/shop/withdrawals/99999999-9999-4999-8999-999999999999/fail',
      headers: AUTH,
      payload: { reason: '银行退回' },
    })
    expect(completed.statusCode).toBe(409)
    expect(H.account).toEqual({ balanceCents: 700, frozenCents: 0 })
    expect(H.flows[0]!.status).toBe(2)
  })

  it('⑩ 失败原因过短、额外字段或待审核单均拒绝,零退款', async () => {
    H.account = { balanceCents: 694, frozenCents: 300 }
    H.flows = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        userId: H.userId,
        amount: 300,
        fee: 6,
        originalAmount: 306,
        status: 0,
      },
    ]
    const url = '/api/admin/shop/withdrawals/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/fail'
    const short = await app.inject({
      method: 'POST',
      url,
      headers: AUTH,
      payload: { reason: 'ab' },
    })
    expect(short.statusCode).toBe(400)
    const extra = await app.inject({
      method: 'POST',
      url,
      headers: AUTH,
      payload: { reason: '银行退回', status: 'completed' },
    })
    expect(extra.statusCode).toBe(400)
    const badRef = await app.inject({
      method: 'POST',
      url,
      headers: AUTH,
      payload: { reason: '银行退回', returnReference: 'ab' },
    })
    expect(badRef.statusCode).toBe(400)
    const pending = await app.inject({
      method: 'POST',
      url,
      headers: AUTH,
      payload: { reason: '银行退回' },
    })
    expect(pending.statusCode).toBe(409)
    expect(H.account).toEqual({ balanceCents: 694, frozenCents: 300 })
    expect(H.flows[0]!.status).toBe(0)
  })

  it('⑪ 同为 status=3 时，后台按 failureKind 区分失败与驳回', () => {
    expect(withdrawalStatusForAdmin(3, 'payout_failed')).toBe('failed')
    expect(withdrawalStatusForAdmin(3, 'rejected')).toBe('rejected')
    // 旧数据没有 failure_kind，继续按历史驳回展示，避免把老单误标成“失败”
    expect(withdrawalStatusForAdmin(3, null)).toBe('rejected')
    expect(withdrawalStatusForAdmin(4, null)).toBe('rejected')
    expect(withdrawalStatusForAdmin(2, null)).toBe('completed')
  })
})
