// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatStreamPanel · 唯一共享壳契约(2026-11-29 立)
 *
 * 钉三件事:
 * 1. 默认只渲染一处 MessageList + 一处 MessageInput,宿主不得再拼第二套;
 * 2. 传 empty 时,空会话只渲染宿主欢迎面,不叠 MessageList;
 * 3. 默认发送/停止/模型标签由共享壳统一取 chat 词包,宿主不必逐处重复。
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => `chat.${key}`,
}))

vi.mock('@/components/chat/message-list/MessageList', () => ({
  MessageList: (props: { messages: unknown[]; isStreaming?: boolean }) => (
    <div
      data-testid="chat-stream-message-list"
      data-count={props.messages.length}
      data-streaming={props.isStreaming ? '1' : '0'}
    />
  ),
}))

vi.mock('@/components/chat/message-input', () => ({
  MessageInput: (props: {
    placeholder?: string
    sendLabel?: string
    stopLabel?: string
    modelLabel?: string
    isStreaming?: boolean
  }) => (
    <div
      data-testid="chat-stream-message-input"
      data-placeholder={props.placeholder}
      data-send-label={props.sendLabel}
      data-stop-label={props.stopLabel}
      data-model-label={props.modelLabel}
      data-streaming={props.isStreaming ? '1' : '0'}
    />
  ),
}))

import { ChatStreamPanel } from '@/components/chat/chat-stream-panel'

const baseProps = {
  messages: [],
  isStreaming: false,
  onSend: () => true,
  onStop: () => {},
  placeholder: '说说你想做什么',
  model: 'auto',
  onModelChange: () => {},
}

describe('ChatStreamPanel · 唯一共享壳', () => {
  it('默认只渲染一处消息流 + 一处输入框,标签走默认词包', () => {
    render(<ChatStreamPanel {...baseProps} data-testid="chat-stream-panel" />)

    expect(screen.getAllByTestId('chat-stream-message-list')).toHaveLength(1)
    const input = screen.getByTestId('chat-stream-message-input')
    expect(input.getAttribute('data-send-label')).toBe('chat.send')
    expect(input.getAttribute('data-stop-label')).toBe('chat.stop')
    expect(input.getAttribute('data-model-label')).toBe('chat.model')
    expect(input.getAttribute('data-placeholder')).toBe('说说你想做什么')
  })

  it('传 empty 时,空会话只给宿主欢迎面,不叠 MessageList', () => {
    render(
      <ChatStreamPanel
        {...baseProps}
        empty={<div data-testid="chat-stream-empty">欢迎面</div>}
        data-testid="chat-stream-panel"
      />,
    )

    expect(screen.getByTestId('chat-stream-empty')).toBeTruthy()
    expect(screen.queryByTestId('chat-stream-message-list')).toBeNull()
  })

  it('已有消息时不再显示 empty,消息流接管', () => {
    render(
      <ChatStreamPanel
        {...baseProps}
        messages={[{ id: 'm1', role: 'user', content: 'hi' } as never]}
        empty={<div data-testid="chat-stream-empty">欢迎面</div>}
        data-testid="chat-stream-panel"
      />,
    )

    expect(screen.queryByTestId('chat-stream-empty')).toBeNull()
    expect(screen.getByTestId('chat-stream-message-list').getAttribute('data-count')).toBe('1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
