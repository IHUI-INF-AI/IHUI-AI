// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { HelpCircle, MessageSquare, CheckCircle2 } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Loading, Badge, Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { AskItem } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { excerptOf } from '../_shared/format'

interface Props {
  list: AskItem[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
}

function dateTextOf(iso: string | null | undefined): string {
  if (!iso) return ''
  return iso.slice(0, 10)
}

export function AsksList({ list, isLoading, error, onRetry }: Props) {
  const t = useTranslations('asks')
  const tc = useTranslations('common')
  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  if (error)
    return (
      // 身份必须走到文案这一层:helpers.api() 交出的 Error 带着 status/errorCode,
      // 而这里若直读 `error.message` 就把服务端原文(如 "Invalid or expired token")直接摊给用户;
      // 判序唯一出口 = toUserFriendlyMessage(与 /community/plaza 的 AsksPanel、RN 端 PlazaScreen 同一份)。
      <ErrorState
        message={toUserFriendlyMessage(error)}
        onRetry={onRetry}
        retryLabel={tc('retry')}
      />
    )
  if (list.length === 0) return <Empty icon={HelpCircle} title={t('empty')} />
  return (
    <div className="space-y-3">
      {list.map((a) => {
        const excerpt = excerptOf(a.content, 110)
        const dateText = dateTextOf(a.createdAt)
        return (
          <Link key={a.id} href={`/community/asks/${a.id}`} className="block">
            <Card className="transition-colors hover:bg-secondary/40">
              <CardHeader className="p-3 pb-2">
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="text-base">{a.title}</CardTitle>
                  <Badge
                    variant="outline"
                    className={cn(
                      'h-auto border-transparent hover:bg-transparent',
                      cn(
                        'flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                        a.isResolved
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-amber-500/10 text-amber-600',
                      ),
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {a.isResolved ? t('resolved') : t('unresolved')}
                  </Badge>
                </div>
                {excerpt ? (
                  <p className="line-clamp-2 text-label text-muted-foreground">{excerpt}</p>
                ) : null}
                {a.tags && a.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {a.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </CardHeader>
              <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-x-4 gap-y-1 p-3 pt-0 text-label text-muted-foreground">
                {a.authorName ? <span>{a.authorName}</span> : null}
                {dateText ? <span>{dateText}</span> : null}
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" />
                  {t('answerCount', { count: a.answerCount })}
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {t('viewCount', { count: a.viewCount })}
                </span>
              </CardContent>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}
