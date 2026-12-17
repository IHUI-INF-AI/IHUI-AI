// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  STREAMING_MESSAGES_SAMPLE_MS,
  useStreamingThrottledStoreMessages,
} from '@/hooks/use-streaming-throttled-messages'

interface TestState {
  messages: number[]
  isStreaming: boolean
}

function createTestStore(initial: TestState) {
  let state = initial
  const listeners = new Set<(state: TestState, prev: TestState) => void>()
  return {
    getState: () => state,
    subscribe: (listener: (state: TestState, prev: TestState) => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setState: (partial: Partial<TestState>) => {
      const prev = state
      state = { ...state, ...partial }
      for (const listener of listeners) listener(state, prev)
    },
  }
}

describe('useStreamingThrottledStoreMessages', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('流式期间 store 通知不触发宿主重渲染，250ms 采样一次，收流立即同步终稿', () => {
    vi.useFakeTimers()
    const store = createTestStore({ messages: [1], isStreaming: false })
    let renders = 0
    const { result, unmount } = renderHook(() => {
      renders += 1
      return useStreamingThrottledStoreMessages(
        store,
        (s) => s.messages,
        (s) => s.isStreaming,
      )
    })
    expect(result.current).toEqual([1])
    const baseline = renders

    act(() => store.setState({ isStreaming: true, messages: [1, 2] }))
    expect(renders).toBe(baseline)

    for (let i = 3; i <= 40; i += 1) {
      act(() => store.setState({ messages: [1, i] }))
    }
    expect(renders).toBe(baseline)

    act(() => {
      vi.advanceTimersByTime(STREAMING_MESSAGES_SAMPLE_MS)
    })
    expect(renders).toBe(baseline + 1)
    expect(result.current).toEqual([1, 40])

    act(() => store.setState({ isStreaming: false, messages: [1, 41] }))
    expect(result.current).toEqual([1, 41])
    expect(renders).toBe(baseline + 2)
    unmount()
  })

  it('无消息变化的采样 tick 不制造空重渲染', () => {
    vi.useFakeTimers()
    const store = createTestStore({ messages: [7], isStreaming: true })
    let renders = 0
    renderHook(() => {
      renders += 1
      return useStreamingThrottledStoreMessages(
        store,
        (s) => s.messages,
        (s) => s.isStreaming,
      )
    })
    const baseline = renders
    act(() => {
      vi.advanceTimersByTime(STREAMING_MESSAGES_SAMPLE_MS * 4)
    })
    expect(renders).toBe(baseline)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
