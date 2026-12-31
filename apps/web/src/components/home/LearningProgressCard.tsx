// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Card } from '@ihui/ui-react'
import { getAllStudyProgress } from '@ihui/api-client'
import { HOME_PROGRESS_BAR_HEIGHT_PX } from '@ihui/shared/ui/home-layout-spec'
import { ViewMoreLink } from '@/components/common/view-more-link'
import { useAuthStore } from '@/stores/auth'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'

/**
 * 学习进度卡 — Web 工作台补齐移动首页的「学习进度」段。
 *
 * 与 RN HomeScreen 的进度段同源:GET /api/study/progress/all(page=1,pageSize=3),
 * 字段 courseId/courseTitle/progress/completedLessons/totalLessons 一一对应。
 * 加载/空态沿用 ModuleSection 的卡片节奏;未登录不发请求。
 */
export function LearningProgressCard() {
  const t = useTranslations('home')
  const tc = useTranslations('common')
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['home', 'learning-progress'],
    queryFn: async () => {
      const res = await getAllStudyProgress({ page: 1, pageSize: 3 })
      if (!res.success) throw new Error(res.error)
      return res.data.list
    },
    enabled: isAuthenticated,
    retry: false,
    staleTime: 60 * 1000,
  })

  return (
    <Card className="overflow-hidden">
      <header className="flex items-center justify-between px-5 pb-3 pt-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-muted-soft text-primary">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-base font-semibold">{t('learningProgress')}</h2>
        </div>
        <ViewMoreLink label={tc('more')} href="/learn" />
      </header>
      <div className="px-5 pb-5">
        {isAuthenticated && isLoading ? (
          <div className="grid gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2.5 rounded-lg bg-muted-soft p-3.5">
                <div className="h-4 w-2/3 animate-pulse rounded-md bg-muted" />
                <div className="h-1.5 w-full animate-pulse rounded-md bg-muted" />
                <div className="h-3 w-1/2 animate-pulse rounded-md bg-muted" />
              </div>
            ))}
          </div>
        ) : !isAuthenticated || items.length === 0 ? (
          <Link
            href="/learn"
            className="group flex min-h-[104px] items-center gap-4 rounded-lg bg-muted-soft px-4 py-4 text-body text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-elevation-sm transition-transform duration-200 group-hover:scale-105">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-body font-medium text-foreground">
                {t('progressEmpty')}
              </span>
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted-soft text-muted-foreground transition-colors group-hover:bg-card group-hover:text-foreground">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        ) : (
          <div className="grid gap-3 min-[560px]:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const pct = clampPercent(Math.round((item.progress ?? 0) * 100))
              return (
                <Link
                  key={item.courseId}
                  href={`/learn/${item.courseId}`}
                  className="flex flex-col gap-2.5 rounded-lg bg-muted-soft p-3.5 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="line-clamp-1 flex-1 text-body font-medium leading-5 text-foreground">
                      {item.courseTitle || item.courseId}
                    </span>
                    <span className="shrink-0 text-label font-medium tabular-nums text-muted-foreground">
                      {pct}%
                    </span>
                  </div>
                  <div
                    className="overflow-hidden rounded-xs bg-line-container"
                    style={{ height: HOME_PROGRESS_BAR_HEIGHT_PX }}
                  >
                    <div
                      className="rounded-xs bg-success"
                      style={{ width: `${pct}%`, height: HOME_PROGRESS_BAR_HEIGHT_PX }}
                    />
                  </div>
                  <p className="text-label text-muted-foreground">
                    {t('progressLessons', {
                      completed: item.completedLessons,
                      total: item.totalLessons,
                    })}
                  </p>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
