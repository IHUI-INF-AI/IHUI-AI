// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 回答语言分段的渲染契约(2026-12-05)。
 *
 * 这一段是新增的第二块语言选择器,和上面的"界面语言"长得一样、语义不同。
 * 两条断言就够把契约钉死:
 *  1. 宿主传了 aiLanguage + onSelectAiLanguage ⇒ 该分段出现,且首项是"自动";
 *  2. 宿主没传 ⇒ 整段不渲染(Web 侧不消费本组件,不能给它凭空多出一段)。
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
  localeOptions: [
    { value: 'zh-CN', label: '简体中文' },
    { value: 'en', label: 'English' },
  ],
  onSelectLocale: vi.fn(),
  theme: 'system',
  themeOptions: [{ value: 'system', label: '跟随系统' }],
  onSelectTheme: vi.fn(),
  notifications: { push: true, message: true, email: false },
  onToggleNotification: vi.fn(),
  onChangePassword: vi.fn(async () => true),
  onAlert: vi.fn(),
  onConfirm: vi.fn(),
  onLogout: vi.fn(),
  menuItems: [],
  onMenuPress: vi.fn(),
  onBack: vi.fn(),
}

afterEach(cleanup)

describe('SettingsScreen · AI 回答语言分段', () => {
  it('传了 aiLanguage 与回调 ⇒ 渲染该分段,首项为"自动"', () => {
    render(
      <SettingsScreen {...baseProps} colorScheme={TEST_THEME_LIGHT} aiLanguage="en" onSelectAiLanguage={vi.fn()} />,
    )
    expect(screen.getByText('settings.aiAnswerLanguage')).toBeTruthy()
    expect(screen.getByText('settings.aiAnswerLanguageAuto')).toBeTruthy()
    // 界面语言分段仍在,两段并存不互斥
    expect(screen.getByText('settings.language')).toBeTruthy()
  })

  it('不传 ⇒ 整段不渲染(不凭空多出一段)', () => {
    render(<SettingsScreen {...baseProps} colorScheme={TEST_THEME_LIGHT} />)
    expect(screen.queryByText('settings.aiAnswerLanguage')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
