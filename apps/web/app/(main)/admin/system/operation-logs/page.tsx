// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Activity, Trash2, Eraser, Download } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { exportFromApi } from '@/lib/export-utils'
import { OperationLogsFilter } from './OperationLogsFilter'
import { OperationLogsTable } from './OperationLogsTable'
import { OperationLogsDetailDialog } from './OperationLogsDetailDialog'
import { RESOURCE, BIZ_TYPE, STATUS_LABEL, api } from './helpers'
import type { OperLog } from './types'
import { BackButton, LogPager } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'
import { useLogList } from '@/hooks/use-log-list'

const PAGE_SIZE = 15
const EMPTY_SEARCH = { title: '', operName: '', businessType: '' }

export default function OperationLogsPage() {
  const t = useTranslations('admin.system')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState(EMPTY_SEARCH)
  const [applied, setApplied] = React.useState(EMPTY_SEARCH)
  const [detail, setDetail] = React.useState<OperLog | null>(null)

  // 2026-12-07 P2:容器骨架收敛到 useLogList(与登录日志/任务日志同一份实现)。
  const log = useLogList<OperLog>({
    resource: RESOURCE,
    queryKey: ['admin', 'operation-logs'],
    pageSize: PAGE_SIZE,
    initialSort: { col: 'operTime', dir: 'desc' },
    applied,
    fields: ['title', 'operName', 'businessType'],
    request: api,
    getId: (row) => (row as OperLog).id,
    messages: { deleteSuccess: t('common.deleteSuccess'), cleanSuccess: t('common.cleanSuccess') },
  })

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
    exportFromApi(log.buildExportUrl(), 'operation-logs', [
      { key: 'id', title: t('operationLogs.table.id') },
      { key: 'title', title: t('operationLogs.table.module') },
      {
        key: 'businessType',
        title: t('operationLogs.table.type'),
        formatter: (v) => t(BIZ_TYPE[Number(v)] ?? ''),
      },
      { key: 'operName', title: t('operationLogs.table.operName') },
      { key: 'operIp', title: t('operationLogs.table.ip') },
      { key: 'operUrl', title: t('operationLogs.export.operUrl') },
      { key: 'requestMethod', title: t('operationLogs.export.requestMethod') },
      {
        key: 'status',
        title: t('operationLogs.table.status'),
        formatter: (v) => t(STATUS_LABEL[Number(v)]?.label ?? ''),
      },
      { key: 'costTime', title: t('operationLogs.export.costTime') },
      { key: 'operTime', title: t('operationLogs.table.operTime') },
    ]).then((ok) =>
      ok ? toast.success(t('common.exportSuccess')) : toast.error(t('common.exportFailed')),
    )

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
        <Activity className="h-6 w-6 text-primary" />
        {t('operationLogs.title')}
      </h1>

      <OperationLogsFilter
        value={search}
        onChange={setSearch}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <div className="flex items-center gap-2">
        <HasPermi code="system:operlog:remove">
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
              void confirm({
                title: t('operationLogs.confirmClean'),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) log.cleanMut.mutate()
              })
            }}
          >
            <Eraser className="h-4 w-4" />
            {t('common.clean')}
          </Button>
        </HasPermi>
        <HasPermi code="system:operlog:export">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('common.export')}
          </Button>
        </HasPermi>
      </div>

      <OperationLogsTable
        list={log.list}
        isLoading={log.isLoading}
        selected={log.selected}
        onToggleAll={log.toggleAll}
        onToggleOne={log.toggleOne}
        sort={log.sort}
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

      <OperationLogsDetailDialog detail={detail} onClose={() => setDetail(null)} />
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
