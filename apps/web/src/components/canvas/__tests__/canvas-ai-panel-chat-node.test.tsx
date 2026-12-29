// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * 画布 AI 对话节点 · 活画布契约(2026-12-17 立)
 *
 * 钉住:无限画布里的「AI 对话」节点不再是只显示摘要/跳首页的死界面,
 * 而是直接内嵌流式无限画布 + 输入框,发出指令后走真实聊天管线。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const mod = (await import('@ihui/i18n/messages/web/zh-CN.json')) as unknown as Record<
    string,
    unknown
  > & { default?: Record<string, unknown> }
  const root = mod.default ?? mod
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = root[ns]
    for (const seg of key.split('.')) {
      if (cur && typeof cur === 'object' && seg in (cur as Record<string, unknown>)) {
        cur = (cur as Record<string, unknown>)[seg]
      } else {
        return key
      }
    }
    return typeof cur === 'string' ? cur : key
  }
  return {
    useTranslations: (ns?: string) => (key: string, values?: Record<string, string | number>) => {
      let text = lookup(ns ?? '', key)
      if (values)
        for (const [k, v] of Object.entries(values)) text = text.replaceAll(`{${k}}`, String(v))
      return text
    },
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: (props: { children?: unknown }) => props.children,
  }
})

const h = vi.hoisted(() => ({
  state: {
    messages: [
      { id: 'u1', role: 'user', content: '你好', createdAt: 1 },
      { id: 'a1', role: 'assistant', content: '正在回复', createdAt: 2 },
    ],
    conversationId: 'conv-1',
    isStreaming: false,
  },
  isAuthenticated: true,
  sendMessage: vi.fn(async () => true),
  stop: vi.fn(),
  openLogin: vi.fn(),
}))

vi.mock('@/stores/chat-pane-context', () => ({
  usePaneChatStore: () => (selector: (s: typeof h.state) => unknown) => selector(h.state),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: h.isAuthenticated }),
}))

vi.mock('@/hooks/use-chat', () => ({
  useChat: () => ({ sendMessage: h.sendMessage, stop: h.stop }),
}))

vi.mock('@/lib/login-dialog-trigger', () => ({
  openLoginDialogOnce: h.openLogin,
}))

vi.mock('@/components/chat/chat-flow-canvas', () => ({
  ChatFlowCanvas: (props: { messages: unknown[]; isStreaming: boolean; compact?: boolean }) => (
    <div
      data-testid="canvas-node-flow"
      data-count={props.messages.length}
      data-streaming={props.isStreaming ? '1' : '0'}
      data-compact={props.compact ? '1' : '0'}
    />
  ),
}))

import { CanvasAiPanelNodeBody } from '@/components/canvas/canvas-ai-panel-body'

const chatNode = { id: 'n1', type: 'ai-panel:chat' } as never

beforeEach(() => {
  h.state.isStreaming = false
  h.isAuthenticated = true
  h.sendMessage.mockClear()
  h.stop.mockClear()
  h.openLogin.mockClear()
})

afterEach(() => {
  cleanup()
})

describe('CanvasAiPanelNodeBody · AI 对话活画布', () => {
  it('节点内嵌流式无限画布并同步当前会话消息', () => {
    render(<CanvasAiPanelNodeBody node={chatNode} />)
    const flow = screen.getByTestId('canvas-node-flow')
    expect(flow.getAttribute('data-count')).toBe('2')
    expect(flow.getAttribute('data-compact')).toBe('1')
    expect(screen.getByText('画布对话 · 2 条消息')).toBeTruthy()
  })

  it('输入指令后调用真实发送管线,不再跳回首页', async () => {
    render(<CanvasAiPanelNodeBody node={chatNode} />)
    const input = screen.getByPlaceholderText('在画布里给 AI 下达指令…')
    fireEvent.change(input, { target: { value: '帮我写个脚本' } })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    await waitFor(() =>
      expect(h.sendMessage).toHaveBeenCalledWith('帮我写个脚本', {
        extraTools: ['canvas_ops'],
        stayOnPage: true,
      }),
    )
    expect((input as HTMLInputElement).value).toBe('')
    expect(h.openLogin).not.toHaveBeenCalled()
  })

  it('未登录时拦截发送并拉起登录弹窗', () => {
    h.isAuthenticated = false
    render(<CanvasAiPanelNodeBody node={chatNode} />)
    fireEvent.change(screen.getByPlaceholderText('在画布里给 AI 下达指令…'), {
      target: { value: '测试' },
    })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))
    expect(h.openLogin).toHaveBeenCalledTimes(1)
    expect(h.sendMessage).not.toHaveBeenCalled()
  })

  it('流式期间显示停止按钮并透传流式态给画布', () => {
    h.state.isStreaming = true
    render(<CanvasAiPanelNodeBody node={chatNode} />)
    expect(screen.getByTestId('canvas-node-flow').getAttribute('data-streaming')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: '停止' }))
    expect(h.stop).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
