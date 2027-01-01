// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  CalendarCheck,
  FileText,
  LogIn,
  MessageCircle,
  UserCircle2,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, buttonVariants, cn } from '@ihui/ui-react'
import { Avatar } from '@/components/data/Avatar'
import { useAuthStore } from '@/stores/auth'
import { useSignInMutation, useSignInToday } from '@/hooks/use-sign-in-today'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { getUserStatistics } from '@ihui/api-client'
import { aggregateUsageFaces, toUsageFaceOutcome } from '@/lib/usage-face-semantics'
import { formatZhihui } from '@ihui/shared/utils/format'

/** 首页用量卡读到的最小字段面(聚合分区渲染用) */
interface HomeUserStats {
  points: number
  followingCount: number
  fansCount: number
}

interface QuickLink {
  label: string
  href: string
  icon: LucideIcon
}

export function MemberCard() {
  const t = useTranslations('home.memberCard')
  const tSignIn = useTranslations('points.signIn')
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  // G-652 首页用量聚合出口:stats=唯一必须面（智汇值只同屏展示一次，不再另开「余额」格重复同值）。
  // 查询层只做双语义分类(toUsageFaceOutcome),不吞错:transport 失败(429/网络/超时)
  // 与 HTTP200 信封失败(code!=0,后端报错)分开携带,由 aggregateUsageFaces 裁决。
  const { data: statsOutcome } = useQuery({
    queryKey: ['home', 'user-stats'],
    queryFn: async () => toUsageFaceOutcome(await getUserStatistics()),
    enabled: isAuthenticated,
    retry: false,
  })

  const usageAggregate = React.useMemo(
    () => aggregateUsageFaces([{ id: 'user-stats', mandatory: true, outcome: statsOutcome }], {}),
    [statsOutcome],
  )

  // 签到统一走智汇值签到接口：与每日签到弹窗、智汇值中心共享同一查询缓存，
  // 既能正确发放每日签到奖励，也避免首页旧接口只写签到记录、不发智汇值。
  const { data: today } = useSignInToday(isAuthenticated)
  const checkedIn = today?.signedIn ?? false
  const checkInMut = useSignInMutation()

  const handleCheckIn = () => {
    checkInMut.mutate(undefined, {
      onSuccess: (data) => {
        toast.success(tSignIn('signInSuccess', { points: formatZhihui(data.record.rewardPoints) }))
      },
      onError: (e: Error) => {
        const status = (e as { status?: number }).status
        if (status === 409) {
          toast.info(tSignIn('alreadySigned'))
          return
        }
        toast.error(t('checkInFailed'), { description: toUserFriendlyMessage(e) })
      },
    })
  }

  // G-652 聚合出口分区渲染:fatal=整体红(整块替换,绝不渲染数字面);
  // aggregate=分区渲染,可选面 transport 失败的区显示"暂不可用 + 失败 N 次",绝不显示 0。
  const usageCells =
    usageAggregate.shape === 'aggregate'
      ? (() => {
          const statsSection = usageAggregate.sections.find((s) => s.faceId === 'user-stats')
          const stats =
            statsSection && statsSection.status === 'ready'
              ? (statsSection.data as HomeUserStats)
              : null
          return [
            {
              key: 'points',
              label: t('points'),
              href: '/assets?tab=zhihui-value',
              value: stats ? formatZhihui(stats.points) : '—',
              unavailable: false,
              droppedCount: 0,
            },
            {
              key: 'following',
              label: t('following'),
              href: '/settings',
              value: stats ? String(stats.followingCount) : '—',
              unavailable: false,
              droppedCount: 0,
            },
            {
              key: 'fans',
              label: t('fans'),
              href: '/settings',
              value: stats ? String(stats.fansCount) : '—',
              unavailable: false,
              droppedCount: 0,
            },
          ]
        })()
      : null

  const quickLinks: QuickLink[] = [
    { label: t('allCourses'), href: '/learn', icon: BookOpen },
    { label: t('featuredArticles'), href: '/news/articles', icon: FileText },
    { label: t('askCommunity'), href: '/community/asks', icon: MessageCircle },
    { label: t('learningCircle'), href: '/community/circles', icon: Users },
  ]

  return (
    <aside className="flex w-full shrink-0 flex-col bg-muted min-[960px]:w-[300px]">
      <div className="flex h-full flex-col gap-3 p-4 min-[960px]:gap-4">
        {isAuthenticated ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar
                  src={user?.avatar ?? undefined}
                  name={user?.nickname ?? 'U'}
                  size="lg"
                  className="shadow-elevation-sm"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    href="/settings"
                    className="block truncate text-body font-semibold leading-5 hover:text-primary"
                  >
                    {user?.nickname ?? t('defaultUser')}
                  </Link>
                  <p className="mt-0.5 line-clamp-1 text-label text-muted-foreground">
                    {t('welcome')}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant={checkedIn ? 'tertiary' : 'default'}
                onClick={handleCheckIn}
                disabled={checkedIn || checkInMut.isPending}
                className="w-full min-[480px]:w-auto min-[960px]:w-full"
              >
                <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {checkedIn ? t('signedIn') : t('signIn')}
              </Button>
            </div>
            {usageAggregate.shape === 'fatal' ? (
              // G-652 (b) 整体红:后端报错(HTTP200 信封失败)或必须面失败,不渲染任何数字面
              <div
                role="alert"
                className="rounded-lg bg-destructive-soft px-3 py-4 text-center text-label text-destructive"
              >
                {t('usageLoadFailed', { message: toUserFriendlyMessage(usageAggregate.message) })}
              </div>
            ) : (
              usageCells && (
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-card p-1 shadow-elevation-sm">
                  {usageCells.map((s) => (
                    <Link
                      key={s.key}
                      href={s.href}
                      className="flex min-w-0 flex-col items-center gap-0.5 rounded-md px-1 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      {s.unavailable ? (
                        // G-652 (a) 可选面 transport 失败:该区清空 + 计数行(绝不显示 0)
                        <>
                          <strong className="text-center text-label font-semibold text-muted-foreground">
                            {t('usageUnavailable')}
                          </strong>
                          <span className="text-label text-muted-foreground">{s.label}</span>
                          <span className="text-label text-destructive">
                            {t('usageFailedAttempts', { count: s.droppedCount })}
                          </span>
                        </>
                      ) : (
                        <>
                          <strong className="max-w-full break-words text-center text-body font-semibold leading-5 tabular-nums text-foreground">
                            {s.value}
                          </strong>
                          <span className="text-label text-muted-foreground">{s.label}</span>
                        </>
                      )}
                    </Link>
                  ))}
                </div>
              )
            )}
            <div className="mt-auto grid grid-cols-2 gap-1.5 min-[480px]:grid-cols-4 min-[960px]:grid-cols-2">
              {quickLinks.map((q) => {
                const QIcon = q.icon
                return (
                  <Link
                    key={q.href}
                    href={q.href}
                    className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'justify-start bg-muted-soft text-muted-foreground hover:bg-card hover:text-foreground')}
                  >
                    <QIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{q.label}</span>
                  </Link>
                )
              })}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-card text-muted-foreground/50 shadow-elevation-sm">
                <UserCircle2 className="h-7 w-7" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-semibold">{t('welcome')}</p>
              <p className="mt-1 text-label text-muted-foreground">{t('loginHint')}</p>
              <Button
                size="sm"
                className="mt-4 w-full"
                onClick={() => useLoginDialogStore.getState().open('login')}
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                {t('loginNow')}
              </Button>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-1.5 min-[480px]:grid-cols-4 min-[960px]:grid-cols-2">
              {quickLinks.map((q) => {
                const QIcon = q.icon
                return (
                  <Link
                    key={q.href}
                    href={q.href}
                    className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'justify-start bg-muted-soft text-muted-foreground hover:bg-card hover:text-foreground')}
                  >
                    <QIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{q.label}</span>
                  </Link>
                )
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
