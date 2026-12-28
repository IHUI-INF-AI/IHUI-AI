// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const previewState = vi.hoisted(() => ({ active: true }))

vi.mock('@/hooks/use-home-schema', () => ({
  useIsPreviewDraft: () => previewState.active,
}))

// 组件用 next-intl 的 useTranslations(无 Provider 的单测环境直接给 zh-CN 同源词条,
// 与 packages/i18n/messages/web/zh-CN.json 的 marketing.previewBanner 一致)。
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    key === 'previewBanner' ? '草稿预览模式 — 此为后台草稿预览，生产环境未变化' : key,
}))

import { PreviewBanner } from '../PreviewBanner'
import { FLOATING_BANNER_ANCHOR_STYLE } from '@/components/layout/FloatingBanner'

describe('PreviewBanner 统一悬浮提示条', () => {
  it('非草稿预览模式不渲染', () => {
    previewState.active = false
    const { container } = render(<PreviewBanner />)
    expect(container.firstChild).toBeNull()
  })

  it('草稿预览走全站统一顶部悬浮卡片，不再使用通栏流内条', () => {
    previewState.active = true
    const { container } = render(<PreviewBanner />)
    const el = container.querySelector('[data-testid="preview-draft-banner"]')
    expect(el).not.toBeNull()
    const hostClass = el?.parentElement?.getAttribute('class') ?? ''
    expect(hostClass).toContain('fixed')
    expect(hostClass).toContain('top-1.5')
    expect(hostClass).toContain('justify-center')
    expect(hostClass).not.toContain('top-20')
    expect(String(FLOATING_BANNER_ANCHOR_STYLE.left)).toContain('--work-area-left')
    expect(String(FLOATING_BANNER_ANCHOR_STYLE.left)).toContain('--topbar-tags-right')

    const cls = el?.getAttribute('class') ?? ''
    expect(cls).toContain('bg-card')
    expect(cls).toContain('rounded-xl')
    expect(cls).toContain('border-line-container')
    expect(cls).toContain('shadow-elevation-lg')
    expect(cls).not.toContain('bg-warning/15')
    expect(cls).not.toContain('left-0')
    expect(cls).not.toContain('right-0')
    expect(cls).not.toContain('top-9')

    expect(el?.querySelector('svg')?.getAttribute('style') ?? '').toContain('--color-warning-text')
    expect(el?.textContent).toContain('草稿预览模式')
    expect(el?.textContent).toContain('生产环境未变化')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
