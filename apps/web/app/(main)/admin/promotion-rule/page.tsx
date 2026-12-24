// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
import { Percent, Pencil, Plus } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'
import { CrudFormDialog, useCrudResource, type CrudField } from '@/components/admin/crud-resource'
import type { PromotionRule, PromotionStatus } from './types'

const BADGE: Record<PromotionStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  paused: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  expired: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
}
const STATUS_LABEL_KEY: Record<PromotionStatus, string> = {
  draft: 'statusDraft',
  active: 'statusActive',
  paused: 'statusPaused',
  expired: 'statusExpired',
}

function buildFormFields(translate: ReturnType<typeof useTranslations<'admin.promotionRule'>>): CrudField[] {
  return [
    { key: 'name', label: translate('fieldName'), type: 'text', placeholder: translate('fieldNamePlaceholder') },
    {
      key: 'type',
      label: translate('fieldType'),
      type: 'select',
      options: [
        { value: 'discount', label: translate('typeDiscount') },
        { value: 'fullReduction', label: translate('typeFullReduction') },
        { value: 'flash', label: translate('typeFlash') },
        { value: 'bundle', label: translate('typeBundle') },
        { value: 'seckill', label: translate('typeSeckill') },
      ],
    },
    {
      key: 'discountType',
      label: translate('fieldDiscountType'),
      type: 'select',
      options: [
        { value: 'amount', label: translate('discountTypeAmount') },
        { value: 'percent', label: translate('discountTypePercent') },
      ],
    },
    { key: 'threshold', label: translate('fieldThreshold'), type: 'number' },
    { key: 'discount', label: translate('fieldDiscount'), type: 'number' },
    {
      key: 'scope',
      label: translate('fieldScope'),
      type: 'select',
      options: [
        { value: 'all', label: translate('scopeAll') },
        { value: 'category', label: translate('scopeCategory') },
        { value: 'product', label: translate('scopeProduct') },
      ],
    },
    { key: 'scopeRef', label: translate('fieldScopeRef'), type: 'text' },
    { key: 'priority', label: translate('fieldPriority'), type: 'number' },
    {
      key: 'status',
      label: translate('fieldStatus'),
      type: 'select',
      options: [
        { value: 'draft', label: translate('statusDraft') },
        { value: 'active', label: translate('statusActive') },
        { value: 'paused', label: translate('statusPaused') },
        { value: 'expired', label: translate('statusExpired') },
      ],
    },
    { key: 'startTime', label: translate('fieldStartTime'), type: 'datetime' },
    { key: 'endTime', label: translate('fieldEndTime'), type: 'datetime' },
  ]
}

export default function AdminPromotionRulePage() {
  const translate = useTranslations('admin.promotionRule')
  const formFields = buildFormFields(translate)
  const crud = useCrudResource<PromotionRule>({
    basePath: '/api/admin/promotions/rules',
    queryKey: ['admin', 'promotion-rule'],
  })
  const { list, total } = crud
  const columns: Column<PromotionRule>[] = [
    {
      key: 'name',
      title: translate('colName'),
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    { key: 'type', title: translate('colType') },
    {
      key: 'discount',
      title: translate('colDiscount'),
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {row.discount}
          {row.discountType === 'percent' ? '%' : ` ${translate('unitYuan')}`}
        </span>
      ),
    },
    {
      key: 'status',
      title: translate('colStatus'),
      render: (row) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[row.status]}`}>
          {translate(STATUS_LABEL_KEY[row.status])}
        </span>
      ),
    },
    {
      key: 'time',
      title: translate('colTime'),
      render: (row) => (
        <span className="text-label text-muted-foreground">
          {formatIsoMinuteText(row.startTime, '—')} ~ {formatIsoMinuteText(row.endTime, '—')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: translate('colActions'),
      render: (row) => (
        <div className="flex items-center gap-1">
          <Button
            aria-label={translate('edit')}
            variant="ghost"
            size="icon-sm"
            onClick={() => crud.openEdit(row)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label={translate('delete')}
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
          <Percent className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">{translate('title')}</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <SearchInput
            value={crud.search}
            onChange={(e) => crud.setSearch(e.target.value)}
            placeholder={translate('searchPlaceholder')}
            size="lg"
            wrapperClassName="w-full sm:w-64"
          />
          <Button size="sm" onClick={crud.openCreate}>
            <Plus className="h-4 w-4" />
            <span>{translate('add')}</span>
          </Button>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(row) => row.id}
        loading={crud.isLoading}
        emptyState={<div className="py-3">{translate('empty')}</div>}
        pagination={{ page: crud.page, pageSize: crud.pageSize, total }}
        onPageChange={crud.setPage}
      />
      <CrudFormDialog
        open={!!crud.dialog}
        mode={crud.dialog?.mode ?? 'create'}
        title={crud.dialog?.mode === 'edit' ? translate('editTitle') : translate('createTitle')}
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