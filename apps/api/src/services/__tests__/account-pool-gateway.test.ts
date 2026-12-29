// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../plugins/internal-service-ticket.js', () => ({
  INTERNAL_TICKET_HEADER: 'x-internal-service-ticket',
  createRedisReplayStore: vi.fn(() => ({ consume: async () => 'consumed' })),
  verifyInternalServiceTicket: vi.fn(),
}))

import { verifyInternalServiceTicket } from '../../plugins/internal-service-ticket.js'
import {
  acceptAccountPoolServiceTicket,
  ACCOUNT_POOL_SERVICE_SUBJECT,
  isAccountPoolOnly,
  isNoAiFallback,
} from '../account-pool-gateway.js'

describe('admin 账号池只走反代', () => {
  it('头值为 1 时禁止回打 ai-service', () => {
    expect(isAccountPoolOnly({ 'x-ihui-account-pool-only': '1' })).toBe(true)
  })

  it('没有这个头时保持原兜底', () => {
    expect(isAccountPoolOnly({})).toBe(false)
    expect(isAccountPoolOnly(undefined)).toBe(false)
    expect(isAccountPoolOnly({ 'x-ihui-account-pool-only': '0' })).toBe(false)
  })

  it('relay 专用禁回落头独立识别且不触发票闸', () => {
    expect(isNoAiFallback({ 'x-ihui-no-ai-fallback': '1' })).toBe(true)
    expect(isNoAiFallback({ 'x-ihui-account-pool-only': '1' })).toBe(false)
    expect(isNoAiFallback(undefined)).toBe(false)
  })
})

describe('内部票放行运营号池', () => {
  const verify = vi.mocked(verifyInternalServiceTicket)

  beforeEach(() => {
    verify.mockReset()
  })

  function call(headers: Record<string, string>) {
    const request = {
      headers,
      url: '/v1/chat/completions',
      server: { redis: { set: async () => 'OK' } },
      log: { warn: () => undefined },
      accountPoolServiceCall: false,
    }
    const reply = {
      statusCode: 0,
      body: undefined as unknown,
      status(code: number) {
        this.statusCode = code
        return this
      },
      send(body: unknown) {
        this.body = body
        return this
      },
    }
    // preHandlerAsyncHookHandler 的签名带 this: FastifyInstance，直接调用会被判
    // 「this context of type 'void'」(TS2684)；这里把它还原成普通函数形态再调，
    // 断言的仍是函数本身的行为，没有为测试改生产签名。
    const run = acceptAccountPoolServiceTicket as unknown as (
      req: typeof request,
      rep: typeof reply,
    ) => Promise<void>
    return run(request, reply).then(() => ({ request, reply }))
  }

  it('没有只走账号池的头时不验票', async () => {
    const { request, reply } = await call({})
    expect(verify).not.toHaveBeenCalled()
    expect(request.accountPoolServiceCall).toBe(false)
    expect(reply.statusCode).toBe(0)
  })

  it('有头但没有票时拒绝，不改认用户密钥', async () => {
    const { request, reply } = await call({ 'x-ihui-account-pool-only': '1' })
    expect(verify).not.toHaveBeenCalled()
    expect(request.accountPoolServiceCall).toBe(false)
    expect(reply.statusCode).toBe(401)
  })

  it('ai-service 的票通过后标记为服务调用', async () => {
    verify.mockResolvedValue({
      ok: true,
      consumed: true,
      userId: ACCOUNT_POOL_SERVICE_SUBJECT,
      scope: 'account-pool-chat',
      jti: 'j',
      remainingSeconds: 30,
    })
    const { request, reply } = await call({
      'x-ihui-account-pool-only': '1',
      'x-internal-service-ticket': 'signed-ticket',
    })
    expect(request.accountPoolServiceCall).toBe(true)
    expect(reply.statusCode).toBe(0)
  })

  it('别的主体即使票签名对也不放行', async () => {
    verify.mockResolvedValue({
      ok: true,
      consumed: true,
      userId: 'service:someone-else',
      scope: 'account-pool-chat',
      jti: 'j',
      remainingSeconds: 30,
    })
    const { request, reply } = await call({
      'x-ihui-account-pool-only': '1',
      'x-internal-service-ticket': 'signed-ticket',
    })
    expect(request.accountPoolServiceCall).toBe(false)
    expect(reply.statusCode).toBe(401)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
