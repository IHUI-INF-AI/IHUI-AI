// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 搜索框、筛选档与批量动作按钮（2026-12-18 从 MasterReportInbox.tsx 拆出）。
 */

import { useTranslations } from 'next-intl'

import { REPORT_FILTERS, reportFilterLabel } from '@ihui/shared/master'
import { Loading, Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { useMasterReportBatch } from './use-master-report-batch'
import type { useMasterReportInbox } from './use-master-report-inbox'

export function MasterReportToolbar({
  v,
  b,
}: {
  v: ReturnType<typeof useMasterReportInbox>
  b: ReturnType<typeof useMasterReportBatch>
}) {
  const t = useTranslations('masterReport')
  const rootT = useTranslations()
  return (
    <>
      <div className="mx-1 mb-1.5 flex items-center gap-1">
        <SearchInput
          value={v.search}
          onChange={(event) => v.setSearch(event.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchAria')}
          wrapperClassName="min-w-0 flex-1"
        />
      </div>

      <div className="mx-1 mb-1.5 flex flex-wrap items-center gap-1">
        {REPORT_FILTERS.map((option) => {
          const active = v.filter === option.value
          return (
            <TapTarget
              key={option.value}
              type="button"
              onClick={() => {
                v.setFilter(option.value)
                v.setExpandedKey(null)
              }}
              aria-pressed={active}
              className={`rounded-md border border-line-container px-2 py-0.5 text-size-caption transition ${
                active
                  ? 'border-line-container bg-master-soft-3 text-master-ink'
                  : 'border-line-container bg-master-surface text-master-ink-muted hover:text-master-ink'
              }`}
            >
              {reportFilterLabel(option.value, rootT)}
              <span className="ml-1 text-master-ink-faint tabular-nums">
                {v.filterCounts[option.value]}
              </span>
            </TapTarget>
          )
        })}
        {v.batchTargets.length > 0 || v.batchFollowupTargets.length > 0 ? (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
            {v.batchTargets.length > 0 && v.batchFollowupTargets.length > 0 ? (
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={
                  b.autoHandling ||
                  b.batchExecuting ||
                  b.batchFollowupExecuting ||
                  v.requestingId !== null
                }
                onClick={() => void b.handleAllPending()}
                className="gap-1 border border-line-container bg-master-soft-3 px-2 text-size-caption text-master-ink hover:bg-master-soft disabled:opacity-45"
              >
                {b.autoHandling ? <Loading iconOnly size="md" className="h-3 w-3" /> : null}
                {b.autoHandling
                  ? t('autoHandling')
                  : t('handleAll', {
                      count: v.batchTargets.length + v.batchFollowupTargets.length,
                    })}
              </Button>
            ) : null}
            {v.batchTargets.length > 0 ? (
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={b.batchExecuting || b.autoHandling}
                onClick={() => void b.executeBatch()}
                className="gap-1 border border-line-container px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {b.batchExecuting ? <Loading iconOnly size="md" className="h-3 w-3" /> : null}
                {b.batchExecuting
                  ? t('batchExecuting')
                  : t('batchExecute', { count: v.batchTargets.length })}
              </Button>
            ) : null}
            {v.batchFollowupTargets.length > 0 ? (
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={b.batchFollowupExecuting || v.requestingId !== null || b.autoHandling}
                onClick={() => void b.executeBatchFollowup()}
                className="gap-1 border border-line-container px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {b.batchFollowupExecuting ? (
                  <Loading iconOnly size="md" className="h-3 w-3" />
                ) : null}
                {b.batchFollowupExecuting
                  ? t('batchFollowupExecuting')
                  : t('batchFollowup', { count: v.batchFollowupTargets.length })}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}
