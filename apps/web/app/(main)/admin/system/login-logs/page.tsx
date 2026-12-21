// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { LogIn } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { exportFromApi } from '@/lib/export-utils'
import { useLogList, makeLogResetHandler } from '@/hooks/use-log-list'
import { useConfirm } from '@/hooks/use-confirm'

import { LoginLogFilter } from './LoginLogFilter'
import { LoginLogTable } from './LoginLogTable'
import { PAGE_SIZE, RESOURCE, api, EMPTY_SEARCH, getExportColumns } from './helpers'
import type { LoginLog, LoginLogSearch } from './types'
import { LogPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { LogActionsToolbar } from '@/components/common/log-actions-toolbar'

export default function LoginLogsPage() {
  const t = useTranslations('admin.system')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState<LoginLogSearch>(EMPTY_SEARCH)
  const [applied, setApplied] = React.useState<LoginLogSearch>(EMPTY_SEARCH)

  // 2026-12-07 P2:分页/排序/勾选/查询/批量删/清空 收敛到 useLogList,
  // 本页只留筛选条 JSX、表格列与导出列定义。
  const log = useLogList<LoginLog>({
    resource: RESOURCE,
    queryKey: ['admin', 'login-logs'],
    pageSize: PAGE_SIZE,
    initialSort: { col: 'loginTime', dir: 'desc' },
    applied,
    fields: ['userUuid', 'platform', 'location', 'startTime', 'endTime'],
    request: api,
    getId: (row) => (row as LoginLog).id,
    messages: { deleteSuccess: t('common.deleteSuccess'), cleanSuccess: t('common.cleanSuccess') },
  })

  const handleSearch = () => {
    log.setPage(1)
    setApplied(search)
  }
  const handleReset = makeLogResetHandler({ emptySearch: EMPTY_SEARCH, setSearch, setApplied, log })
  const handleExport = () =>
    exportFromApi(log.buildExportUrl(), 'login-logs', getExportColumns(t)).then((ok) =>
      ok ? toast.success(t('common.exportSuccess')) : toast.error(t('common.exportFailed')),
    )

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <LogIn className="h-6 w-6 text-primary" />
          {t('loginLogs.title')}
        </AdminPageTitle>
      </div>

      <LoginLogFilter
        search={search}
        setSearch={setSearch}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <LogActionsToolbar
        removePermission="system:logininfor:remove"
        exportPermission="system:logininfor:export"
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
          void confirm({ title: t('loginLogs.confirmClean'), variant: 'destructive' }).then(
            (ok) => {
              if (ok) log.cleanMut.mutate()
            },
          )
        }}
        onExport={handleExport}
      />

      <LoginLogTable
        list={log.list}
        isLoading={log.isLoading}
        selected={log.selected}
        sort={log.sort}
        onSelectionChange={log.setSelected}
        onSortChange={(next) => log.handleSort(next.col)}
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

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
