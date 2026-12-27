// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { ShoppingBag, Pencil, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { LogPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'
import { CrudFormDialog, useCrudResource, type CrudField } from '@/components/admin/crud-resource'
import type { PointsProduct, PointsProductStatus } from './types'
import { MallOrdersPanel } from './OrdersPanel'

const BADGE: Record<PointsProductStatus, string> = {
  on: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  off: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
  soldout: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
}
const STATUS_LABEL_KEY: Record<PointsProductStatus, string> = {
  on: 'statusOn',
  off: 'statusOff',
  soldout: 'statusSoldout',
}
const CATEGORY_KEY: Record<PointsProduct['category'], string> = {
  virtual: 'catVirtual',
  physical: 'catPhysical',
  coupon: 'catCoupon',
  vip: 'catVip',
}

function buildFormFields(translate: ReturnType<typeof useTranslations<'admin.pointsMallPage'>>): CrudField[] {
  return [
    { key: 'name', label: translate('fieldName'), type: 'text', placeholder: translate('fieldNamePlaceholder') },
    {
      key: 'category',
      label: translate('fieldCategory'),
      type: 'select',
      options: [
        { value: 'virtual', label: translate('catVirtual') },
        { value: 'physical', label: translate('catPhysical') },
        { value: 'coupon', label: translate('catCoupon') },
        { value: 'vip', label: translate('catVip') },
      ],
    },
    {
      key: 'status',
      label: translate('fieldStatus'),
      type: 'select',
      options: [
        { value: 'on', label: translate('statusOn') },
        { value: 'off', label: translate('statusOff') },
        { value: 'soldout', label: translate('statusSoldout') },
      ],
    },
    { key: 'pointsCost', label: translate('fieldPointsCost'), type: 'number' },
    { key: 'stock', label: translate('fieldStock'), type: 'number' },
    { key: 'limitPerUser', label: translate('fieldLimitPerUser'), type: 'number' },
    { key: 'startTime', label: translate('fieldStartTime'), type: 'datetime' },
    { key: 'endTime', label: translate('fieldEndTime'), type: 'datetime' },
  ]
}

export default function AdminPointsMallPage() {
  const translate = useTranslations('admin.pointsMallPage')
  const formFields = buildFormFields(translate)
  const [view, setView] = React.useState<'products' | 'orders'>('products')
  const crud = useCrudResource<PointsProduct>({
    basePath: '/api/admin/points/mall',
    queryKey: ['admin', 'points-mall'],
  })
  const { list, total, totalPages } = crud
  const columns: Column<PointsProduct>[] = [
    {
      key: 'name',
      title: translate('colName'),
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    {
      key: 'category',
      title: translate('colCategory'),
      render: (row) => CATEGORY_KEY[row.category] ? translate(CATEGORY_KEY[row.category]) : row.category,
    },
    {
      key: 'pointsCost',
      title: translate('colPoints'),
      render: (row) => <span className="tabular-nums">{row.pointsCost}</span>,
    },
    {
      key: 'stock',
      title: translate('colStockSold'),
      render: (row) => (
        <span className="tabular-nums">
          {row.stock}
          <span className="text-muted-foreground">/{row.sold}</span>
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
          <ShoppingBag className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">{translate('title')}</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <Button
            size="sm"
            variant={view === 'products' ? 'default' : 'outline'}
            onClick={() => setView('products')}
          >
            {translate('tabProducts')}
          </Button>
          <Button
            size="sm"
            variant={view === 'orders' ? 'default' : 'outline'}
            onClick={() => setView('orders')}
          >
            {translate('tabOrders')}
          </Button>
        </div>
      </div>
      {view === 'orders' ? (
        <MallOrdersPanel />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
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
          <DataTable
            columns={columns}
            data={list}
            rowKey={(row) => row.id}
            loading={crud.isLoading}
            emptyState={<div className="py-3">{translate('empty')}</div>}
          />
          <LogPager
            summary={translate('summary', { total })}
            page={crud.page}
            totalPages={totalPages}
            onPrev={() => crud.setPage(crud.page - 1)}
            onNext={() => crud.setPage(crud.page + 1)}
            prevLabel={translate('prevPage')}
            nextLabel={translate('nextPage')}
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
        </>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠