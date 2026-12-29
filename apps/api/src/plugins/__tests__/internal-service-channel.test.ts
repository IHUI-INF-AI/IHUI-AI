// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 内部服务通道判定的回归锁(2026-12-15 立)。
 *
 * 缺陷(2026-12-15 实测):api 跑在生产档,全局限流 100 req/min/IP。浏览器面板 5 秒一轮
 * 轮询就把桶打满,ai-service 调 /api/internal/agent-registry/* 被连带 429,总管于是对
 * 用户说「运行记录服务暂时不可用(后端存储连不上)」—— 假故障。
 *
 * 现在只让「落在 /api/internal/ 且带内部票头」的请求不占用户配额。本用例钉住四条边界,
 * 尤其是「只带票不走内部路径」与「走内部路径但没票」都必须继续吃限流。
 */
import { describe, it, expect } from 'vitest'
import Fastify from 'fastify'
import rateLimit from '@fastify/rate-limit'

import {
  INTERNAL_ROUTE_PREFIX,
  INTERNAL_SERVICE_TICKET_HEADER,
  isInternalServiceChannel,
  isRateLimitExempt,
} from '../internal-service-channel.js'

const ticket = { [INTERNAL_SERVICE_TICKET_HEADER]: 'header.payload.sig' }

describe('isInternalServiceChannel', () => {
  it('内部路径 + 内部票头 = 服务通道(豁免)', () => {
    expect(
      isInternalServiceChannel({ url: '/api/internal/agent-registry/ops', headers: ticket }),
    ).toBe(true)
  })

  it('内部路径带 query 也算', () => {
    expect(
      isInternalServiceChannel({
        url: '/api/internal/agent-registry/ops?action=run_list',
        headers: ticket,
      }),
    ).toBe(true)
  })

  it('内部路径但没票 = 照常限流(不因路径前缀开闸)', () => {
    expect(isInternalServiceChannel({ url: '/api/internal/agent-registry/ops', headers: {} })).toBe(
      false,
    )
    expect(
      isInternalServiceChannel({
        url: '/api/internal/agent-registry/ops',
        headers: { [INTERNAL_SERVICE_TICKET_HEADER]: '   ' },
      }),
    ).toBe(false)
  })

  it('带票但走用户路径 = 照常限流(票不能当绕限流的通行证)', () => {
    expect(
      isInternalServiceChannel({ url: '/api/agent-registry/runs', headers: ticket }),
    ).toBe(false)
    expect(isInternalServiceChannel({ url: '/api/vip/orders', headers: ticket })).toBe(false)
  })

  it('前缀是逐字前缀,不接受/apis/internal 这类近似路径', () => {
    expect(INTERNAL_ROUTE_PREFIX).toBe('/api/internal/')
    expect(
      isInternalServiceChannel({ url: '/apis/internal/agent-registry/ops', headers: ticket }),
    ).toBe(false)
  })
})

/**
 * 真接 `@fastify/rate-limit` 跑一遍 —— 只测判定函数证明不了「接到闸上真的生效」。
 * 额度故意设成 2,任何豁免遗漏都会在第三次立刻 429。
 */
describe('接到 @fastify/rate-limit 后', () => {
  async function buildApp() {
    const app = Fastify()
    await app.register(rateLimit, {
      max: 2,
      timeWindow: '1 minute',
      allowList: (req) => isRateLimitExempt(req),
    })
    app.get('/api/health', async () => ({ ok: true }))
    app.get('/api/internal/agent-registry/ops', async () => ({ ok: true }))
    app.get('/api/vip/orders', async () => ({ ok: true }))
    return app
  }

  it('健康探针连打 5 次都不 429', async () => {
    const app = await buildApp()
    try {
      const codes: number[] = []
      for (let i = 0; i < 5; i += 1) {
        codes.push((await app.inject({ method: 'GET', url: '/api/health' })).statusCode)
      }
      expect(codes).toEqual([200, 200, 200, 200, 200])
    } finally {
      await app.close()
    }
  })

  it('带内部票的内部路径连打 5 次都不 429', async () => {
    const app = await buildApp()
    try {
      const codes: number[] = []
      for (let i = 0; i < 5; i += 1) {
        codes.push(
          (
            await app.inject({
              method: 'GET',
              url: '/api/internal/agent-registry/ops',
              headers: { [INTERNAL_SERVICE_TICKET_HEADER]: 'header.payload.sig' },
            })
          ).statusCode,
        )
      }
      expect(codes).toEqual([200, 200, 200, 200, 200])
    } finally {
      await app.close()
    }
  })

  it('普通用户路径照样被限流（豁免没有扩大）', async () => {
    const app = await buildApp()
    try {
      const codes: number[] = []
      for (let i = 0; i < 4; i += 1) {
        codes.push((await app.inject({ method: 'GET', url: '/api/vip/orders' })).statusCode)
      }
      expect(codes.slice(0, 3)).toEqual([200, 200, 429])
    } finally {
      await app.close()
    }
  })

  it('内部路径不带票 = 照常 429（票才是通行证，路径不是）', async () => {
    const app = await buildApp()
    try {
      const codes: number[] = []
      for (let i = 0; i < 4; i += 1) {
        codes.push(
          (
            await app.inject({ method: 'GET', url: '/api/internal/agent-registry/ops' })
          ).statusCode,
        )
      }
      expect(codes[2]).toBe(429)
    } finally {
      await app.close()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
