// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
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
const STATUS_KEY: Record<LotteryStatus, string> = {
  draft: 'statusDraft',
  active: 'statusActive',
  finished: 'statusFinished',
  cancelled: 'statusCancelled',
}

function buildFormFields(translate: ReturnType<typeof useTranslations<'admin.lotteryPage'>>): CrudField[] {
  return [
    { key: 'name', label: translate('fieldName'), type: 'text', placeholder: translate('fieldNamePlaceholder') },
    {
      key: 'status',
      label: translate('fieldStatus'),
      type: 'select',
      options: [
        { value: 'draft', label: translate('statusDraft') },
        { value: 'active', label: translate('statusActive') },
        { value: 'finished', label: translate('statusFinished') },
        { value: 'cancelled', label: translate('statusCancelled') },
      ],
    },
    { key: 'costPoints', label: translate('fieldCost'), type: 'number' },
    { key: 'freeQuota', label: translate('fieldFreeQuota'), type: 'number' },
    { key: 'startTime', label: translate('fieldStartTime'), type: 'datetime' },
    { key: 'endTime', label: translate('fieldEndTime'), type: 'datetime' },
  ]
}

export default function AdminLotteryPage() {
  const translate = useTranslations('admin.lotteryPage')
  const formFields = buildFormFields(translate)
  const crud = useCrudResource<Lottery>({
    basePath: '/api/admin/promotions/lottery',
    queryKey: ['admin', 'lottery'],
  })
  const { list, total, totalPages } = crud
  const columns: Column<Lottery>[] = [
    {
      key: 'name',
      title: translate('colName'),
      render: (l) => <span className="font-medium">{l.name}</span>,
    },
    {
      key: 'costPoints',
      title: translate('colCost'),
      render: (l) => (
        <span className="tabular-nums">
          {l.costPoints}
          <span className="text-muted-foreground">{translate('perUse')}</span>
        </span>
      ),
    },
    {
      key: 'participants',
      title: translate('colParticipation'),
      render: (l) => (
        <span className="tabular-nums">
          {l.participants}
          <span className="text-muted-foreground">/{l.winners}</span>
        </span>
      ),
    },
    { key: 'prizes', title: translate('colPrizes'), render: (l) => l.prizes.length },
    {
      key: 'status',
      title: translate('colStatus'),
      render: (l) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[l.status]}`}>
          {translate(STATUS_KEY[l.status])}
        </span>
      ),
    },
    {
      key: 'time',
      title: translate('colTime'),
      render: (l) => (
        <span className="text-label text-muted-foreground">
          {formatIsoMinuteText(l.startTime, '—')} ~ {formatIsoMinuteText(l.endTime, '—')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: translate('colActions'),
      render: (l) => (
        <div className="flex items-center gap-1">
          <Button aria-label={translate('edit')} variant="ghost" size="icon-sm" onClick={() => crud.openEdit(l)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label={translate('delete')}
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
        rowKey={(l) => l.id}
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
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠