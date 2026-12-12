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
 * 数据源：
 *  - 运行与失败：useMasterRunPulse()（与驾驶舱右栏、我的任务共用同一轮轮询）
 *  - 待确认：useMasterPendingCount()（与侧栏角标、托盘徽章共用同一轮轮询）
 *
 * 纪律（与全仓「没判不能写成判过」同款）：取不到就是 null，显示「未同步」，
 * 不拿 0 冒充「一切正常」。三项全为 0 时才显示「空闲」。
 */

import { Activity, AlertTriangle, ShieldAlert } from 'lucide-react'
import { judgeMasterPulse } from '@ihui/shared'

import { Tooltip } from '@/components/feedback'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { cn } from '@/lib/utils'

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
  // 运行/失败与驾驶舱右栏、我的任务共用一份快照；这里不再单独发请求，
  // 否则页头「空闲」、右栏「3 个在跑」会同时出现在同一屏。
  const pulse = useMasterRunPulse()
  const pending = useMasterPendingCount()
  const { active, failed } = pulse

  // 三态判据住 @ihui/shared（侧栏、悬浮窗、移动端共用一份，2026-12-09 收口）。
  const pulseState = judgeMasterPulse({ active, failed, pending })
  const quiet = pulseState === 'quiet'
  // 三项都没有已知的非零值、又不是「全知全零」⇒ 有维度没取到，如实说未同步。
  const unknown = pulseState === 'unknown'
  // 首屏读取中与真的读失败要分开说：用户刚打开页面就看见「未同步」会以为坏了。
  const loading = unknown && pulse.settled === false

  // 收窄后落定数字：unknown 已是布尔判断，TS 不再据此收窄 null，这里显式兜底。
  const activeCount = active ?? 0
  const pendingCount = pending ?? 0
  const failedCount = failed ?? 0

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {loading ? (
        <Tooltip content="正在读取任务状态，稍等一下">
          <span className="inline-flex items-center gap-1 text-badge leading-none text-master-ink-faint">
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-master-ink-faint"
              aria-hidden
            />
            同步中
          </span>
        </Tooltip>
      ) : unknown ? (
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
