// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 搜索框、筛选档与批量动作按钮（2026-12-18 从 MasterReportInbox.tsx 拆出）。
 */

import { Loader2 } from 'lucide-react'

import { REPORT_FILTERS } from '@ihui/shared/master'
import { Button, Input, TapTarget } from '@ihui/ui-react'
import type { useMasterReportBatch } from './use-master-report-batch'
import type { useMasterReportInbox } from './use-master-report-inbox'

export function MasterReportToolbar({
  v,
  b,
}: {
  v: ReturnType<typeof useMasterReportInbox>
  b: ReturnType<typeof useMasterReportBatch>
}) {
  return (
    <>
      <div className="mx-1 mb-1.5 flex items-center gap-1">
        <Input
          value={v.search}
          onChange={(event) => v.setSearch(event.target.value)}
          placeholder="搜索汇报，多个关键词用空格分隔"
          aria-label="搜索值班汇报"
          className="h-7 flex-1 text-size-caption"
        />
        {v.trimmedSearch ? (
          <Button
            variant="bare"
            type="button"
            size="2xs"
            onClick={() => v.setSearch('')}
            className="shrink-0 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          >
            清空
          </Button>
        ) : null}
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
              className={`rounded-md border border-stroke-default px-2 py-0.5 text-size-caption transition ${
                active
                  ? 'border-stroke-default bg-master-soft-3 text-master-ink'
                  : 'border-stroke-default bg-master-surface text-master-ink-muted hover:text-master-ink'
              }`}
            >
              {option.label}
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
                className="gap-1 border border-stroke-default bg-master-soft-3 px-2 text-size-caption text-master-ink hover:bg-master-soft disabled:opacity-45"
              >
                {b.autoHandling ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
                {b.autoHandling
                  ? '正在一键处理…'
                  : `一键处理待办 ${v.batchTargets.length + v.batchFollowupTargets.length}`}
              </Button>
            ) : null}
            {v.batchTargets.length > 0 ? (
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={b.batchExecuting || b.autoHandling}
                onClick={() => void b.executeBatch()}
                className="gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {b.batchExecuting ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : null}
                {b.batchExecuting
                  ? '正在批量交给总管…'
                  : `批量交给总管 ${v.batchTargets.length}`}
              </Button>
            ) : null}
            {v.batchFollowupTargets.length > 0 ? (
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={b.batchFollowupExecuting || v.requestingId !== null || b.autoHandling}
                onClick={() => void b.executeBatchFollowup()}
                className="gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {b.batchFollowupExecuting ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : null}
                {b.batchFollowupExecuting
                  ? '正在批量支招…'
                  : `批量支招 ${v.batchFollowupTargets.length}`}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}
