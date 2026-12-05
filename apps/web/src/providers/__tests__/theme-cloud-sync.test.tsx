// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * theme-cloud-sync 的四条锁(2026-12-05 立)。
 *
 * 锁的是"主题这条账号级偏好真的跨端对齐了",不是组件能渲染:
 * ① 远端深色 ⇒ 本端被改成深色(否则手机切了桌面不变);
 * ② 远端从未设置 ⇒ 以本地为准上行一次(否则新账号永远没有云端值);
 * ③ 本端用户切换 ⇒ 上推(否则这台改了别的端不知道);
 * ④ 未登录 ⇒ 不拉不推(否则会把游客的默认值写进别人账号)。
 *
 * 第①条还要盯住"应用远端后不回推"——回推会和另一台设备打成乒乓,
 * 两边主题每几秒对调一次,比不同步更糟。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'

const mockGetPreferences = vi.fn()
const mockUpdatePreferences = vi.fn()
const mockSetTheme = vi.fn()

vi.mock('@ihui/api-client', () => ({
  getPreferences: () => mockGetPreferences(),
  updatePreferences: (data: unknown) => mockUpdatePreferences(data),
}))

let mockTheme = 'system'
vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: mockTheme, setTheme: mockSetTheme }),
}))

let mockAuthenticated = true
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: mockAuthenticated }),
}))

import { ThemeCloudSync } from '../theme-cloud-sync'

beforeEach(() => {
  mockGetPreferences.mockReset()
  mockUpdatePreferences.mockReset()
  mockSetTheme.mockReset()
  mockTheme = 'system'
  mockAuthenticated = true
  mockUpdatePreferences.mockResolvedValue({ success: true, data: undefined })
})

describe('ThemeCloudSync', () => {
  it('远端是深色时把本端切成深色,且不回推(否则两台设备打乒乓)', async () => {
    mockGetPreferences.mockResolvedValue({
      success: true,
      data: { settings: { theme: 'dark' } },
    })

    render(<ThemeCloudSync />)

    await waitFor(() => expect(mockSetTheme).toHaveBeenCalledWith('dark'))
    // 应用远端引发的 setTheme 不得被当成"用户切换"再推回去
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mockUpdatePreferences).not.toHaveBeenCalled()
  })

  it('远端从未设置过时以本地为准上行一次(否则新账号永远没有云端值)', async () => {
    mockGetPreferences.mockResolvedValue({ success: true, data: { settings: {} } })
    mockTheme = 'light'

    render(<ThemeCloudSync />)

    await waitFor(() => expect(mockUpdatePreferences).toHaveBeenCalledWith({ theme: 'light' }))
    expect(mockSetTheme).not.toHaveBeenCalled()
  })

  it('本端用户切换主题时上推', async () => {
    mockGetPreferences.mockResolvedValue({
      success: true,
      data: { settings: { theme: 'dark' } },
    })
    mockTheme = 'dark'
    const view = render(<ThemeCloudSync />)
    await waitFor(() => expect(mockSetTheme).toHaveBeenCalledWith('dark'))
    mockUpdatePreferences.mockClear()

    // 用户手动切到浅色:下一次渲染 theme 变成 light
    mockTheme = 'light'
    view.rerender(<ThemeCloudSync />)

    await waitFor(() => expect(mockUpdatePreferences).toHaveBeenCalledWith({ theme: 'light' }))
  })

  it('未登录时不拉不推(游客的默认值不能写进账号)', async () => {
    mockAuthenticated = false
    render(<ThemeCloudSync />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mockGetPreferences).not.toHaveBeenCalled()
    expect(mockUpdatePreferences).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
