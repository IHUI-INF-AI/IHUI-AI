// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管三态的移动端取数（2026-12-09 立）。
 *
 * Web 侧栏与悬浮窗各自已有轮询；RN 与小程序此前没有「在跑 / 待确认 / 失败」的常驻口径。
 * 这里只做一件事：按宿主注入的两条取数回调轮询，收敛成 `MasterPulseCounts`，
 * 判据与显示都交给 `@ihui/shared` 的 `judgeMasterPulse` 与屏内组件，不在端内再判一次。
 *
 * 纪律：任一维取不到就落 null，绝不沿用上一轮数字冒充当前状态。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MasterPulseCounts } from '@ihui/shared'

export interface MasterPulseSource {
  /** 返回运行账本的原始行（只读 status / createdAt） */
  loadRuns: () => Promise<Array<{ status?: string; createdAt?: string }>>
  /** 返回待确认条数（不是列表，避免为了一个数字拉整页） */
  loadPending: () => Promise<number>
}

export interface MasterPulseState extends MasterPulseCounts {
  /** 立刻重读一轮（今日总账右上角刷新钮用；不等 30 秒轮询） */
  refresh: () => void
}

const ACTIVE = new Set(['queued', 'running', 'paused', 'blocked'])
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000

export function useMasterPulse(
  source: MasterPulseSource,
  pollMs = 30_000,
  enabled = true,
): MasterPulseState {
  const [counts, setCounts] = useState<MasterPulseCounts>({
    active: null,
    failed: null,
    pending: null,
  })
  const sourceRef = useRef(source)
  sourceRef.current = source
  const tickRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const tick = async () => {
      const next: MasterPulseCounts = { active: null, failed: null, pending: null }
      try {
        const runs = await sourceRef.current.loadRuns()
        const now = Date.now()
        next.active = runs.filter((run) => ACTIVE.has(String(run.status))).length
        next.failed = runs.filter((run) => {
          if (run.status !== 'failed') return false
          const at = Date.parse(String(run.createdAt ?? ''))
          return Number.isFinite(at) && now - at <= FAILED_WINDOW_MS
        }).length
      } catch {
        // 保持 null：这一路没取到
      }
      try {
        next.pending = await sourceRef.current.loadPending()
      } catch {
        // 同上
      }
      if (!cancelled) setCounts(next)
    }

    tickRef.current = () => void tick()
    void tick()
    const timer = setInterval(() => void tick(), pollMs)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [pollMs, enabled])

  const refresh = useCallback(() => tickRef.current(), [])

  return useMemo(() => ({ ...counts, refresh }), [counts, refresh])
}

export default useMasterPulse
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
