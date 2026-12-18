// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 经营账本取数（RN 共享层，2026-12-17 立）。
 *
 * 与 Web 的 `use-master-ledger` 走同一组接口、同一份折账函数（`@ihui/shared/master`）：
 * `/api/agent-registry/runs/summary?days=7`、`/api/agent-registry/unified`、`/api/master/schedule`。
 * 端内（mobile-rn / 小程序）只注入 request 适配器，不各自重写口径。
 */
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  buildMasterLedger,
  EMPTY_MASTER_LEDGER,
  type LedgerScheduleLite,
  type LedgerSummary,
  type LedgerUnifiedPayload,
  type MasterLedger,
} from '@ihui/shared/master'

import type { MasterRequest } from './master-chat-types'

export interface UseMasterLedgerResult {
  ledger: MasterLedger
  loading: boolean
  refresh: () => void
}

/** 三路接口并发取，各自失败各自为 null（读不到绝不补 0）。 */
export function useMasterLedger(request: MasterRequest, enabled = true): UseMasterLedgerResult {
  const [ledger, setLedger] = useState<MasterLedger>(EMPTY_MASTER_LEDGER)
  const [loading, setLoading] = useState(false)
  const inFlightRef = useRef(false)
  const mountedRef = useRef(true)

  const load = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    if (mountedRef.current) setLoading(true)
    try {
      const [summaryRes, unifiedRes, scheduleRes] = await Promise.all([
        request<LedgerSummary>('/api/agent-registry/runs/summary?days=7', { method: 'GET' }).catch(
          () => null,
        ),
        request<LedgerUnifiedPayload>('/api/agent-registry/unified', { method: 'GET' }).catch(
          () => null,
        ),
        request<{ items?: LedgerScheduleLite[] }>('/api/master/schedule', { method: 'GET' }).catch(
          () => null,
        ),
      ])
      const summary = summaryRes && summaryRes.success && summaryRes.data ? summaryRes.data : null
      const unified = unifiedRes && unifiedRes.success && unifiedRes.data ? unifiedRes.data : null
      const scheduleItems =
        scheduleRes && scheduleRes.success && Array.isArray(scheduleRes.data?.items)
          ? (scheduleRes.data?.items ?? null)
          : null
      if (mountedRef.current) {
        setLedger(buildMasterLedger({ summary, unified, scheduleItems }))
      }
    } finally {
      inFlightRef.current = false
      if (mountedRef.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    mountedRef.current = true
    if (enabled) void load()
    return () => {
      mountedRef.current = false
    }
  }, [enabled, load])

  const refresh = useCallback(() => {
    void load()
  }, [load])

  return { ledger, loading, refresh }
}
