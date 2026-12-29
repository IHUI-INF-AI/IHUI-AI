// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import {
  captureWorkspaceContext,
  formatWorkspaceContextBlock,
  formatWorkspaceContextChip,
} from '../workspace-context'

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

describe('工作区页面上下文采集', () => {
  it('只读主内容区，带出标题、当前页签、筛选条件、选中文字和摘要', () => {
    document.title = '总览 - 智汇AI'
    document.body.innerHTML = `
      <aside>侧栏菜单不应进入上下文</aside>
      <main id="main">
        <h1 data-workspace-page-title>模拟交易作战室</h1>
        <div role="tablist">
          <button role="tab" aria-selected="false">自选</button>
          <button role="tab" aria-selected="true">持仓</button>
        </div>
        <p>总权益 103,200 元，今日盈亏 +2.1%。</p>
      </main>
    `
    const snapshot = captureWorkspaceContext({
      pathname: '/assets',
      search: '?tab=paper-trading&market=cn',
      selection: '今日盈亏 +2.1%',
      now: 1_700_000_000_000,
    })
    expect(snapshot).not.toBeNull()
    expect(snapshot!.title).toBe('模拟交易作战室')
    expect(snapshot!.path).toBe('/assets?tab=paper-trading&market=cn')
    expect(snapshot!.activeTab).toBe('持仓')
    expect(snapshot!.filters).toEqual([
      { key: 'tab', value: 'paper-trading' },
      { key: 'market', value: 'cn' },
    ])
    expect(snapshot!.selection).toBe('今日盈亏 +2.1%')
    expect(snapshot!.excerpt).toContain('总权益 103,200 元')
    expect(snapshot!.excerpt).not.toContain('侧栏菜单')
    expect(formatWorkspaceContextChip(snapshot!)).toBe('模拟交易作战室')
    const block = formatWorkspaceContextBlock(snapshot!)
    expect(block).toContain('页面路径：/assets?tab=paper-trading&market=cn')
    expect(block).toContain('当前页签：持仓')
    expect(block).toContain('用户选中的页面文字：')
  })

  it('长文本会截断，避免把整页内容塞进消息', () => {
    document.body.innerHTML = `<main id="main"><h1>资讯</h1><p>${'很长的正文'.repeat(400)}</p></main>`
    const snapshot = captureWorkspaceContext({ pathname: '/news', search: '' })
    expect(snapshot!.excerpt.length).toBeLessThanOrEqual(901)
    expect(snapshot!.excerpt.endsWith('…')).toBe(true)
  })
})
