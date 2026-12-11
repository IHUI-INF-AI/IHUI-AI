// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-11 真机缺陷:HyperOS 上「打开网页登录」点了只弹红字「请检查设备浏览器」。
// 修法是在 lib/sso.ts 的 openSsoLogin 里把 openAuthSessionAsync 的异常兜成
// 「退回系统浏览器 + 返回 { type: 'external' }」,回跳交给 AuthContext 的 deep-link 监听。
// 本测试钉住三条语义,防止以后有人把兜底删掉或把 external 当成 cancel:
//   ① Custom Tabs 抛异常 → 返回 external,且系统浏览器确实被唤起一次;
//   ② 用户取消 → 返回 null,不得误开浏览器;
//   ③ 正常成功 → 返回 success + url。
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { linkingMock } = vi.hoisted(() => ({
  linkingMock: {
    openURL: vi.fn(async (_url: string) => true),
    openAuthSessionAsync: vi.fn(),
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
    getInitialURL: vi.fn(async () => null),
  },
}))

vi.mock('../src/platform/linking', () => ({
  WebBrowser: { openAuthSessionAsync: linkingMock.openAuthSessionAsync },
  ...linkingMock,
}))

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}))

vi.mock('@ihui/shared/auth/sso-core', () => ({
  buildSsoLoginUrl: (web: string) => `${web}/sso/login`,
  extractSsoCode: vi.fn(() => null),
  exchangeSsoCode: vi.fn(async () => null),
}))

import { openSsoLogin } from '../src/lib/sso'

describe('openSsoLogin 的 Custom Tabs 兜底', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('openAuthSessionAsync 抛异常时退回系统浏览器，返回 external', async () => {
    linkingMock.openAuthSessionAsync.mockRejectedValueOnce(new Error('no custom tabs'))
    const outcome = await openSsoLogin()
    expect(outcome).toEqual({ type: 'external' })
    expect(linkingMock.openURL).toHaveBeenCalledTimes(1)
    const opened = linkingMock.openURL.mock.calls[0]?.[0] as string
    expect(opened).toContain('/sso/login')
  })

  it('用户取消时返回 null，不得误开浏览器', async () => {
    linkingMock.openAuthSessionAsync.mockResolvedValueOnce({ type: 'cancel' })
    const outcome = await openSsoLogin()
    expect(outcome).toBeNull()
    expect(linkingMock.openURL).not.toHaveBeenCalled()
  })

  it('正常成功时返回 success + url', async () => {
    linkingMock.openAuthSessionAsync.mockResolvedValueOnce({
      type: 'success',
      url: 'ihui://sso/callback?sso_code=abc',
    })
    const outcome = await openSsoLogin()
    expect(outcome).toEqual({ type: 'success', url: 'ihui://sso/callback?sso_code=abc' })
    expect(linkingMock.openURL).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
