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

import { fetchApi } from '@ihui/api-client'
import { createPollingSnapshotStore } from '@/lib/polling-snapshot-store'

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

interface MasterHealth {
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

const healthStore = createPollingSnapshotStore<MasterHealth>({
  pollMs: POLL_MS,
  initial: EMPTY,
  guest: () => ({ ...EMPTY, settled: true, guest: true }),
  failure: () => ({ ...EMPTY, settled: true }),
  // 2026-12-23 性能：服务端每次都会带新的 generatedAt（生成时刻），但业务内容一字未变；
  // 不把它排除，内容比对永远判"变了"，60 秒一轮的白重渲染照旧。
  equal: (prev, next) =>
    JSON.stringify({ ...prev, generatedAt: '' }) === JSON.stringify({ ...next, generatedAt: '' }),
  async fetchSnapshot() {
    const body = await fetchApi<Omit<MasterHealth, 'unavailable' | 'settled'>>(
      '/api/agent-registry/runs/health?days=7',
      { credentials: 'include', timeoutMs: 15_000 },
    )
    if (!body.success || !body.data || !Array.isArray(body.data.rows)) {
      throw new Error('health unavailable')
    }
    return { ...body.data, unavailable: false, settled: true }
  },
})

export function useMasterHealth(): MasterHealth {
  return healthStore.useStore()
}

/** 外部动作后立刻重拉一次（体检面板的刷新键）。 */
export function refreshMasterHealth(): void {
  healthStore.refresh()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
