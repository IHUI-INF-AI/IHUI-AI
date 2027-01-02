// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  loadFontFace: vi.fn(() => Promise.resolve({ status: 'loaded' })),
}))
vi.mock('@tarojs/taro', () => ({ default: { loadFontFace: mocks.loadFontFace } }))

import { HARMONY_FONT_FAMILY, HARMONY_FONT_SOURCES, loadHarmonyFonts } from '../load-harmony-fonts'

const originalEnv = process.env.TARO_ENV

describe('loadHarmonyFonts', () => {
  beforeEach(() => {
    mocks.loadFontFace.mockClear()
    process.env.TARO_ENV = 'weapp'
  })
  afterEach(() => {
    if (originalEnv === undefined) delete process.env.TARO_ENV
    else process.env.TARO_ENV = originalEnv
  })

  it('微信小程序注册三档 HarmonyOS Sans SC 全局字面', () => {
    loadHarmonyFonts()
    expect(mocks.loadFontFace).toHaveBeenCalledTimes(3)
    expect(HARMONY_FONT_SOURCES).toHaveLength(3)
    expect(mocks.loadFontFace).toHaveBeenCalledWith(
      expect.objectContaining({
        global: true,
        family: HARMONY_FONT_FAMILY,
        source: `url("${HARMONY_FONT_SOURCES[0].url}")`,
        desc: { weight: '400', style: 'normal' },
      }),
    )
    for (const font of HARMONY_FONT_SOURCES) {
      const parsed = new URL(font.url)
      expect(parsed.origin).toBe('https://www.aizhs.top')
      expect(parsed.pathname.startsWith('/fonts/')).toBe(true)
      expect(parsed.pathname.endsWith('.woff2')).toBe(true)
      expect(parsed.search).toBe('?v=20270102')
    }
  })

  it('非 weapp 环境不调用原生字体接口', () => {
    process.env.TARO_ENV = 'h5'
    loadHarmonyFonts()
    expect(mocks.loadFontFace).not.toHaveBeenCalled()
  })

  it('接口失败时不抛出异常', async () => {
    mocks.loadFontFace.mockImplementationOnce(() => Promise.reject(new Error('network')))
    expect(() => loadHarmonyFonts()).not.toThrow()
  })
})
