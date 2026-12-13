// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { LogIn, Trash2, Eraser, Download } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { exportFromApi } from '@/lib/export-utils'
import { useLogList } from '@/hooks/use-log-list'
import { useConfirm } from '@/hooks/use-confirm'

import { LoginLogFilter } from './LoginLogFilter'
import { LoginLogTable } from './LoginLogTable'
import { PAGE_SIZE, RESOURCE, api, EMPTY_SEARCH, getExportColumns } from './helpers'
import type { LoginLog, LoginLogSearch } from './types'
import { BackButton, LogPager } from '@/components/common'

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
  const handleReset = () => {
    setSearch(EMPTY_SEARCH)
    setApplied(EMPTY_SEARCH)
    log.setPage(1)
  }
  const handleExport = () =>
    exportFromApi(log.buildExportUrl(), 'login-logs', getExportColumns(t)).then((ok) =>
      ok ? toast.success(t('common.exportSuccess')) : toast.error(t('common.exportFailed')),
    )

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div className="flex items-start justify-between">
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <LogIn className="h-6 w-6 text-primary" />
          {t('loginLogs.title')}
        </h1>
      </div>

      <LoginLogFilter
        search={search}
        setSearch={setSearch}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <div className="flex items-center gap-2">
        <HasPermi code="system:logininfor:remove">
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
                title: t('loginLogs.confirmClean'),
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
        <HasPermi code="system:logininfor:export">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('common.export')}
          </Button>
        </HasPermi>
      </div>

      <LoginLogTable
        list={log.list}
        isLoading={log.isLoading}
        selected={log.selected}
        sort={log.sort}
        onToggleAll={log.toggleAll}
        onToggleOne={log.toggleOne}
        onSort={log.handleSort}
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
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
