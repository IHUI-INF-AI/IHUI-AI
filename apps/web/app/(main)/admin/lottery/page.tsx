// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Gift, Pencil, Plus } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { Lottery, LotteryStatus } from './types'
import { LogPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'
import { CrudFormDialog, useCrudResource, type CrudField } from '@/components/admin/crud-resource'

const BADGE: Record<LotteryStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  finished: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
  cancelled: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
}
const STATUS_LABEL: Record<LotteryStatus, string> = {
  draft: '草稿',
  active: '进行中',
  finished: '已结束',
  cancelled: '已取消',
}

const FORM_FIELDS: CrudField[] = [
  { key: 'name', label: '活动名称', type: 'text', placeholder: '如:开门大吉抽奖' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { value: 'draft', label: '草稿' },
      { value: 'active', label: '进行中' },
      { value: 'finished', label: '已结束' },
      { value: 'cancelled', label: '已取消' },
    ],
  },
  { key: 'costPoints', label: '消耗智汇值/次', type: 'number' },
  { key: 'freeQuota', label: '免费次数', type: 'number' },
  { key: 'startTime', label: '开始时间', type: 'datetime' },
  { key: 'endTime', label: '结束时间', type: 'datetime' },
]

export default function AdminLotteryPage() {
  const crud = useCrudResource<Lottery>({
    basePath: '/api/admin/promotions/lottery',
    queryKey: ['admin', 'lottery'],
  })
  const { list, total, totalPages } = crud
  const columns: Column<Lottery>[] = [
    {
      key: 'name',
      title: '活动名称',
      render: (l) => <span className="font-medium">{l.name}</span>,
    },
    {
      key: 'costPoints',
      title: '消耗智汇值',
      render: (l) => (
        <span className="tabular-nums">
          {l.costPoints}
          <span className="text-muted-foreground">/次</span>
        </span>
      ),
    },
    {
      key: 'participants',
      title: '参与/中奖',
      render: (l) => (
        <span className="tabular-nums">
          {l.participants}
          <span className="text-muted-foreground">/{l.winners}</span>
        </span>
      ),
    },
    { key: 'prizes', title: '奖品数', render: (l) => l.prizes.length },
    {
      key: 'status',
      title: '状态',
      render: (l) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[l.status]}`}>
          {STATUS_LABEL[l.status]}
        </span>
      ),
    },
    {
      key: 'time',
      title: '时间',
      render: (l) => (
        <span className="text-label text-muted-foreground">
          {formatIsoMinuteText(l.startTime, '—')} ~ {formatIsoMinuteText(l.endTime, '—')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      render: (l) => (
        <div className="flex items-center gap-1">
          <Button aria-label="编辑" variant="ghost" size="icon-sm" onClick={() => crud.openEdit(l)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label="删除"
            variant="ghost"
            size="icon-sm"
            onClick={() => void crud.remove(l.id)}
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
          <Gift className="h-6 w-6 shrink-0 text-primary" />
          <span className="truncate">抽奖活动</span>
        </AdminPageTitle>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <SearchInput
            value={crud.search}
            onChange={(e) => crud.setSearch(e.target.value)}
            placeholder="搜索活动名"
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
        rowKey={(l) => l.id}
        loading={crud.isLoading}
        emptyState={<div className="py-3">暂无活动</div>}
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
        title={crud.dialog?.mode === 'edit' ? '编辑抽奖活动' : '新增抽奖活动'}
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
