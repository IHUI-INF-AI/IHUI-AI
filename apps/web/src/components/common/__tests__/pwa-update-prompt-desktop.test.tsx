// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
//
// PWAUpdatePrompt 的桌面端抑制锁(2026-11-30 立)。
//
// 事实:桌面壳每次部署都会收到新 sw.js ⇒ 派发 pwa-update-available ⇒ 顶部弹
// 「应用更新 / 立即更新」。用户看到的正是"每次都要我点立即更新"。桌面里换 bundle
// 由 auto_refresh 指纹自动做,客户端本体走 update_v2,这张卡在壳里没有意义。
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('@ihui/ui-react', async () => {
  const React = await import('react')
  return {
    CloseButton: (props: { onClick?: () => void; 'aria-label'?: string }) =>
      React.createElement(
        'button',
        { type: 'button', onClick: props.onClick, 'aria-label': props['aria-label'] },
        '×',
      ),
    Button: ({ children, ...rest }: Record<string, unknown> & { children?: React.ReactNode }) =>
      React.createElement('button', { type: 'button', ...rest }, children),
  }
})

const desktopEnv = vi.hoisted(() => ({ isTauri: false }))
vi.mock('@/lib/tauri-bridge', () => ({
  isTauri: () => desktopEnv.isTauri,
}))

import { PWAUpdatePrompt, PWA_UPDATE_AVAILABLE_EVENT } from '../PWAUpdatePrompt'

function fireUpdateEvent(): void {
  act(() => {
    window.dispatchEvent(new Event(PWA_UPDATE_AVAILABLE_EVENT))
  })
}

describe('PWAUpdatePrompt:桌面壳里不弹「应用更新 / 立即更新」', () => {
  afterEach(() => {
    cleanup()
    desktopEnv.isTauri = false
  })

  it('浏览器(非 Tauri)收到 SW 更新事件 ⇒ 照常出卡片', () => {
    desktopEnv.isTauri = false
    render(<PWAUpdatePrompt />)
    expect(screen.queryByText('title')).toBeNull()
    fireUpdateEvent()
    expect(screen.getByText('title')).toBeTruthy()
    expect(screen.getByText('body')).toBeTruthy()
  })

  it('桌面壳(isTauri=true)收到同一事件 ⇒ 一个像素都不渲染', () => {
    desktopEnv.isTauri = true
    render(<PWAUpdatePrompt />)
    fireUpdateEvent()
    expect(screen.queryByText('title')).toBeNull()
    expect(screen.queryByText('body')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
