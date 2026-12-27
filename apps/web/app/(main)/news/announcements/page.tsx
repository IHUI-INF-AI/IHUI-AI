// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMemo } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Megaphone, Pin } from 'lucide-react'

import { FeaturePageShell } from '@/components/layout'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Loading, Badge, Card, CardContent } from '@ihui/ui-react'
import { api, type Announcement, ANN_TYPE_BADGE, ANN_TYPE_KEY } from '@/lib/content'
import { cn } from '@/lib/utils'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

type AnnTypeKey =
  'types.info' | 'types.warning' | 'types.maintenance' | 'types.update' | 'types.unknown'

/** 平台公告列表（Web 原生版，2026-12-20 收口）。 */
export default function AnnouncementsPage() {
  const tA = useTranslations('announcements')
  const locale = useLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api<{ list: Announcement[] }>('/api/announcements').then((d) => d.list ?? []),
  })

  const dateFmt = useMemo(() => createDateFormatter(locale, 'yearMonthDay'), [locale])

  const list = useMemo(
    () =>
      (data ?? []).slice().sort((a, b) => {
        if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      }),
    [data],
  )

  return (
    <FeaturePageShell
      title={tA('title')}
      description={tA('subtitle')}
      icon={Megaphone}
      domain="edu"
    >
      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {tA('loading')}
        </div>
      ) : error ? (
        <ErrorState message={toUserFriendlyMessage(error)} onRetry={() => void refetch()} />
      ) : list.length === 0 ? (
        <Empty icon={Megaphone} title={tA('empty')} />
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <Link key={a.id} href={`/news/announcements/${a.id}`} className="group block">
              <Card className="transition-colors hover:bg-accent/40">
                <CardContent className="space-y-2 p-4 min-[640px]:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-auto border-transparent hover:bg-transparent',
                        cn(
                          'rounded-md px-2 py-0.5 text-label font-medium',
                          ANN_TYPE_BADGE[a.type] ?? ANN_TYPE_BADGE.info,
                        ),
                      )}
                    >
                      {tA((ANN_TYPE_KEY[a.type] ?? 'types.unknown') as AnnTypeKey)}
                    </Badge>
                    {a.isPinned ? (
                      <Badge variant="secondary" className="gap-1">
                        <Pin className="h-3 w-3" aria-hidden="true" />
                        {tA('pinned')}
                      </Badge>
                    ) : null}
                    <span className="ml-auto text-label text-muted-foreground">
                      {formatWithDateFormatter(a.publishedAt, dateFmt)}
                    </span>
                  </div>
                  <h2 className="line-clamp-1 text-title font-semibold group-hover:text-primary">
                    {a.title}
                  </h2>
                  <p className="line-clamp-2 text-body leading-relaxed text-muted-foreground">
                    {(a.content ?? a.summary ?? '').slice(0, 120)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </FeaturePageShell>
  )
}
