// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 飞书 OAuth 换码回归锁。
 *
 * 2026-12-26 实测:旧实现向 `/open-apis/authen/v1/oidc/access_token` 提交 client_secret
 * 且按顶层 `access_token` 解析,飞书直接返回 `code=20014`(该端点要求 Bearer app_access_token,
 * 成功响应在 `data` 内),飞书扫码登录成功后必然换码失败。现改为官方 v3 令牌端点
 * `https://accounts.feishu.cn/oauth/v3/token` + 顶层 access_token。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  upstream: vi.fn(),
}))

vi.mock('../src/utils/proxy-dispatcher.js', () => ({
  isProxiedUrl: () => false,
  proxiedFetch: mocks.upstream,
  directEgressFetch: mocks.upstream,
}))

import { getFeishuAccessToken } from '../src/services/oauth-providers.js'

describe('飞书 OAuth 换码 v3 协议', () => {
  beforeEach(() => {
    mocks.upstream.mockReset()
  })

  it('向 v3 令牌端点提交应用凭据与回调地址，并解析顶层 access_token', async () => {
    mocks.upstream.mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 0,
          access_token: 'u-feishu-access-token',
          refresh_token: 'ur-feishu-refresh-token',
          expires_in: 7200,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const token = await getFeishuAccessToken('one-time-code', {
      appId: 'cli_test_app',
      appSecret: 'test_secret',
      redirectUri: 'https://bsm.aizhs.top/callback?platform=feishu',
    })

    expect(token).toEqual({
      accessToken: 'u-feishu-access-token',
      refreshToken: 'ur-feishu-refresh-token',
      expiresIn: 7200,
    })
    expect(mocks.upstream).toHaveBeenCalledTimes(1)
    const [url, init] = mocks.upstream.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://accounts.feishu.cn/oauth/v3/token')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({
      grant_type: 'authorization_code',
      client_id: 'cli_test_app',
      client_secret: 'test_secret',
      code: 'one-time-code',
      redirect_uri: 'https://bsm.aizhs.top/callback?platform=feishu',
    })
  })

  it('租户配置的 redirectUri 为空串时回退环境回调地址，不向飞书提交空 redirect_uri', async () => {
    const previous = process.env.FEISHU_REDIRECT_URI
    process.env.FEISHU_REDIRECT_URI = 'https://bsm.aizhs.top/callback?platform=feishu'
    try {
      mocks.upstream.mockResolvedValue(
        new Response(JSON.stringify({ code: 20003, msg: 'invalid code' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      await expect(
        getFeishuAccessToken('one-time-code', {
          appId: 'cli_test_app',
          appSecret: 'test_secret',
          redirectUri: '',
        }),
      ).rejects.toThrow()

      const [, init] = mocks.upstream.mock.calls[0] as [string, RequestInit]
      expect(JSON.parse(String(init.body)).redirect_uri).toBe(
        'https://bsm.aizhs.top/callback?platform=feishu',
      )
    } finally {
      if (previous === undefined) delete process.env.FEISHU_REDIRECT_URI
      else process.env.FEISHU_REDIRECT_URI = previous
    }
  })

  it('飞书返回业务错误时抛出带官方错误说明的异常，不静默当成成功', async () => {
    mocks.upstream.mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 20003,
          error: 'invalid_grant',
          error_description: 'The authorization code is not found.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(
      getFeishuAccessToken('bad-code', { appId: 'cli_test_app', appSecret: 'test_secret' }),
    ).rejects.toThrow('The authorization code is not found.')
  })
})
