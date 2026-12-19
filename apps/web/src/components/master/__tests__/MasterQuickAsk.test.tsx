// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { openLoginMock } = vi.hoisted(() => ({ openLoginMock: vi.fn(() => true) }))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: openLoginMock }))

import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { MasterQuickAsk } from '../MasterQuickAsk'

beforeEach(() => {
  useAiPanelStore.setState({ masterMode: false, open: false, floatMode: false })
  useMasterFollowupStore.setState({ pending: null })
  openLoginMock.mockClear()
})
afterEach(cleanup)

describe('MasterQuickAsk', () => {
  it('提交把问题放进总管发送队列并打开总管面板，同时清空输入', () => {
    render(<MasterQuickAsk />)
    const input = screen.getByLabelText('想对总管说什么') as HTMLInputElement
    fireEvent.change(input, { target: { value: '帮我盘一下今天该推进哪件事' } })
    fireEvent.submit(screen.getByTestId('master-quick-ask'))

    expect(useMasterFollowupStore.getState().pending).toBe('帮我盘一下今天该推进哪件事')
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    expect(useAiPanelStore.getState().open).toBe(true)
    expect(input.value).toBe('')
  })

  it('空着提交只打开面板，不往队列塞空消息', () => {
    render(<MasterQuickAsk />)
    fireEvent.submit(screen.getByTestId('master-quick-ask'))

    expect(useMasterFollowupStore.getState().pending).toBeNull()
    expect(useAiPanelStore.getState().masterMode).toBe(true)
  })

  it('游客提交先唤起登录，不打开总管面板也不入队', () => {
    render(<MasterQuickAsk guest />)
    fireEvent.change(screen.getByLabelText('想对总管说什么'), { target: { value: '你好' } })
    fireEvent.submit(screen.getByTestId('master-quick-ask'))

    expect(openLoginMock).toHaveBeenCalledWith('/master')
    expect(useAiPanelStore.getState().masterMode).toBe(false)
    expect(useMasterFollowupStore.getState().pending).toBeNull()
  })
})
