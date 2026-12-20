// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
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
const STATUS_LABEL: Record<PromotionStatus, string> = {
  draft: '草稿',
  active: '进行中',
  paused: '已暂停',
  expired: '已过期',
}

const FORM_FIELDS: CrudField[] = [
  { key: 'name', label: '规则名称', type: 'text', placeholder: '如:满 200 减 30' },
  {
    key: 'type',
    label: '类型',
    type: 'select',
    options: [
      { value: 'discount', label: '折扣' },
      { value: 'fullReduction', label: '满减' },
      { value: 'flash', label: '限时' },
      { value: 'bundle', label: '组合' },
      { value: 'seckill', label: '秒杀' },
    ],
  },
  {
    key: 'discountType',
    label: '优惠形式',
    type: 'select',
    options: [
      { value: 'amount', label: '减固定金额' },
      { value: 'percent', label: '按百分比' },
    ],
  },
  { key: 'threshold', label: '门槛金额(0 不限)', type: 'number' },
  { key: 'discount', label: '优惠值', type: 'number' },
  {
    key: 'scope',
    label: '适用范围',
    type: 'select',
    options: [
      { value: 'all', label: '全部' },
      { value: 'category', label: '指定分类' },
      { value: 'product', label: '指定商品' },
    ],
  },
  { key: 'scopeRef', label: '范围引用 ID(可选)', type: 'text' },
  { key: 'priority', label: '优先级', type: 'number' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { value: 'draft', label: '草稿' },
      { value: 'active', label: '进行中' },
      { value: 'paused', label: '已暂停' },
      { value: 'expired', label: '已过期' },
    ],
  },
  { key: 'startTime', label: '开始时间', type: 'datetime' },
  { key: 'endTime', label: '结束时间', type: 'datetime' },
]

export default function AdminPromotionRulePage() {
  const crud = useCrudResource<PromotionRule>({
    basePath: '/api/admin/promotions/rules',
    queryKey: ['admin', 'promotion-rule'],
  })
  const { list, total } = crud
  const columns: Column<PromotionRule>[] = [
    {
      key: 'name',
      title: '规则名称',
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    { key: 'type', title: '类型' },
    {
      key: 'discount',
      title: '优惠',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {row.discount}
          {row.discountType === 'percent' ? '%' : ' 元'}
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
          <Percent className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">促销规则</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <SearchInput
            value={crud.search}
            onChange={(e) => crud.setSearch(e.target.value)}
            placeholder="搜索规则名称"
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
        emptyState={<div className="py-3">暂无促销规则</div>}
        pagination={{ page: crud.page, pageSize: crud.pageSize, total }}
        onPageChange={crud.setPage}
      />
      <CrudFormDialog
        open={!!crud.dialog}
        mode={crud.dialog?.mode ?? 'create'}
        title={crud.dialog?.mode === 'edit' ? `编辑促销规则` : `新增促销规则`}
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
