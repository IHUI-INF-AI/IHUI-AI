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

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Activity, AlertTriangle, ShieldAlert } from 'lucide-react'
import { judgeMasterPulse } from '@ihui/shared'

import { Tooltip } from '@/components/feedback'
import { Button } from '@ihui/ui-react'
import {
  refreshMasterPendingCount,
  useMasterPendingCount,
  useMasterPendingQueue,
} from '@/hooks/use-master-pending-count'
import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { cn } from '@/lib/utils'
import { MasterActivityPanel, type MasterActivityGroup } from './MasterActivityPanel'

function StatusBadge({
  icon: Icon,
  value,
  label,
  tone,
  onClick,
  expanded,
}: {
  icon: typeof Activity
  value: number
  label: string
  tone: string
  onClick: () => void
  expanded: boolean
}) {
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="auto"
        padX="1"
        padY="0"
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        onClick={onClick}
        className={cn(
          'h-4 min-w-4 gap-0.5 rounded-md text-size-badge font-semibold leading-none tabular-nums transition hover:bg-transparent hover:opacity-80 [&_svg]:size-2.5',
          tone,
        )}
      >
        <Icon className="h-2.5 w-2.5" aria-hidden />
        {value}
      </Button>
    </Tooltip>
  )
}

interface MasterStatusBarProps {
  className?: string
  /**
   * 落在墨色顶栏上时置 true（2026-12-14 /master 页头收口）。
   * 只换「同步中 / 空闲 / 未同步」这三种弱文本的颜色：它们原本用 ink-faint，
   * 那是浅底上的灰，压到近黑条上就看不见了。彩色小徽章本身不动 —— soft 底 + 深字在黑上照样读得出。
   * 暗档页头改用 canvas 深底，弱文本也跟着换回 ink。
   */
  onDark?: boolean
  /** 点开活动明细后「查看全部」的去向；悬浮窗等无工作区的宿主不传时仍可展开明细。 */
  onOpenActivity?: (
    view: 'tasks' | 'approvals',
    opts?: { statusGroup?: 'active' | 'running' | 'failed'; runId?: string },
  ) => void
  /** 活动明细失败行三选一：宿主决定怎么把生成的恢复指令交给总管。 */
  onFollowupRun?: React.ComponentProps<typeof MasterActivityPanel>['onFollowupRun']
}

export function MasterStatusBar({ className, onDark, onOpenActivity, onFollowupRun }: MasterStatusBarProps) {
  const t = useTranslations('masterStatusBar')
  // 运行/失败与驾驶舱右栏、我的任务共用一份快照；这里不再单独发请求，
  // 否则页头「空闲」、右栏「3 个在跑」会同时出现在同一屏。
  const pulse = useMasterRunPulse()
  const pending = useMasterPendingCount()
  const pendingQueue = useMasterPendingQueue()
  const { active, failed } = pulse
  const [activityGroup, setActivityGroup] = React.useState<MasterActivityGroup | null>(null)
  const anchorRef = React.useRef<HTMLDivElement | null>(null)
  const toggleGroup = (group: MasterActivityGroup) =>
    setActivityGroup((current) => (current === group ? null : group))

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

  // 落在墨色页头条上的弱文本：亮档用白字配墨底，暗档页头是 canvas 深底、用 ink 浅字。
  const weakOnDark = onDark
    ? 'text-master-ink-foreground/60 dark:text-master-ink/60'
    : 'text-master-ink-faint'

  return (
    <div ref={anchorRef} className={cn('flex items-center gap-1', className)}>
      {loading ? (
        <Tooltip content={t('loadingTip')}>
          <span className={cn('inline-flex items-center gap-1 text-badge leading-none', weakOnDark)}>
            <span
              className={cn(
                'h-1.5 w-1.5 animate-pulse rounded-full',
                onDark
                  ? 'bg-muted-soft dark:bg-muted-soft'
                  : 'bg-master-ink-faint',
              )}
              aria-hidden
            />
            {t('syncing')}
          </span>
        </Tooltip>
      ) : unknown ? (
        <Tooltip content={t('unavailableTip')}>
          <span className={cn('text-badge leading-none', weakOnDark)}>{t('unsynced')}</span>
        </Tooltip>
      ) : quiet ? (
        <Tooltip content={t('quietTip')}>
          <Button
            variant="ghost"
            size="auto"
            padX="1"
            padY="0"
            type="button"
            aria-label={t('activityOpenAria')}
            aria-haspopup="dialog"
            aria-expanded={activityGroup !== null}
            onClick={() => toggleGroup('active')}
            className={cn(
              'gap-1 rounded-md text-size-badge font-normal leading-none transition hover:bg-master-soft',
              weakOnDark,
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-master-green" aria-hidden />
            {t('quiet')}
          </Button>
        </Tooltip>
      ) : (
        <>
          {activeCount > 0 && (
            <StatusBadge
              icon={Activity}
              value={activeCount}
              label={t('activeLabel', { count: activeCount })}
              tone="bg-master-blue-soft text-master-blue"
              onClick={() => toggleGroup('active')}
              expanded={activityGroup === 'active'}
            />
          )}
          {pendingCount > 0 && (
            <StatusBadge
              icon={ShieldAlert}
              value={pendingCount}
              label={t('pendingLabel', { count: pendingCount })}
              tone="bg-master-gold-soft text-master-gold"
              onClick={() => toggleGroup('pending')}
              expanded={activityGroup === 'pending'}
            />
          )}
          {failedCount > 0 && (
            <StatusBadge
              icon={AlertTriangle}
              value={failedCount}
              label={t('failedLabel', { count: failedCount })}
              tone="bg-master-red-soft text-master-red"
              onClick={() => toggleGroup('failed')}
              expanded={activityGroup === 'failed'}
            />
          )}
        </>
      )}
      <MasterActivityPanel
        group={activityGroup}
        onGroupChange={(next) => setActivityGroup(next)}
        onClose={() => setActivityGroup(null)}
        anchorRef={anchorRef}
        pulse={pulse}
        pendingQueue={pendingQueue}
        pendingTotal={pending}
        loading={loading}
        unavailable={pulse.unavailable}
        onRefresh={() => {
          refreshMasterRunPulse()
          refreshMasterPendingCount()
        }}
        onOpen={onOpenActivity}
        onFollowupRun={onFollowupRun}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠