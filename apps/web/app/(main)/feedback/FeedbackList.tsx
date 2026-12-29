// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useTranslations, useLocale } from 'next-intl'
import { MessageSquare } from 'lucide-react'

import { cn } from '@/lib/utils'
import { TYPE_ICON, TYPE_BADGE, STATUS_BADGE, STATUS_KEY, TYPE_KEY } from '@/lib/feedback'
import type { FeedbackItem } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Loading, Badge } from '@ihui/ui-react'

interface Props {
  list: FeedbackItem[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
}

export function FeedbackList({ list, isLoading, error, onRetry }: Props) {
  const t = useTranslations('feedback')
  const tc = useTranslations('common')
  const locale = useLocale()
  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error) {
    return (
      <ErrorState
        message={toUserFriendlyMessage(error) || tc('loadFailed')}
        onRetry={onRetry}
        retryLabel={tc('retry')}
      />
    )
  }

  if (list.length === 0) {
    return <Empty icon={MessageSquare} title={t('empty')} />
  }

  return (
    <div className="space-y-2">
      {list.map((fb) => {
        const TypeIcon = TYPE_ICON[fb.type]
        return (
          <Link
            key={fb.id}
            href={`/feedback/${fb.id}`}
            className="flex items-center gap-3 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-accent/50"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
              <TypeIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="break-words text-body font-medium">{fb.title}</p>
              <p className="mt-0.5 text-label text-muted-foreground">
                {formatLocalDateTime(fb.createdAt, locale)}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  TYPE_BADGE[fb.type],
                ),
              )}
            >
              {t(TYPE_KEY[fb.type] ?? 'typeUnknown')}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-label font-medium',
                  STATUS_BADGE[fb.status],
                ),
              )}
            >
              {t(STATUS_KEY[fb.status] ?? 'statusUnknown')}
            </Badge>
          </Link>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
