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

vi.mock('@/components/chat/chat-flow-canvas', () => ({
  ChatFlowCanvas: (props: {
    messages: unknown[]
    isStreaming?: boolean
    conversationKey?: string
    onQuote?: (text: string) => void
    versionInfoByMessageId?: ReadonlyMap<string, unknown>
  }) => (
    <div
      data-testid="chat-flow-canvas-mock"
      data-count={props.messages.length}
      data-ids={props.messages.map((m) => (m as { id?: string }).id ?? '').join(',')}
      data-version-count={props.versionInfoByMessageId?.size ?? -1}
      data-streaming={props.isStreaming ? '1' : '0'}
      data-conversation-key={props.conversationKey ?? ''}
      data-has-quote={props.onQuote ? '1' : '0'}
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
  it('默认只渲染一处消息流 + 一处输入框,标签走默认词包', async () => {
    render(<ChatStreamPanel {...baseProps} data-testid="chat-stream-panel" />)

    expect(await screen.findAllByTestId('chat-stream-message-list')).toHaveLength(1)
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

  it('已有消息时不再显示 empty,消息流接管', async () => {
    render(
      <ChatStreamPanel
        {...baseProps}
        messages={[{ id: 'm1', role: 'user', content: 'hi' } as never]}
        empty={<div data-testid="chat-stream-empty">欢迎面</div>}
        data-testid="chat-stream-panel"
      />,
    )

    expect(screen.queryByTestId('chat-stream-empty')).toBeNull()
    expect((await screen.findByTestId('chat-stream-message-list')).getAttribute('data-count')).toBe(
      '1',
    )
  })

  it('flowCanvas 开启时消息区换成流式无限画布,输入框仍保留', async () => {
    render(
      <ChatStreamPanel
        {...baseProps}
        flowCanvas
        flowConversationKey="conv-1"
        flowQuote={() => {}}
        messages={[{ id: 'm1', role: 'user', content: 'hi' } as never]}
        isStreaming
      />,
    )

    const canvas = await screen.findByTestId('chat-flow-canvas-mock')
    expect(canvas.getAttribute('data-count')).toBe('1')
    expect(canvas.getAttribute('data-streaming')).toBe('1')
    expect(canvas.getAttribute('data-conversation-key')).toBe('conv-1')
    expect(canvas.getAttribute('data-has-quote')).toBe('1')
    expect(screen.queryByTestId('chat-stream-message-list')).toBeNull()
    expect(screen.getByTestId('chat-stream-message-input')).toBeTruthy()
  })

  it('flowCanvas 开启时按版本族只把当前激活回答交给画布,重新生成不会堆出新旧两张卡片', async () => {
    const versionedMessages = [
      { id: 'u1', role: 'user', content: '问' },
      { id: 'a1', role: 'assistant', content: '旧版回答', siblingIndex: 0 },
      { id: 'a2', role: 'assistant', content: '新版回答', parentMessageId: 'a1', siblingIndex: 1 },
    ] as never
    const onSelectVersion = vi.fn()
    const { rerender } = render(
      <ChatStreamPanel
        {...baseProps}
        flowCanvas
        messages={versionedMessages}
        flowSelectVersion={onSelectVersion}
      />,
    )
    const canvas = await screen.findByTestId('chat-flow-canvas-mock')
    expect(canvas.getAttribute('data-count')).toBe('2')
    expect(canvas.getAttribute('data-ids')).toBe('u1,a2')
    expect(canvas.getAttribute('data-version-count')).toBe('2')

    rerender(
      <ChatStreamPanel
        {...baseProps}
        flowCanvas
        messages={versionedMessages}
        flowActiveVersionByRoot={{ a1: 'a1' }}
      />,
    )
    expect(screen.getByTestId('chat-flow-canvas-mock').getAttribute('data-ids')).toBe('u1,a1')
  })

  it('floatingAboveInput 浮在输入区上方且不占布局,与 beforeInput 并存', () => {
    const { container } = render(
      <ChatStreamPanel
        {...baseProps}
        beforeInput={<div data-testid="chat-stream-before-input">工具条</div>}
        floatingAboveInput={<div data-testid="chat-stream-floating">提问卡</div>}
        data-testid="chat-stream-panel"
      />,
    )

    const floating = screen.getByTestId('chat-stream-floating')
    const layer = screen.getByTestId('chat-stream-floating-layer')
    expect(layer.className).toContain('absolute')
    expect(layer.className).toContain('bottom-full')
    // 浮层紧贴输入框:相对 MessageInput 所在外壳定位,而不是相对整块输入区(工具条会撑开死区)
    expect(layer.className).toContain('pointer-events-none')
    expect(layer.contains(screen.getByTestId('chat-stream-before-input'))).toBe(false)
    const shell = floating.closest('div.relative')
    expect(shell?.contains(screen.getByTestId('chat-stream-message-input'))).toBe(true)
    expect(screen.getByTestId('chat-stream-before-input')).toBeTruthy()
    expect(container.querySelector('[data-testid="chat-stream-panel"]')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
