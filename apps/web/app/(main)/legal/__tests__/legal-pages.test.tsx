// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 法律文档四页（Web 原生版）回归：
 *  ① 服务条款 10 章 / 使用政策 5 章 / 服务特定条款 5 章，按各自的词条前缀渲染；
 *  ② 支持地区页渲染四组标签，受限组使用警示样式；
 *  ③ 排版走 Web 原生共享法律文档承载器，不再经过移动端共享屏。
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup } from '@testing-library/react'

import TermsPage from '../terms/page'
import UsagePolicyPage from '../usage-policy/page'
import ServiceSpecificTermsPage from '../service-specific-terms/page'
import SupportedRegionsPage from '../supported-regions/page'

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

afterEach(cleanup)

function h2Texts(): string[] {
  return screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent ?? '')
}

describe('法律文档四页原生渲染', () => {
  it('服务条款渲染 10 章，章节键从 ch1 到 ch10', () => {
    render(React.createElement(TermsPage))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('legal.terms.title')
    const sections = h2Texts()
    expect(sections).toHaveLength(10)
    expect(sections[0]).toBe('legal.terms.ch1Title')
    expect(sections[9]).toBe('legal.terms.ch10Title')
    expect(screen.getByText('legal.terms.ch10Body')).toBeTruthy()
  })

  it('使用政策与服务特定条款各渲染 5 章', () => {
    render(React.createElement(UsagePolicyPage))
    expect(h2Texts()).toHaveLength(5)
    expect(h2Texts()[0]).toBe('legal.usagePolicy.s1Title')
    expect(screen.getByText('legal.usagePolicy.s5Body')).toBeTruthy()
    cleanup()

    render(React.createElement(ServiceSpecificTermsPage))
    expect(h2Texts()).toHaveLength(5)
    expect(h2Texts()[2]).toBe('legal.serviceSpecificTerms.s3Title')
  })

  it('支持地区渲染四组标签，受限组使用警示样式', () => {
    render(React.createElement(SupportedRegionsPage))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'legal.supportedRegions.title',
    )
    expect(screen.getByText('legal.supportedRegions.intro')).toBeTruthy()
    expect(h2Texts()).toEqual([
      'legal.supportedRegions.supportedTitle',
      'legal.supportedRegions.restrictedTitle',
      'legal.supportedRegions.paymentTitle',
      'legal.supportedRegions.languageTitle',
    ])
    expect(screen.getByText('legal.supportedRegions.restrictedIntro')).toBeTruthy()
    const restrictedTag = screen.getByText('legal.supportedRegions.restrictedKorea')
    expect(restrictedTag.className).toContain('text-destructive')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
