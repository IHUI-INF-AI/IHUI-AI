// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Users } from 'lucide-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { useLocale, useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import type { Member } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Loading, Badge } from '@ihui/ui-react'
import { formatLocalDateTime } from '@/lib/date-utils'

interface Props {
  rows: Member[]
  isLoading: boolean
  error: unknown
  classId: string
  invalidClassId?: boolean
  onRetry?: () => void
  onRemove: (m: Member) => void
  removePending: boolean
}

function roleLabel(role: string, t: (k: string) => string): string {
  if (role === 'teacher') return t('roleTeacher')
  if (role === 'assistant') return t('roleAssistant')
  return t('roleStudent')
}

function roleTone(role: string): string {
  if (role === 'teacher') return 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
  if (role === 'assistant') return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
  return 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
}

export function MemberTable({
  rows,
  isLoading,
  error,
  classId,
  invalidClassId,
  onRetry,
  onRemove,
  removePending,
}: Props) {
  const t = useTranslations('admin.eduClassMembers')
  const locale = useLocale()

  if (!classId) {
    return (
      <div className="rounded-lg empty-state">
        <Users className="empty-state-icon" />
        {invalidClassId ? t('invalidClassId') : t('enterClassId')}
      </div>
    )
  }
  if (isLoading) {
    return (
      <div role="status" className="rounded-lg empty-state">
        <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
        {t('loading')}
      </div>
    )
  }
  if (error) {
    return (
      <ErrorState
        dense
        message={t('loadFailed')}
        hint={toUserFriendlyMessage(error)}
        onRetry={onRetry}
        retryLabel={t('retry')}
      />
    )
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-lg empty-state">
        <Users className="empty-state-icon" />
        {t('noMembers')}
      </div>
    )
  }

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colStudent'),
      render: (m) => (
        <div className="flex flex-col">
          <span>{m.userNickname ?? m.userEmail ?? (m.userId ? m.userId.slice(0, 8) : '-')}</span>
          {m.userNickname && m.userEmail ? (
            <span className="text-label text-muted-foreground">{m.userEmail}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'c2',
      title: t('colRole'),
      render: (m) => (
        <Badge
          variant="outline"
          className={cn(
            'inline-flex h-auto items-center rounded-md border-transparent px-2 py-0.5 text-label font-medium hover:bg-transparent',
            roleTone(m.role),
          )}
        >
          {roleLabel(m.role, t)}
        </Badge>
      ),
    },
    {
      key: 'c3',
      title: t('colJoinedAt'),
      render: (m) => <>{formatLocalDateTime(m.joinedAt, locale)}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (m) => (
        <Badge
          variant="outline"
          className={cn(
            'inline-flex h-auto items-center rounded-md border-transparent px-2 py-0.5 text-label font-medium hover:bg-transparent',
            m.status === 'active'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {m.status === 'active' ? t('statusActive') : t('statusLeft')}
        </Badge>
      ),
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (m) => (
        <Tooltip content={t('remove')}>
          <span className="inline-flex">
            <RowDeleteButton aria-label={t('remove')} onClick={() => onRemove(m)} disabled={removePending} />
          </span>
        </Tooltip>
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
