// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { getAllStudyProgress } from '@ihui/api-client'
import { HomeDashboardScreen, type HomeDashboardProgressItem } from '@ihui/rn-app/pilot'
import { useTheme } from '@/hooks/use-theme'
import { useAuthStore } from '@/stores/auth'
import { useLatestAnnouncement } from '@/hooks/use-announcements'
import { HomeBanner } from '@/components/home/HomeBanner'
import { MemberCard } from '@/components/home/MemberCard'
import { HomeModules } from '@/components/home/HomeModules'

const ANNOUNCEMENT_KEY = 'home-announcement-dismissed'

/**
 * 工作台首页承载器:问候 / 公告 / 学习进度三段取数注入,渲染体走共享屏
 * HomeDashboardScreen;banner+会员卡与模块网格是 Web 专有实现,经 hero / modules
 * 两槽回填(移动端传自己的等价实现)。
 *
 * 旧页 5 个组件里 HomeGreeting 的时段文案、AnnouncementBar 的 localStorage 关闭态、
 * LearningProgressCard 的取数都上移到了这一层,屏只负责渲染节奏与断点。
 */
export default function DashboardPage() {
  const router = useRouter()
  const t = useTranslations()
  const { resolvedTheme } = useTheme()
  const isAuthed = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const latestAnnouncement = useLatestAnnouncement()
  const [dismissedId, setDismissedId] = React.useState<string | null>(null)

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(ANNOUNCEMENT_KEY)
      // 旧版固定存 '1'(关一次就永久不再出现,新公告也看不到);改为按公告 id 记忆后旧值作废,
      // 新发布的公告会重新出现,已关过的当前这条仍按 id 过滤
      if (stored && stored !== '1') setDismissedId(stored)
    } catch {
      // localStorage 不可用
    }
  }, [])

  const closeAnnouncement = React.useCallback(() => {
    const id = latestAnnouncement?.id
    if (!id) return
    setDismissedId(id)
    try {
      localStorage.setItem(ANNOUNCEMENT_KEY, id)
    } catch {
      // localStorage 不可用
    }
  }, [latestAnnouncement?.id])

  const greeting = React.useMemo(() => {
    const h = new Date().getHours()
    if (h < 11) return t('home.greetingMorning')
    if (h < 13) return t('home.greetingNoon')
    if (h < 18) return t('home.greetingAfternoon')
    return t('home.greetingEvening')
  }, [t])

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['home', 'learning-progress'],
    queryFn: async () => {
      const res = await getAllStudyProgress({ page: 1, pageSize: 3 })
      if (!res.success) throw new Error(res.error)
      return res.data.list
    },
    enabled: isAuthed,
    retry: false,
    staleTime: 60 * 1000,
  })

  const progressItems: HomeDashboardProgressItem[] = items.map((i) => ({
    courseId: i.courseId,
    courseTitle: i.courseTitle ?? '',
    progress: i.progress ?? 0,
    completedLessons: i.completedLessons ?? 0,
    totalLessons: i.totalLessons ?? 0,
  }))

  const announcement =
    latestAnnouncement && latestAnnouncement.id !== dismissedId
      ? {
          text: latestAnnouncement.title,
          onClose: closeAnnouncement,
        }
      : null

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-4">
      <HomeDashboardScreen
        t={t}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        greeting={greeting}
        userName={user?.nickname ?? ''}
        announcement={announcement}
        hero={
          <section className="overflow-hidden rounded-lg bg-card shadow-elevation-sm">
            <div className="flex flex-col min-[768px]:flex-row">
              <HomeBanner />
              <MemberCard />
            </div>
          </section>
        }
        progress={{
          loading: !isAuthed || isLoading,
          items: progressItems,
          emptyText: t('home.progressEmpty'),
          onPressCourse: (id) => router.push(`/learn/${id}`),
          onPressMore: () => router.push('/learn'),
        }}
        modules={<HomeModules />}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
