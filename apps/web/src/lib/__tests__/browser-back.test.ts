// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import { canUseBrowserBack, navigateBackOr } from '../browser-back'

describe('站内返回判定浏览器历史', () => {
  it('新标签直链(history.length=2, about:blank 占一格)不算站内历史', () => {
    expect(canUseBrowserBack(2)).toBe(false)
    expect(canUseBrowserBack(1)).toBe(false)
  })

  it('站内跳转后再进来(history.length>=3)才走浏览器后退', () => {
    expect(canUseBrowserBack(3)).toBe(true)
    expect(canUseBrowserBack(5)).toBe(true)
  })

  it('无站内历史时走兜底地址，不调用 back', () => {
    const router = { back: vi.fn(), push: vi.fn() }
    Object.defineProperty(window.history, 'length', { configurable: true, value: 2 })
    navigateBackOr(router, '/fallback')
    expect(router.back).not.toHaveBeenCalled()
    expect(router.push).toHaveBeenCalledWith('/fallback')
  })

  it('有站内历史时直接后退，不触发兜底跳转', () => {
    const router = { back: vi.fn(), push: vi.fn() }
    Object.defineProperty(window.history, 'length', { configurable: true, value: 3 })
    navigateBackOr(router, '/fallback')
    expect(router.back).toHaveBeenCalled()
    expect(router.push).not.toHaveBeenCalled()
  })
})
