// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * POST /api/payment/usdt/order/:id/submit-tx 回归：
 * 归属校验、非本人订单 404、二次提交幂等、交易哈希形态按网络拦截、正常提交走服务端链上取证。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.CREDENTIALS_ENCRYPTION_KEY ??= 'a'.repeat(64)
  process.env.REDIS_URL ??= 'redis://localhost:6379'
})

const mocks = vi.hoisted(() => ({
  authUserId: 'u1' as string | null,
  getDetail: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAuth: async (request: { userId?: string }) => {
    if (mocks.authUserId) request.userId = mocks.authUserId
  },
  requireAdmin: async () => undefined,
}))

vi.mock('../src/services/payment-usdt-service.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/payment-usdt-service.js')>()
  return {
    ...actual,
    getUsdtPaymentDetail: mocks.getDetail,
    confirmUsdtPaymentWithOnChainCheck: mocks.confirm,
  }
})

const paymentUsdtRoutes = (await import('../src/routes/payment-usdt.js')).default

let server: FastifyInstance
beforeAll(async () => {
  server = Fastify({ logger: false })
  server.register(paymentUsdtRoutes, { prefix: '/api' })
  await server.ready()
})
afterAll(async () => {
  await server.close()
})
beforeEach(() => {
  mocks.authUserId = 'u1'
  mocks.getDetail.mockReset()
  mocks.confirm.mockReset()
})

const TRON_OK_HASH = 'a'.repeat(64)
const EVM_OK_HASH = '0x' + 'b'.repeat(64)

function submit(orderId: string, txHash: string, userId = 'u1') {
  return server.inject({
    method: 'POST',
    url: `/api/payment/usdt/order/${orderId}/submit-tx`,
    headers: { authorization: `Bearer ${userId}` },
    payload: { txHash },
  })
}

describe('POST /payment/usdt/order/:id/submit-tx', () => {
  it('未登录 ⇒ 401', async () => {
    mocks.authUserId = null
    const res = await submit('USDT1', TRON_OK_HASH)
    expect(res.statusCode).toBe(401)
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('订单不存在或不属于当前用户 ⇒ 404，不触发链上取证', async () => {
    mocks.getDetail.mockResolvedValue(null)
    const res = await submit('USDT404', TRON_OK_HASH)
    expect(res.statusCode).toBe(404)
    expect(mocks.getDetail).toHaveBeenCalledWith('USDT404', 'u1')
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('已确认订单 ⇒ 幂等返回 confirmed，不再调用取证', async () => {
    mocks.getDetail.mockResolvedValue({
      orderId: 'USDT1',
      userId: 'u1',
      network: 'BSC_USDC',
      status: 'confirmed',
      txHash: EVM_OK_HASH,
    })
    const res = await submit('USDT1', EVM_OK_HASH)
    expect(res.statusCode).toBe(200)
    const body = res.json() as { code: number; data: { status: string; txHash: string } }
    expect(body.code).toBe(0)
    expect(body.data).toMatchObject({ status: 'confirmed', txHash: EVM_OK_HASH })
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('TRC20 收到 0x 前缀哈希 ⇒ 400 给出格式提示，不触发取证', async () => {
    mocks.getDetail.mockResolvedValue({
      orderId: 'USDT2',
      userId: 'u1',
      network: 'TRC20',
      status: 'pending',
      txHash: null,
    })
    const res = await submit('USDT2', '0x' + 'c'.repeat(64))
    expect(res.statusCode).toBe(400)
    expect(res.body).toContain('64 位十六进制')
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('EVM 链哈希格式错误 ⇒ 400 给出提示，不触发取证', async () => {
    mocks.getDetail.mockResolvedValue({
      orderId: 'USDT3',
      userId: 'u1',
      network: 'BSC_USDT',
      status: 'pending',
      txHash: null,
    })
    const res = await submit('USDT3', 'd'.repeat(64))
    expect(res.statusCode).toBe(400)
    expect(res.body).toContain('0x 开头')
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('合法哈希提交 pending 订单 ⇒ 调用服务端取证并在通过时返回 confirmed', async () => {
    mocks.getDetail.mockResolvedValue({
      orderId: 'USDT4',
      userId: 'u1',
      network: 'ERC20_USDC',
      status: 'pending',
      txHash: null,
    })
    mocks.confirm.mockResolvedValue({
      orderId: 'USDT4',
      status: 'confirmed',
      tokensCredited: 1234,
      fiatCreditedCents: 1234,
    })
    const res = await submit('USDT4', EVM_OK_HASH)
    expect(res.statusCode).toBe(200)
    expect(mocks.confirm).toHaveBeenCalledWith('USDT4', EVM_OK_HASH)
    const body = res.json() as { data: { status: string; fiatCreditedCents: number } }
    expect(body.data).toMatchObject({ status: 'confirmed', fiatCreditedCents: 1234 })
  })

  it('过期订单提交合法哈希且链上取证未通过 ⇒ 返回 200 pendingReason，由客户端展示原因', async () => {
    mocks.getDetail.mockResolvedValue({
      orderId: 'USDT5',
      userId: 'u1',
      network: 'TRC20',
      status: 'expired',
      txHash: null,
    })
    mocks.confirm.mockResolvedValue({
      orderId: 'USDT5',
      status: 'expired',
      tokensCredited: 0,
      pendingReason: '链上实收金额与订单金额不一致(超付/少付),拒绝按客户端金额入账',
    })
    const res = await submit('USDT5', TRON_OK_HASH)
    expect(res.statusCode).toBe(200)
    const body = res.json() as { data: { status: string; pendingReason?: string } }
    expect(body.data.status).toBe('expired')
    expect(body.data.pendingReason).toContain('金额不一致')
  })
})

describe('POST /api/admin/payment/usdt/orders/:id/verify-tx', () => {
  function adminVerify(orderId: string, txHash: string) {
    return server.inject({
      method: 'POST',
      url: `/api/admin/payment/usdt/orders/${orderId}/verify-tx`,
      payload: { txHash },
    })
  }

  it('管理员人工核对走同一链上取证链路，按订单 ID 查单（不限定用户）', async () => {
    mocks.getDetail.mockResolvedValue({
      orderId: 'USDTADMIN1',
      userId: 'u9',
      network: 'BSC_USDT',
      status: 'pending',
      txHash: null,
    })
    mocks.confirm.mockResolvedValue({
      orderId: 'USDTADMIN1',
      status: 'confirmed',
      tokensCredited: 500,
      fiatCreditedCents: 500,
    })
    const res = await adminVerify('USDTADMIN1', EVM_OK_HASH)
    expect(res.statusCode).toBe(200)
    expect(mocks.getDetail).toHaveBeenCalledWith('USDTADMIN1', undefined)
    expect(mocks.confirm).toHaveBeenCalledWith('USDTADMIN1', EVM_OK_HASH)
  })

  it('管理员核对不存在的订单 ⇒ 404 且不触发取证', async () => {
    mocks.getDetail.mockResolvedValue(null)
    const res = await adminVerify('USDTADMIN404', TRON_OK_HASH)
    expect(res.statusCode).toBe(404)
    expect(mocks.confirm).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
