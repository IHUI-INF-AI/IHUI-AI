// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect, beforeEach, vi } from 'vitest'

const { mockDirectEgressFetch } = vi.hoisted(() => ({
  mockDirectEgressFetch: vi.fn(),
}))

vi.mock('../../utils/proxy-dispatcher.js', () => ({
  isProxiedUrl: vi.fn(() => false),
  proxiedFetch: vi.fn(),
  directEgressFetch: mockDirectEgressFetch,
}))

import type { createWechatMiniUrlLink as CreateWechatMiniUrlLink } from '../oauth-providers.js'

let createWechatMiniUrlLink: typeof CreateWechatMiniUrlLink

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('createWechatMiniUrlLink', () => {
  beforeEach(async () => {
    vi.resetModules()
    mockDirectEgressFetch.mockReset()
    process.env.WX_MINI_APPID = 'wx_test_appid'
    process.env.WX_MINI_SECRET = 'test_secret'
    ;({ createWechatMiniUrlLink } = await import('../oauth-providers.js'))
  })

  it('每次现生成一条 URL Link（不缓存复用），且请求首页不带 path', async () => {
    mockDirectEgressFetch
      .mockResolvedValueOnce(jsonResponse({ access_token: 'token-1', expires_in: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ errcode: 0, url_link: 'https://wxmpurl.cn/first' }))
      .mockResolvedValueOnce(jsonResponse({ errcode: 0, url_link: 'https://wxmpurl.cn/second' }))

    await expect(createWechatMiniUrlLink()).resolves.toBe('https://wxmpurl.cn/first')
    await expect(createWechatMiniUrlLink()).resolves.toBe('https://wxmpurl.cn/second')

    expect(mockDirectEgressFetch).toHaveBeenCalledTimes(3)
    const [linkUrl, linkInit] = mockDirectEgressFetch.mock.calls[1] as [string, RequestInit]
    expect(linkUrl).toContain('/wxa/generate_urllink?access_token=token-1')
    expect(linkInit.method).toBe('POST')
    expect(JSON.parse(String(linkInit.body))).toEqual({ expire_type: 1, expire_interval: 30 })
  })

  it('微信返回业务错误码时拒绝，不把空链接当成功', async () => {
    mockDirectEgressFetch
      .mockResolvedValueOnce(jsonResponse({ access_token: 'token-2', expires_in: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ errcode: 40165, errmsg: 'invalid weapp pagepath' }))

    await expect(createWechatMiniUrlLink()).rejects.toThrow(/40165|invalid weapp pagepath/)
  })
})
