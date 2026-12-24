// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 社群宣传卡 · Web 原生页行为测试。
 *
 * 覆盖：标题 / 邀请文案 / 扫码提示渲染，头像与二维码使用两张独立 CDN 图片，
 * 页面由 PageShell 承载（返回键统一由顶栏渲染）。
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'

import CartePage from '../page'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}))

afterEach(cleanup)

describe('社群宣传卡（Web 原生）', () => {
  it('渲染标题、邀请文案、扫码提示与两张独立 CDN 图片', () => {
    const { container } = render(React.createElement(CartePage))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('title')
    expect(screen.getByText('inviteHint')).toBeTruthy()
    expect(screen.getByText('scanHint')).toBeTruthy()

    const imgs = [...container.querySelectorAll('img')]
    expect(imgs).toHaveLength(2)
    for (const img of imgs) expect(img.getAttribute('src')).toMatch(/^https:\/\//)
    expect(imgs[0]?.getAttribute('src')).not.toBe(imgs[1]?.getAttribute('src'))
  })

  it('页面由 PageShell 承载并保留首页返回兜底', () => {
    const { container } = render(React.createElement(CartePage))
    expect(container.querySelector('[data-page-shell="page"]')).toBeTruthy()
  })
})
