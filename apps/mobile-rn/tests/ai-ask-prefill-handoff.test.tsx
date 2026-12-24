// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「问 AI → 聊天屏预填」交接判据(2026-12-09 立)。
 *
 * 设备实测故障(安卓模拟器 emulator-5554):共享屏点「问 AI」跳到 Chat 屏后,
 * 输入框仍是 placeholder「输入消息...」,提示词被草稿水合的无条件 `setValue('')` 清掉;
 * 另一层隐患是预填只在 ChatScreen 挂载时消费一次,屏若被 tab 预挂载则后续跳转必丢。
 * 本判据锁住三条契约,任何回退都会红:
 *  A. 待发槽 set→take 一次即清,重复 take 返回 null(不重复填充);
 *  B. 首次挂载时输入框已有预填、本地无草稿 → 水合不得清空(预填优先);
 *  C. 会话切换(conversationId 变化)仍要清空旧输入,避免串会话。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useState } from 'react'
import {
  getPendingAskVersion,
  setPendingAskPrompt,
  subscribePendingAsk,
  takePendingAskPrompt,
} from '../src/lib/ai-ask-pending'

const h = vi.hoisted(() => {
  const store = new Map<string, string>()
  return { store }
})

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => h.store.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      h.store.set(k, v)
    },
    removeItem: async (k: string) => {
      h.store.delete(k)
    },
  },
}))

vi.mock('@ihui/api-client', () => ({
  getChatDraft: async () => ({ success: true, data: undefined }),
  saveChatDraft: async () => ({ success: true }),
  clearChatDraft: async () => ({ success: true }),
}))

import { useChatDraftSync } from '../src/hooks/use-chat-draft-sync'

type Props = { conversationId: string | null; initialValue: string }

function renderDraftHarness(initialProps: Props) {
  return renderHook(
    (props: Props) => {
      const [value, setValue] = useState(props.initialValue)
      useChatDraftSync({ conversationId: props.conversationId, value, setValue })
      return value
    },
    { initialProps },
  )
}

beforeEach(() => {
  h.store.clear()
})

describe('ai-ask-pending 待发槽', () => {
  it('A1 · set 后 take 拿到原文,再 take 得 null(一次即清)', () => {
    setPendingAskPrompt('当前页面空态:服务器错误')
    expect(takePendingAskPrompt()).toBe('当前页面空态:服务器错误')
    expect(takePendingAskPrompt()).toBeNull()
  })

  it('A2 · 后到覆盖先到(连点两屏只落最后一屏)', () => {
    setPendingAskPrompt('第一屏的提示词')
    setPendingAskPrompt('第二屏的提示词')
    expect(takePendingAskPrompt()).toBe('第二屏的提示词')
  })

  it('A3 · 槽位写入递增版本并通知订阅方(同屏点「问 AI」也能触发消费)', () => {
    let notified = 0
    const unsubscribe = subscribePendingAsk(() => {
      notified += 1
    })
    const before = getPendingAskVersion()
    setPendingAskPrompt('当前页面空态:暂无学习记录')
    expect(notified).toBe(1)
    expect(getPendingAskVersion()).toBe(before + 1)
    unsubscribe()
    setPendingAskPrompt('退订后不再通知')
    expect(notified).toBe(1)
    expect(takePendingAskPrompt()).toBe('退订后不再通知')
  })
})

describe('useChatDraftSync 预填保护', () => {
  it('B · 首次挂载已有预填、本地无草稿 → 水合后预填仍在', async () => {
    const { result } = renderDraftHarness({
      conversationId: null,
      initialValue: '当前页面空态:还没有自己的 AI 应用,帮我建一个',
    })

    // 水合是异步的(AsyncStorage.getItem → 远端草稿),给它两拍再把断言做死
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30))
    })
    await waitFor(() => {
      expect(result.current).toBe('当前页面空态:还没有自己的 AI 应用,帮我建一个')
    })
  })

  it('B2 · 首次挂载无预填、本地有草稿 → 回填草稿(原行为不变)', async () => {
    h.store.set('chat:draft', '上次没发出去的草稿')
    const { result } = renderDraftHarness({ conversationId: null, initialValue: '' })

    await act(async () => {
      await new Promise((r) => setTimeout(r, 30))
    })
    await waitFor(() => {
      expect(result.current).toBe('上次没发出去的草稿')
    })
  })

  it('C · 会话切换(新建 → 指定会话)→ 清空旧输入,不串会话', async () => {
    const { result, rerender } = renderDraftHarness({
      conversationId: null,
      initialValue: '上一会话残留的输入',
    })

    rerender({ conversationId: 'conv-1', initialValue: '上一会话残留的输入' })

    await act(async () => {
      await new Promise((r) => setTimeout(r, 30))
    })
    await waitFor(() => {
      expect(result.current).toBe('')
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
