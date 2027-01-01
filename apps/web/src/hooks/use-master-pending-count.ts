// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管待确认计数（2026-12-05 立）。
 *
 * 侧栏「AI总管」角标、悬浮窗状态条、桌面托盘徽章共用这一份：
 * 模块内只跑一轮轮询，多个订阅者拿同一个数字，不各自发请求、不各算各的。
 *
 * 语义 = `GET /api/agent-registry/approvals?status=pending` 的 total。
 * 取不到就是 null，调用方**不得**把它当 0（「没判」不能写成「判过」）。
 * 页面隐藏时停表，窗口聚焦或重新可见时立刻补一次。
 * 2026-12-09 改自适应节奏:压着待确认 2.5s 一拍、静止 12s 一拍(原固定 30s,
 * 审批落地后角标要等半分钟才灭);决策成功后经 refreshMasterPendingCount 立刻补拍。
 */

import * as React from 'react'
import { fetchApi } from '@ihui/api-client'
import {
  normalizeMasterPendingQueue,
  type MasterPendingQueue,
} from '@ihui/shared/utils/master-pending'
import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'

// 2026-12-22 性能优化：待确认压着时 4 秒跟手，静止时降到 30 秒；审批落地后仍由
// refreshMasterPendingCount() 立即刷新，不影响角标即时性。
const ACTIVE_MS = 4_000
const IDLE_MS = 30_000

let snapshot: MasterPendingQueue | null = null
const listeners = new Set<(value: MasterPendingQueue | null) => void>()
let timer: number | undefined
let subscribers = 0
let inFlight = false

/** 节奏判据:压着待确认时跟手(4s),静止/取不到时省请求(30s)。 */
function cadenceFor(value: number | null): number {
  return value !== null && value > 0 ? ACTIVE_MS : IDLE_MS
}

async function load(): Promise<void> {
  // 2026-12-14 游客守卫：未登录不打 /agent-registry/approvals（会 401 并占首屏并发）。
  if (!isPollingLoggedIn()) {
    snapshot = null
    listeners.forEach((listener) => listener(snapshot))
    return
  }
  if (inFlight) return
  inFlight = true
  try {
    const body = await fetchApi<unknown>('/api/master/pending-decisions?limit=5', {
      credentials: 'include',
    })
    if (!body.success) throw new Error('pending unavailable')
    const queue = normalizeMasterPendingQueue(body.data)
    if (!queue) throw new Error('pending unavailable')
    snapshot = queue
  } catch {
    snapshot = null
  } finally {
    inFlight = false
    listeners.forEach((listener) => listener(snapshot))
  }
}

/** 排下一拍:setTimeout 链,每拍落地后再排,慢请求不堆积(与 master-poll 同口径)。 */
function schedule(): void {
  if (timer !== undefined) return
  if (subscribers === 0) return
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  timer = window.setTimeout(() => {
    timer = undefined
    void runOnce()
  }, cadenceFor(snapshot ? snapshot.total : null))
}

async function runOnce(): Promise<void> {
  await load()
  schedule()
}

function start(): void {
  if (!isPollingLoggedIn()) return
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  void runOnce()
}

function stop(): void {
  if (timer === undefined) return
  window.clearTimeout(timer)
  timer = undefined
}

/** 立刻补一拍并重排节奏(聚焦/回可见/审批决策落地后调用)。 */
function kick(): void {
  stop()
  start()
}

/**
 * 审批决策成功后的即时刷新出口(2026-12-09)。
 * 批准/拒绝落地后调用方立刻调它,角标不等下一拍;无订阅者时只作废旧快照。
 */
export function refreshMasterPendingCount(): void {
  if (subscribers === 0) {
    snapshot = null
    return
  }
  kick()
}

/**
 * 当前待确认数；null = 尚未取到或取不到，不是 0。
 *
 * 2026-12-10 修 React #418：原实现 `useState(snapshot)` 以模块级可变变量作初值，
 * 服务端恒为 null、客户端首帧可能已拿到 total，两边文本「— / 0」对不上，
 * 触发水合失败整树重建。改用 useSyncExternalStore：getServerSnapshot 固定 null
 * （与服务端渲染逐字一致），水合完成后切到 getSnapshot 的真实值，属正常更新。
 */
function subscribe(onChange: () => void): () => void {
  subscribers += 1
  listeners.add(onChange)
  if (subscribers === 1) start()

  // 登录态翻转时开/停轮询：游客阶段不发请求，登录后立即补一拍。
  const unsubAuth = onPollingAuthChange((loggedIn) => {
    if (loggedIn) {
      kick()
    } else {
      stop()
      snapshot = null
      listeners.forEach((listener) => listener(snapshot))
    }
  })

  const onFocus = () => kick()
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      kick()
    } else {
      stop()
    }
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    subscribers -= 1
    listeners.delete(onChange)
    unsubAuth()
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVisibility)
    if (subscribers === 0) stop()
  }
}

const getQueueSnapshot = (): MasterPendingQueue | null => snapshot
const getCountSnapshot = (): number | null => (snapshot ? snapshot.total : null)
const getServerSnapshot = (): null => null

/** 全站共享的待拍板队列（数量 + 前几条明细）；null = 尚未取到或取不到。 */
export function useMasterPendingQueue(): MasterPendingQueue | null {
  return React.useSyncExternalStore(subscribe, getQueueSnapshot, getServerSnapshot)
}

export function useMasterPendingCount(): number | null {
  return React.useSyncExternalStore(subscribe, getCountSnapshot, getServerSnapshot)
}

export const __test__ = { cadenceFor }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
