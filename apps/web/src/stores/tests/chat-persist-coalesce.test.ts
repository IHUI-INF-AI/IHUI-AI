// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-17 对标 Chrome:流式逐 token 不得同步写 localStorage(写盘合并行为测试)
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createChatStore, CHAT_PERSIST_COALESCE_MS } from '@/stores/chat'
import { cancelCoalescedPersistWrites } from '@/stores/persist-helpers'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('createChatStore 写盘合并', () => {
  it('流式高频 setState 只在节流窗口内尾随落最后一次快照', () => {
    vi.useFakeTimers()
    const name = `ihui-chat-coalesce-${Date.now()}`
    const store = createChatStore(name)
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    // 首写(静置后的第一次变更)保持前导立即落盘语义
    store.getState().setConversationId('conv-coalesce')
    expect(window.localStorage.getItem(name)).not.toBeNull()
    const writesAfterLead = setItemSpy.mock.calls.filter((c) => c[0] === name).length
    expect(writesAfterLead).toBeGreaterThanOrEqual(1)
    setItemSpy.mockClear()

    store.getState().addMessage({ role: 'assistant', content: 't0' })
    const writesAfterFirstStreamFrame = setItemSpy.mock.calls.filter((c) => c[0] === name).length
    // 节流窗口内后续 40 次 token 帧不得逐帧写盘
    for (let i = 1; i <= 40; i += 1) {
      store.setState({ messages: [{ id: 'stream-1', role: 'assistant', content: `x${i}`, createdAt: 1 }] })
    }
    expect(setItemSpy.mock.calls.filter((c) => c[0] === name).length).toBe(writesAfterFirstStreamFrame)
    vi.advanceTimersByTime(CHAT_PERSIST_COALESCE_MS + 5)
    const raw = window.localStorage.getItem(name)
    expect(raw).toContain('x40')
    expect(raw).not.toContain('x1"')
  })

  it('登出清盘取消挂起写,旧用户快照不会被定时器写回', () => {
    vi.useFakeTimers()
    const name = `ihui-chat-coalesce-cancel-${Date.now()}`
    const store = createChatStore(name)
    store.getState().setConversationId('conv-cancel')
    store.getState().addMessage({ role: 'assistant', content: 'A-secret' })
    // 进入节流窗口
    store.getState().addMessage({ role: 'assistant', content: 'A-secret-2' })
    window.localStorage.clear()
    cancelCoalescedPersistWrites()
    vi.advanceTimersByTime(CHAT_PERSIST_COALESCE_MS + 5)
    const raw = window.localStorage.getItem(name)
    expect(raw === null || !raw.includes('A-secret')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
