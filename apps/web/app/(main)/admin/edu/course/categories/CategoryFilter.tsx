// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import Link from 'next/link'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Plus, Download, ChevronLeft } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { HasPermi } from '@/components/auth/HasPermi'
import { selectClass } from '@/lib/edu'
import {
  Button,
  Input,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { PERM } from './helpers'

interface CategoryQuery {
  code: string
  name: string
  prentId: string
  status: string
}

interface Props {
  q: CategoryQuery
  onQChange: (patch: Partial<CategoryQuery>) => void
  onReset: () => void
  onCreate: () => void
  onBatchDelete: () => void
  onExport: () => void
  selectionCount: number
}

export function CategoryFilter({
  q,
  onQChange,
  onReset,
  onCreate,
  onBatchDelete,
  onExport,
  selectionCount,
}: Props) {
  const t = useTranslations('admin.edu.course.categories')
  const inputCls = 'h-9 w-36'
  const hasSelection = selectionCount > 0
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="ghost" size="sm">
        <Link href="/admin/edu/course">
          <ChevronLeft className="h-4 w-4" />
          {t('backToCourse')}
        </Link>
      </Button>
      <Input
        placeholder={t('filter.codePlaceholder')}
        aria-label={t('filter.codePlaceholder')}
        value={q.code}
        onChange={(e) => onQChange({ code: e.target.value })}
        className={inputCls}
      />
      <Input
        placeholder={t('filter.namePlaceholder')}
        aria-label={t('filter.namePlaceholder')}
        value={q.name}
        onChange={(e) => onQChange({ name: e.target.value })}
        className={inputCls}
      />
      <Input
        placeholder={t('filter.prentIdPlaceholder')}
        aria-label={t('filter.prentIdPlaceholder')}
        inputMode="numeric"
        value={q.prentId}
        onChange={(e) => onQChange({ prentId: e.target.value })}
        className={inputCls}
      />
      <div className="w-28">
        <Select
          value={q.status || 'all'}
          onValueChange={(v) => onQChange({ status: v === 'all' ? '' : v })}
        >
          <SelectTrigger className={selectClass} aria-label={t('column.status')}>
            <SelectValue placeholder={t('column.status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatus')}</SelectItem>
            <SelectItem value="1">{t('dialog.valid')}</SelectItem>
            <SelectItem value="0">{t('dialog.invalid')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button variant="outline" size="sm" onClick={onReset}>
        {t('reset')}
      </Button>
      <div className="ml-auto flex gap-2">
        <HasPermi code={`${PERM}add`}>
          <Button onClick={onCreate} size="sm">
            <Plus className="h-4 w-4" />
            {t('create')}
          </Button>
        </HasPermi>
        <HasPermi code={`${PERM}remove`}>
          <RowDeleteButton
            variant="outline"
            size="sm"
            disabled={!hasSelection}
            onClick={onBatchDelete}
            tone="default"
            iconClassName="h-4 w-4"
          >
            {t('batchDelete')}
            {hasSelection ? ` (${selectionCount})` : ''}
          </RowDeleteButton>
        </HasPermi>
        <HasPermi code={`${PERM}export`}>
          <Button variant="outline" size="sm" onClick={onExport}>
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
        </HasPermi>
      </div>
    </div>
  )
}
