// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面凭据库启用判据 + 跨重装恢复凭据回归锁(2026-12-29)。
 *
 * 病灶:生产桌面壳加载线上站点(https://www.aizhs.top)时 REST 同源,httpOnly refresh
 * cookie 本就是第一方凭据;旧判据仍把 vault 当作启用,于是同一登录存在两份 refreshToken
 * 副本(httpOnly cookie + auth.json body),旧 body 先发一次 401 就会触发服务端整族吊销。
 * 回归锁:远端同源窗口不读不写 auth.json vault;只有本地壳(tauri.localhost 等)才启用。
 *
 * 跨重装恢复(2026-12-29 晚):远端同源窗口把登录/轮转的 refreshToken 同步进 DPAPI 加密的
 * 恢复凭据(IPC auth_recovery_*);只有会话提示 Cookie 缺席(重装/清数据后)才读回它走 body
 * 刷新;旧壳没有该命令时静默降级为原 cookie 链路。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  readVaultEntry: vi.fn(),
  writeVaultEntry: vi.fn(),
  openVaultText: vi.fn(),
  sealVaultText: vi.fn(),
  isDesktopAuthVaultEnabled: vi.fn(),
  isRemoteWindow: vi.fn(),
  getSessionHintCookie: vi.fn(),
  invoke: vi.fn(),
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

vi.mock('@/lib/cookie-utils', () => ({
  getSessionHintCookie: mocks.getSessionHintCookie,
}))

vi.mock('@tauri-apps/api/core', () => ({
  invoke: mocks.invoke,
}))

import {
  clearDesktopRecoveryCredential,
  getDesktopRecoveryCredential,
  getDesktopRefreshToken,
  setDesktopRefreshToken,
  __resetRecoveryIpcAvailabilityForTest,
} from '@/lib/desktop-token-vault'

describe('桌面 vault 启用判据 + 跨重装恢复凭据', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    __resetRecoveryIpcAvailabilityForTest()
    mocks.isDesktopAuthVaultEnabled.mockReturnValue(true)
    mocks.isRemoteWindow.mockReturnValue(true)
    mocks.getSessionHintCookie.mockReturnValue(false)
    mocks.readVaultEntry.mockResolvedValue({ status: 'ok', value: 'stored' })
    mocks.openVaultText.mockResolvedValue({ kind: 'sealed', text: 'rt-new', layers: 1 })
    mocks.writeVaultEntry.mockResolvedValue(true)
    mocks.sealVaultText.mockResolvedValue(null)
    mocks.invoke.mockImplementation(async (cmd: string, args?: { token?: string }) => {
      if (cmd === 'auth_recovery_read') return 'rt-recovery'
      if (cmd === 'auth_recovery_write') return Boolean(args?.token)
      if (cmd === 'auth_recovery_clear') return true
      return null
    })
  })

  it('远端同源窗口 + 提示 Cookie 在场:不读 vault/恢复库,get 返回 null(纯 Cookie)', async () => {
    mocks.getSessionHintCookie.mockReturnValue(true)
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    expect(mocks.readVaultEntry).not.toHaveBeenCalled()
    expect(mocks.invoke).not.toHaveBeenCalled()
  })

  it('远端同源窗口 + 提示 Cookie 缺席(删数据重装后):读跨重装恢复凭据', async () => {
    await expect(getDesktopRefreshToken()).resolves.toBe('rt-recovery')
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_read', undefined)
    expect(mocks.readVaultEntry).not.toHaveBeenCalled()
  })

  it('远端同源窗口:登录/轮转后同步写恢复凭据,不写 auth.json vault', async () => {
    await expect(setDesktopRefreshToken('rt-old')).resolves.toBeUndefined()
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_write', { token: 'rt-old' })
    expect(mocks.writeVaultEntry).not.toHaveBeenCalled()
  })

  it('远端同源窗口:登出(null)清恢复凭据', async () => {
    await expect(setDesktopRefreshToken(null)).resolves.toBeUndefined()
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_clear', undefined)
    expect(mocks.writeVaultEntry).not.toHaveBeenCalled()
  })

  it('getDesktopRecoveryCredential:提示 Cookie 在场也显式读回恢复凭据(死 Cookie 回退用)', async () => {
    mocks.getSessionHintCookie.mockReturnValue(true)
    await expect(getDesktopRecoveryCredential()).resolves.toBe('rt-recovery')
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_read', undefined)
    mocks.isRemoteWindow.mockReturnValue(false)
    await expect(getDesktopRecoveryCredential()).resolves.toBeNull()
  })

  it('clearDesktopRecoveryCredential:远端清恢复凭据,本地壳/dev 空操作', async () => {
    await clearDesktopRecoveryCredential()
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_clear', undefined)
    mocks.invoke.mockClear()
    mocks.isRemoteWindow.mockReturnValue(false)
    await clearDesktopRecoveryCredential()
    expect(mocks.invoke).not.toHaveBeenCalled()
  })

  it('本地壳(tauri.localhost):vault 照旧可读', async () => {
    mocks.isRemoteWindow.mockReturnValue(false)
    await expect(getDesktopRefreshToken()).resolves.toBe('rt-new')
    expect(mocks.readVaultEntry).toHaveBeenCalledWith('auth.json', 'refresh_token')
  })

  it('dev 壳(vault 判据为 false):不读不写,也不碰恢复凭据', async () => {
    mocks.isDesktopAuthVaultEnabled.mockReturnValue(false)
    mocks.isRemoteWindow.mockReturnValue(false)
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    await expect(setDesktopRefreshToken('rt')).resolves.toBeUndefined()
    expect(mocks.readVaultEntry).not.toHaveBeenCalled()
    expect(mocks.writeVaultEntry).not.toHaveBeenCalled()
    expect(mocks.invoke).not.toHaveBeenCalled()
  })

  it('恢复凭据写入遇到瞬时失败会重试一次并成功', async () => {
    let writeAttempts = 0
    mocks.invoke.mockImplementation(async (cmd: string, args?: { token?: string }) => {
      if (cmd !== 'auth_recovery_write') return null
      writeAttempts += 1
      if (writeAttempts === 1) throw new Error('EBUSY: file is being used by another process')
      return Boolean(args?.token)
    })
    await setDesktopRefreshToken('rt-retry')
    expect(writeAttempts).toBe(2)
  })

  it('旧版桌面壳没有恢复命令时写入不重复调用 IPC', async () => {
    mocks.invoke.mockRejectedValue(new Error('Command auth_recovery_write not found'))
    await setDesktopRefreshToken('rt-old-shell')
    expect(mocks.invoke).toHaveBeenCalledTimes(1)
  })

  it('关闭自动登录后不读恢复凭据，轮转令牌只清不写，显式清除仍生效', async () => {
    localStorage.setItem('ihui-auto-login', '0')
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    await expect(getDesktopRecoveryCredential()).resolves.toBeNull()
    expect(mocks.invoke).not.toHaveBeenCalledWith('auth_recovery_read', undefined)

    await setDesktopRefreshToken('rt-new-after-disabled')
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_clear', undefined)
    expect(mocks.invoke).not.toHaveBeenCalledWith('auth_recovery_write', expect.anything())

    mocks.invoke.mockClear()
    await clearDesktopRecoveryCredential()
    expect(mocks.invoke).toHaveBeenCalledWith('auth_recovery_clear', undefined)
  })

  it('旧版桌面壳无恢复命令:静默降级为 null 且不再反复调 IPC', async () => {
    mocks.invoke.mockRejectedValue(new Error('Command auth_recovery_read not found'))
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    await expect(getDesktopRefreshToken()).resolves.toBeNull()
    expect(mocks.invoke).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
