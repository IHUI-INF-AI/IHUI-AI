// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管三态的移动端取数（2026-12-09 立；2026-12-17 补加载/部分失败/失败态）。
 *
 * Web 侧栏与悬浮窗各自已有轮询；RN 与小程序此前没有「在跑 / 待确认 / 失败」的常驻口径。
 * 这里只做一件事：按宿主注入的两条取数回调轮询，收敛成 `MasterPulseCounts`，并明确记录
 * 本轮是加载中、全部成功、部分失败还是全部失败 —— 供状态行区分「读取中 / 空闲 / 待确认未取到 /
 * 未同步：<原因> · 点按重试」，不再把几种情况糊成一句「未同步」。
 *
 * 纪律：任一维取不到就落 null，绝不沿用上一轮数字冒充当前状态。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MasterPulseCounts } from '@ihui/shared'

/** 运行账本原始行：状态行只看总数，活动明细（Y1-Q2-03）复用同一份行里的名称 / 原因 / 目标。 */
export interface MasterPulseRunItem {
  id?: string
  status?: string
  createdAt?: string
  startedAt?: string | null
  definitionName?: string
  definitionDisplayName?: string | null
  errorMessage?: string | null
  goal?: string | null
}

interface MasterPulseSource {
  /** 返回运行账本的原始行（状态、时间与活动明细共读这一份） */
  loadRuns: () => Promise<MasterPulseRunItem[]>
  /** 返回待确认条数（不是列表，避免为了一个数字拉整页） */
  loadPending: () => Promise<number>
}

type MasterPulsePhase = 'loading' | 'ready' | 'partial' | 'error'
type MasterPulseMissing = 'runs' | 'pending' | null

export interface MasterPulseMeta {
  phase: MasterPulsePhase
  refreshing: boolean
  missing: MasterPulseMissing
  errorText: string | null
}

interface MasterPulseState extends MasterPulseCounts, MasterPulseMeta {
  /** 与本轮计数同源的最新运行行（失败/未同步时为空，绝不沿用旧行冒充） */
  items: MasterPulseRunItem[]
  /** 立刻重读一轮（状态行/今日总账刷新钮用；不等 30 秒轮询） */
  refresh: () => void
}

const ACTIVE = new Set(['queued', 'running', 'paused', 'blocked'])
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000

/** 活动明细与状态计数共用同一套「在跑 / 24h 失败」判据（Y1-Q2-03）。 */
export function isMasterPulseActiveRun(run: MasterPulseRunItem): boolean {
  return ACTIVE.has(String(run.status))
}

export function isMasterPulseRecentFailure(run: MasterPulseRunItem, now = Date.now()): boolean {
  if (run.status !== 'failed') return false
  const at = Date.parse(String(run.createdAt ?? ''))
  return Number.isFinite(at) && now - at <= FAILED_WINDOW_MS
}

function errorReason(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return toUserFriendlyMessage(error).trim()
  return ''
}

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
  const [phase, setPhase] = useState<MasterPulsePhase>('loading')
  const [missing, setMissing] = useState<MasterPulseMissing>(null)
  const [errorText, setErrorText] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [items, setItems] = useState<MasterPulseRunItem[]>([])
  const sourceRef = useRef(source)
  sourceRef.current = source
  const tickRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const tick = async () => {
      if (cancelled) return
      setRefreshing(true)
      const next: MasterPulseCounts = { active: null, failed: null, pending: null }
      let runsOk = false
      let pendingOk = false
      let runsError = ''
      let pendingError = ''
      let latestRuns: MasterPulseRunItem[] = []
      try {
        const runs = await sourceRef.current.loadRuns()
        latestRuns = runs
        const now = Date.now()
        next.active = runs.filter((run) => isMasterPulseActiveRun(run)).length
        next.failed = runs.filter((run) => isMasterPulseRecentFailure(run, now)).length
        runsOk = true
      } catch (error) {
        // 保持 null：这一路没取到
        runsError = errorReason(error)
      }
      try {
        next.pending = await sourceRef.current.loadPending()
        pendingOk = true
      } catch (error) {
        // 同上
        pendingError = errorReason(error)
      }
      if (cancelled) return
      setCounts(next)
      setItems(runsOk ? latestRuns : [])
      setRefreshing(false)
      if (runsOk && pendingOk) {
        setPhase('ready')
        setMissing(null)
        setErrorText(null)
        return
      }
      setPhase(runsOk || pendingOk ? 'partial' : 'error')
      setMissing(runsOk && !pendingOk ? 'pending' : !runsOk && pendingOk ? 'runs' : null)
      setErrorText(runsError || pendingError || null)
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

  return useMemo(
    () => ({ ...counts, items, phase, refreshing, missing, errorText, refresh }),
    [counts, items, phase, refreshing, missing, errorText, refresh],
  )
}

export default useMasterPulse
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠