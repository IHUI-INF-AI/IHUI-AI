// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 经营账本数据源（2026-12-17 立，一人公司路线第一部；同日纯逻辑上收 `@ihui/shared/master`）。
 *
 * 回答李总那句「我这些数字员工到底产出了多少、花了多少、谁在挣钱谁在烧钱」。
 * 三个接口各自就是单一真相源，本 hook 只做一次并发取数，折账逻辑全部走共享层：
 * - `/api/agent-registry/runs/summary?days=7`：总账（次数/成功率/token/积分/按活种）；
 * - `/api/agent-registry/unified`：在编花名册 + 每只智能体的近 7 天战绩与积分；
 * - `/api/master/schedule`：排班（定时任务）条数与下一次触发点。
 *
 * 规矩与体检一致：读不到就是 `unavailable=true`（界面写「读不到」），
 * **不得**把读不到画成 0 —— 0 消耗和没读到是两句完全不同的话。
 * Web 驾驶舱面板与 RN 共享屏共用同一份共享层判据，端内零复算。
 */

import * as React from 'react'

import { fetchApi } from '@ihui/api-client'
import {
  buildMasterLedger,
  EMPTY_MASTER_LEDGER,
  type LedgerSummary,
  type LedgerUnifiedPayload,
  type MasterLedger,
} from '@ihui/shared/master'
import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'

export { buildLedgerEmployees, buildLedgerStaff, foldLedgerSchedule } from '@ihui/shared/master'
export type {
  LedgerEmployee,
  LedgerModeBucket,
  LedgerRoster,
  LedgerSchedule,
  LedgerStaff,
  LedgerSummary,
  MasterLedger,
} from '@ihui/shared/master'

const POLL_MS = 60_000

interface ScheduleListBody {
  items?: Array<{ enabled?: boolean; nextRunAt?: string | null }>
}

export function useMasterLedger(): MasterLedger & { refresh: () => void; guest: boolean } {
  const [state, setState] = React.useState<MasterLedger>(EMPTY_MASTER_LEDGER)
  const [guest, setGuest] = React.useState(false)
  const [tick, setTick] = React.useState(0)
  const inFlightRef = React.useRef(false)

  const load = React.useCallback(async () => {
    if (!isPollingLoggedIn()) {
      setGuest(true)
      setState({ ...EMPTY_MASTER_LEDGER, settled: true })
      return
    }
    setGuest(false)
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const [summaryRes, unifiedRes, scheduleRes] = await Promise.allSettled([
        fetchApi<LedgerSummary>('/api/agent-registry/runs/summary?days=7', {
          credentials: 'include',
          timeoutMs: 15_000,
        }),
        fetchApi<LedgerUnifiedPayload>('/api/agent-registry/unified', {
          credentials: 'include',
          timeoutMs: 15_000,
        }),
        fetchApi<ScheduleListBody>('/api/master/schedule', {
          credentials: 'include',
          timeoutMs: 15_000,
        }),
      ])

      const summaryBody = summaryRes.status === 'fulfilled' ? summaryRes.value : null
      const summary =
        summaryBody && summaryBody.success && summaryBody.data ? summaryBody.data : null

      const unifiedBody = unifiedRes.status === 'fulfilled' ? unifiedRes.value : null
      const unified =
        unifiedBody && unifiedBody.success && unifiedBody.data ? unifiedBody.data : null

      const scheduleBody = scheduleRes.status === 'fulfilled' ? scheduleRes.value : null
      const scheduleItems =
        scheduleBody && scheduleBody.success && Array.isArray(scheduleBody.data?.items)
          ? scheduleBody.data.items
          : null

      setState(buildMasterLedger({ summary, unified, scheduleItems }))
    } finally {
      inFlightRef.current = false
    }
  }, [])

  React.useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [load, tick])

  React.useEffect(
    () =>
      onPollingAuthChange((loggedIn) => {
        if (loggedIn) {
          setTick((n) => n + 1)
        } else {
          setGuest(true)
          setState({ ...EMPTY_MASTER_LEDGER, settled: true })
        }
      }),
    [],
  )

  const refresh = React.useCallback(() => {
    // 踢一下依赖：effect 重挂时立刻重拉一次，与轮询共用同一条取数路径。
    setTick((n) => n + 1)
  }, [])

  return { ...state, refresh, guest }
}
