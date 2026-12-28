// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { toast } from '@/components/common/Toaster'
import { ChevronLeft, ChevronRight, Pencil, Plus, ShieldAlert } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { SensitiveWord } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { CrudFormDialog, useCrudResource, type CrudField } from '@/components/admin/crud-resource'

const BADGE: Record<number, string> = {
  1: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  0: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
}
const LEVEL_KEY: Record<number, 'level1' | 'level2' | 'level3'> = {
  1: 'level1',
  2: 'level2',
  3: 'level3',
}
// 分类 ID(后端枚举)→ 文案键,对齐 helpers.ts 中性标识符
const CATEGORY_KEYS: Record<string, string> = {
  default: 'categoryDefault',
  politics: 'categoryPolitics',
  explicit: 'categoryExplicit',
  ads: 'categoryAds',
  harassment: 'categoryHarassment',
}

export default function AdminSensitiveWordPage() {
  const t = useTranslations('admin.sensitiveWord')
  const tf = t as unknown as (key: string) => string
  const crud = useCrudResource<SensitiveWord>({
    basePath: '/api/admin/sensitive-words',
    queryKey: ['admin', 'sensitive-word'],
    searchParam: 'word',
    transform: (v) => ({
      word: v.word,
      category: v.category ?? 'default',
      level: Number(v.level ?? 1),
      replacement: typeof v.replacement === 'string' && v.replacement ? v.replacement : null,
      status: Number(v.status ?? 1),
    }),
    onSaved: () => toast.success(t('created')),
  })
  const { list, total, totalPages } = crud

  const fields: CrudField[] = [
    { key: 'word', label: t('formWord'), type: 'text' },
    {
      key: 'category',
      label: t('formCategory'),
      type: 'select',
      options: Object.entries(CATEGORY_KEYS).map(([value, labelKey]) => ({ value, label: tf(labelKey) })),
    },
    {
      key: 'level',
      label: t('formLevel'),
      type: 'select',
      options: [
        { value: '1', label: t('level1') },
        { value: '2', label: t('level2') },
        { value: '3', label: t('level3') },
      ],
    },
    { key: 'replacement', label: t('formReplacement'), type: 'text' },
    {
      key: 'status',
      label: t('formStatus'),
      type: 'select',
      options: [
        { value: '1', label: t('statusOn') },
        { value: '0', label: t('statusOff') },
      ],
    },
  ]
  const columns: Column<SensitiveWord>[] = [
    {
      key: 'word',
      title: t('colWord'),
      render: (w) => <span className="font-medium">{w.word}</span>,
    },
    {
      key: 'category',
      title: t('colCategory'),
      render: (w) => (
        <span className="text-muted-foreground">{CATEGORY_KEYS[w.category] ? tf(CATEGORY_KEYS[w.category]!) : w.category}</span>
      ),
    },
    {
      key: 'level',
      title: t('colLevel'),
      render: (w) => (
        <span className="text-muted-foreground">{t(LEVEL_KEY[w.level] ?? 'level1')}</span>
      ),
    },
    {
      key: 'replacement',
      title: t('colReplacement'),
      render: (w) => <span className="text-muted-foreground">{w.replacement || '—'}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (w) => (
        <span className={`rounded px-2 py-0.5 text-label ${BADGE[w.status] ?? BADGE[0]}`}>
          {w.status === 1 ? t('statusOn') : t('statusOff')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (w) => (
        <div className="flex items-center justify-end gap-1">
          <Button aria-label={tf('edit')} variant="ghost" size="icon-sm" onClick={() => crud.openEdit(w)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <RowDeleteButton
            aria-label={tf('delete')}
            variant="ghost"
            size="icon-sm"
            onClick={() => void crud.remove(w.id)}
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
          <ShieldAlert className="h-6 w-6 shrink-0 text-primary" />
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
        rowKey={(w) => w.id}
        loading={crud.isLoading}
        emptyState={<span className="text-muted-foreground">{t('noData')}</span>}
      />
      <div className="flex items-center justify-between">
        <span className="text-body text-muted-foreground">{t('total', { total })}</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={crud.page <= 1}
            onClick={() => crud.setPage(crud.page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
            {t('prev')}
          </Button>
          <span className="text-body text-muted-foreground">
            {crud.page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={crud.page >= totalPages}
            onClick={() => crud.setPage(crud.page + 1)}
          >
            {t('next')}
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <CrudFormDialog
        open={!!crud.dialog}
        mode={crud.dialog?.mode ?? 'create'}
        title={crud.dialog?.mode === 'edit' ? t('dialogEdit') : t('dialogCreate')}
        fields={fields}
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