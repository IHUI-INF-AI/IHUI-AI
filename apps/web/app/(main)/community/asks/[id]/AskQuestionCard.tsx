// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { CheckCircle2, MessageSquare } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'
import { Badge, Card, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatCommunityDate } from '../../_shared/format'
import type { CommunityAsk } from '../../_shared/types'

export function AskQuestionCard({
  ask,
  totalAnswers,
}: {
  ask: CommunityAsk
  totalAnswers: number
}) {
  const t = useTranslations('askDetail')
  const ta = useTranslations('asks')
  const locale = useLocale()
  return (
    <Card>
      <CardHeader className="p-3">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-heading">{ask.title}</CardTitle>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                ask.isResolved
                  ? 'bg-emerald-500/10 text-emerald-600'
                  : 'bg-amber-500/10 text-amber-600',
              ),
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {ask.isResolved ? t('accepted') : ta('unresolved')}
          </Badge>
        </div>
        {ask.content && (
          <p className="mt-2 whitespace-pre-wrap text-body text-muted-foreground">{ask.content}</p>
        )}
        {ask.tags && ask.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {ask.tags.map((tag: string) => (
              <span
                key={tag}
                className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
          {ask.authorName && <span>{ask.authorName}</span>}
          <span>{formatCommunityDate(ask.createdAt, locale)}</span>
          <span className="flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" />
            {t('answersTotal', { count: totalAnswers })}
          </span>
          <span className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {t('views', { count: ask.viewCount })}
          </span>
        </div>
      </CardHeader>
    </Card>
  )
}
