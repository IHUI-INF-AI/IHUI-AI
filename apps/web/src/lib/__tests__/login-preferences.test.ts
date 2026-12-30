// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​​‌​​‌‍‍​​‌‌​‌‍‍‌​​‌​‌​‌‍‌​​‌​​‌‍‍​​‌‌​‌‌‌‍​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  clearRecovery: vi.fn(),
  saveAutoLogin: vi.fn(),
}))

vi.mock('../api', () => ({ fetchApi: mocks.fetchApi }))
vi.mock('../desktop-token-vault', () => ({
  clearDesktopRecoveryCredential: mocks.clearRecovery,
}))
vi.mock('@ihui/ui-react', () => ({ saveAutoLogin: mocks.saveAutoLogin }))

import { loadLocalLoginPrefs, saveLocalLoginPrefs } from '../login-preferences'

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  mocks.clearRecovery.mockResolvedValue(undefined)
})

describe('登录偏好本地写入与桌面恢复凭据联动', () => {
  it('关闭自动登录时立即清理桌面恢复凭据，开启时不误清', () => {
    saveLocalLoginPrefs({ autoLogin: false })
    expect(loadLocalLoginPrefs().autoLogin).toBe(false)
    expect(mocks.saveAutoLogin).toHaveBeenLastCalledWith(false)
    expect(mocks.clearRecovery).toHaveBeenCalledTimes(1)

    saveLocalLoginPrefs({ autoLogin: true })
    expect(loadLocalLoginPrefs().autoLogin).toBe(true)
    expect(mocks.saveAutoLogin).toHaveBeenLastCalledWith(true)
    expect(mocks.clearRecovery).toHaveBeenCalledTimes(1)
  })

  it('只更新自动续期时不写自动登录标志、不触发恢复凭据清理', () => {
    saveLocalLoginPrefs({ autoRenew: false })
    expect(loadLocalLoginPrefs().autoRenew).toBe(false)
    expect(mocks.saveAutoLogin).not.toHaveBeenCalled()
    expect(mocks.clearRecovery).not.toHaveBeenCalled()
  })
})