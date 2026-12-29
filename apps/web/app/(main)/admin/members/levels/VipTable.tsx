// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Download, Plus, Search } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Label } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { Item, FormState } from './types'
import { ListPager } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'

interface VipTableProps {
  perm: string
  searchFields: { key: string; label: string }[]
  allKeys: string[]
  labels: Record<string, string>
  list: Item[]
  isLoading: boolean
  total: number
  page: number
  totalPages: number
  search: FormState
  onSearchChange: (s: FormState) => void
  onSearch: () => void
  onReset: () => void
  onExport: () => void
  onCreate: () => void
  onEdit: (item: Item) => void
  onDelete: (id: string) => void
  onPageChange: (page: number) => void
  emptyIcon: React.ReactNode
}

export function VipTable({
  perm,
  searchFields,
  allKeys,
  labels,
  list,
  isLoading,
  total,
  page,
  totalPages,
  search,
  onSearchChange,
  onSearch,
  onReset,
  onExport,
  onCreate,
  onEdit,
  onDelete,
  onPageChange,
  emptyIcon,
}: VipTableProps) {
  const t = useTranslations('admin.membersLevels')
  const columns: Column<Item>[] = [
    { key: 'id', title: 'ID', render: (item) => String(item.id) },
    ...allKeys.map((k) => ({
      key: k,
      title: labels[k],
      render: (item: Item) => String(item[k] ?? '-'),
    })),
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <div className="flex items-center gap-3">
          <HasPermi code={perm + ':edit'}>
            <Button
              variant="bare"
              size="auto"
              className="text-primary hover:underline"
              onClick={() => onEdit(item)}
            >
              {t('edit')}
            </Button>
          </HasPermi>
          <HasPermi code={perm + ':remove'}>
            <Button
              variant="bare"
              size="auto"
              className="text-destructive hover:underline"
              onClick={() => onDelete(String(item.id))}
            >
              {t('delete')}
            </Button>
          </HasPermi>
        </div>
      ),
    },
  ]
  return (
    <>
      <div className="flex gap-2">
        <HasPermi code={perm + ':export'}>
          <Button variant="outline" size="sm" onClick={onExport}>
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
        </HasPermi>
        <HasPermi code={perm + ':add'}>
          <Button size="sm" onClick={onCreate} className="ml-auto">
            <Plus className="h-4 w-4" />
            {t('create')}
          </Button>
        </HasPermi>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg p-3">
        {searchFields.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label className="text-label">{f.label}</Label>
            <SearchInput
              value={search[f.key] ?? ''}
              onChange={(e) => onSearchChange({ ...search, [f.key]: e.target.value })}
              placeholder={t('searchPlaceholder', { label: f.label })}
              size="lg"
              wrapperClassName="w-36"
            />
          </div>
        ))}
        <Button size="sm" onClick={onSearch}>
          <Search className="h-4 w-4" />
          {t('search')}
        </Button>
        <Button variant="outline" size="sm" onClick={onReset}>
          {t('reset')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(item) => String(item.id)}
        loading={isLoading}
        emptyState={
          <span className="inline-flex flex-col items-center gap-2">
            {emptyIcon}
            {t('empty')}
          </span>
        }
      />

      {total > 0 && (
        <ListPager
          summary={t('total', { total, page, totalPages })}
          page={page}
          totalPages={totalPages}
          prevLabel={t('prev')}
          nextLabel={t('next')}
          onPrev={() => onPageChange(page - 1)}
          onNext={() => onPageChange(page + 1)}
        />
      )}
    </>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
