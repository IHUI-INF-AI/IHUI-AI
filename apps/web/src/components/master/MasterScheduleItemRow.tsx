// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管待办弹窗 · 单条任务行（2026-12-18 从 MasterScheduleDialog.tsx 拆出）。
 */

import { BellRing, Pause, Pencil, Play, RotateCcw, Zap } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { Loading, Button } from '@ihui/ui-react'
import { MasterRunErrorNotice } from './master-run-error'
import { isAlwaysOnTask, timeText, triggerText, type ScheduleItem } from './master-schedule-model'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export function MasterScheduleItemRow({
  item,
  busyId,
  toggleBusyId,
  runBusyId,
  confirmId,
  expandedId,
  onTogglePause,
  onRunNow,
  onEdit,
  onCancelClick,
  onToggleExpand,
}: {
  item: ScheduleItem
  busyId: string | null
  toggleBusyId: string | null
  runBusyId: string | null
  confirmId: string | null
  expandedId: string | null
  onTogglePause: (item: ScheduleItem) => void
  onRunNow: (item: ScheduleItem) => void
  onEdit: (item: ScheduleItem) => void
  onCancelClick: (item: ScheduleItem) => void
  onToggleExpand: (taskId: string) => void
}) {
  const t = useTranslations('masterSchedule')
  return (
    <li className="rounded-lg border border-line-container bg-master-soft-4 px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-badge',
            item.kind === 'dispatch'
              ? 'bg-master-green-soft text-master-green'
              : 'bg-master-gold-soft text-master-gold',
          )}
        >
          {item.kind === 'dispatch' ? (
            <Zap className="h-2.5 w-2.5" aria-hidden />
          ) : (
            <BellRing className="h-2.5 w-2.5" aria-hidden />
          )}
          {isAlwaysOnTask(item)
            ? t('badgeAlways')
            : item.kind === 'dispatch'
              ? t('badgeDispatch')
              : t('badgeRemind')}
        </span>
        <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
          {item.title || item.text || item.target || t('untitled')}
        </span>
        {item.enabled === false ? (
          <span className="shrink-0 rounded-md bg-master-gold-soft px-1.5 py-0.5 text-size-badge text-master-gold">
            {t('paused')}
          </span>
        ) : null}
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => onTogglePause(item)}
          disabled={toggleBusyId === item.taskId || busyId === item.taskId}
          aria-label={t(item.enabled === false ? 'resumeAria' : 'pauseAria', {
            name: item.title || item.text || item.taskId,
          })}
          className={cn(
            'flex items-center justify-center rounded-md transition disabled:opacity-40',
            item.enabled === false
              ? 'text-master-green hover:bg-master-soft'
              : 'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
          )}
        >
          {toggleBusyId === item.taskId ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : item.enabled === false ? (
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Pause className="h-3.5 w-3.5" aria-hidden />
          )}
        </Button>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => onRunNow(item)}
          disabled={runBusyId === item.taskId}
          aria-label={t('runNowAria', { name: item.title || item.text || item.taskId })}
          className="flex items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-green disabled:opacity-40"
        >
          {runBusyId === item.taskId ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden />
          )}
        </Button>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => onEdit(item)}
          aria-label={t('editAria', { name: item.title || item.text || item.taskId })}
          className="flex items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink disabled:opacity-40"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden />
        </Button>
        <RowDeleteButton
          variant="bare"
          size="icon-3xs"
          tone="default"
          type="button"
          onClick={() => onCancelClick(item)}
          disabled={busyId === item.taskId}
          aria-pressed={confirmId === item.taskId}
          aria-label={
            confirmId === item.taskId
              ? t('confirmCancelAria', { name: item.title || item.text || item.taskId })
              : t('cancelAria', { name: item.title || item.text || item.taskId })
          }
          className={cn(
            'transition disabled:opacity-40',
            confirmId === item.taskId
              ? 'bg-master-red-soft text-master-red'
              : 'text-master-ink-subtle hover:bg-master-soft hover:text-master-red',
          )}
          loading={busyId === item.taskId}
          iconClassName={null}
          loadingIconClassName="h-3.5 w-3.5"
          iconProps={{ 'aria-hidden': true }}
        />
      </div>
      {item.text && item.title ? (
        <p className="mt-1 line-clamp-2 text-size-caption leading-5 text-master-ink-muted">
          {item.text}
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-size-badge text-master-ink-subtle">
        <span>{triggerText(item, t)}</span>
        {item.target ? <span>· {item.target}</span> : null}
        {item.enabled === false ? (
          <span>{t('pausedNote')}</span>
        ) : item.nextRunAt ? (
          <span>{t('nextRun', { time: timeText(item.nextRunAt) })}</span>
        ) : null}
        {item.lastRunAt ? (
          <span className={item.lastStatus === 'error' ? 'text-master-red' : undefined}>
            {t('lastRun', { time: timeText(item.lastRunAt) })}
            {item.lastStatus === 'error'
              ? t('lastFailed')
              : item.lastStatus === 'ok'
                ? t('lastOk')
                : ''}
          </span>
        ) : (
          <span>{t('neverRun')}</span>
        )}
      </div>
      {item.lastStatus === 'error' && item.lastError ? (
        <MasterRunErrorNotice
          message={item.lastError}
          variant="line"
          lines={2}
          className="mt-0.5 text-size-badge leading-4"
        />
      ) : null}
      {item.lastResult ? (
        <div className="mt-0.5">
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => onToggleExpand(item.taskId)}
            aria-expanded={expandedId === item.taskId}
            className="text-size-badge text-master-ink-subtle underline-offset-2 hover:text-master-ink hover:underline"
          >
            {expandedId === item.taskId ? t('hideResult') : t('viewResult')}
          </Button>
          {expandedId === item.taskId ? (
            <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-master-soft px-2 py-1.5 text-size-badge leading-4 text-master-ink-muted">
              {item.lastResult}
            </p>
          ) : (
            <span className="ml-1.5 text-size-badge text-master-ink-subtle">
              {item.lastResult.length > 36 ? `${item.lastResult.slice(0, 36)}…` : item.lastResult}
            </span>
          )}
        </div>
      ) : null}
      {confirmId === item.taskId ? (
        <p className="mt-1 text-size-badge leading-4 text-master-gold">{t('confirmCancelHint')}</p>
      ) : null}
    </li>
  )
}
