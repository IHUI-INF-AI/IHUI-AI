// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 关于页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 AboutScreen,标题走 titleText 槽(Web 词包无 menu.about);
 *  ② Web 没有的三块(合规入口表 / 版本行 / 页脚)一律不注入 —— 共享屏 entries 空即整块不渲染;
 *  ③ 两个 CTA 真跳本端路由,onToast 真接到本端提示通道。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import AboutPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  titleText?: string
  appVersion?: string
  copyrightText?: string
  entries?: { id: string; label: string }[]
  onBack: () => void
  onNavigate: (target: string) => void
  onToast: (message: string, options?: { kind?: 'success' | 'error' | 'info' }) => void
  onRegister?: () => void
  onOpenPortal?: () => void
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  toasts: [] as string[],
  backs: 0,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (p: string) => mocks.pushes.push(p),
    back: () => {
      mocks.backs += 1
    },
  }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    success: (m: string) => mocks.toasts.push(`success:${m}`),
    error: (m: string) => mocks.toasts.push(`error:${m}`),
    info: (m: string) => mocks.toasts.push(`info:${m}`),
  }),
}))

vi.mock('@/lib/seo/json-ld', () => ({ jsonLdHtml: () => '' }))

vi.mock('@ihui/rn-app/pilot', () => ({
  AboutScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'about-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 AboutScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.pushes.length = 0
  mocks.toasts.length = 0
  mocks.backs = 0
})

describe('关于页 × AboutScreen 装配', () => {
  it('渲染体交给共享屏,标题走 titleText 槽', () => {
    const { getByTestId } = render(React.createElement(AboutPage))
    expect(getByTestId('about-screen')).toBeTruthy()
    const props = lastProps()
    expect(props.titleText).toBe('title')
    expect(props.colorScheme).toBe('light')
    expect(typeof props.onNavigate).toBe('function')
  })

  it('Web 没有的三块不注入:合规入口表 / 版本行 / 页脚', () => {
    render(React.createElement(AboutPage))
    const props = lastProps()
    expect(props.entries).toBeUndefined()
    expect(props.appVersion).toBeUndefined()
    expect(props.copyrightText).toBeUndefined()
  })

  it('两个 CTA 真跳路由,onToast 真接到本端提示通道', async () => {
    render(React.createElement(AboutPage))
    await act(async () => {
      lastProps().onRegister?.()
    })
    await act(async () => {
      lastProps().onOpenPortal?.()
    })
    expect(mocks.pushes).toEqual(['/sso/register', '/developer'])

    await act(async () => {
      lastProps().onToast('保存成功')
      lastProps().onToast('保存失败', { kind: 'error' })
      lastProps().onToast('提示', { kind: 'info' })
    })
    expect(mocks.toasts).toEqual(['success:保存成功', 'error:保存失败', 'info:提示'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
