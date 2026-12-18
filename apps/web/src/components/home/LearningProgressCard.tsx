// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, Loader2 } from 'lucide-react'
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
      <header className="flex items-center justify-between bg-muted/40 px-5 py-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">{t('learningProgress')}</h2>
        </div>
        <ViewMoreLink label={tc('more')} href="/learn" />
      </header>
      <div className="p-3">
        {!isAuthenticated || isLoading ? (
          <div className="flex h-24 items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <Link
            href="/learn"
            className="flex h-24 items-center justify-center text-body text-muted-foreground transition-colors hover:text-primary"
          >
            {t('progressEmpty')}
          </Link>
        ) : (
          <ul className="space-y-1">
            {items.map((item) => {
              const pct = clampPercent(Math.round((item.progress ?? 0) * 100))
              return (
                <li key={item.courseId}>
                  <Link
                    href={`/learn/${item.courseId}`}
                    className="block rounded-md px-2 py-3 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="line-clamp-1 text-size-strong font-medium leading-[22px]">
                        {item.courseTitle || item.courseId}
                      </span>
                    </div>
                    <div
                      className="mt-2 overflow-hidden rounded-xs bg-line-container"
                      style={{ height: HOME_PROGRESS_BAR_HEIGHT_PX }}
                    >
                      <div
                        className="rounded-xs bg-success"
                        style={{ width: `${pct}%`, height: HOME_PROGRESS_BAR_HEIGHT_PX }}
                      />
                    </div>
                    <p className="mt-1 text-size-body-sm leading-[18px] text-muted-foreground">
                      {t('progressLessons', {
                        completed: item.completedLessons,
                        total: item.totalLessons,
                      })}
                    </p>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}
