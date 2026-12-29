// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CalendarDays, Clock } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, StatusPill } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface ScheduleItem {
  id: string
  title: string
  instructor: string
  weekday: number
  startTime: string
  endTime: string
  location?: string
  type: string
}

export default function EduSchedulePage() {
  const t = useTranslations('eduSchedulePage')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'schedule'],
    queryFn: () =>
      apiOrThrow<{ list: ScheduleItem[] }>('/api/edu/schedule').then((d) => d.list ?? []),
    enabled: allow,
  })

  const weekdays = t.raw('weekdays') as string[]

  const byDay = React.useMemo(() => {
    const items = data ?? []
    const map: Record<number, ScheduleItem[]> = {}
    for (let i = 0; i < 7; i++) map[i] = []
    items.forEach((it) => {
      const arr = map[it.weekday] ?? (map[it.weekday] = [])
      arr.push(it)
    })
    Object.values(map).forEach((arr) => arr.sort((a, b) => a.startTime.localeCompare(b.startTime)))
    return map
  }, [data])

  const today = new Date().getDay()
  const todayIdx = today === 0 ? 6 : today - 1

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={t('title')}
      description={t('subtitle')}
      icon={CalendarDays}
      domain="edu"
    >
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : (data ?? []).length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
          <CalendarDays className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4 min-[1280px]:grid-cols-7">
          {weekdays.map((day, idx) => (
            <Card
              key={day}
              className={cn(idx === todayIdx && 'border-line-selected ring-1 ring-line-selected')}
            >
              <CardHeader className="p-3 pb-2">
                <CardTitle className="flex items-center justify-between gap-2 text-body">
                  <span className="min-w-0 truncate">{day}</span>
                  {idx === todayIdx && (
                    <StatusPill className="shrink-0 whitespace-nowrap rounded-md bg-primary/10 px-2 py-0.5 text-label text-primary">
                      {t('today')}
                    </StatusPill>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="min-[640px]:p-3 space-y-2 p-3 pt-0">
                {(byDay[idx] ?? []).length === 0 ? (
                  <p className="py-2 text-center text-label text-muted-foreground">
                    {t('noClass')}
                  </p>
                ) : (
                  (byDay[idx] ?? []).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md p-2 text-label transition-colors hover:bg-accent"
                    >
                      <p className="font-medium">{item.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {item.startTime}-{item.endTime}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">{item.instructor}</p>
                      {item.location && <p className="text-muted-foreground">@ {item.location}</p>}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
