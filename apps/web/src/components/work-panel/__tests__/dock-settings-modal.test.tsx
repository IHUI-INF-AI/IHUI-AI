// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DEFAULT_BROWSER_SETTINGS } from '@/lib/tauri-bridge'
import { DockSettingsModal } from '../dock-settings-modal'
import type { DockSettingsModalProps } from '../dock-settings-modal'

const t = (key: string): string =>
  ({
    settingsTitle: '浏览器设置',
    settingsDataTitle: '清理与修复',
    settingsRepairPage: '清除缓存并重载',
    settingsClearSiteData: '清除 Cookie 与站点数据',
    settingsClearSiteDataHint: '清除站点数据会让网站退出登录',
    settingsClearAutofill: '清除自动填充与密码',
    settingsClearAutofillHint: '清除自动填充不会退出登录',
    settingsRepairHint: '清除缓存不会退出账号',
    clearHistory: '清空历史',
    settingsClearPermissions: '清除全部站点权限',
    browserSettingsClose: '关闭',
    settingsSave: '保存',
  })[key] ?? key

function renderModal(overrides: Partial<DockSettingsModalProps> = {}) {
  const props: DockSettingsModalProps = {
    settings: DEFAULT_BROWSER_SETTINGS,
    t,
    onSave: vi.fn(async () => true),
    onPickDownloadDir: vi.fn(async () => null),
    onRepair: vi.fn(),
    onClearSiteData: vi.fn(),
    onClearAutofill: vi.fn(),
    onClearHistory: vi.fn(),
    onClearSitePermissions: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  }
  return { ...render(<DockSettingsModal {...props} />), props }
}

afterEach(cleanup)

describe('DockSettingsModal 清除 Cookie 与站点数据', () => {
  it('清理区展示清除 Cookie 与站点数据按钮及提示，点击触发独立回调', () => {
    const { props } = renderModal()
    expect(screen.getByText('清除站点数据会让网站退出登录')).toBeTruthy()
    const clearSiteData = screen.getByRole('button', { name: /清除 Cookie 与站点数据/ })
    fireEvent.click(clearSiteData)
    expect(props.onClearSiteData).toHaveBeenCalledTimes(1)
    expect(props.onRepair).not.toHaveBeenCalled()
    expect(props.onClearHistory).not.toHaveBeenCalled()
    expect(props.onClearSitePermissions).not.toHaveBeenCalled()
  })

  it('清理区展示清除自动填充与密码按钮及提示，点击触发独立回调', () => {
    const { props } = renderModal()
    expect(screen.getByText('清除自动填充不会退出登录')).toBeTruthy()
    const clearAutofill = screen.getByRole('button', { name: /清除自动填充与密码/ })
    fireEvent.click(clearAutofill)
    expect(props.onClearAutofill).toHaveBeenCalledTimes(1)
    expect(props.onClearSiteData).not.toHaveBeenCalled()
    expect(props.onRepair).not.toHaveBeenCalled()
    expect(props.onClearHistory).not.toHaveBeenCalled()
    expect(props.onClearSitePermissions).not.toHaveBeenCalled()
  })

  it('网站外观选项随设置一起保存', async () => {
    const { props } = renderModal()
    const select = screen.getByLabelText('settingsColorScheme') as HTMLSelectElement
    expect(select.value).toBe('system')
    fireEvent.change(select, { target: { value: 'dark' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(props.onSave).toHaveBeenCalledTimes(1))
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({ preferredColorScheme: 'dark' }),
    )
  })
})