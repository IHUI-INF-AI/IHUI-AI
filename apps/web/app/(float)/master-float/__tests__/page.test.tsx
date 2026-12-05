// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import { MASTER_PAGE_STORAGE_KEY } from '@/lib/master-page-bridge'

/**
 * 悬浮窗要证明的是"总管看得见主窗口在哪一页",而不是"组件能渲染"。
 * 所以这里不 mock 桥接层:直接把主窗口会写进去的那份载荷塞进 localStorage,
 * 走组件真实的 readMasterPage 路径 —— mock 掉就等于把被测逻辑自己也 mock 了。
 */
const panelProps = vi.hoisted(() => ({ last: null as null | Record<string, unknown> }))

vi.mock('@/components/master/MasterChatPanel', () => ({
  MasterChatPanel: (props: Record<string, unknown>) => {
    panelProps.last = props
    return <div data-testid="master-chat-panel" />
  },
}))

vi.mock('@/components/master/MasterStatusBar', () => ({
  MasterStatusBar: () => <div data-testid="master-status-bar" />,
}))

import MasterFloatPage from '../page'

beforeEach(() => {
  panelProps.last = null
  window.localStorage.clear()
})

afterEach(cleanup)

function seedMainWindowPage(pathname: string): void {
  window.localStorage.setItem(
    MASTER_PAGE_STORAGE_KEY,
    JSON.stringify({ pathname, at: Date.now() }),
  )
}

describe('AI 总管悬浮窗的页面感知', () => {
  it('把主窗口所在页翻成页名摆出来,并把详情页的记录号带上', () => {
    seedMainWindowPage('/orders/12345')
    render(<MasterFloatPage />)
    const chip = screen.getByTestId('master-float-page')
    expect(chip.getAttribute('data-page')).toBe('/orders/12345')
    expect(chip.textContent).toContain('订单')
    expect(chip.textContent).toContain('#12345')
  })

  it('页面上下文同时交给对话面板,总管开口就知道用户在哪儿', () => {
    seedMainWindowPage('/study')
    render(<MasterFloatPage />)
    const ctx = panelProps.last?.pageContext as { pageName: string; pathname: string } | null
    expect(ctx?.pathname).toBe('/study')
    expect(ctx?.pageName).toBeTruthy()
  })

  it('没有任何广播时不显示页面条,也不给面板编一个页面', () => {
    render(<MasterFloatPage />)
    expect(screen.queryByTestId('master-float-page')).toBeNull()
    expect(panelProps.last?.pageContext).toBeNull()
  })

  it('悬浮窗自己的路由不往上传(那是广播噪音,不是用户的现场)', () => {
    seedMainWindowPage('/master-float')
    render(<MasterFloatPage />)
    expect(screen.queryByTestId('master-float-page')).toBeNull()
    expect(panelProps.last?.pageContext).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
