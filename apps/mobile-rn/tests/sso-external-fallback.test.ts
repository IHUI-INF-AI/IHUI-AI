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
//   ④ 浏览器也打不开(openExternal 返回 false)→ 返回 null,state 必须清掉。
//      2026-12-11 R18 补:此前裸调 Linking.openURL,浏览器打不开时要么把 reject 冒给调用方,
//      要么被当成"已在浏览器里开始登录",用户看到的是一次没有任何后续的登录。
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { linkingMock, openExternalMock } = vi.hoisted(() => ({
  linkingMock: {
    openURL: vi.fn(async (_url: string) => true),
    openAuthSessionAsync: vi.fn(),
    addEventListener: vi.fn(() => ({ remove: vi.fn() })),
    getInitialURL: vi.fn(async () => null),
  },
  openExternalMock: vi.fn(async (_url: string) => true),
}))

vi.mock('../src/platform/linking', () => ({
  WebBrowser: { openAuthSessionAsync: linkingMock.openAuthSessionAsync },
  ...linkingMock,
}))

// R18:sso.ts 的外链打开已统一走 share 层出口,判据不再落在平台门面的 openURL 上。
vi.mock('@ihui/ui-native/open-external', () => ({ openExternal: openExternalMock }))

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
    expect(openExternalMock).toHaveBeenCalledTimes(1)
    const opened = openExternalMock.mock.calls[0]?.[0] as string
    expect(opened).toContain('/sso/login')
  })

  it('浏览器也打不开时返回 null（不得假装登录已在浏览器里开始）', async () => {
    linkingMock.openAuthSessionAsync.mockRejectedValueOnce(new Error('no custom tabs'))
    openExternalMock.mockResolvedValueOnce(false)
    const outcome = await openSsoLogin()
    expect(outcome).toBeNull()
    expect(openExternalMock).toHaveBeenCalledTimes(1)
  })

  it('用户取消时返回 null，不得误开浏览器', async () => {
    linkingMock.openAuthSessionAsync.mockResolvedValueOnce({ type: 'cancel' })
    const outcome = await openSsoLogin()
    expect(outcome).toBeNull()
    expect(openExternalMock).not.toHaveBeenCalled()
  })

  it('正常成功时返回 success + url', async () => {
    linkingMock.openAuthSessionAsync.mockResolvedValueOnce({
      type: 'success',
      url: 'ihui://sso/callback?sso_code=abc',
    })
    const outcome = await openSsoLogin()
    expect(outcome).toEqual({ type: 'success', url: 'ihui://sso/callback?sso_code=abc' })
    expect(openExternalMock).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
