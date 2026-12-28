// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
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
const STATUS_KEY: Record<TaxStatus, string> = {
  active: 'statusActive',
  disabled: 'statusDisabled',
}

function buildFormFields(t: ReturnType<typeof useTranslations>): CrudField[] {
  return [
    { key: 'name', label: t('fieldName'), type: 'text', placeholder: t('namePlaceholder') },
    { key: 'category', label: t('fieldCategory'), type: 'text', placeholder: t('categoryPlaceholder') },
    { key: 'rate', label: t('fieldRate'), type: 'number' },
    { key: 'threshold', label: t('fieldThreshold'), type: 'number' },
    { key: 'description', label: t('fieldDescription'), type: 'text' },
    {
      key: 'status',
      label: t('fieldStatus'),
      type: 'select',
      options: [
        { value: 'active', label: t('statusActive') },
        { value: 'disabled', label: t('statusDisabled') },
      ],
    },
    { key: 'effectiveAt', label: t('fieldEffectiveAt'), type: 'datetime' },
  ]
}

export default function AdminTaxPage() {
  const t = useTranslations('admin.taxPage')
  const formFields = buildFormFields(t)
  const crud = useCrudResource<TaxRule>({
    basePath: '/api/admin/billing/tax',
    queryKey: ['admin', 'tax'],
  })
  const { list, total } = crud
  const columns: Column<TaxRule>[] = [
    {
      key: 'name',
      title: t('fieldName'),
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    { key: 'category', title: t('fieldCategory') },
    {
      key: 'rate',
      title: t('colRate'),
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.rate}%</span>,
    },
    {
      key: 'threshold',
      title: t('colThreshold'),
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.threshold}</span>,
    },
    {
      key: 'status',
      title: t('fieldStatus'),
      render: (row) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[row.status]}`}>
          {t(STATUS_KEY[row.status])}
        </span>
      ),
    },
    {
      key: 'effectiveAt',
      title: t('fieldEffectiveAt'),
      render: (row) => (
        <span className="text-label text-muted-foreground">
          {formatIsoMinuteText(row.effectiveAt, '—')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button
            aria-label={t('editAria')}
            variant="ghost"
            size="icon-sm"
            onClick={() => crud.openEdit(row)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label={t('deleteAria')}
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
          <span className="truncate">{t('title')}</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <SearchInput
            value={crud.search}
            onChange={(e) => crud.setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            size="lg"
            wrapperClassName="w-full sm:w-64"
          />
          <Button size="sm" onClick={crud.openCreate}>
            <Plus className="h-4 w-4" />
            <span>{t('add')}</span>
          </Button>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(row) => row.id}
        loading={crud.isLoading}
        emptyState={<div className="py-3">{t('empty')}</div>}
        pagination={{ page: crud.page, pageSize: crud.pageSize, total }}
        onPageChange={crud.setPage}
      />
      <CrudFormDialog
        open={!!crud.dialog}
        mode={crud.dialog?.mode ?? 'create'}
        title={crud.dialog?.mode === 'edit' ? t('editTitle') : t('createTitle')}
        fields={formFields}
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