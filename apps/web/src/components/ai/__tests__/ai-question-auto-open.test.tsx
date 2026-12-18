// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  lastMessage: null as unknown,
  currentConversationId: null as string | null,
  masterMode: false,
  open: true,
  setConversationId: vi.fn(),
  setPendingQuestion: vi.fn(),
  exitMaster: vi.fn(),
  openPanel: vi.fn(),
}))

vi.mock('@/hooks/use-websocket', () => ({
  useWebSocket: () => ({ lastMessage: mocks.lastMessage }),
  isAIQuestion: (message: { type?: string } | null) => message?.type === 'ai_question',
}))

vi.mock('@/lib/pending-question', () => ({
  parsePendingQuestion: (question: unknown) =>
    question ? { questionId: 'q-test', prompt: '继续吗?' } : null,
}))

vi.mock('@/stores/chat', () => ({
  useChatStore: {
    getState: () => ({
      conversationId: mocks.currentConversationId,
      setConversationId: mocks.setConversationId,
      setPendingQuestion: mocks.setPendingQuestion,
    }),
  },
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: {
    getState: () => ({
      masterMode: mocks.masterMode,
      open: mocks.open,
      exitMaster: mocks.exitMaster,
      openPanel: mocks.openPanel,
    }),
  },
}))

import { AIQuestionAutoOpen } from '../ai-question-auto-open'

describe('AIQuestionAutoOpen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.lastMessage = null
    mocks.currentConversationId = null
    mocks.masterMode = false
    mocks.open = true
  })

  it('收到提问后切到提问会话、写入挂起态并打开已收起的面板', () => {
    mocks.lastMessage = {
      type: 'ai_question',
      data: { conversationId: 'conv-1', question: { questionId: 'q-test' } },
    }
    mocks.open = false
    render(<AIQuestionAutoOpen />)

    expect(mocks.setConversationId).toHaveBeenCalledWith('conv-1')
    expect(mocks.setPendingQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ questionId: 'q-test' }),
    )
    expect(mocks.openPanel).toHaveBeenCalledTimes(1)
  })

  it('总管模式先退回普通对话再打开面板,否则提问卡不在当前内容树里', () => {
    mocks.lastMessage = {
      type: 'ai_question',
      data: { conversationId: 'conv-1', question: { questionId: 'q-test' } },
    }
    mocks.masterMode = true
    mocks.open = false
    render(<AIQuestionAutoOpen />)

    expect(mocks.exitMaster).toHaveBeenCalledTimes(1)
    expect(mocks.openPanel).toHaveBeenCalledTimes(1)
  })

  it('同一个提问事件重复渲染不重复打开面板', () => {
    const message = {
      type: 'ai_question',
      data: { conversationId: 'conv-1', question: { questionId: 'q-test' } },
    }
    mocks.lastMessage = message
    mocks.open = false
    const { rerender } = render(<AIQuestionAutoOpen />)
    rerender(<AIQuestionAutoOpen />)
    rerender(<AIQuestionAutoOpen />)

    expect(mocks.openPanel).toHaveBeenCalledTimes(1)
  })

  it('普通回复不触发自动打开', () => {
    mocks.lastMessage = { type: 'ai_response', data: {} }
    mocks.open = false
    render(<AIQuestionAutoOpen />)

    expect(mocks.setPendingQuestion).not.toHaveBeenCalled()
    expect(mocks.openPanel).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
