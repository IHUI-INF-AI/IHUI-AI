// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Tag, Edit, Trash2 } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'
import * as LucideIcons from 'lucide-react'

import { Button } from '@ihui/ui-react'

import type { SkillCategory } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  categories: SkillCategory[]
  isLoading: boolean
  error: Error | null
  onEdit: (cat: SkillCategory) => void
  onDelete: (id: string) => void
}

function renderIcon(iconName: string | null | undefined) {
  const name = iconName ?? 'Tag'
  const Icon = (
    LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>
  )[name]
  if (!Icon) return <Tag className="h-3.5 w-3.5" />
  return <Icon className="h-3.5 w-3.5" />
}

export function CategoryTable({ categories, isLoading, error, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.skillCategories')
  const tc = useTranslations('common')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const columns: Column<SkillCategory>[] = [
    {
      key: 'icon',
      title: '',
      width: 'w-10',
      render: (cat) => (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          {renderIcon(cat.icon)}
        </span>
      ),
    },
    {
      key: 'name',
      title: t('name'),
      render: (cat) => <span className="font-medium">{cat.name}</span>,
    },
    {
      key: 'slug',
      title: t('slug'),
      render: (cat) => (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-label text-muted-foreground">
          {cat.slug}
        </code>
      ),
    },
    {
      key: 'sort',
      title: t('sort'),
      render: (cat) => (
        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-label font-medium">
          {cat.sort}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (cat) => (
        <span className="text-muted-foreground">
          {cat.createdAt ? dateFmt.format(new Date(cat.createdAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (cat) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(cat)}>
            <Edit className="mr-1 h-3.5 w-3.5" />
            {tc('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete(cat.id)}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            {tc('delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-2">
      <DataTable
        columns={columns}
        data={categories}
        rowKey={(cat) => cat.id}
        loading={isLoading}
        errorState={error ? error.message : undefined}
        emptyState={
          <span className="inline-flex flex-col items-center gap-2">
            <Tag className="h-6 w-6 opacity-40" />
            {t('noData')}
          </span>
        }
      />
      <div className="px-1 text-body text-muted-foreground">
        {t('total', { total: categories.length })}
      </div>
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
