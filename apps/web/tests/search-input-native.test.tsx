// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SearchInput } from '@ihui/ui-react/search-input'

/**
 * Web 原生 SearchInput 契约锁(2026-12-20 李总 Web 原生渲染红线):
 * - 默认渲染页内直接输入的真实 DOM <input>;显式传 panelExtra/panelHint/hideTrigger/open
 *   等面板属性时展开顶部搜索面板;均不再经 @ihui/rn-app/components/SearchInputWeb + react-native-web 渲染;
 * - 受控 / 非受控、清空、Enter 提交、Esc 关闭、panelExtra/panelHint、body 让位标记都保留。
 */
afterEach(cleanup)

describe('SearchInput(Web 原生实现)', () => {
  it('页内输入框支持 autoFocus 自动聚焦', async () => {
    const { container } = render(<SearchInput autoFocus placeholder='筛选' />)
    const input = container.querySelector('input[data-search-input]') as HTMLInputElement
    await waitFor(() => expect(document.activeElement).toBe(input))
  })

  it('点击触发条打开顶部搜索面板,渲染真实 input、panelExtra 与 body 让位标记', async () => {
    const onChange = vi.fn()
    render(
      <SearchInput
        placeholder="搜索功能"
        onChange={onChange}
        panelExtra={<div>最近搜索</div>}
        panelHint="Enter 搜索 · Esc 关闭"
      />,
    )

    expect(screen.queryByRole('searchbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '搜索功能' }))

    const input = await screen.findByRole('searchbox')
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('data-search-input')).toBe('true')
    expect(screen.getByText('最近搜索')).toBeTruthy()
    expect(screen.getByText('Enter')).toBeTruthy()
    expect(document.body.hasAttribute('data-search-panel-open')).toBe(true)

    fireEvent.change(input, { target: { value: '钱包' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0].target.value).toBe('钱包')
  })

  it('受控值可被清空钮置空,并保留 currentTarget 事件契约', async () => {
    const onChange = vi.fn()
    render(
      <SearchInput
        value="abc"
        onChange={onChange}
        clearTestId="clear-search"
        clearAriaLabel="清空搜索"
      />,
    )

    fireEvent.click(screen.getByTestId('clear-search'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0].target.value).toBe('')
    expect(onChange.mock.calls[0][0].currentTarget.value).toBe('')
  })

  it('Enter 提交受 IME 组合期保护,组合期不触发 onSubmit', async () => {
    const onSubmit = vi.fn()
    const onKeyDown = vi.fn()
    render(
      <SearchInput
        value="query"
        onChange={() => {}}
        onSubmit={onSubmit}
        onKeyDown={onKeyDown}
        focusOnMount
      />,
    )

    const input = await screen.findByRole('searchbox')
    await waitFor(() => expect(onKeyDown).toHaveBeenCalledTimes(0))

    fireEvent.compositionStart(input)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.compositionEnd(input)
    // 组合刚结束 150ms 内仍按确认候选词算,不提交
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('默认是页内直接输入框:无需点开面板,输入直接回写并带清空钮', () => {
    const onChange = vi.fn()
    const { container } = render(
      <SearchInput onChange={onChange} placeholder="筛选" clearTestId="inline-clear" />,
    )

    const input = container.querySelector('input[data-search-input]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(container.querySelector('[data-search-inline="true"]')).not.toBeNull()
    expect(input.getAttribute('data-search-input')).toBe('true')
    fireEvent.change(input, { target: { value: 'abc' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('abc')
  })

  it('默认输入容器显式退出全站卡片浮起,避免 hover/focus 放大投影压住相邻控件', () => {
    const { container } = render(<SearchInput value="" onChange={() => {}} placeholder="筛选" />)
    const surface = container.querySelector('[data-search-surface="default"]') as HTMLElement
    expect(surface).not.toBeNull()
    expect(surface.getAttribute('data-no-hover-lift')).toBe('true')
    expect(surface.className).toContain('bg-card')
  })

  it('嵌进浮层/面板时用 bare 形态:不再自带底色和描边,只保留透明输入行', () => {
    const { container } = render(
      <SearchInput value="" onChange={() => {}} placeholder="面板内搜索" variant="bare" />,
    )
    const surface = container.querySelector('[data-search-surface="bare"]') as HTMLElement
    expect(surface).not.toBeNull()
    expect(surface.className).toContain('bg-transparent')
    expect(surface.className).not.toContain('bg-card')
    expect(surface.className).not.toContain('border-line-container')
    expect(surface.getAttribute('data-no-hover-lift')).toBe('true')
  })

  it('全局卡片浮起规则排除输入容器,输入组件与聊天输入壳均带退出标记', () => {
    const css = readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8')
    expect(css).toContain(':not([data-no-hover-lift])')
    expect(css).toContain(":has(input:not([type='hidden']), textarea, select, [contenteditable='true'])")
    const searchSource = readFileSync(
      resolve(process.cwd(), '../../packages/ui-react/src/components/search-input.tsx'),
      'utf8',
    )
    expect(searchSource).toContain('data-no-hover-lift="true"')
    const messageInputSource = readFileSync(
      resolve(process.cwd(), 'src/components/chat/message-input.tsx'),
      'utf8',
    )
    expect(messageInputSource).toContain('data-no-hover-lift="true"')
  })

  it('hideTrigger + 受控 open 直接渲染面板,取消/Esc 回调关闭', async () => {
    const onOpenChange = vi.fn()
    render(
      <SearchInput value="" onChange={() => {}} hideTrigger open onOpenChange={onOpenChange} />,
    )

    const input = await screen.findByRole('searchbox')
    expect(screen.queryByRole('button', { name: '搜索' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
