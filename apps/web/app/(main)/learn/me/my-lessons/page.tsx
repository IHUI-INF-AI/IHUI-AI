// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { BookOpen } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Loading, Badge, Card, CardContent } from '@ihui/ui-react'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { AuthGatePrompt, Empty, ListPager, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface MyLesson {
  id: string
  lessonId: string
  title: string
  coverImage: string | null
  progress: number
  status: number
}

interface LessonsData {
  list: MyLesson[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

const STATUS_STYLE: Record<number, string> = {
  1: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  2: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  3: 'bg-muted text-muted-foreground',
}

export default function MyLessonsPage() {
  const t = useTranslations('student')
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['student', 'my-lessons', page],
    queryFn: () =>
      apiOrThrow<LessonsData>(`/api/edu/my-lessons?page=${page}&pageSize=${PAGE_SIZE}`),
    enabled: allow,
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <BookOpen className="h-7 w-7 text-primary" />
          {t('myLessonsTitle')}
        </h1>
      </header>

      {!allow ? (
        <AuthGatePrompt />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <div className="form-error-box">{toUserFriendlyMessage(error)}</div>
      ) : list.length === 0 ? (
        <Empty icon={BookOpen} title={t('empty')} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {list.map((item) => {
              const statusKey =
                item.status === 2
                  ? 'statusCompleted'
                  : item.status === 3
                    ? 'statusRefunded'
                    : 'statusInProgress'
              const progress = clampPercent(item.progress ?? 0)
              return (
                <Link key={item.id} href={`/learn/${item.lessonId}`}>
                  <Card className="overflow-hidden transition-colors hover:bg-accent">
                    <div className="relative aspect-video w-full overflow-hidden bg-muted">
                      {item.coverImage ? (
                        <Image
                          fill
                          src={item.coverImage}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <BookOpen className="h-8 w-8 text-muted-foreground/40" />
                        </div>
                      )}
                    </div>
                    <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                      <h3 className="font-medium">{item.title}</h3>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-label text-muted-foreground">
                          <span>{t('progress', { value: progress })}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-xs bg-muted">
                          <div
                            className="h-full rounded-md bg-primary transition-all"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-auto border-transparent hover:bg-transparent',
                          cn(
                            'inline-flex rounded-md px-2 py-0.5 text-label font-medium',
                            STATUS_STYLE[item.status] ?? STATUS_STYLE[1],
                          ),
                        )}
                      >
                        {t(statusKey)}
                      </Badge>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>

          {totalPages > 1 && (
            <ListPager
              summary={t('page', { page, total: totalPages })}
              page={page}
              totalPages={totalPages}
              prevLabel={t('prev')}
              nextLabel={t('next')}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          )}
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
