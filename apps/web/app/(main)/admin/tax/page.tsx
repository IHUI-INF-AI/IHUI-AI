// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { FileText, Pencil, Plus } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'
import { CrudFormDialog, useCrudResource, type CrudField } from '@/components/admin/crud-resource'
import type { TaxRule, TaxStatus } from './types'

const BADGE: Record<TaxStatus, string> = {
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  disabled: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
}
const STATUS_LABEL: Record<TaxStatus, string> = {
  active: '启用',
  disabled: '停用',
}

const FORM_FIELDS: CrudField[] = [
  { key: 'name', label: '名称', type: 'text', placeholder: '如:增值税-一般纳税人' },
  { key: 'category', label: '类别', type: 'text', placeholder: '如:default' },
  { key: 'rate', label: '税率(%)', type: 'number' },
  { key: 'threshold', label: '起征点(0 不限)', type: 'number' },
  { key: 'description', label: '说明', type: 'text' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { value: 'active', label: '启用' },
      { value: 'disabled', label: '停用' },
    ],
  },
  { key: 'effectiveAt', label: '生效时间', type: 'datetime' },
]

export default function AdminTaxPage() {
  const crud = useCrudResource<TaxRule>({
    basePath: '/api/admin/billing/tax',
    queryKey: ['admin', 'tax'],
  })
  const { list, total } = crud
  const columns: Column<TaxRule>[] = [
    {
      key: 'name',
      title: '名称',
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    { key: 'category', title: '类别' },
    {
      key: 'rate',
      title: '税率',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.rate}%</span>,
    },
    {
      key: 'threshold',
      title: '起征点',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.threshold}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (row) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[row.status]}`}>
          {STATUS_LABEL[row.status]}
        </span>
      ),
    },
    {
      key: 'effectiveAt',
      title: '生效时间',
      render: (row) => (
        <span className="text-label text-muted-foreground">
          {formatIsoMinuteText(row.effectiveAt, '—')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button
            aria-label="编辑"
            variant="ghost"
            size="icon-sm"
            onClick={() => crud.openEdit(row)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label="删除"
            variant="ghost"
            size="icon-sm"
            onClick={() => void crud.remove(row.id)}
            tone="default"
            iconClassName="h-4 w-4 text-rose-500"
          />
        </div>
      ),
    },
  ]
  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageTitle className="flex min-w-0 items-center gap-2">
          <FileText className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">税率规则</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <SearchInput
            value={crud.search}
            onChange={(e) => crud.setSearch(e.target.value)}
            placeholder="搜索名称/类别"
            size="lg"
            wrapperClassName="w-full sm:w-64"
          />
          <Button size="sm" onClick={crud.openCreate}>
            <Plus className="h-4 w-4" />
            <span>新增</span>
          </Button>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(row) => row.id}
        loading={crud.isLoading}
        emptyState={<div className="py-3">暂无税率规则</div>}
        pagination={{ page: crud.page, pageSize: crud.pageSize, total }}
        onPageChange={crud.setPage}
      />
      <CrudFormDialog
        open={!!crud.dialog}
        mode={crud.dialog?.mode ?? 'create'}
        title={crud.dialog?.mode === 'edit' ? `编辑税率规则` : `新增税率规则`}
        fields={FORM_FIELDS}
        initial={crud.dialog?.row ?? null}
        pending={crud.saving}
        err={crud.err}
        onSubmit={crud.save}
        onClose={crud.closeDialog}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
