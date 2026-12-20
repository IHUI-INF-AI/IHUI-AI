// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Megaphone } from 'lucide-react'
import { CloseButton } from '@ihui/ui-react'
import { useAuthStore } from '@/stores/auth'
import { useLatestAnnouncement } from '@/hooks/use-announcements'
import { HomeBanner } from '@/components/home/HomeBanner'
import { MemberCard } from '@/components/home/MemberCard'
import { HomeModules } from '@/components/home/HomeModules'
import { LearningProgressCard } from '@/components/home/LearningProgressCard'

const ANNOUNCEMENT_KEY = 'home-announcement-dismissed'

/**
 * 工作台首页(Web 原生):问候 → 公告条 → banner+会员卡 → 学习进度 → 模块网格。
 *
 * 2026-12-20 按 Web 原生渲染红线改回 Web 原生实现:此前经 @ihui/rn-app/pilot 的
 * HomeDashboardScreen + react-native-web 渲染,既把 RN 移动端样式带进桌面端,也让
 * /chat、/dashboard 首屏被迫加载整条 RN-web 运行时与 pilot 桶。学习进度段复用既有
 * Web 原生组件 LearningProgressCard,取数与移动端保持同源。
 */
export default function DashboardPage() {
  const t = useTranslations()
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

  const displayName = (user?.nickname || t('home.guest')).trim()
  const announcement =
    latestAnnouncement && latestAnnouncement.id !== dismissedId ? latestAnnouncement : null

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-3 px-4 py-4">
      <div className="flex flex-col gap-0.5">
        <h1
          suppressHydrationWarning
          className="truncate text-heading font-bold leading-7 text-foreground"
        >
          {greeting}，{displayName}
        </h1>
        <p className="text-size-body-sm leading-[18px] text-muted-foreground">{t('home.welcome')}</p>
      </div>

      {announcement ? (
        <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-2">
          <Megaphone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="min-w-0 flex-1 truncate text-body text-foreground">{announcement.title}</p>
          <CloseButton
            aria-label={t('home.announcement.close')}
            onClick={closeAnnouncement}
            className="shrink-0"
          />
        </div>
      ) : null}

      <section className="overflow-hidden rounded-lg bg-card shadow-elevation-sm">
        <div className="flex min-[768px]:flex-row flex-col">
          <HomeBanner />
          <MemberCard />
        </div>
      </section>

      <LearningProgressCard />

      <HomeModules />
    </div>
  )
}
