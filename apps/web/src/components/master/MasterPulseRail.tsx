// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏（2026-12-09 立，驾驶舱右栏）。
 *
 * 回答三个问题：现在有几件在跑、有几条审批压着、最近几次是什么结局。
 * 数据取不到就显示「未同步」，不拿 0 冒充「一切正常」——与本仓
 * 「没判不能写成判过」同一条纪律。
 *
 * 2026-12-18 按 250 行上限拆分：数据与动作在 use-master-pulse-rail，
 * 页头 / 三格数字卡 / 正在跑 / 最近运行各自独立文件（MasterPulse*）。
 */

import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { MasterPulseActiveRuns } from './MasterPulseActiveRuns'
import { MasterPulseHeader } from './MasterPulseHeader'
import { MasterPulseRecentRuns } from './MasterPulseRecentRuns'
import { MasterPulseTiles } from './MasterPulseTiles'
import { useMasterPulseRail, type MasterPulseRailProps } from './use-master-pulse-rail'

const MasterScheduleDialog = dynamic(
  () => import('./MasterScheduleDialog').then((m) => m.MasterScheduleDialog),
  { loading: () => null },
)

export type { MasterPulseRailProps }

export function MasterPulseRail({
  onOpen,
  onOpenHealth,
  onOpenLedger,
  onOpenExpand,
  onOpenMonetize,
  className,
}: MasterPulseRailProps) {
  const t = useTranslations('masterPulse')
  const r = useMasterPulseRail(onOpen)

  return (
    <>
      <section
        className={cn(
          // 与左侧智能体库同一张实底脸（2026-12-14 收口）：不透明、无模糊、一点投影。
          // @container：按钮文字按「这一栏的宽度」显隐，而不是看整个浏览器窗口（右栏可拖拽 260–420）。
          'flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-line-divider bg-master-surface shadow-elevation-sm @container',
          className,
        )}
        aria-label={t('title')}
      >
        <MasterPulseHeader
          loading={r.loading}
          guest={r.guest}
          unavailable={r.unavailable}
          notifyOn={r.notifyOn}
          onToggleNotify={r.toggleNotify}
          pending={r.pending}
          onOpenSchedule={() => r.setScheduleOpen(true)}
          sickCount={r.sickCount}
          onOpenHealth={onOpenHealth}
          onOpenLedger={onOpenLedger}
          onOpenExpand={onOpenExpand}
          onOpenMonetize={onOpenMonetize}
        />
        <MasterPulseTiles
          loading={r.loading}
          guest={r.guest}
          activeCount={r.activeCount}
          pending={r.pending}
          failedCount={r.failedCount}
          onOpen={onOpen}
        />
        <MasterPulseActiveRuns
          activeRuns={r.activeRuns}
          controllingRunId={r.controllingRunId}
          controlRun={r.controlRun}
          talkRunId={r.talkRunId}
          talkText={r.talkText}
          onTalkTextChange={r.setTalkText}
          toggleTalk={r.toggleTalk}
          submitTalk={r.submitTalk}
          askWhyRun={r.askWhyRun}
          onOpen={onOpen}
        />
        <MasterPulseRecentRuns
          recent={r.recent}
          activeRunsCount={r.activeRuns.length}
          loading={r.loading}
          guest={r.guest}
          unavailable={r.unavailable}
          onOpen={onOpen}
        />
      </section>
      {r.scheduleOpen ? (
        <MasterScheduleDialog
          open={r.scheduleOpen}
          onClose={() => r.setScheduleOpen(false)}
          pendingCount={r.pending}
          onOpenApprovals={() => {
            r.setScheduleOpen(false)
            onOpen?.('approvals')
          }}
        />
      ) : null}
    </>
  )
}