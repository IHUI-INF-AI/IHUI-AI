// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

/**
 * 性能(2026-12-17 对标 Chrome):流式期间把「消息数组引用」按 250ms 采样一次。
 *
 * 背景:流式每个 token 都会替换整份 messages 引用。辅助面板(上下文占用环、任务进度面板、
 * 任务内容聚合)并不需要 60fps 精度,但若直接订阅 messages,每个 token 都会触发整面板
 * 重渲染与派生扫描。非流式时立即同步(零延迟);流式期间用定时器采样最新值,既保留
 * 「流式实时更新」的可感知体验,又把重算频率收敛到 4 次/秒。
 */
export const STREAMING_MESSAGES_SAMPLE_MS = 250

export function useStreamingThrottledMessages<T>(messages: T, streaming: boolean): T {
  const [sample, setSample] = React.useState(messages)
  const latestRef = React.useRef(messages)
  latestRef.current = messages

  React.useEffect(() => {
    if (!streaming) setSample(messages)
  }, [messages, streaming])

  React.useEffect(() => {
    if (!streaming) return
    const timer = window.setInterval(() => setSample(latestRef.current), STREAMING_MESSAGES_SAMPLE_MS)
    return () => window.clearInterval(timer)
  }, [streaming])

  return streaming ? sample : messages
}
interface SubscribableStore<TState> {
  getState: () => TState
  subscribe: (listener: (state: TState, prevState: TState) => void) => () => void
}

interface StoreMessagesTracker<TState, TMessages> {
  subscribe: (onStoreChange: () => void) => () => void
  getSnapshot: () => TMessages
  updateSelectors: (
    selectMessages: (state: TState) => TMessages,
    selectStreaming: (state: TState) => boolean,
  ) => void
}

function createStoreMessagesTracker<TState, TMessages>(
  store: SubscribableStore<TState>,
  initialSelectMessages: (state: TState) => TMessages,
  initialSelectStreaming: (state: TState) => boolean,
): StoreMessagesTracker<TState, TMessages> {
  let selectMessages = initialSelectMessages
  let selectStreaming = initialSelectStreaming
  let snapshot = selectMessages(store.getState())
  let timer: ReturnType<typeof setInterval> | null = null
  let listener: (() => void) | null = null
  let unsubscribeStore: (() => void) | null = null
  let wasStreaming = false

  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }
  const emit = () => {
    listener?.()
  }
  const sample = () => {
    const next = selectMessages(store.getState())
    if (!Object.is(next, snapshot)) {
      snapshot = next
      emit()
    }
  }
  const tick = () => {
    if (!selectStreaming(store.getState())) {
      stopTimer()
      wasStreaming = false
    }
    sample()
  }
  const ensureTimer = () => {
    if (timer !== null) return
    timer = setInterval(() => tick(), STREAMING_MESSAGES_SAMPLE_MS)
  }
  const handleStoreChange = (state: TState) => {
    if (selectStreaming(state)) {
      wasStreaming = true
      ensureTimer()
      return
    }
    stopTimer()
    const next = selectMessages(state)
    const changed = !Object.is(next, snapshot)
    const justStopped = wasStreaming
    wasStreaming = false
    if (changed || justStopped) {
      snapshot = next
      emit()
    }
  }
  const subscribe = (onStoreChange: () => void) => {
    listener = onStoreChange
    unsubscribeStore = store.subscribe(handleStoreChange)
    if (selectStreaming(store.getState())) {
      wasStreaming = true
      ensureTimer()
    }
    return () => {
      listener = null
      stopTimer()
      unsubscribeStore?.()
      unsubscribeStore = null
    }
  }
  return {
    subscribe,
    getSnapshot: () => snapshot,
    updateSelectors(nextSelectMessages, nextSelectStreaming) {
      selectMessages = nextSelectMessages
      selectStreaming = nextSelectStreaming
    },
  }
}

/**
 * 性能(2026-12-17 对标 Chrome)· 仓库直连版流式节流:
 * 旧版 useStreamingThrottledMessages 仍需调用方先 `chatStore((s) => s.messages)` 订阅 ——
 * 每个 token 依然会让宿主组件函数重跑一遍,节流只挡住了 hook 返回值,挡不住宿主渲染。
 * 本 hook 在 React 外部用 store.subscribe 接收通知:流式期间只在 250ms 定时器 tick 时
 * 比较快照并通知 React,宿主真正收敛到 4 次/秒;收流翻转 false 时立即同步最终消息。
 */
export function useStreamingThrottledStoreMessages<TState, TMessages>(
  store: SubscribableStore<TState>,
  selectMessages: (state: TState) => TMessages,
  selectStreaming: (state: TState) => boolean,
): TMessages {
  const storeLike = store as Partial<SubscribableStore<TState>>
  const live = typeof storeLike.getState === 'function' && typeof storeLike.subscribe === 'function'
  const trackerRef = React.useRef<{
    store: SubscribableStore<TState>
    tracker: StoreMessagesTracker<TState, TMessages>
  } | null>(null)
  if (live && (trackerRef.current === null || trackerRef.current.store !== store)) {
    trackerRef.current = {
      store,
      tracker: createStoreMessagesTracker(store, selectMessages, selectStreaming),
    }
  }
  const tracker = live && trackerRef.current ? trackerRef.current.tracker : null
  if (tracker) tracker.updateSelectors(selectMessages, selectStreaming)

  const subscribe = React.useCallback(
    (onStoreChange: () => void) => (tracker ? tracker.subscribe(onStoreChange) : () => {}),
    [tracker],
  )
  const getSnapshot = React.useCallback((): TMessages => {
    if (tracker) return tracker.getSnapshot()
    // 单测等把 useChatStore mock 成纯 selector 函数(无 getState/subscribe)时走只读取值,
    // 不建立外部订阅;真实运行期的 zustand bound store 恒带 getState/subscribe,不会到这里。
    return (store as unknown as (selector: (state: TState) => TMessages) => TMessages)(
      selectMessages,
    )
  }, [tracker, store, selectMessages])
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
