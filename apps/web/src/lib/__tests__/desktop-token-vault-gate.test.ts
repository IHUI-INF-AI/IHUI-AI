// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 桌面凭据库启用判据回归锁(2026-12-29)。
 *
 * 病灶:生产桌面壳加载线上站点(https://www.aizhs.top)时 REST 同源,httpOnly refresh
 * cookie 本就是第一方凭据;旧判据仍把 vault 当作启用,于是同一登录存在两份 refreshToken
 * 副本(httpOnly cookie + auth.json body),旧 body 先发一次 401 就会触发服务端整族吊销。
 * 回归锁:远端同源窗口不读不写 vault;只有本地壳(tauri.localhost 等)才启用。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  readVaultEntry: vi.fn(),
  writeVaultEntry: vi.fn(),
  openVaultText: vi.fn(),
  sealVaultText: vi.fn(),
  isDesktopAuthVaultEnabled: vi.fn(),
  isRemoteWindow: vi.fn(),
}))

vi.mock('@/lib/local-vault', () => ({
  openVaultText: mocks.openVaultText,
  readVaultEntry: mocks.readVaultEntry,
  sealVaultText: mocks.sealVaultText,
  writeVaultEntry: mocks.writeVaultEntry,
  isDesktopEnv: () => true,
}))

vi.mock('@/lib/api-base-url', () => ({
  isDesktopAuthVaultEnabled: mocks.isDesktopAuthVaultEnabled,
  isRemoteWindow: mocks.isRemoteWindow,
}))

import { getDesktopRefreshToken, setDesktopRefreshToken } from '@/lib/desktop-token-vault'

describe('桌面 vault 启用判据(远端同源窗口只用 httpOnly cookie)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.isDesktopAuthVaultEnabled.mockReturnValue(true)
    mocks.readVaultEntry.mockResolvedValue({ status: 'ok', value: 'stored' })
    mocks.openVaultText.mockResolvedValue({ kind: 'sealed', text: 'rt-new', layers: 1 })
    mocks.writeVaultEntry.mockResolvedValue(true)
    mocks.sealVaultText.mockResolvedValue(null)
  })

  it('远端同源窗口(www.aizhs.top):不读 vault,get 返回 null', async () => {
    mocks.isRemoteWindow.mockReturnValue(true)
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    expect(mocks.readVaultEntry).not.toHaveBeenCalled()
  })

  it('远端同源窗口(www.aizhs.top):不写 vault,set 为空操作', async () => {
    mocks.isRemoteWindow.mockReturnValue(true)
    await expect(setDesktopRefreshToken('rt-old')).resolves.toBeUndefined()
    await expect(setDesktopRefreshToken(null)).resolves.toBeUndefined()
    expect(mocks.writeVaultEntry).not.toHaveBeenCalled()
  })

  it('本地壳(tauri.localhost):vault 照旧可读', async () => {
    mocks.isRemoteWindow.mockReturnValue(false)
    await expect(getDesktopRefreshToken()).resolves.toBe('rt-new')
    expect(mocks.readVaultEntry).toHaveBeenCalledWith('auth.json', 'refresh_token')
  })

  it('dev 壳(vault 判据为 false):同样不读不写', async () => {
    mocks.isDesktopAuthVaultEnabled.mockReturnValue(false)
    mocks.isRemoteWindow.mockReturnValue(false)
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    await expect(setDesktopRefreshToken('rt')).resolves.toBeUndefined()
    expect(mocks.readVaultEntry).not.toHaveBeenCalled()
    expect(mocks.writeVaultEntry).not.toHaveBeenCalled()
  })
})