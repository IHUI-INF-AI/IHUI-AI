// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 按常驻班组分组列表与空态（2026-12-18 从 MasterReportInbox.tsx 拆出）。
 */

import { ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ChevronDown } from '@/components/icons/lucide-safe'

import {
  REPORT_GROUP_PAGE_SIZE,
  nextReportGroupLimit,
  reportExecutionAttempts,
  reportKindLabel,
  type MasterReportItem,
} from '@ihui/shared/master'
import { Button, TapTarget } from '@ihui/ui-react'
import { reportDotClass } from './master-report-inbox-model'
import { ReportHighlightedText } from './MasterReportHighlightedText'
import { ReportItemRow } from './MasterReportItemRow'
import type { useMasterReportInbox } from './use-master-report-inbox'

export function MasterReportGroups({
  v,
  onCopyReport,
}: {
  v: ReturnType<typeof useMasterReportInbox>
  onCopyReport: (item: MasterReportItem) => void
}) {
  const t = useTranslations('masterReport')
  if (v.digest.total === 0) {
    return (
      <div className="px-3 py-5 text-center">
        <p className="text-label leading-5 text-master-ink-muted">
          {v.trimmedSearch
            ? t('emptySearch', { query: v.trimmedSearch })
            : t('emptyFilter')}
        </p>
        {v.trimmedSearch ? (
          <Button
            variant="bare"
            type="button"
            size="2xs"
            onClick={() => {
              v.setSearch('')
              v.setExpandedKey(null)
            }}
            className="mt-1.5 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          >
            {t('clearSearch')}
          </Button>
        ) : v.filter !== 'all' ? (
          <Button
            variant="bare"
            type="button"
            size="2xs"
            onClick={() => {
              v.setFilter('all')
              v.setExpandedKey(null)
            }}
            className="mt-1.5 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          >
            {t('backToAll')}
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <ul className="space-y-1">
      {v.digest.groups.map((group) => {
        const expanded = v.expandedKey === group.key
        const recent = group.items.slice(0, expanded ? v.expandedLimit : 0)
        return (
          <li key={group.key} className="rounded-md border border-stroke-subtle">
            <TapTarget
              type="button"
              onClick={() => {
                if (expanded) {
                  v.setExpandedKey(null)
                } else {
                  v.setExpandedKey(group.key)
                  v.setExpandedLimit(REPORT_GROUP_PAGE_SIZE)
                }
              }}
              aria-expanded={expanded}
              className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-master-soft"
            >
              <div className="flex items-center gap-1.5">
                {expanded ? (
                  <ChevronDown className="h-3 w-3 shrink-0 text-master-ink-faint" aria-hidden />
                ) : (
                  <ChevronRight className="h-3 w-3 shrink-0 text-master-ink-faint" aria-hidden />
                )}
                <span className="min-w-0 flex-1 truncate text-label font-medium text-master-ink">
                  <ReportHighlightedText text={group.title} query={v.trimmedSearch} />
                </span>
                <span className="shrink-0 rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                  {reportKindLabel(group.kind)}
                </span>
              </div>
              <p className="mt-1 pl-5 text-size-caption tabular-nums text-master-ink-subtle">
                {t('groupStats', {
                  today: group.todayTotal,
                  failed: group.todayFailed > 0 ? t('groupFailed', { count: group.todayFailed }) : '',
                  total: group.total,
                })}
              </p>
              <div className="mt-1 flex items-start gap-1.5 pl-5 text-size-caption">
                <span
                  className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-md ${reportDotClass(group.latestOk)}`}
                  aria-hidden
                />
                <p className="min-w-0 flex-1 break-words leading-5 text-master-ink-subtle">
                  <ReportHighlightedText text={group.latestSummary} query={v.trimmedSearch} />
                </p>
              </div>
            </TapTarget>
            {expanded && recent.length > 0 ? (
              <ul className="mx-2 border-t border-stroke-subtle px-1 pt-0.5">
                {recent.map((item) => (
                  <ReportItemRow
                    key={item.id}
                    item={item}
                    executing={v.executingId === item.id}
                    executed={v.executedIds.has(item.id)}
                    liveExecuting={v.executingByReport.get(item.id) ?? null}
                    liveSuggesting={v.suggestingByReport.get(item.id) ?? null}
                    failedExecution={v.failedExecutions.get(item.id) ?? null}
                    attempts={reportExecutionAttempts(item.id, v.items)}
                    requesting={v.requestingId === item.id}
                    query={v.trimmedSearch}
                    suggested={v.suggestedIds.has(item.id)}
                    resolved={v.resolvedIds.has(item.id)}
                    onExecute={v.executeReport}
                    onRequestFollowup={v.requestFollowup}
                    onCopyReport={(target) => void onCopyReport(target)}
                  />
                ))}
              </ul>
            ) : null}
            {expanded && recent.length < group.items.length ? (
              <div className="mx-2 border-t border-stroke-subtle px-1 py-1">
                <Button
                  variant="bare"
                  type="button"
                  size="2xs"
                  onClick={() =>
                    v.setExpandedLimit(nextReportGroupLimit(v.expandedLimit, group.items.length))
                  }
                  className="px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                >
                  {t('showMore', { count: group.items.length - recent.length })}
                </Button>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
