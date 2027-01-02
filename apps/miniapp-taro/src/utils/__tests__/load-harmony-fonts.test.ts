// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  loadFontFace: vi.fn(() => Promise.resolve({ status: 'loaded' })),
  showModal: vi.fn(),
  exitMiniProgram: vi.fn(),
}))
vi.mock('@tarojs/taro', () => ({
  default: {
    loadFontFace: mocks.loadFontFace,
    showModal: mocks.showModal,
    exitMiniProgram: mocks.exitMiniProgram,
  },
}))

import {
  HARMONY_FONT_FAMILY,
  HARMONY_FONT_SOURCES,
  ensureHarmonyFontsLoaded,
  loadHarmonyFonts,
} from '../load-harmony-fonts'

const originalEnv = process.env.TARO_ENV

describe('loadHarmonyFonts', () => {
  beforeEach(() => {
    process.env.TARO_ENV = 'weapp'
    mocks.loadFontFace.mockReset()
    mocks.loadFontFace.mockImplementation(() => Promise.resolve({ status: 'loaded' }))
    mocks.showModal.mockReset()
    mocks.showModal.mockResolvedValue({ confirm: true, cancel: false })
    mocks.exitMiniProgram.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => {
    if (originalEnv === undefined) delete process.env.TARO_ENV
    else process.env.TARO_ENV = originalEnv
    vi.restoreAllMocks()
  })

  it('微信小程序注册四档 HarmonyOS Sans SC 全局字面', async () => {
    await loadHarmonyFonts()
    expect(mocks.loadFontFace).toHaveBeenCalledTimes(4)
    expect(HARMONY_FONT_SOURCES).toHaveLength(4)
    expect(mocks.loadFontFace).toHaveBeenCalledWith(
      expect.objectContaining({
        global: true,
        family: HARMONY_FONT_FAMILY,
        source: `url("${HARMONY_FONT_SOURCES[0].url}")`,
        desc: { weight: '300', style: 'normal' },
      }),
    )
    for (const font of HARMONY_FONT_SOURCES) {
      const parsed = new URL(font.url)
      expect(parsed.origin).toBe('https://www.aizhs.top')
      expect(parsed.pathname.startsWith('/fonts/')).toBe(true)
      expect(parsed.pathname.endsWith('.woff2')).toBe(true)
      expect(parsed.search).toBe('?v=20270102-full')
    }
  })

  it('非 weapp 环境不调用原生字体接口', async () => {
    process.env.TARO_ENV = 'h5'
    await loadHarmonyFonts()
    expect(mocks.loadFontFace).not.toHaveBeenCalled()
  })

  it('接口失败时 loadHarmonyFonts 明确拒绝，不再吞掉异常', async () => {
    mocks.loadFontFace.mockImplementationOnce(() => Promise.reject(new Error('network')))
    await expect(loadHarmonyFonts()).rejects.toThrow('network')
  })

  it('ensureHarmonyFontsLoaded 失败弹原生重试框，点重试后加载成功才放行', async () => {
    mocks.loadFontFace.mockImplementationOnce(() => Promise.reject(new Error('network')))
    await expect(ensureHarmonyFontsLoaded()).resolves.toBeUndefined()
    expect(mocks.showModal).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '字体加载失败',
        confirmText: '重试',
        cancelText: '退出',
        showCancel: true,
      }),
    )
    expect(mocks.loadFontFace).toHaveBeenCalledTimes(8)
    expect(mocks.exitMiniProgram).not.toHaveBeenCalled()
  })

  it('用户选择退出时关闭小程序并拒绝，不挂载系统字体页面', async () => {
    mocks.loadFontFace.mockImplementation(() => Promise.reject(new Error('network')))
    mocks.showModal.mockResolvedValueOnce({ confirm: false, cancel: true })
    await expect(ensureHarmonyFontsLoaded()).rejects.toThrow('network')
    expect(mocks.exitMiniProgram).toHaveBeenCalledTimes(1)
  })

  it('App 层字体门只在字体就绪后渲染 children，不保留静默系统字体分支', () => {
    const appSource = readFileSync(resolve(__dirname, '../../app.tsx'), 'utf8')
    expect(appSource).toContain('ensureHarmonyFontsLoaded')
    expect(appSource).toContain('fontsReady ? children :')
    expect(appSource).not.toMatch(/loadHarmonyFonts\(\)\s*\n/)
  })
})
