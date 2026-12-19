// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 全员体检数据源（2026-12-14 立）。
 *
 * 一份轮询、两处消费：驾驶舱右栏只取「需处置 / 留意」两个数当角标，
 * 体检面板取整份明细。各自发一遍请求等于同一件事两条路径，
 * 迟早一边显示 3 个红灯、另一边显示 2 个。
 *
 * 取不到就是 unavailable=true（界面写「读不到」），**不得**渲染成 0 ——
 * 0 个红灯和「没读到」是两句完全不同的话。
 */

import * as React from 'react'
import { POLL_RETRY_MS as RETRY_MS } from '@/lib/poll-backoff'

import { fetchApi } from '@ihui/api-client'
import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'

const POLL_MS = 60_000

export type HealthVerdict = 'healthy' | 'watch' | 'critical' | 'idle'

export interface MasterHealthRow {
  definitionId: string
  displayName: string
  name: string
  scope: string
  definitionStatus: string
  total: number
  succeeded: number
  failed: number
  inFlight: number
  successRate: number
  avgDurationMs: number | null
  lastRunAt: string | null
  lastFailedAt: string | null
  lastErrorCode: string | null
  lastErrorMessage: string | null
  verdict: HealthVerdict
  reason: string
}

export interface MasterHealth {
  windowDays: number
  since: string
  generatedAt: string
  counts: { agents: number; healthy: number; watch: number; critical: number; idle: number }
  rows: MasterHealthRow[]
  /** true = 最近一次读取失败或尚未取到；此时 counts/rows 一概不可信。 */
  unavailable: boolean
  /** false = 第一次读取还没回来（写「体检中」而不是「读不到」）。 */
  settled: boolean
  /** true = 未登录，未发起轮询；界面引导登录而不是报「读不到」。 */
  guest: boolean
}

const EMPTY: MasterHealth = {
  windowDays: 7,
  since: '',
  generatedAt: '',
  counts: { agents: 0, healthy: 0, watch: 0, critical: 0, idle: 0 },
  rows: [],
  unavailable: true,
  settled: false,
  guest: false,
}

let snapshot: MasterHealth = EMPTY
const listeners = new Set<() => void>()
let timer: number | undefined
let retryTimer: number | undefined
let failures = 0
let subscribers = 0
let inFlight = false
let unsubAuth: (() => void) | undefined

function emit(): void {
  listeners.forEach((listener) => listener())
}

async function load(): Promise<void> {
  if (!isPollingLoggedIn()) {
    snapshot = { ...EMPTY, settled: true, guest: true }
    emit()
    return
  }
  if (inFlight) return
  inFlight = true
  try {
    const body = await fetchApi<Omit<MasterHealth, 'unavailable' | 'settled'>>(
      '/api/agent-registry/runs/health?days=7',
      { credentials: 'include', timeoutMs: 15_000 },
    )
    if (!body.success || !body.data || !Array.isArray(body.data.rows)) {
      throw new Error('health unavailable')
    }
    snapshot = { ...body.data, unavailable: false, settled: true }
    failures = 0
    clearRetry()
  } catch {
    snapshot = { ...EMPTY, settled: true }
    failures += 1
    scheduleRetry()
  } finally {
    inFlight = false
    emit()
  }
}

function clearRetry(): void {
  if (retryTimer === undefined) return
  window.clearTimeout(retryTimer)
  retryTimer = undefined
}

function scheduleRetry(): void {
  if (retryTimer !== undefined || subscribers === 0) return
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  const delay = RETRY_MS[Math.min(failures - 1, RETRY_MS.length - 1)]
  retryTimer = window.setTimeout(() => {
    retryTimer = undefined
    void load()
  }, delay)
}

function start(): void {
  if (timer !== undefined) return
  if (!isPollingLoggedIn()) {
    snapshot = { ...EMPTY, settled: true, guest: true }
    emit()
    return
  }
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  void load()
  timer = window.setInterval(() => void load(), POLL_MS)
}

function stop(): void {
  clearRetry()
  if (timer === undefined) return
  window.clearInterval(timer)
  timer = undefined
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

/**
 * 窗口级监听只挂一份（2026-12-14 修）：左右两处都消费这个快照时，
 * 按订阅者各挂一份会让每次回到前台发两遍请求。挂载/卸载跟着订阅数走，
 * 全部退订后一并摘掉，不留常驻监听。
 */
let windowEventsOn = false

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
      snapshot = { ...EMPTY, settled: false }
      emit()
      start()
    } else {
      stop()
      snapshot = { ...EMPTY, settled: true, guest: true }
      emit()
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

const getSnapshot = (): MasterHealth => snapshot
const getServerSnapshot = (): MasterHealth => EMPTY

export function useMasterHealth(): MasterHealth {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** 外部动作后立刻重拉一次（体检面板的刷新键）。 */
export function refreshMasterHealth(): void {
  void load()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
