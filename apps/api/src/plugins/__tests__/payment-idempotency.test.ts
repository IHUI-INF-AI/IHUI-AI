// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Q1-C1 支付幂等最小闭环:锁状态机、故障档位与重复回调的回归夹具。
//
// 这里不拉真实 Redis,也不拉真实支付网关;只把插件对 Redis 的契约( SET NX / GET / DEL )
// 做成内存假实现,逐条钉住「重复回调不会二次处理」的四条路径:
//   1. new → processing → completed,重复请求拿缓存结果;
//   2. fail 释放锁,平台重试可重新获取;
//   3. Redis 故障返回 unknown(fail-closed),不能当已完成;
//   4. 损坏记录按未知状态恢复,不把解析异常当 Redis 故障。
import Fastify from 'fastify'
import { describe, expect, it } from 'vitest'
import { paymentIdempotency } from '../payment-idempotency.js'

type Entry = { value: string; ttl?: number }

class FakeRedis {
  store = new Map<string, Entry>()
  failSet = false
  failGet = false
  failDel = false
  lastTtl: number | undefined

  async set(key: string, value: string, ...args: unknown[]): Promise<'OK' | null> {
    if (this.failSet) throw new Error('redis set failed')
    const nx = args.includes('NX')
    const exIndex = args.indexOf('EX')
    const ttl = exIndex >= 0 ? Number(args[exIndex + 1]) : undefined
    if (nx && this.store.has(key)) return null
    this.store.set(key, { value, ttl })
    this.lastTtl = ttl
    return 'OK'
  }

  async get(key: string): Promise<string | null> {
    if (this.failGet) throw new Error('redis get failed')
    return this.store.get(key)?.value ?? null
  }

  async del(key: string): Promise<number> {
    if (this.failDel) throw new Error('redis del failed')
    return this.store.delete(key) ? 1 : 0
  }

  /** 只实现损坏记录恢复脚本的 compare-and-set 语义,其余脚本调用即报错。 */
  async eval(
    _script: string,
    _numKeys: number,
    key: string,
    expected: string,
    next: string,
    ttl: string,
  ): Promise<number> {
    const current = this.store.get(key)
    if (!current || current.value !== expected) return 0
    this.store.set(key, { value: next, ttl: Number(ttl) })
    this.lastTtl = Number(ttl)
    return 1
  }
}

async function buildApp(redis: FakeRedis) {
  const app = Fastify({ logger: false })
  app.decorate('redis', redis as never)
  await app.register(paymentIdempotency)
  return app
}

describe('payment-idempotency 锁状态机', () => {
  it('首次 acquire 为 new,重复 acquire 为 processing,complete 后重复请求拿缓存结果', async () => {
    const redis = new FakeRedis()
    const app = await buildApp(redis)

    await expect(app.paymentIdempotency.acquire('ORDER-1', 'IDEM-1')).resolves.toMatchObject({
      status: 'new',
    })
    await expect(app.paymentIdempotency.acquire('ORDER-1', 'IDEM-1')).resolves.toMatchObject({
      status: 'processing',
      retryAfterMs: 5000,
    })

    await app.paymentIdempotency.complete('ORDER-1', 'IDEM-1', { ok: true })
    await expect(app.paymentIdempotency.acquire('ORDER-1', 'IDEM-1')).resolves.toMatchObject({
      status: 'completed',
      cachedResult: { ok: true },
    })

    await app.close()
  })

  it('processing 锁用短 TTL(600s),不占用 completed 的 24h 缓存寿命', async () => {
    const redis = new FakeRedis()
    const app = await buildApp(redis)

    await app.paymentIdempotency.acquire('ORDER-2', 'IDEM-2')
    expect(redis.lastTtl).toBe(600)

    await app.paymentIdempotency.complete('ORDER-2', 'IDEM-2', { ok: true })
    expect(redis.lastTtl).toBe(86400)

    await app.close()
  })

  it('fail 释放锁后,平台重试可重新 acquire 为 new', async () => {
    const redis = new FakeRedis()
    const app = await buildApp(redis)

    await app.paymentIdempotency.acquire('ORDER-3', 'IDEM-3')
    await app.paymentIdempotency.fail('ORDER-3', 'IDEM-3', 'side effect failed')
    await expect(app.paymentIdempotency.acquire('ORDER-3', 'IDEM-3')).resolves.toMatchObject({
      status: 'new',
    })

    await app.close()
  })

  it('Redis 故障时 acquire 返回 unknown(fail-closed),不能冒充 processing 或 completed', async () => {
    const redis = new FakeRedis()
    redis.failSet = true
    const app = await buildApp(redis)

    await expect(app.paymentIdempotency.acquire('ORDER-4', 'IDEM-4')).resolves.toMatchObject({
      status: 'unknown',
      retryAfterMs: 5000,
    })

    await app.close()
  })

  it('损坏记录按未知状态恢复,不把 JSON 解析异常当成 Redis 故障', async () => {
    const redis = new FakeRedis()
    redis.store.set('idempotency:payment:ORDER-5:IDEM-5', { value: 'not-json' })
    const app = await buildApp(redis)

    await expect(app.paymentIdempotency.acquire('ORDER-5', 'IDEM-5')).resolves.toMatchObject({
      status: 'new',
    })

    await app.close()
  })
})

describe('payment-idempotency preHandler 回包', () => {
  const route = (app: Awaited<ReturnType<typeof buildApp>>) => {
    app.post(
      '/pay',
      {
        preHandler: app.paymentIdempotency.preHandler(() => ({
          paymentId: 'ORDER-6',
          idemKey: 'IDEM-6',
        })),
      },
      async () => ({ code: 0, data: { handled: true } }),
    )
  }

  it('completed 直接返回缓存结果,不再进 handler', async () => {
    const redis = new FakeRedis()
    const app = await buildApp(redis)
    route(app)
    await app.paymentIdempotency.acquire('ORDER-6', 'IDEM-6')
    await app.paymentIdempotency.complete('ORDER-6', 'IDEM-6', { cached: true })

    const res = await app.inject({ method: 'POST', url: '/pay' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ code: 0, data: { cached: true } })

    await app.close()
  })

  it('processing 返回 409,unknown 返回 503', async () => {
    const redis = new FakeRedis()
    const app = await buildApp(redis)
    route(app)

    await app.paymentIdempotency.acquire('ORDER-6', 'IDEM-6')
    const processing = await app.inject({ method: 'POST', url: '/pay' })
    expect(processing.statusCode).toBe(409)

    redis.failGet = true
    const unknown = await app.inject({ method: 'POST', url: '/pay' })
    expect(unknown.statusCode).toBe(503)

    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
