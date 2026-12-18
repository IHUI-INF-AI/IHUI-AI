// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify from 'fastify'
import { sql, eq } from 'drizzle-orm'
import { db } from '../src/db/index.js'
import { users, userMargins, tokenFlows, commissionFlows } from '@ihui/database'
import {
  mockAuthenticate,
  setMockUser,
  setMockUnauthorized,
  resetMockAuth,
} from './helpers/mock-auth.js'
import { addStoredBankCard, listStoredBankCards } from '../src/services/bank-card-store.js'
import type { BankCardStoreError } from '../src/services/bank-card-store.js'

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: (...args: unknown[]) => mockAuthenticate(...args),
  requireActiveUser: vi.fn(),
}))

const walletRoutes = (await import('../src/routes/wallet.js')).default

async function createUser(phone: string, nickname?: string) {
  const [row] = await db.insert(users).values({ phone, nickname }).returning()
  if (!row) throw new Error('wallet-routes.real.test.ts: 插入未返回行(row)')
  return row
}

async function createMargin(data: {
  userId: string
  tokenQuantity?: number
  frozenQuantity?: number
}) {
  const [row] = await db
    .insert(userMargins)
    .values({
      userId: data.userId,
      tokenQuantity: data.tokenQuantity ?? 0,
      frozenQuantity: data.frozenQuantity ?? 0,
    })
    .returning()
  if (!row) throw new Error('wallet-routes.real.test.ts: 插入未返回行(row)')
  return row
}

async function createFlow(data: {
  userId: string
  opType: number
  quantity: number
  balanceAfter?: number
  remark?: string
}) {
  const [row] = await db
    .insert(tokenFlows)
    .values({
      userId: data.userId,
      opType: data.opType,
      quantity: data.quantity,
      balanceAfter: data.balanceAfter ?? 0,
      remark: data.remark,
    })
    .returning()
  if (!row) throw new Error('wallet-routes.real.test.ts: 插入未返回行(row)')
  return row
}

async function createCommission(data: { userId: string; amount: number; status?: number }) {
  const [row] = await db
    .insert(commissionFlows)
    .values({
      beneficiaryId: data.userId,
      amount: data.amount,
      status: data.status ?? 1,
    })
    .returning()
  if (!row) throw new Error('wallet-routes.real.test.ts: 插入未返回行(row)')
  return row
}

describe('wallet-routes — 钱包需鉴权真实 DB 集成测试', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(walletRoutes, { prefix: '/api/wallet' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(async () => {
    resetMockAuth()
    // 2026-09-10 real-db CI:withdraw 走 applyWithdrawal 会写 withdrawal_flows,
    // 必须先清(否则 DELETE FROM users 撞 FK)
    await db.execute(sql`DELETE FROM withdrawal_flows`)
    await db.execute(sql`DELETE FROM commission_flows`)
    await db.execute(sql`DELETE FROM token_flows`)
    await db.execute(sql`DELETE FROM user_margins`)
    await db.execute(sql`DELETE FROM users WHERE is_system_admin = false`)
  })

  // =====================================================================
  // 鉴权
  // =====================================================================

  it('GET /api/wallet/balance — 未登录返回 401', async () => {
    setMockUnauthorized()
    const res = await server.inject({ method: 'GET', url: '/api/wallet/balance' })
    expect(res.statusCode).toBe(401)
  })

  it('POST /api/wallet/recharge — 未登录返回 401', async () => {
    setMockUnauthorized()
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/recharge',
      body: { amount: 100, payMethod: 'wechat' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('POST /api/wallet/withdraw — 未登录返回 401', async () => {
    setMockUnauthorized()
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 100, account: 'test', accountType: 'wechat' },
    })
    expect(res.statusCode).toBe(401)
  })

  // =====================================================================
  // GET /api/wallet/balance
  // =====================================================================

  it('GET /api/wallet/balance — 无 margin 记录返回全 0', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/balance' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.code).toBe(0)
    expect(body.data).toEqual({ balance: 0, frozenBalance: 0, totalRecharge: 0, totalWithdraw: 0 })
  })

  it('GET /api/wallet/balance — 返回余额 + 冻结 + 累计充值/提现', async () => {
    const user = await createUser('1001', '用户')
    await createMargin({ userId: user.id, tokenQuantity: 500, frozenQuantity: 100 })
    await createFlow({ userId: user.id, opType: 0, quantity: 1000, balanceAfter: 1000 })
    await createFlow({ userId: user.id, opType: 0, quantity: 500, balanceAfter: 1500 })
    await createFlow({ userId: user.id, opType: 1, quantity: -200, balanceAfter: 1300 })
    setMockUser(user.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/balance' })
    const body = res.json()
    expect(body.data.balance).toBe(500)
    expect(body.data.frozenBalance).toBe(100)
    expect(body.data.totalRecharge).toBe(1500)
    expect(body.data.totalWithdraw).toBe(200)
  })

  // =====================================================================
  // POST /api/wallet/recharge
  // =====================================================================

  it('POST /api/wallet/recharge — 成功创建充值订单号(不动余额)', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/recharge',
      body: { amount: 100, payMethod: 'wechat' },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.code).toBe(0)
    // 2026-09-10 real-db CI:generateOrderNumber = RC + 14 位时间戳 + 6 位随机大写数字
    // (charset 去除易混淆的 I/L/O/0/1),纯数字正则 /^RC\d+$/ 已过期
    expect(body.data.orderNo).toMatch(/^RC\d{14}[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/)
    expect(body.data.payUrl).toBeUndefined()

    // P0-1 契约:recharge 只创建订单号,余额增加只能走支付回调 → 不建 margin、不写流水
    const margins = await db.select().from(userMargins).where(eq(userMargins.userId, user.id))
    expect(margins).toHaveLength(0)
    const flows = await db.select().from(tokenFlows).where(eq(tokenFlows.userId, user.id))
    expect(flows).toHaveLength(0)
  })

  it('POST /api/wallet/recharge — 已有 margin 记录时余额不变(仅返回订单号)', async () => {
    const user = await createUser('1001', '用户')
    await createMargin({ userId: user.id, tokenQuantity: 200 })
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/recharge',
      body: { amount: 300, payMethod: 'alipay' },
    })
    const body = res.json()
    expect(body.code).toBe(0)
    expect(body.data.orderNo).toBeDefined()

    // 余额增加只能走支付回调,直接调 recharge 不改变 margin
    const [margin] = await db
      .select()
      .from(userMargins)
      .where(eq(userMargins.userId, user.id))
      .limit(1)
    expect(margin!.tokenQuantity).toBe(200)
  })

  it('POST /api/wallet/recharge — amount 缺失返回 400', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/recharge',
      body: { payMethod: 'wechat' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /api/wallet/recharge — amount <= 0 返回 400', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/recharge',
      body: { amount: 0, payMethod: 'wechat' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /api/wallet/recharge — 缺 payMethod 返回 400', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/recharge',
      body: { amount: 100 },
    })
    expect(res.statusCode).toBe(400)
  })

  // =====================================================================
  // POST /api/wallet/withdraw
  // =====================================================================

  it('POST /api/wallet/withdraw — 余额充足时成功提现(冻结 actualAmount)', async () => {
    const user = await createUser('1001', '用户')
    await createMargin({ userId: user.id, tokenQuantity: 1000 })
    // F-63:提现需同时满足"有可提现佣金"(事务内加锁复核)与 token 余额
    await createCommission({ userId: user.id, amount: 300 })
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 300, account: 'wechat_acc', accountType: 'wechat' },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.code).toBe(0)
    // 2026-09-10 real-db CI:withdraw 代理 applyWithdrawal,返回 withdrawal_flows 行:
    // fee = floor(amount*2%),actualAmount = amount - fee
    expect(body.data.originalAmount).toBe(300)
    expect(body.data.fee).toBe(6)
    expect(body.data.amount).toBe(294)
    expect(body.data.method).toBe('wechat')
    expect(body.data.status).toBe(0)

    // F-406:事务内原子执行 —— token 按毛额扣减(手续费含在申请毛额内),
    // 冻结只加净额 actualAmount。300 提现:fee=6、actual=294 ⇒ token 1000-300=700,frozen 0+294=294。
    const [margin] = await db
      .select()
      .from(userMargins)
      .where(eq(userMargins.userId, user.id))
      .limit(1)
    expect(margin!.tokenQuantity).toBe(700)
    expect(margin!.frozenQuantity).toBe(294)
  })

  it('POST /api/wallet/withdraw — 选择 bankCardId 时服务端解密完整卡号并按 bank 落库', async () => {
    const user = await createUser('1001', '用户')
    await createMargin({ userId: user.id, tokenQuantity: 1000 })
    await createCommission({ userId: user.id, amount: 300 })
    setMockUser(user.id)

    const addRes = await server.inject({
      method: 'POST',
      url: '/api/wallet/bank-cards',
      body: {
        number: '4111 1111 1111 1111',
        holder: '测试持卡人',
        bankName: '测试银行',
      },
    })
    expect(addRes.statusCode).toBe(201)
    const cardId = addRes.json().data.id as string

    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 300, accountType: 'bank', bankCardId: cardId },
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.data.method).toBe('bank')
    // 客户端只传 id；落库必须由服务端解密出完整卡号，而不是把 id/掩码当账号。
    expect(body.data.accountInfo.account).toBe('4111111111111111')
    expect(body.data.accountInfo.bankCardId).toBe(cardId)

    const [margin] = await db
      .select()
      .from(userMargins)
      .where(eq(userMargins.userId, user.id))
      .limit(1)
    expect(margin!.tokenQuantity).toBe(700)
    expect(margin!.frozenQuantity).toBe(294)
  })

  it('bank-card store — 跨连接并发新增同一卡号只落一张(事务级 advisory lock)', async () => {
    const user = await createUser('1001', '并发用户')
    const results = await Promise.allSettled([
      addStoredBankCard(user.id, {
        number: '4111111111111111',
        holder: '并发持卡人',
        bankName: '测试银行',
      }),
      addStoredBankCard(user.id, {
        number: '4111 1111 1111 1111',
        holder: '并发持卡人',
        bankName: '测试银行',
      }),
    ])
    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0]!.reason as BankCardStoreError).code).toBe('exists')

    const cards = await listStoredBankCards(user.id)
    expect(cards).toHaveLength(1)
    expect(cards[0]!.number).toBe('4111111111111111')
  })

  it('bank-card store — 并发新增两张默认卡后仍只有一张默认', async () => {
    const user = await createUser('1002', '默认卡并发用户')
    const results = await Promise.all([
      addStoredBankCard(user.id, {
        number: '4111111111111111',
        holder: '甲',
        bankName: '测试银行',
        isDefault: true,
      }),
      addStoredBankCard(user.id, {
        number: '5555555555554444',
        holder: '乙',
        bankName: '测试银行',
        isDefault: true,
      }),
    ])
    expect(results).toHaveLength(2)

    const cards = await listStoredBankCards(user.id)
    expect(cards).toHaveLength(2)
    expect(cards.filter((card) => card.isDefault)).toHaveLength(1)
  })

  it('POST /api/wallet/withdraw — 未绑定 bankCardId / 类型不匹配返回 400', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const missing = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 300, accountType: 'bank', bankCardId: 'not-exist' },
    })
    expect(missing.statusCode).toBe(400)

    const mismatch = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 300, accountType: 'wechat', bankCardId: 'not-exist' },
    })
    expect(mismatch.statusCode).toBe(400)
  })

  it('POST /api/wallet/withdraw — 余额不足返回 400', async () => {
    const user = await createUser('1001', '用户')
    await createMargin({ userId: user.id, tokenQuantity: 100 })
    // 佣金额度足够,确保 400 来自 token 冻结校验而不是资格门禁
    await createCommission({ userId: user.id, amount: 200 })
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 200, account: 'acc', accountType: 'wechat' },
    })
    expect(res.statusCode).toBe(400)
    const body = res.json()
    expect(body.message).toBe('可提现余额不足')
  })

  it('POST /api/wallet/withdraw — 冻结余额不影响可提现额度(仅校验 token_quantity)', async () => {
    const user = await createUser('1001', '用户')
    await createMargin({ userId: user.id, tokenQuantity: 500, frozenQuantity: 400 })
    await createCommission({ userId: user.id, amount: 200 })
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 200, account: 'acc', accountType: 'wechat' },
    })
    // 2026-09-10 real-db CI:applyWithdrawal 的原子校验是 token_quantity >= actualAmount,
    // 不扣减已冻结部分;token=500 ≥ 196(200-2% 手续费) → 提现成功。
    // F-406:token 按毛额扣减 ⇒ 500-200=300;冻结只加净额 196 ⇒ 400+196=596。
    expect(res.statusCode).toBe(201)
    const [margin] = await db
      .select()
      .from(userMargins)
      .where(eq(userMargins.userId, user.id))
      .limit(1)
    expect(margin!.tokenQuantity).toBe(300)
    expect(margin!.frozenQuantity).toBe(596)
  })

  it('POST /api/wallet/withdraw — 缺 amount 返回 400', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { account: 'acc', accountType: 'wechat' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /api/wallet/withdraw — 缺 account 返回 400', async () => {
    const user = await createUser('1001', '用户')
    setMockUser(user.id)
    const res = await server.inject({
      method: 'POST',
      url: '/api/wallet/withdraw',
      body: { amount: 100, accountType: 'wechat' },
    })
    expect(res.statusCode).toBe(400)
  })

  // =====================================================================
  // GET /api/wallet/recharge/records
  // =====================================================================

  it('GET /api/wallet/recharge/records — 返回充值记录', async () => {
    const user = await createUser('1001', '用户')
    await createFlow({ userId: user.id, opType: 0, quantity: 100, balanceAfter: 100 })
    await createFlow({ userId: user.id, opType: 0, quantity: 200, balanceAfter: 300 })
    await createFlow({ userId: user.id, opType: 1, quantity: -50, balanceAfter: 250 }) // 提现,不应出现
    setMockUser(user.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/recharge/records' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data.list).toHaveLength(2)
    expect(body.data.total).toBe(2)
    expect(body.data.list[0].type).toBe('recharge')
    expect(body.data.list[0].status).toBe('success')
  })

  it('GET /api/wallet/recharge/records — 按 userId 隔离', async () => {
    const userA = await createUser('1001', '用户A')
    const userB = await createUser('1002', '用户B')
    await createFlow({ userId: userA.id, opType: 0, quantity: 100 })
    await createFlow({ userId: userB.id, opType: 0, quantity: 200 })
    setMockUser(userA.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/recharge/records' })
    const body = res.json()
    expect(body.data.list).toHaveLength(1)
  })

  it('GET /api/wallet/recharge/records — 分页', async () => {
    const user = await createUser('1001', '用户')
    for (let i = 0; i < 5; i++) {
      await createFlow({ userId: user.id, opType: 0, quantity: 100 })
    }
    setMockUser(user.id)
    const res = await server.inject({
      method: 'GET',
      url: '/api/wallet/recharge/records?page=1&pageSize=2',
    })
    const body = res.json()
    expect(body.data.list).toHaveLength(2)
    expect(body.data.total).toBe(5)
  })

  // =====================================================================
  // GET /api/wallet/withdraw/records
  // =====================================================================

  it('GET /api/wallet/withdraw/records — 返回提现记录', async () => {
    const user = await createUser('1001', '用户')
    await createFlow({ userId: user.id, opType: 1, quantity: -100, balanceAfter: 400 })
    await createFlow({ userId: user.id, opType: 0, quantity: 500, balanceAfter: 900 }) // 充值,不应出现
    setMockUser(user.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/withdraw/records' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data.list).toHaveLength(1)
    expect(body.data.list[0].type).toBe('withdraw')
    expect(body.data.list[0].amount).toBe(100) // abs(-100)
    expect(body.data.list[0].status).toBe('pending')
  })

  it('GET /api/wallet/withdraw/records — 按 userId 隔离', async () => {
    const userA = await createUser('1001', '用户A')
    const userB = await createUser('1002', '用户B')
    await createFlow({ userId: userA.id, opType: 1, quantity: -100 })
    await createFlow({ userId: userB.id, opType: 1, quantity: -200 })
    setMockUser(userA.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/withdraw/records' })
    const body = res.json()
    expect(body.data.list).toHaveLength(1)
  })

  it('响应格式符合 { code, message, data } 规范', async () => {
    const user = await createUser('1001', '格式校验')
    setMockUser(user.id)
    const res = await server.inject({ method: 'GET', url: '/api/wallet/balance' })
    const body = res.json()
    expect(body).toHaveProperty('code')
    expect(body).toHaveProperty('message')
    expect(body).toHaveProperty('data')
    expect(body.code).toBe(0)
    expect(body.message).toBe('success')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
