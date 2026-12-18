// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2, Tag, Hash, Edit, Trash2 } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { Tag as TagChip } from '@/components/data/Tag'
import { DataTable, type Column } from '@/components/data/DataTable'

import { TAG_COLORS, getFontSize } from './helpers'
import type { TagItem } from './types'

interface Props {
  tags: TagItem[]
  isLoading: boolean
  error: Error | null
  onEdit: (tag: TagItem) => void
  onDelete: (id: string) => void
}

export function TagTable({ tags, isLoading, error, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.tags')
  const tc = useTranslations('common')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const fontSize = getFontSize(tags)
  const total = tags.length

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }
  if (error) {
    return <div className="py-8 text-center text-destructive">{error.message}</div>
  }
  if (tags.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
        <Tag className="h-8 w-8 opacity-40" />
        <p className="text-body">{t('noData')}</p>
      </div>
    )
  }

  const columns: Column<TagItem>[] = [
    {
      key: 'name',
      title: t('name'),
      render: (tag) => (
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Tag className="h-3.5 w-3.5" />
          </span>
          <TagChip size="md" color={tag.color ?? undefined}>
            {tag.name}
          </TagChip>
        </div>
      ),
    },
    {
      key: 'slug',
      title: t('slug'),
      render: (tag) => (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-label text-muted-foreground">
          {tag.slug}
        </code>
      ),
    },
    {
      key: 'usageCount',
      title: t('usageCount'),
      render: (tag) => (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-label font-medium">
          {tag.usageCount}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (tag) => (
        <span className="text-muted-foreground">
          {tag.createdAt ? dateFmt.format(new Date(tag.createdAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (tag) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(tag)}>
            <Edit className="mr-1 h-3.5 w-3.5" />
            {tc('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete(tag.id)}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            {tc('delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className="rounded-lg border border-stroke-default">
        <div className="flex items-center gap-2 px-4 py-2.5 text-label font-medium uppercase text-muted-foreground">
          <Hash className="h-3.5 w-3.5" />
          {t('cloudTitle')}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
          {tags.map((tag, i) => (
            <Tooltip key={tag.id} content={t('usageCount', { count: tag.usageCount })}>
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-medium transition-colors hover:opacity-80',
                  TAG_COLORS[i % TAG_COLORS.length],
                )}
                style={{ fontSize: `${fontSize(tag.usageCount)}px` }}
              >
                <Tag className="h-3 w-3" />
                {tag.name}
                <span className="text-label text-muted-foreground">({tag.usageCount})</span>
              </span>
            </Tooltip>
          ))}
        </div>
      </div>

      <DataTable columns={columns} data={tags} rowKey={(tag) => tag.id} />

      <div className="text-body text-muted-foreground">{t('total', { total })}</div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
