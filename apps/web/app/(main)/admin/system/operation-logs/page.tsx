// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Activity } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { exportFromApi } from '@/lib/export-utils'
import { OperationLogsFilter } from './OperationLogsFilter'
import { OperationLogsTable } from './OperationLogsTable'
import { OperationLogsDetailDialog } from './OperationLogsDetailDialog'
import { RESOURCE, BIZ_TYPE, STATUS_LABEL, api } from './helpers'
import type { OperLog } from './types'
import { LogPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { LogActionsToolbar } from '@/components/common/log-actions-toolbar'
import { useConfirm } from '@/hooks/use-confirm'
import { useLogList, makeLogResetHandler } from '@/hooks/use-log-list'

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
  const handleReset = makeLogResetHandler({ emptySearch: EMPTY_SEARCH, setSearch, setApplied, log })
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
    <AdminPageContainer>
      <AdminPageTitle className="flex items-center gap-2">
        <Activity className="h-6 w-6 text-primary" />
        {t('operationLogs.title')}
      </AdminPageTitle>

      <OperationLogsFilter
        value={search}
        onChange={setSearch}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <LogActionsToolbar
        removePermission="system:operlog:remove"
        exportPermission="system:operlog:export"
        selectedCount={log.selected.size}
        deletePending={log.delMut.isPending}
        cleanPending={log.cleanMut.isPending}
        onDelete={() => {
          void confirm({
            title: t('common.confirmDelete', { count: log.selected.size }),
            variant: 'destructive',
          }).then((ok) => {
            if (ok) log.delMut.mutate()
          })
        }}
        onClean={() => {
          void confirm({ title: t('operationLogs.confirmClean'), variant: 'destructive' }).then(
            (ok) => {
              if (ok) log.cleanMut.mutate()
            },
          )
        }}
        onExport={handleExport}
      />

      <OperationLogsTable
        list={log.list}
        isLoading={log.isLoading}
        selected={log.selected}
        onSelectionChange={log.setSelected}
        sort={log.sort}
        onSortChange={(next) => log.handleSort(next.col)}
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
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
