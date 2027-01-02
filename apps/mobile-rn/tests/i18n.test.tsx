// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { I18nProvider, useI18n } from '../src/i18n'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { resetAsyncStorageMock } from './__mocks__/async-storage'

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <I18nProvider>{children}</I18nProvider>
)

function renderI18n() {
  return renderHook(() => useI18n(), { wrapper })
}

describe('i18n / I18nProvider', () => {
  beforeEach(() => {
    resetAsyncStorageMock()
  })

  it('默认 locale 为 zh-CN', () => {
    const { result } = renderI18n()
    expect(result.current.locale).toBe('zh-CN')
    expect(result.current.localePreference).toBe('system')
  })

  it('setLocale("system") 持久化 system 偏好并按设备语言生效', async () => {
    const { result } = renderI18n()
    await act(async () => {
      await result.current.setLocale('system')
    })
    expect(await AsyncStorage.getItem('ihui-locale')).toBe('system')
    expect(result.current.localePreference).toBe('system')
    // 测试桩 I18nManager.localeIdentifier = en-US
    expect(result.current.locale).toBe('en')
  })

  it('t() 通过点分路径返回对应文案', () => {
    const { result } = renderI18n()
    expect(result.current.t('common.save')).toBe('保存')
    expect(result.current.t('nav.home')).toBe('首页')
    expect(result.current.t('auth.login')).toBe('登录')
  })

  it('t() 未知 key 返回可读兜底文案并只记一次去重日志', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const { result } = renderI18n()
      expect(result.current.t('nonexistent.key')).toBe('文案暂不可用')
      expect(result.current.t('nonexistent.key', { a: 1 })).toBe('文案暂不可用')
      expect(result.current.t('common.unknown')).toBe('文案暂不可用')
      expect(warn).toHaveBeenCalledTimes(2)
      expect(warn.mock.calls[0]?.[0]).toContain('mobile-rn')
      expect(warn.mock.calls[0]?.[0]).toContain('nonexistent.key')
      expect(warn.mock.calls[1]?.[0]).toContain('common.unknown')
    } finally {
      warn.mockRestore()
    }
  })

  it('t() 支持 {{name}} 参数插值', () => {
    const { result } = renderI18n()
    expect(result.current.t('common.save', { name: 'X' })).toBe('保存')
    expect(result.current.t('hello {{name}}', { name: 'IHUI' })).toBe('hello IHUI')
    expect(result.current.t('{{count}} items', { count: 3 })).toBe('3 items')
  })

  it('setLocale 切换后 t() 返回新 locale 文案', async () => {
    const { result } = renderI18n()
    await act(async () => {
      await result.current.setLocale('en')
    })
    expect(result.current.locale).toBe('en')
    expect(result.current.t('common.save')).toBe('Save')
    expect(result.current.t('nav.home')).toBe('Home')
  })

  it('未在当前 locale 的 key fallback 到 zh-CN', async () => {
    const { result } = renderI18n()
    await act(async () => {
      await result.current.setLocale('ja')
    })
    expect(result.current.t('common.save')).toBe('保存')
    // ja locale 没有 fictional 这个 key,应回退到 zh-CN 文本;zh-CN 也没有时给可读兜底而非裸键名
    expect(result.current.t('fictional.title')).toBe('テキストを表示できません')
  })

  it('setLocale 持久化到 AsyncStorage', async () => {
    const { result } = renderI18n()
    await act(async () => {
      await result.current.setLocale('ko')
    })
    expect(await AsyncStorage.getItem('ihui-locale')).toBe('ko')
  })

  it('I18nProvider 从 AsyncStorage 恢复已保存的 locale', async () => {
    await AsyncStorage.setItem('ihui_locale', 'en')
    const { result } = renderI18n()
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(result.current.locale).toBe('en')
    expect(result.current.t('common.save')).toBe('Save')
  })

  it('useI18n 在 Provider 外调用抛错', () => {
    expect(() => renderHook(() => useI18n())).toThrow('useI18n must be used within I18nProvider')
  })

  it('t() 覆盖模型选择器供应商文案键（vendor.pollinations 不再落到文案暂不可用）', () => {
    const { result } = renderI18n()
    expect(result.current.t('vendor.pollinations')).toBe('Pollinations 免费')
    expect(result.current.t('vendor.pollinations')).not.toBe('文案暂不可用')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
