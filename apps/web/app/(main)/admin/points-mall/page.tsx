// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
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
const STATUS_LABEL: Record<PointsProductStatus, string> = {
  on: '上架',
  off: '下架',
  soldout: '售罄',
}
const CATEGORY_LABEL: Record<PointsProduct['category'], string> = {
  virtual: '虚拟',
  physical: '实物',
  coupon: '优惠券',
  vip: '会员',
}

const FORM_FIELDS: CrudField[] = [
  { key: 'name', label: '商品名称', type: 'text', placeholder: '如:VIP 月卡' },
  {
    key: 'category',
    label: '分类',
    type: 'select',
    options: [
      { value: 'virtual', label: '虚拟' },
      { value: 'physical', label: '实物' },
      { value: 'coupon', label: '优惠券' },
      { value: 'vip', label: '会员' },
    ],
  },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { value: 'on', label: '上架' },
      { value: 'off', label: '下架' },
      { value: 'soldout', label: '售罄' },
    ],
  },
  { key: 'pointsCost', label: '所需智汇值', type: 'number' },
  { key: 'stock', label: '库存', type: 'number' },
  { key: 'limitPerUser', label: '限购/人(0 不限)', type: 'number' },
  { key: 'startTime', label: '上架时间', type: 'datetime' },
  { key: 'endTime', label: '下架时间', type: 'datetime' },
]

export default function AdminPointsMallPage() {
  const [view, setView] = React.useState<'products' | 'orders'>('products')
  const crud = useCrudResource<PointsProduct>({
    basePath: '/api/admin/points/mall',
    queryKey: ['admin', 'points-mall'],
  })
  const { list, total, totalPages } = crud
  const columns: Column<PointsProduct>[] = [
    {
      key: 'name',
      title: '商品名称',
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    {
      key: 'category',
      title: '分类',
      render: (row) => CATEGORY_LABEL[row.category] ?? row.category,
    },
    {
      key: 'pointsCost',
      title: '智汇值',
      render: (row) => <span className="tabular-nums">{row.pointsCost}</span>,
    },
    {
      key: 'stock',
      title: '库存/已售',
      render: (row) => (
        <span className="tabular-nums">
          {row.stock}
          <span className="text-muted-foreground">/{row.sold}</span>
        </span>
      ),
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
      key: 'time',
      title: '时间',
      render: (row) => (
        <span className="text-label text-muted-foreground">
          {formatIsoMinuteText(row.startTime, '—')} ~ {formatIsoMinuteText(row.endTime, '—')}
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
          <ShoppingBag className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">智汇值商城</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <Button
            size="sm"
            variant={view === 'products' ? 'default' : 'outline'}
            onClick={() => setView('products')}
          >
            商品管理
          </Button>
          <Button
            size="sm"
            variant={view === 'orders' ? 'default' : 'outline'}
            onClick={() => setView('orders')}
          >
            兑换订单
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
              placeholder="搜索商品名"
              size="lg"
              wrapperClassName="w-full sm:w-64"
            />
            <Button size="sm" onClick={crud.openCreate}>
              <Plus className="h-4 w-4" />
              <span>新增</span>
            </Button>
          </div>
          <DataTable
            columns={columns}
            data={list}
            rowKey={(row) => row.id}
            loading={crud.isLoading}
            emptyState={<div className="py-3">暂无数据</div>}
          />
          <LogPager
            summary={`共 ${total} 条`}
            page={crud.page}
            totalPages={totalPages}
            onPrev={() => crud.setPage(crud.page - 1)}
            onNext={() => crud.setPage(crud.page + 1)}
            prevLabel="上一页"
            nextLabel="下一页"
          />
          <CrudFormDialog
            open={!!crud.dialog}
            mode={crud.dialog?.mode ?? 'create'}
            title={crud.dialog?.mode === 'edit' ? `编辑智汇值商城商品` : `新增智汇值商城商品`}
            fields={FORM_FIELDS}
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
