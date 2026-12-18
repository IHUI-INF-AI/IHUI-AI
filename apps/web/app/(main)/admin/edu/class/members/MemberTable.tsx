// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Trash2, Loader2, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isNotFound } from '@/lib/api-error'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import type { Member } from './types'

interface Props {
  rows: Member[]
  isLoading: boolean
  error: unknown
  classId: string
  onRemove: (m: Member) => void
  removePending: boolean
}

export function MemberTable({ rows, isLoading, error, classId, onRemove, removePending }: Props) {
  const t = useTranslations('admin.eduClassMembers')
  const noEndpoint = isNotFound(error)

  if (!classId) {
    return (
      <div className="rounded-lg border border-stroke-default empty-state">
        <Users className="empty-state-icon" />
        {t('enterClassId')}
      </div>
    )
  }
  if (isLoading) {
    return (
      <div className="rounded-lg border border-stroke-default empty-state">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        {t('loading')}
      </div>
    )
  }
  if (noEndpoint) {
    return (
      <div className="rounded-lg border border-stroke-default empty-state">
        <Users className="empty-state-icon" />
        {t('endpointNotConfigured')}
      </div>
    )
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-stroke-default empty-state">
        <Users className="empty-state-icon" />
        {t('noMembers')}
      </div>
    )
  }

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colStudent'),
      render: (m) => <>{m.userName ?? m.userId.slice(0, 8)}</>,
    },
    {
      key: 'c2',
      title: t('colRole'),
      render: (m) => (
        <>
          <span
            className={cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              m.role === 'teacher'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
            )}
          >
            {m.role === 'teacher' ? t('roleTeacher') : t('roleStudent')}
          </span>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colJoinedAt'),
      render: (m) => <>{m.joinedAt}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (m) => (
        <>
          <span
            className={cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              m.status === 'active'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {m.status === 'active' ? t('statusActive') : t('statusLeft')}
          </span>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (m) => (
        <>
          <Tooltip content={t('remove')}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onRemove(m)}
                className="text-destructive hover:text-destructive"
                disabled={removePending}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(m, index) => String(m.id ?? index)}
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
