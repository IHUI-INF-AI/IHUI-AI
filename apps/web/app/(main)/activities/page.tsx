// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { formatDateYmd } from '@/lib/format'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Calendar, Gift, Clock, ArrowRight, UserPlus } from 'lucide-react'
import Image from 'next/image'

import { apiOrThrow } from '@/lib/api'
import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

type Status = 'upcoming' | 'active' | 'ended'

interface Activity {
  id: string
  slug: string
  title: string
  description: string | null
  banner?: string
  startAt: string
  endAt: string
  status: string
}

const STATUS_STYLE: Record<Status, string> = {
  upcoming: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  ended: 'bg-muted text-muted-foreground',
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<Status, string> = {
  upcoming: 'status.upcoming',
  active: 'status.active',
  ended: 'status.ended',
}

export default function ActivitiesPage() {
  const t = useTranslations('activities')
  const tc = useTranslations('common')
  const locale = useLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['activities'],
    queryFn: () => apiOrThrow<{ list: Activity[] }>('/api/activities').then((d) => d.list ?? []),
  })

  // 根据时间计算展示态：upcoming（未开始）/ active（进行中）/ ended（已结束）
  const computeStatus = (startAt: string, endAt: string): Status => {
    const now = Date.now()
    const start = new Date(startAt).getTime()
    const end = new Date(endAt).getTime()
    if (now < start) return 'upcoming'
    if (now > end) return 'ended'
    return 'active'
  }

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Gift className="h-6 w-6 text-primary" />
            <h1 className="page-heading">{t('title')}</h1>
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Link
          href="/invitations"
          className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-body text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <UserPlus className="h-4 w-4" />
          {t('invitationsLink')}
        </Link>
      </header>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {data.map((a) => {
            const displayStatus = computeStatus(a.startAt, a.endAt)
            return (
              <Card
                key={a.id}
                className="group flex flex-col overflow-hidden transition-colors hover:bg-accent"
              >
                {a.banner ? (
                  <div className="relative h-36 w-full">
                    <Image src={a.banner} alt={a.title} fill className="object-cover" />
                  </div>
                ) : (
                  <div className="flex h-36 w-full items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                    <Image
                      src="/images/common/fire-icon.svg"
                      alt=""
                      aria-hidden
                      width={56}
                      height={56}
                      className="h-14 w-14 opacity-80"
                      unoptimized
                    />
                  </div>
                )}
                <CardContent className="min-[640px]:p-3 flex flex-1 flex-col gap-3 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold">{a.title}</h2>
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-auto border-transparent hover:bg-transparent',
                        cn(
                          'shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                          STATUS_STYLE[displayStatus],
                        ),
                      )}
                    >
                      {t(STATUS_KEY[displayStatus] ?? 'status.unknown')}
                    </Badge>
                  </div>
                  <p className="flex-1 text-body text-muted-foreground">{a.description ?? ''}</p>
                  <div className="flex items-center gap-1 text-label text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {formatDateYmd(a.startAt, locale)} - {formatDateYmd(a.endAt, locale)}
                    </span>
                  </div>
                  <Link href={`/activities/${a.slug}`} className="block">
                    <Button variant="outline" size="sm" className="w-full">
                      <Calendar className="h-4 w-4" />
                      {t('viewDetail')}
                      <ArrowRight className="ml-auto h-4 w-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <Empty icon={Gift} title={t('empty')} />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
