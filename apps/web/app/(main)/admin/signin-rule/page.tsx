// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { toast } from '@/components/common/Toaster'
import { CalendarCheck, Pencil, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { SigninRule } from './types'
import { LogPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { CrudFormDialog, useCrudResource, type CrudField } from '@/components/admin/crud-resource'

const BADGE: Record<number, string> = {
  1: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  0: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
}

export default function AdminSigninRulePage() {
  const t = useTranslations('admin.signinRule')
  const crud = useCrudResource<SigninRule>({
    basePath: '/api/admin/promotions/signin-rules',
    queryKey: ['admin', 'signin-rule'],
    transform: (v) => ({
      ...v,
      // 额外奖励说明 → jsonb {description}
      extraReward:
        typeof v.extraReward === 'string' && v.extraReward ? { description: v.extraReward } : {},
    }),
    onSaved: (mode) => toast.success(mode === 'create' ? t('created') : t('updateSuccess')),
  })
  const { list, total, totalPages } = crud

  const fields: CrudField[] = [
    { key: 'name', label: t('formName'), type: 'text', placeholder: t('formName') },
    { key: 'consecutiveDays', label: t('formDays'), type: 'number' },
    { key: 'rewardPoints', label: t('formPoints'), type: 'number' },
    { key: 'extraReward', label: t('formExtra'), type: 'text' },
    {
      key: 'status',
      label: t('colStatus'),
      type: 'select',
      options: [
        { value: '1', label: t('statusOn') },
        { value: '0', label: t('statusOff') },
      ],
    },
  ]
  // 编辑预填:extraReward jsonb → 说明文本
  const dialogInitial = crud.dialog?.row
    ? { ...crud.dialog.row, extraReward: crud.dialog.row.extraReward?.description ?? '' }
    : null
  const columns: Column<SigninRule>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: 'consecutiveDays',
      title: t('formDays'),
      render: (r) => <span className="tabular-nums">{r.consecutiveDays}</span>,
    },
    {
      key: 'rewardPoints',
      title: t('colPoints'),
      render: (r) => (
        <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
          +{r.rewardPoints}
        </span>
      ),
    },
    {
      key: 'extraReward',
      title: t('colExtra'),
      render: (r) => (
        <span className="text-muted-foreground">{r.extraReward?.description || '—'}</span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (r) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[r.status] ?? BADGE[0]}`}>
          {r.status === 1 ? t('statusOn') : t('statusOff')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button aria-label={t('edit')} variant="ghost" size="icon-sm" onClick={() => crud.openEdit(r)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label={t('delete')}
            variant="ghost"
            size="icon-sm"
            onClick={() => void crud.remove(r.id)}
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
          <CalendarCheck className="h-6 w-6 shrink-0 text-primary" />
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
        rowKey={(r) => r.id}
        loading={crud.isLoading}
        emptyState={<span className="text-muted-foreground">{t('noData')}</span>}
      />
      <LogPager
        summary={t('total', { total })}
        page={crud.page}
        totalPages={totalPages}
        onPrev={() => crud.setPage(crud.page - 1)}
        onNext={() => crud.setPage(crud.page + 1)}
        prevLabel={t('prev')}
        nextLabel={t('next')}
      />
      <CrudFormDialog
        open={!!crud.dialog}
        mode={crud.dialog?.mode ?? 'create'}
        title={crud.dialog?.mode === 'edit' ? t('dialogEdit') : t('dialogCreate')}
        fields={fields}
        initial={dialogInitial}
        pending={crud.saving}
        err={crud.err}
        onSubmit={crud.save}
        onClose={crud.closeDialog}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠