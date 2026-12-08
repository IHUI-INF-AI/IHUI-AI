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
 */

import * as React from 'react'

const POLL_MS = 30_000

let snapshot: number | null = null
const listeners = new Set<(value: number | null) => void>()
let timer: number | undefined
let subscribers = 0
let inFlight = false

async function load(): Promise<void> {
  if (inFlight) return
  inFlight = true
  try {
    const response = await fetch('/api/agent-registry/approvals?status=pending&limit=1', {
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    })
    const body = (await response.json().catch(() => ({}))) as {
      code?: number
      data?: { total?: number }
    }
    if (!response.ok || body.code !== 0 || typeof body.data?.total !== 'number') {
      throw new Error('pending unavailable')
    }
    snapshot = body.data.total
  } catch {
    snapshot = null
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

/** 当前待确认数；null = 尚未取到或取不到，不是 0。 */
export function useMasterPendingCount(): number | null {
  const [value, setValue] = React.useState<number | null>(snapshot)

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
