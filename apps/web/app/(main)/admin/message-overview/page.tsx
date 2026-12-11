// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { bizDayKey, bizDaysAgoKey, bizMonthDayLabel, bizTodayKey } from '@/lib/biz-day'
import { useQuery } from '@tanstack/react-query'
import { Bell, Megaphone, Mail, Sparkles, Loader2, TrendingUp } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { eduApi } from '@/lib/edu'
import { StatCard } from '@/components/data'
import { LineChart } from '@/components/charts'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { BackButton } from '@/components/common'

interface NotifItem {
  id: string
  createdAt: string
}
interface PageList<T> {
  list?: T[]
  total?: number
}

function toDateStr(s: string): string {
  // 业务日(Asia/Shanghai):与后端聚合同口径,见 lib/biz-day。
  return s ? bizDayKey(new Date(s)) : ''
}

function buildTrend(items: NotifItem[]): { labels: string[]; data: number[] } {
  const labels: string[] = []
  const data: number[] = []
  const map = new Map<string, number>()
  for (const it of items) {
    const d = toDateStr(it.createdAt)
    if (d) map.set(d, (map.get(d) ?? 0) + 1)
  }
  for (let i = 6; i >= 0; i--) {
    // 键与展示串同源,都按业务时区(原实现键取 UTC 日、展示取本地月/日,两套口径)
    const key = bizDaysAgoKey(i)
    labels.push(bizMonthDayLabel(key))
    data.push(map.get(key) ?? 0)
  }
  return { labels, data }
}

export default function MessageOverviewPage() {
  const tc = useTranslations('common')
  const todayStr = bizTodayKey()

  const {
    data: notifData,
    isLoading: ln,
    isError: notifError,
    refetch: refetchNotif,
  } = useQuery({
    queryKey: ['msg-overview', 'notifications'],
    queryFn: () => eduApi<PageList<NotifItem>>('/api/notifications?pageSize=100'),
  })
  const {
    data: annData,
    isLoading: la,
    isError: annError,
    refetch: refetchAnn,
  } = useQuery({
    queryKey: ['msg-overview', 'announcements'],
    queryFn: () =>
      eduApi<PageList<unknown>>('/api/admin/messages/announcements?includeUnpublished=true'),
  })
  const {
    data: letterData,
    isLoading: ll,
    isError: letterError,
    refetch: refetchLetter,
  } = useQuery({
    queryKey: ['msg-overview', 'private-letters'],
    queryFn: () => eduApi<PageList<unknown>>('/api/admin/private-letters?pageSize=100'),
  })

  const notifList = React.useMemo(() => notifData?.list ?? [], [notifData?.list])
  const todayNew = React.useMemo(
    () => notifList.filter((n) => toDateStr(n.createdAt) === todayStr).length,
    [notifList, todayStr],
  )
  const trend = React.useMemo(() => buildTrend(notifList), [notifList])

  const cards = [
    {
      title: '通知总数',
      value: notifData?.total ?? notifList.length,
      icon: Bell,
      loading: ln,
      error: notifError,
    },
    {
      title: '公告总数',
      value: annData?.total ?? annData?.list?.length ?? 0,
      icon: Megaphone,
      loading: la,
      error: annError,
    },
    {
      title: '私信总数',
      value: letterData?.total ?? letterData?.list?.length ?? 0,
      icon: Mail,
      loading: ll,
      error: letterError,
    },
    {
      title: '今日新增通知',
      value: todayNew,
      icon: Sparkles,
      loading: ln,
      error: notifError,
    },
  ]

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <header className="space-y-1">
        <h1 className="text-display font-bold tracking-tight">消息概览</h1>
        <p className="text-label text-muted-foreground">通知 / 公告 / 私信总数与近 7 天通知趋势</p>
      </header>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {cards.map((c) => (
          <StatCard
            key={c.title}
            title={c.title}
            value={c.loading || c.error ? '—' : c.value}
            icon={c.icon}
            loading={c.loading}
          />
        ))}
      </div>

      {notifError || annError || letterError ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700">
          <span>{tc('loadFailed')}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (notifError) void refetchNotif()
              if (annError) void refetchAnn()
              if (letterError) void refetchLetter()
            }}
          >
            {tc('retry')}
          </Button>
        </div>
      ) : null}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-primary" />
            通知趋势（近 7 天）
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ln ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              加载中...
            </div>
          ) : notifError ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground">
              <span>{tc('loadFailed')}</span>
              <Button variant="outline" size="sm" onClick={() => void refetchNotif()}>
                {tc('retry')}
              </Button>
            </div>
          ) : (
            <LineChart data={trend.data} xAxis={trend.labels} height={260} smooth />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
