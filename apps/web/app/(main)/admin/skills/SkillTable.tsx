// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, Trash2, Store } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { useTranslations, useLocale } from 'next-intl'

import { Button } from '@ihui/ui-react'

import type { Skill } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  skills: Skill[]
  isLoading: boolean
  error: Error | null
  total: number
  onEdit: (skill: Skill) => void
  /**
   * 删除入口的入参是 **name**,不是 id:`SkillRecord` 没有 id,后端按
   * `DELETE /api/skills/:name` 寻址(见 ./types.ts 的 Skill 注释)。
   */
  onDelete: (name: string) => void
  onOpenMarket: () => void
}

/** 技能项图标:语义单一真相源 packages/shared/src/icons/semantic-icons.ts */
const SkillIcon = semanticIconComponent('skill')

export function SkillTable({
  skills,
  isLoading,
  error,
  total,
  onEdit,
  onDelete,
  onOpenMarket,
}: Props) {
  const t = useTranslations('admin.skills')
  const tc = useTranslations('common')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const columns: Column<Skill>[] = [
    {
      key: 'name',
      title: t('name'),
      render: (skill) => (
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <SkillIcon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{skill.name}</p>
            {skill.description ? (
              <p className="truncate text-label text-muted-foreground">{skill.description}</p>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: 'version',
      title: t('version'),
      render: (skill) => (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-label text-muted-foreground">
          {skill.version ?? '-'}
        </code>
      ),
    },
    {
      key: 'tags',
      title: t('tags'),
      render: (skill) => (
        <div className="flex flex-wrap gap-1">
          {Array.isArray(skill.tags) && skill.tags.length > 0 ? (
            skill.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
              >
                {tag}
              </span>
            ))
          ) : (
            <span className="text-label text-muted-foreground">-</span>
          )}
        </div>
      ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (skill) => (
        <span className="text-muted-foreground">
          {skill.createdAt ? dateFmt.format(new Date(skill.createdAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (skill) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(skill)}>
            <Edit className="mr-1 h-3.5 w-3.5" />
            {tc('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete(skill.name)}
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
        data={skills}
        rowKey={(skill) => skill.name}
        loading={isLoading}
        errorState={error ? error.message : undefined}
        emptyState={
          <span className="inline-flex flex-col items-center gap-2">
            <SkillIcon className="h-6 w-6 opacity-40" />
            <span>{t('noData')}</span>
            <Button variant="outline" size="sm" onClick={onOpenMarket}>
              <Store className="mr-1.5 h-3.5 w-3.5" />
              {t('browseMarket')}
            </Button>
          </span>
        }
      />
      <div className="px-1 text-body text-muted-foreground">{t('total', { total })}</div>
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
