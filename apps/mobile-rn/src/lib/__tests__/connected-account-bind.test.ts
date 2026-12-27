// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  openAuthSessionAsync: vi.fn(),
}))

vi.mock('@ihui/api-client', () => ({ fetchApi: mocks.fetchApi }))
vi.mock('@/platform/linking', () => ({
  WebBrowser: { openAuthSessionAsync: mocks.openAuthSessionAsync },
}))

import { bindConnectedAccount } from '../connected-account-bind'

describe('bindConnectedAccount', () => {
  beforeEach(() => {
    mocks.fetchApi.mockReset()
    mocks.openAuthSessionAsync.mockReset()
  })

  it('完整走通发起、授权回调、校验 state 与落绑定', async () => {
    mocks.fetchApi
      .mockResolvedValueOnce({
        success: true,
        data: { authUrl: 'https://github.com/login/oauth/authorize', state: 'bind.sig' },
      })
      .mockResolvedValueOnce({ success: true, data: { bound: true, alreadyBound: false } })
    mocks.openAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'ihui://oauth/callback?code=abc&state=bind.sig',
    })

    const res = await bindConnectedAccount('github')

    expect(res).toEqual({ success: true, alreadyBound: false })
    expect(mocks.fetchApi).toHaveBeenNthCalledWith(
      2,
      '/auth/bindings/oauth/complete',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('用户取消授权时不报错', async () => {
    mocks.fetchApi.mockResolvedValueOnce({
      success: true,
      data: { authUrl: 'https://github.com/login/oauth/authorize', state: 'bind.sig' },
    })
    mocks.openAuthSessionAsync.mockResolvedValue({ type: 'cancel' })

    const res = await bindConnectedAccount('github')

    expect(res).toEqual({ success: false, cancelled: true })
  })

  it('回传 state 不一致时拒绝继续换绑定', async () => {
    mocks.fetchApi.mockResolvedValueOnce({
      success: true,
      data: { authUrl: 'https://github.com/login/oauth/authorize', state: 'bind.sig' },
    })
    mocks.openAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'ihui://oauth/callback?code=abc&state=bind.tampered',
    })

    const res = await bindConnectedAccount('github')

    expect(res.success).toBe(false)
    expect(res.error).toContain('授权校验失败')
    expect(mocks.fetchApi).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
