// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管运行三态（2026-12-09 立）。
 *
 * 侧栏状态条、驾驶舱右栏共用这一份：模块内只跑一轮轮询，
 * 多个订阅者拿同一组数字，不各自发请求、不各算各的。
 * 取不到就是 null（渲染成「未同步」），**不得**当 0 用。
 */

import * as React from 'react'

import { ACTIVE_RUN_STATUSES } from '@ihui/shared'

const POLL_MS = 30_000
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000
const ACTIVE: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

export interface MasterPulseRun {
  id: string
  definitionName: string
  status: string
  createdAt: string
}

export interface MasterRunPulse {
  /** 正在跑的运行数。 */
  active: number | null
  /** 最近 24 小时失败的运行数。 */
  failed: number | null
  /** 最近运行（最多 20 条），列表页与驾驶舱共用，不各自再拉一次。 */
  items: MasterPulseRun[]
  /** true = 最近一次读取失败或尚未取到；此时 active/failed 均为 null。 */
  unavailable: boolean
}

const EMPTY: MasterRunPulse = { active: null, failed: null, items: [], unavailable: true }

let snapshot: MasterRunPulse = EMPTY
const listeners = new Set<(value: MasterRunPulse) => void>()
let timer: number | undefined
let subscribers = 0
let inFlight = false

async function load(): Promise<void> {
  if (inFlight) return
  inFlight = true
  try {
    const response = await fetch('/api/agent-registry/runs?limit=100&excludeHidden=1', {
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    })
    const body = (await response.json().catch(() => ({}))) as {
      code?: number
      data?: {
        items?: Array<{
          id?: string
          definitionName?: string
          status?: string
          createdAt?: string
        }>
      }
    }
    if (!response.ok || body.code !== 0 || !Array.isArray(body.data?.items)) {
      throw new Error('runs unavailable')
    }
    const raw = body.data.items
    const items: MasterPulseRun[] = raw.map((item, index) => ({
      id: String(item.id ?? `run-${index}`),
      definitionName: String(item.definitionName ?? '未命名运行'),
      status: String(item.status ?? 'unknown'),
      createdAt: String(item.createdAt ?? ''),
    }))
    const now = Date.now()
    snapshot = {
      active: items.filter((item) => ACTIVE.has(item.status)).length,
      failed: items.filter((item) => {
        if (item.status !== 'failed') return false
        const at = item.createdAt ? new Date(item.createdAt).getTime() : now
        return Number.isNaN(at) || at >= now - FAILED_WINDOW_MS
      }).length,
      items: items.slice(0, 20),
      unavailable: false,
    }
  } catch {
    snapshot = EMPTY
  } finally {
    inFlight = false
    listeners.forEach((listener) => listener(snapshot))
  }
}

function start(): void {
  if (timer !== undefined) return
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  void load()
  timer = window.setInterval(() => void load(), POLL_MS)
}

function stop(): void {
  if (timer === undefined) return
  window.clearInterval(timer)
  timer = undefined
}

/** 总管的运行三态；unavailable=true 时不要渲染成 0。 */
export function useMasterRunPulse(): MasterRunPulse {
  const [value, setValue] = React.useState<MasterRunPulse>(snapshot)

  React.useEffect(() => {
    subscribers += 1
    listeners.add(setValue)
    if (subscribers === 1) start()

    const onFocus = () => void load()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        start()
        void load()
      } else {
        stop()
      }
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      subscribers -= 1
      listeners.delete(setValue)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
      if (subscribers === 0) stop()
    }
  }, [])

  return value
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
