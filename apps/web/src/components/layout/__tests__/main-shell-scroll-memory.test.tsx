// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NextIntlClientProvider } from 'next-intl'

const nav = vi.hoisted(() => ({ path: '/' }))
const here = dirname(fileURLToPath(import.meta.url))
const MESSAGES_ROOT = join(here, '../../../../../../packages/i18n/messages/web')
const messages = JSON.parse(readFileSync(join(MESSAGES_ROOT, 'zh-CN.json'), 'utf8')) as Record<
  string,
  unknown
>

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (sel: (s: { isAuthenticated: boolean }) => unknown) => sel({ isAuthenticated: true }),
    { getState: () => ({ isAuthenticated: true }) },
  ),
}))
vi.mock('@/components/common/GlobalErrorBanner', () => ({
  GlobalErrorBanner: () => null,
}))
vi.mock('@/components/layout/ConnectivityBanner', () => ({
  ConnectivityBanner: () => null,
}))

import { MainShell } from '../MainShell'
import { clearWorkspaceScrollMemory } from '@/lib/workspace-scroll-memory'

afterEach(() => {
  cleanup()
  clearWorkspaceScrollMemory()
  nav.path = '/'
})

describe('MainShell 工作区滚动位置记忆', () => {
  it('首次进入新页面归零，返回已打开页面时恢复上次滚动位置', () => {
    const makeTree = () => (
      <NextIntlClientProvider locale="zh-CN" messages={messages as never}>
        <MainShell>
          <div data-testid="page">页面内容</div>
        </MainShell>
      </NextIntlClientProvider>
    )
    const { container, rerender } = render(makeTree())
    const main = container.querySelector('main#main') as HTMLElement
    expect(main).not.toBeNull()

    const scrollTo = (top: number) => {
      main.scrollTop = top
      fireEvent.scroll(main)
    }

    scrollTo(180)
    nav.path = '/assets'
    rerender(makeTree())
    expect(main.scrollTop).toBe(0)

    scrollTo(64)
    nav.path = '/'
    rerender(makeTree())
    expect(main.scrollTop).toBe(180)
  })
})
