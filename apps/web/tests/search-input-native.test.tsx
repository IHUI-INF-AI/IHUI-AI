// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SearchInput } from '@ihui/ui-react/search-input'

/**
 * Web 原生 SearchInput 契约锁(2026-12-20 李总 Web 原生渲染红线):
 * - 点击触发条展开顶部搜索面板,输入框在面板里是真实 DOM <input>,不再经
 *   @ihui/rn-app/components/SearchInputWeb + react-native-web 渲染;
 * - 受控 / 非受控、清空、Enter 提交、Esc 关闭、panelExtra/panelHint、body 让位标记都保留。
 */
describe('SearchInput(Web 原生实现)', () => {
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
