// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// @vitest-environment jsdom
/**
 * 「跟随系统语言」偏好回归(2026-12-30):
 * ① 浏览器 language 列表按顺序匹配,跳过不支持的语言;
 * ② 选择 system 后偏好落 store、cookie 按实际解析语言写入;
 * ③ 非 system 偏好时系统语言同步不得覆盖用户显式选择。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@ihui/api-client', () => ({
  updatePreferences: vi.fn(() => Promise.resolve({ success: true })),
}))

import { detectSystemLocale, useLanguageStore } from '../src/stores/language'
import { LOCALE_COOKIE } from '../src/lib/locale-cookie'

describe('language store 跟随系统', () => {
  beforeEach(() => {
    useLanguageStore.setState({ locale: 'zh-CN', preference: 'zh-CN' })
    document.cookie = `${LOCALE_COOKIE}=;path=/;max-age=0`
  })

  it('按浏览器语言列表跳过不支持的语言', () => {
    Object.defineProperty(navigator, 'languages', {
      value: ['fr-FR', 'ja-JP', 'en-US'],
      configurable: true,
    })
    expect(detectSystemLocale()).toBe('ja')
  })

  it('setSystemPreference 写入 system 偏好与解析后的语言 cookie', () => {
    Object.defineProperty(navigator, 'languages', {
      value: ['en-US'],
      configurable: true,
    })
    useLanguageStore.getState().setSystemPreference()
    expect(useLanguageStore.getState().preference).toBe('system')
    expect(useLanguageStore.getState().locale).toBe('en')
    expect(document.cookie).toContain(`${LOCALE_COOKIE}=en`)
  })

  it('显式选择语言后系统语言同步不得覆盖', () => {
    Object.defineProperty(navigator, 'languages', {
      value: ['ja-JP'],
      configurable: true,
    })
    useLanguageStore.getState().syncSystemLocale()
    expect(useLanguageStore.getState().locale).toBe('zh-CN')
    expect(useLanguageStore.getState().preference).toBe('zh-CN')
  })
})
