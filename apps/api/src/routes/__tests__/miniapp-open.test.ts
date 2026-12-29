// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const { mockCreateWechatMiniUrlLink, mockIsWechatMiniConfigured } = vi.hoisted(() => ({
  mockCreateWechatMiniUrlLink: vi.fn(),
  mockIsWechatMiniConfigured: vi.fn(),
}))

vi.mock('../../services/oauth-providers.js', () => ({
  createWechatMiniUrlLink: mockCreateWechatMiniUrlLink,
  isWechatMiniConfigured: mockIsWechatMiniConfigured,
}))

import { miniappOpenRoutes } from '../miniapp-open.js'

let server: FastifyInstance

describe('GET /api/public/miniapp/open', () => {
  beforeEach(async () => {
    mockCreateWechatMiniUrlLink.mockReset()
    mockIsWechatMiniConfigured.mockReset()
    if (server) await server.close()
    server = Fastify({ logger: false })
    await server.register(miniappOpenRoutes, { prefix: '/api/public/miniapp' })
    await server.ready()
  })

  afterAll(async () => {
    if (server) await server.close()
  })

  it('微信：302 跳到现生成的小程序链接，并禁止缓存', async () => {
    mockIsWechatMiniConfigured.mockReturnValue(true)
    mockCreateWechatMiniUrlLink.mockResolvedValue('https://wxmpurl.cn/abc')

    const res = await server.inject({
      method: 'GET',
      url: '/api/public/miniapp/open?platform=wechat',
    })

    expect(res.statusCode).toBe(302)
    expect(res.headers.location).toBe('https://wxmpurl.cn/abc')
    expect(res.headers['cache-control']).toBe('no-store')
    expect(mockCreateWechatMiniUrlLink).toHaveBeenCalledTimes(1)
  })

  it('支付宝：302 到支付宝官方跳转页，不调用微信接口', async () => {
    const res = await server.inject({
      method: 'GET',
      url: '/api/public/miniapp/open?platform=alipay',
    })

    expect(res.statusCode).toBe(302)
    expect(res.headers.location).toBe(
      'https://render.alipay.com/p/s/i/?scheme=alipays%3A%2F%2Fplatformapi%2Fstartapp%3FappId%3D2021006179680080',
    )
    expect(res.headers['cache-control']).toBe('no-store')
    expect(mockCreateWechatMiniUrlLink).not.toHaveBeenCalled()
  })

  it('微信生成失败时返回可读兜底页，不抛出 500', async () => {
    mockIsWechatMiniConfigured.mockReturnValue(true)
    mockCreateWechatMiniUrlLink.mockRejectedValue(new Error('wechat unavailable'))

    const res = await server.inject({ method: 'GET', url: '/api/public/miniapp/open' })

    expect(res.statusCode).toBe(503)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.body).toContain('暂时无法直接打开小程序')
    expect(res.body).toContain('使用微信扫描小程序码')
  })

  it('未配置微信小程序凭据时直接返回兜底页，不调用微信接口', async () => {
    mockIsWechatMiniConfigured.mockReturnValue(false)

    const res = await server.inject({ method: 'GET', url: '/api/public/miniapp/open' })

    expect(res.statusCode).toBe(503)
    expect(res.body).toContain('扫描小程序码')
    expect(mockCreateWechatMiniUrlLink).not.toHaveBeenCalled()
  })

  it('未知平台返回 400 兜底页，不跳转', async () => {
    const res = await server.inject({
      method: 'GET',
      url: '/api/public/miniapp/open?platform=unknown',
    })

    expect(res.statusCode).toBe(400)
    expect(res.body).toContain('暂时无法直接打开小程序')
    expect(mockCreateWechatMiniUrlLink).not.toHaveBeenCalled()
  })
})
