// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * 语言偏好「彻底根治」回归(2026-12-30)
 *
 * 锁四件事:
 * 1. 旧版 localStorage 只有裸 locale(无 preference)时不再当成用户真值:残留 zh-TW 自动跟随系统回简体;
 * 2. 只有旧 locale cookie(无 locale_source)时也不再信任,按浏览器语言重新解析;
 * 3. 新版明确选择(带 preference)必须保留,显式选择写 locale_source=user;
 * 4. 「跟随系统」写 locale_source=system,取消显式选择后恢复按浏览器语言解析。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveLocaleFromTags } from '@ihui/types'

const updatePreferences = vi.fn((..._args: unknown[]) => Promise.resolve({ success: true }))

vi.mock('@ihui/api-client', () => ({
  updatePreferences: (...args: unknown[]) => updatePreferences(...args),
}))

const STORAGE_KEY = 'ihui-language'

function setBrowserLanguages(langs: string[]) {
  Object.defineProperty(window.navigator, 'languages', { configurable: true, get: () => langs })
  Object.defineProperty(window.navigator, 'language', { configurable: true, get: () => langs[0] ?? '' })
}

function clearCookies() {
  for (const name of ['locale', 'locale_source']) {
    document.cookie = `${name}=; path=/; max-age=0`
  }
}

describe('language store — 旧残留迁移与跟随系统', () => {
  beforeEach(() => {
    vi.resetModules()
    updatePreferences.mockClear()
    window.localStorage.clear()
    clearCookies()
    setBrowserLanguages(['zh-CN', 'zh', 'en-US'])
  })

  it('旧版仅 zh-TW 的 localStorage 判为不可信遗留,自动跟随系统回到简体并改写为新结构', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { locale: 'zh-TW', initialized: true }, version: 0 }),
    )
    document.cookie = 'locale=zh-TW; path=/'

    const { useLanguageStore } = await import('../language')
    const state = useLanguageStore.getState()

    expect(state.locale).toBe('zh-CN')
    expect(state.preference).toBe('system')
    expect(document.cookie).toContain('locale=zh-CN')
    expect(document.cookie).toContain('locale_source=system')
    const persisted = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      state?: { locale?: string; preference?: string }
    }
    expect(persisted.state?.locale).toBe('zh-CN')
    expect(persisted.state?.preference).toBe('system')
    expect(updatePreferences).not.toHaveBeenCalled()
  })

  it('无 localStorage 但残留旧 locale cookie(无来源标记)时不被带偏,回到浏览器简体', async () => {
    document.cookie = 'locale=zh-TW; path=/'

    const { useLanguageStore } = await import('../language')
    expect(useLanguageStore.getState().locale).toBe('zh-CN')
    expect(useLanguageStore.getState().preference).toBe('system')
    expect(document.cookie).toContain('locale=zh-CN')
    expect(document.cookie).toContain('locale_source=system')
  })

  it('新版明确选择 zh-TW(preference=zh-TW)必须保留,不能被系统语言覆盖', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: { locale: 'zh-TW', preference: 'zh-TW', initialized: true },
        version: 0,
      }),
    )

    const { useLanguageStore } = await import('../language')
    expect(useLanguageStore.getState().locale).toBe('zh-TW')
    expect(useLanguageStore.getState().preference).toBe('zh-TW')
    expect(document.cookie).toContain('locale=zh-TW')
    expect(document.cookie).toContain('locale_source=user')
  })

  it('setLocale 写 user 来源;setSystemPreference 回跟随系统并写 system 来源', async () => {
    const { useLanguageStore } = await import('../language')

    useLanguageStore.getState().setLocale('zh-TW')
    expect(useLanguageStore.getState().preference).toBe('zh-TW')
    expect(document.cookie).toContain('locale=zh-TW')
    expect(document.cookie).toContain('locale_source=user')
    expect(updatePreferences).toHaveBeenCalledWith({ language: 'zh-TW' })

    updatePreferences.mockClear()
    useLanguageStore.getState().setSystemPreference()
    expect(useLanguageStore.getState().locale).toBe('zh-CN')
    expect(useLanguageStore.getState().preference).toBe('system')
    expect(document.cookie).toContain('locale=zh-CN')
    expect(document.cookie).toContain('locale_source=system')
    expect(updatePreferences).toHaveBeenCalledWith({ language: 'zh-CN' })
  })

  it('系统语言解析统一走 resolveLocaleFromTags:港台繁中→zh-TW,未知语言跳过取下一个', () => {
    expect(resolveLocaleFromTags(['zh-HK'])).toBe('zh-TW')
    expect(resolveLocaleFromTags(['zh-CN'])).toBe('zh-CN')
    expect(resolveLocaleFromTags(['fr-FR', 'en-US'])).toBe('en')
  })
})