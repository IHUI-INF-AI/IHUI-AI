// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 对话内任务坞（2026-12-05 立）。
 *
 * 总管派活之后，进度不再只活在「我的任务」页：输入框上方常驻一条，
 * 展开就能暂停/继续/补一句话/看日志，不用离开对话去找。
 *
 * 全部复用现成接口，不新开后端、不复制执行逻辑：
 *  - GET  /api/agent-registry/runs?sessionId=…     运行账本（按本次总管会话收口）
 *  - POST /api/master/runs/{id}/pause|resume|stop|talk  与「精确控制」同一控制面
 *  - GET  /api/agent-registry/runs/{id}/logs       执行明细
 *
 * 只展示顶层任务（有 parentRunId 的子 run 归父任务，避免一条任务拆成十几行）。
 * 单行渲染在 MasterSessionTaskRow.tsx（2026-12-19 拆出，守住文件行数上限）。
 */

import Link from 'next/link'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { Activity } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import {
  buildRunFollowupText,
  useMasterFollowupStore,
  type RunFollowupKind,
} from '@/stores/master-followup'
import type { MasterRunView } from './master-types'
import { masterStatusLabelKey } from './master-run-label-keys'
import { ACTIVE_STATUSES, titleOf, useSessionTasks } from './session-tasks-feed'
import { MasterSessionTaskRow } from './MasterSessionTaskRow'
import { describeRunControlError } from './master-run-control'

interface MasterSessionTasksProps {
  /** 当前总管会话；为空（还没建会话）时不占位置。 */
  sessionId?: string
  className?: string
}

export function MasterSessionTasks({ sessionId, className }: MasterSessionTasksProps) {
  const t = useTranslations('masterSessionTasks')
  const statusT = useTranslations('masterRunLabels')
  const followupTextT = useTranslations()
  const tControl = useTranslations('masterRunControl')
  const {
    busy,
    control,
    expanded,
    logs,
    notice,
    openLogsFor,
    refresh,
    runs,
    setExpanded,
    talk,
    toggleLogs,
  } = useSessionTasks(sessionId)

  if (!runs || runs.length === 0) return null

  const active = runs.filter((run) => ACTIVE_STATUSES.has(run.status)).length
  const latest = runs[0]

  /** 失败的活不给用户三个假按钮：把一句人话放进总管队列，由总管按工具链真去办。 */
  const followup = (kind: RunFollowupKind, run: MasterRunView, revisedGoal?: string) => {
    const text = buildRunFollowupText(
      kind,
      {
        runId: run.id,
        definitionName: run.definitionDisplayName?.trim() || titleOf(run, t),
        goal: run.goal ?? '',
        revisedGoal,
        errorMessage: run.errorMessage,
      },
      followupTextT,
    )
    useMasterFollowupStore.getState().enqueue(text)
    toast.success(t('handedTitle'), {
      description:
        kind === 'modify'
          ? t('handedModifyDesc')
          : kind === 'takeover'
            ? t('handedTakeoverDesc')
            : t('handedFollowupDesc'),
    })
  }

  return (
    <div className={cn('px-4 pb-1.5', className)}>
      <div className="flex items-center justify-between gap-2 rounded-lg bg-master-canvas px-2.5 py-1.5">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="min-w-0 gap-1.5 text-size-caption"
        >
          <Activity className="h-3 w-3 shrink-0 text-master-gold" aria-hidden />
          <span className="truncate">{t('taskCount', { count: runs.length })}</span>
          {active > 0 && (
            <span className="shrink-0 text-master-gold">{t('activeCount', { count: active })}</span>
          )}
          <ChevronDown
            className={cn('h-3 w-3 shrink-0 transition-transform', expanded && 'rotate-180')}
            aria-hidden
          />
        </Button>
        <span className="shrink-0 text-size-badge leading-none text-master-ink-faint">
          {notice || (latest ? statusT(masterStatusLabelKey(latest.status)) : '')}
        </span>
      </div>

      {expanded && (
        <div className="mt-1 max-h-[220px] space-y-0.5 overflow-y-auto rounded-lg bg-master-canvas p-1">
          {runs.slice(0, 8).map((run) => (
            <MasterSessionTaskRow
              key={run.id}
              run={run}
              busy={busy}
              logState={logs[run.id]}
              logsOpen={openLogsFor === run.id}
              onControl={(runId, action) => void control(runId, action)}
              onToggleLogs={(runId) => void toggleLogs(runId)}
              onTalk={talk}
              onFollowup={followup}
              onRetried={() => void refresh()}
              describeRetryError={(error) => describeRunControlError(error, tControl).text}
            />
          ))}
          {runs.length > 8 ? (
            <div className="pt-1 text-center">
              <Link
                href="/master?view=tasks"
                className="rounded-md px-1 py-0.5 text-size-badge font-medium text-master-ink-muted underline-offset-2 transition-colors hover:text-master-ink hover:underline"
              >
                {t('viewAll', { count: runs.length })}
              </Link>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
