// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { CalendarClock, Edit, Clock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TYPE_COLORS } from './helpers'
import type { OfflineRecord } from './types'
import { formatDateOnly } from '@/lib/date-utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: OfflineRecord[]
  isLoading: boolean
  error: Error | null
  delPending: boolean
  onEdit: (record: OfflineRecord) => void
  onDelete: (record: OfflineRecord) => void
  onRetry?: () => void
}

export function OfflineRecordList({
  list,
  isLoading,
  error,
  delPending,
  onEdit,
  onDelete,
  onRetry,
}: Props) {
  const t = useTranslations('offlineRecords')
  const tc = useTranslations('student')
  const tcom = useTranslations('common')

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }
  if (error) {
    return (
      <ErrorState
        message={toUserFriendlyMessage(error) || tcom('loadFailed')}
        onRetry={onRetry}
        retryLabel={tcom('retry')}
      />
    )
  }
  if (list.length === 0) {
    return <Empty icon={CalendarClock} title={t('empty')} />
  }
  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
      {list.map((record, idx) => (
        <Card key={record.id} className="transition-colors hover:bg-accent">
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    'h-auto border-transparent hover:bg-transparent',
                    cn(
                      'inline-flex rounded-md px-2 py-0.5 text-label font-medium',
                      TYPE_COLORS[idx % TYPE_COLORS.length],
                    ),
                  )}
                >
                  {record.type}
                </Badge>
                {record.hours !== null && record.hours !== undefined && (
                  <span className="inline-flex items-center gap-1 text-label text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {record.hours}h
                  </span>
                )}
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => onEdit(record)}>
                  <Edit className="h-4 w-4" />
                  {t('edit')}
                </Button>
                <RowDeleteButton disabled={delPending} onClick={() => onDelete(record)}>
                  {t('delete')}
                </RowDeleteButton>
              </div>
            </div>
            <h3 className="font-medium">{record.title}</h3>
            {record.description && (
              <p className="text-body text-muted-foreground">{record.description}</p>
            )}
            {record.occurredAt && (
              <p className="text-label text-muted-foreground">
                {formatDateOnly(record.occurredAt)}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
