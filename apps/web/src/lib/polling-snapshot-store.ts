// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { POLL_RETRY_MS as RETRY_MS } from '@/lib/poll-backoff'
import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'
import { createRetryScheduler } from '@/hooks/retry-scheduler'

interface PollingSnapshotStoreOptions<T extends { guest?: boolean; settled?: boolean }> {
  /** 正常轮询间隔（毫秒） */
  pollMs: number
  /** 初始/未取到时的服务端与客户端一致快照 */
  initial: T
  /** 游客快照（不轮询、不报错） */
  guest: () => T
  /** 读取失败后的快照（settled=true） */
  failure: () => T
  /** 拉取并校验快照；取不到时抛错，由本层统一走失败退避 */
  fetchSnapshot: () => Promise<T>
  /** 自定义「内容相同」判据（默认整份 JSON 比较）；响应带每次都变的时间戳等服务端戳记时用 */
  equal?: (prev: T, next: T) => boolean
}

interface PollingSnapshotStore<T> {
  useStore: () => T
  /** 外部动作后立刻重拉一次 */
  refresh: () => void
}

/**
 * 轮询「最近更新时间」节流（2026-12-23 性能）：数据变了立刻换新时间；数据一字未变时
 * 同一分钟内沿用旧值、跨分钟才推进一次，避免每拍 `new Date()` 把整块面板白白重渲染。
 */
export function nextUpdatedAt(prev: Date | null, changed: boolean, now: Date = new Date()): Date | null {
  if (!prev || changed) return now
  return Math.floor(prev.getTime() / 60_000) === Math.floor(now.getTime() / 60_000) ? prev : now
}

/**
 * 模块级共享轮询快照存储（总管体检/运行三态等共用）。
 *
 * 一份轮询、多订阅者共享同一快照：页面隐藏时停表，窗口聚焦或重新可见时立即补拍；
 * 登录态翻转时开/停轮询；读取失败按共享退避档重试。窗口级监听只挂一份，
 * 多订阅者不会重复请求。
 */
export function createPollingSnapshotStore<T extends { guest?: boolean; settled?: boolean }>(
  options: PollingSnapshotStoreOptions<T>,
): PollingSnapshotStore<T> {
  let snapshot = options.initial
  const listeners = new Set<(value: T) => void>()
  let timer: number | undefined
  let failures = 0
  let subscribers = 0
  let inFlight = false
  let windowEventsOn = false
  let unsubAuth: (() => void) | undefined

  const { clearRetry, scheduleRetry } = createRetryScheduler({
    delays: RETRY_MS,
    getFailures: () => failures,
    hasSubscribers: () => subscribers > 0,
    run: () => void load(),
  })

  function emit(): void {
    listeners.forEach((listener) => listener(snapshot))
  }

  /**
   * 2026-12-23 性能：写快照前先比内容，一字未变就不 emit。
   * 旧写法每拍都换新对象 → 所有订阅组件每拍重渲染（总管页轮询面板多，空转也一直在画）；
   * 同内容不通知，React 拿同一份快照直接跳过渲染。
   */
  function publish(next: T): void {
    let same = false
    try {
      same = options.equal
        ? options.equal(snapshot, next)
        : JSON.stringify(next) === JSON.stringify(snapshot)
    } catch {
      same = false
    }
    if (same) return
    snapshot = next
    emit()
  }

  async function load(): Promise<void> {
    if (!isPollingLoggedIn()) {
      publish(options.guest())
      return
    }
    if (inFlight) return
    inFlight = true
    try {
      const next = await options.fetchSnapshot()
      failures = 0
      clearRetry()
      publish(next)
    } catch {
      failures += 1
      scheduleRetry()
      publish(options.failure())
    } finally {
      inFlight = false
    }
  }

  function start(): void {
    if (timer !== undefined) return
    if (!isPollingLoggedIn()) {
      publish(options.guest())
      return
    }
    if (snapshot.guest) {
      publish(options.initial)
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    void load()
    timer = window.setInterval(() => void load(), options.pollMs)
  }

  function stop(): void {
    clearRetry()
    if (timer === undefined) return
    window.clearInterval(timer)
    timer = undefined
  }

  function onWindowFocus(): void {
    void load()
  }

  function onVisibilityChange(): void {
    if (document.visibilityState === 'visible') {
      start()
      void load()
    } else {
      stop()
    }
  }

  function attachWindowEvents(): void {
    if (windowEventsOn) return
    windowEventsOn = true
    window.addEventListener('focus', onWindowFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)
    unsubAuth = onPollingAuthChange((loggedIn) => {
      if (loggedIn) {
        stop()
        publish(options.initial)
        start()
      } else {
        stop()
        publish(options.guest())
      }
    })
  }

  function detachWindowEvents(): void {
    if (!windowEventsOn) return
    windowEventsOn = false
    window.removeEventListener('focus', onWindowFocus)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    unsubAuth?.()
    unsubAuth = undefined
  }

  function subscribe(onChange: () => void): () => void {
    subscribers += 1
    listeners.add(onChange)
    if (subscribers === 1) {
      start()
      attachWindowEvents()
    }
    return () => {
      subscribers -= 1
      listeners.delete(onChange)
      if (subscribers === 0) {
        stop()
        detachWindowEvents()
      }
    }
  }

  const getSnapshot = (): T => snapshot
  const getServerSnapshot = (): T => options.initial

  return {
    useStore: () => React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot),
    refresh: () => void load(),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠