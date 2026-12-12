// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Settings 页用户卡头像契约(2026-12-06)。
 *
 * 用户卡此前只画昵称首字母,连头像 URL 都不读,导致「我的」页有头像、设置页
 * 却永远是一块字母方块。两条断言钉住:
 *  1. 有 avatar ⇒ 渲染图片,不再渲染字母兜底;
 *  2. 无 avatar ⇒ 才允许字母兜底。
 */
/** 测试显式固定的主题档案(非生产写死):本套用例只对照该档案下的渲染。 */
const TEST_THEME_LIGHT = 'light' as const

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SettingsScreenProps, TFunction } from '@ihui/types'
import { SettingsScreen } from '../SettingsScreen'

const t = ((key: string) => key) as unknown as TFunction

const baseProps: SettingsScreenProps = {
  t,
  user: null,
  locale: 'zh-CN',
  localeOptions: [{ value: 'zh-CN', label: '简体中文' }],
  onSelectLocale: vi.fn(),
  theme: 'system',
  themeOptions: [{ value: 'system', label: '跟随系统' }],
  onSelectTheme: vi.fn(),
  notifications: { push: true, message: true, email: false },
  onToggleNotification: vi.fn(),
  onEditProfile: vi.fn(),
  onChangePassword: vi.fn(async () => true),
  onAlert: vi.fn(),
  onConfirm: vi.fn(),
  onLogout: vi.fn(),
  menuItems: [],
  onMenuPress: vi.fn(),
  onBack: vi.fn(),
}

const user = {
  id: 'u-1',
  nickname: 'E2E计划验证',
  avatar: 'https://www.aizhs.top/images/default-avatar.jpg',
  email: '',
  phone: '',
}

afterEach(cleanup)

describe('SettingsScreen · 用户卡头像', () => {
  it('有 avatar ⇒ 渲染图片而不是字母兜底', () => {
    render(<SettingsScreen {...baseProps} colorScheme={TEST_THEME_LIGHT} user={user as never} />)
    expect(screen.getByTestId('settings-avatar-image')).toBeTruthy()
    expect(screen.queryByTestId('settings-avatar-fallback')).toBeNull()
  })

  it('无 avatar ⇒ 保留字母兜底', () => {
    render(<SettingsScreen {...baseProps} colorScheme={TEST_THEME_LIGHT} user={{ ...user, avatar: null } as never} />)
    expect(screen.getByTestId('settings-avatar-fallback')).toBeTruthy()
    expect(screen.queryByTestId('settings-avatar-image')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
