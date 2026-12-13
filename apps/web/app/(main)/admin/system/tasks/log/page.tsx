// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { ScrollText, Trash2, Eraser, Download } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { exportFromApi } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Button } from '@ihui/ui-react'

import { TaskLogFilter } from './TaskLogFilter'
import { TaskLogTable } from './TaskLogTable'
import { TaskLogDetailDialog } from './TaskLogDetailDialog'
import { RESOURCE, PAGE_SIZE, EMPTY_SEARCH, getExportColumns, api } from './helpers'
import type { JobLog, SearchState } from './types'
import { BackButton, LogPager } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'
import { useLogList } from '@/hooks/use-log-list'

export default function JobLogPage() {
  const t = useTranslations('admin.system')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState<SearchState>(EMPTY_SEARCH)
  const [applied, setApplied] = React.useState<SearchState>(EMPTY_SEARCH)
  const [detail, setDetail] = React.useState<JobLog | null>(null)

  // 2026-12-07 P2:容器骨架收敛到 useLogList(与登录日志/操作日志同一份实现)。
  const log = useLogList<JobLog>({
    resource: RESOURCE,
    queryKey: ['admin', 'job-logs'],
    pageSize: PAGE_SIZE,
    initialSort: { col: 'startTime', dir: 'desc' },
    applied,
    fields: ['jobName', 'jobGroup', 'status'],
    request: api,
    getId: (row) => (row as JobLog).id,
    messages: { deleteSuccess: t('common.deleteSuccess'), cleanSuccess: t('common.cleanSuccess') },
  })

  const onSearchChange = (patch: Partial<SearchState>) => setSearch((s) => ({ ...s, ...patch }))
  const handleSearch = () => {
    log.setPage(1)
    setApplied(search)
  }
  const handleReset = () => {
    setSearch(EMPTY_SEARCH)
    setApplied(EMPTY_SEARCH)
    log.setPage(1)
  }
  const handleExport = () =>
    exportFromApi(log.buildExportUrl(), 'job-logs', getExportColumns(t)).then((ok) =>
      ok ? toast.success(t('common.exportSuccess')) : toast.error(t('common.exportFailed')),
    )

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
        <ScrollText className="h-6 w-6 text-primary" />
        {t('tasksLog.title')}
      </h1>

      <TaskLogFilter
        search={search}
        onSearchChange={onSearchChange}
        onQuery={handleSearch}
        onReset={handleReset}
      />

      <div className="flex items-center gap-2">
        <HasPermi code="monitor:job:remove">
          <Button
            size="sm"
            variant="outline"
            disabled={log.selected.size === 0 || log.delMut.isPending}
            onClick={() => {
              void confirm({
                title: t('common.confirmDelete', { count: log.selected.size }),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) log.delMut.mutate()
              })
            }}
          >
            <Trash2 className="h-4 w-4" />
            {t('common.delete')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={log.cleanMut.isPending}
            onClick={() => {
              void confirm({ title: t('tasksLog.confirmClean'), variant: 'destructive' }).then(
                (ok) => {
                  if (ok) log.cleanMut.mutate()
                },
              )
            }}
          >
            <Eraser className="h-4 w-4" />
            {t('common.clean')}
          </Button>
        </HasPermi>
        <HasPermi code="monitor:job:export">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('common.export')}
          </Button>
        </HasPermi>
      </div>

      <TaskLogTable
        list={log.list}
        isLoading={log.isLoading}
        selected={log.selected}
        sort={log.sort}
        onToggleAll={log.toggleAll}
        onToggleOne={log.toggleOne}
        onSort={log.handleSort}
        onDetail={setDetail}
      />

      {log.total > 0 && (
        <LogPager
          summary={t('common.total', {
            total: log.total,
            page: log.page,
            totalPages: log.totalPages,
          })}
          page={log.page}
          totalPages={log.totalPages}
          onPrev={() => log.setPage((p) => p - 1)}
          onNext={() => log.setPage((p) => p + 1)}
        />
      )}

      <TaskLogDetailDialog detail={detail} onClose={() => setDetail(null)} />

      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
