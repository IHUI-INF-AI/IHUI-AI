// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管状态条（2026-12-05 立）。
 *
 * 悬浮窗标题栏专用：让用户在最小窗口里也能一眼看到「有活在跑 / 有审批卡着 / 有失败」，
 * 不必先切回主窗口才发现有事。
 *
 * 数据源分成两路，不新开后端：
 *  - 运行与失败：GET /api/agent-registry/runs?limit=100&excludeHidden=1
 *  - 待确认：useMasterPendingCount()（与侧栏角标、托盘徽章共用同一轮轮询）
 *
 * 纪律（与全仓「没判不能写成判过」同款）：取不到就是 null，显示「未同步」，
 * 不拿 0 冒充「一切正常」。三项全为 0 时才显示「空闲」。
 *
 * 未终态集合直接用共享契约 `ACTIVE_RUN_STATUSES`，不在前端另抄一份字面量。
 */

import * as React from 'react'
import { Activity, AlertTriangle, ShieldAlert } from 'lucide-react'
import { ACTIVE_RUN_STATUSES, judgeMasterPulse } from '@ihui/shared'

import { Tooltip } from '@/components/feedback'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { cn } from '@/lib/utils'

interface RunLite {
  id: string
  status: string
  createdAt?: string
}

interface ApiBody<T> {
  code: number
  data?: T
}

/** 悬浮窗藏在托盘时不轮询；唤起后 focus/visibility 会立刻补一次。 */
const POLL_MS = 30_000
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000
const ACTIVE_STATUSES: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

async function api<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0 || body.data === undefined) {
    throw new Error('status unavailable')
  }
  return body.data
}

function StatusBadge({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: typeof Activity
  value: number
  label: string
  tone: string
}) {
  return (
    <Tooltip content={label}>
      <span
        aria-label={label}
        className={cn(
          'inline-flex h-4 min-w-4 items-center justify-center gap-0.5 rounded-md px-1 text-size-badge font-semibold leading-none tabular-nums',
          tone,
        )}
      >
        <Icon className="h-2.5 w-2.5" aria-hidden />
        {value}
      </span>
    </Tooltip>
  )
}

export interface MasterStatusBarProps {
  className?: string
}

export function MasterStatusBar({ className }: MasterStatusBarProps) {
  const [active, setActive] = React.useState<number | null>(null)
  const [failed, setFailed] = React.useState<number | null>(null)
  // 待确认数与侧栏、托盘共用同一轮轮询（useMasterPendingCount），不在这里再发一份。
  const pending = useMasterPendingCount()

  React.useEffect(() => {
    let cancelled = false
    let timer: number | undefined

    const load = async () => {
      try {
        const runs = await api<{ items?: RunLite[] }>(
          '/api/agent-registry/runs?limit=100&excludeHidden=1',
        )
        if (cancelled) return
        const items = Array.isArray(runs.items) ? runs.items : []
        const now = Date.now()
        setActive(items.filter((run) => ACTIVE_STATUSES.has(run.status)).length)
        setFailed(
          items.filter((run) => {
            if (run.status !== 'failed') return false
            const at = Date.parse(run.createdAt ?? '')
            return Number.isFinite(at) && now - at <= FAILED_WINDOW_MS
          }).length,
        )
      } catch {
        if (cancelled) return
        // 取不到落「未同步」；不得沿用上一轮数字冒充当前状态。
        setActive(null)
        setFailed(null)
      }
    }

    const start = () => {
      if (timer !== undefined) return
      void load()
      timer = window.setInterval(() => void load(), POLL_MS)
    }
    const stop = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') start()
      else stop()
    }
    const onFocus = () => void load()

    start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  // 三态判据住 @ihui/shared（侧栏、悬浮窗、移动端共用一份，2026-12-09 收口）。
  const pulseState = judgeMasterPulse({ active, failed, pending })
  const quiet = pulseState === 'quiet'
  // 三项都没有已知的非零值、又不是「全知全零」⇒ 有维度没取到，如实说未同步。
  const unknown = pulseState === 'unknown'

  // 收窄后落定数字：unknown 已是布尔判断，TS 不再据此收窄 null，这里显式兜底。
  const activeCount = active ?? 0
  const pendingCount = pending ?? 0
  const failedCount = failed ?? 0

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {unknown ? (
        <Tooltip content="状态暂时取不到，稍后自动重试">
          <span className="text-badge leading-none text-master-ink-faint">未同步</span>
        </Tooltip>
      ) : quiet ? (
        <Tooltip content="现在没有在跑的任务，也没有待确认">
          <span className="inline-flex items-center gap-1 text-badge leading-none text-master-ink-faint">
            <span className="h-1.5 w-1.5 rounded-full bg-master-green" aria-hidden />
            空闲
          </span>
        </Tooltip>
      ) : (
        <>
          {activeCount > 0 && (
            <StatusBadge
              icon={Activity}
              value={activeCount}
              label={`${activeCount} 个任务在跑（含排队与暂停）`}
              tone="bg-master-blue-soft text-master-blue"
            />
          )}
          {pendingCount > 0 && (
            <StatusBadge
              icon={ShieldAlert}
              value={pendingCount}
              label={`${pendingCount} 条申请等你确认，去主窗口「待你确认」处理`}
              tone="bg-master-gold-soft text-master-gold"
            />
          )}
          {failedCount > 0 && (
            <StatusBadge
              icon={AlertTriangle}
              value={failedCount}
              label={`24 小时内 ${failedCount} 个任务没跑成，去主窗口「我的任务」看原因`}
              tone="bg-master-red-soft text-master-red"
            />
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
