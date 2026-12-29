// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return { useTranslations: (ns = '') => withNs(ns), useLocale: () => 'zh-CN' }
})

const { openLoginMock } = vi.hoisted(() => ({ openLoginMock: vi.fn(() => true) }))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: openLoginMock }))

import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { MasterQuickAsk, MASTER_QUICK_ASK_DRAFT_KEY } from '../MasterQuickAsk'

beforeEach(() => {
  window.localStorage.removeItem(MASTER_QUICK_ASK_DRAFT_KEY)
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

  it('中文输入法组字中按回车不发送，组字结束后的回车才放开', () => {
    render(<MasterQuickAsk />)
    const input = screen.getByLabelText('想对总管说什么') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'nihao' } })
    fireEvent.compositionStart(input)

    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false)
    expect(useMasterFollowupStore.getState().pending).toBeNull()

    fireEvent.compositionEnd(input)
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true)
  })

  it('草稿自动留存，重新挂载恢复，提交成功后清空', () => {
    const first = render(<MasterQuickAsk />)
    const input = screen.getByLabelText('想对总管说什么') as HTMLInputElement
    fireEvent.change(input, { target: { value: '写了一半的问题' } })
    expect(window.localStorage.getItem(MASTER_QUICK_ASK_DRAFT_KEY)).toBe('写了一半的问题')

    first.unmount()
    render(<MasterQuickAsk />)
    const restored = screen.getByLabelText('想对总管说什么') as HTMLInputElement
    expect(restored.value).toBe('写了一半的问题')

    fireEvent.submit(screen.getByTestId('master-quick-ask'))
    expect(useMasterFollowupStore.getState().pending).toBe('写了一半的问题')
    expect(restored.value).toBe('')
    expect(window.localStorage.getItem(MASTER_QUICK_ASK_DRAFT_KEY)).toBeNull()
  })

  it('有内容时才出现清空按钮，一点同时清掉输入与草稿', () => {
    render(<MasterQuickAsk />)
    const input = screen.getByLabelText('想对总管说什么') as HTMLInputElement
    expect(screen.queryByRole('button', { name: '清空输入' })).toBeNull()

    fireEvent.change(input, { target: { value: '先写一点' } })
    fireEvent.click(screen.getByRole('button', { name: '清空输入' }))

    expect(input.value).toBe('')
    expect(window.localStorage.getItem(MASTER_QUICK_ASK_DRAFT_KEY)).toBeNull()
  })

  it('问总管输入条复用统一外壳与 24×24 发送键，点击发送键同样提交并清空', () => {
    render(<MasterQuickAsk />)
    const form = screen.getByTestId('master-quick-ask')
    const send = screen.getByTestId('master-quick-ask-send') as HTMLButtonElement
    expect(form.querySelector('.ai-input-shell')).toBeTruthy()
    expect(send.className).toContain('h-6')
    expect(send.className).toContain('w-6')
    expect(send.disabled).toBe(true)
    const input = screen.getByLabelText('想对总管说什么') as HTMLInputElement
    fireEvent.change(input, { target: { value: '今天先推进什么' } })
    expect(send.disabled).toBe(false)
    fireEvent.click(send)
    expect(useMasterFollowupStore.getState().pending).toBe('今天先推进什么')
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    expect(input.value).toBe('')
  })
})
