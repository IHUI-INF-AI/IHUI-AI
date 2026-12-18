// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Calendar, Check, Flame, Gift, Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatZhihui, formatZhihuiSigned } from '../format'

interface SignInToday {
  signedIn: boolean
  consecutiveDays: number
  todayReward: number
  week: { date: string; day: number; reward: number; signed: boolean }[]
}
interface SignInHistoryItem {
  signInDate: string
  rewardPoints: number
  consecutiveDays: number
}

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]

const WEEKDAY_KEY: Record<number, string> = {
  0: 'day0',
  1: 'day1',
  2: 'day2',
  3: 'day3',
  4: 'day4',
  5: 'day5',
  6: 'day6',
}

/** 积分中心「签到」标签：今日签到、本周周历与签到历史。 */
export function PointsSignInTab({ active }: { active: boolean }) {
  const t = useTranslations('points.signIn')
  const locale = useLocale()
  const qc = useQueryClient()
  const { allow } = useAuthGate()

  const todayQ = useQuery({
    queryKey: ['sign-in', 'today'],
    queryFn: () => apiOrThrow<SignInToday>('/api/zhihui-value/checkin/today'),
    enabled: allow && active,
  })
  const historyQ = useQuery({
    queryKey: ['sign-in', 'history'],
    queryFn: () =>
      apiOrThrow<{ list: SignInHistoryItem[] }>('/api/zhihui-value/checkin/history').then((d) => d.list ?? []),
    enabled: allow && active,
  })

  const signMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ record: { consecutiveDays: number }; points: { balanceCents: number } }>(
        '/api/zhihui-value/checkin',
        { method: 'POST' },
      ).then((d) => ({ points: d.points.balanceCents, consecutiveDays: d.record.consecutiveDays })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sign-in'] })
      qc.invalidateQueries({ queryKey: ['zhihui-value'] })
      qc.invalidateQueries({ queryKey: ['zhihui-value', 'leaderboard'] })
    },
  })

  if (!allow) {
    return <AuthGatePrompt message="请先登录后签到并查看记录" />
  }

  const dateFmt = new Intl.DateTimeFormat(locale, { month: '2-digit', day: '2-digit' })
  const fullFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const fmtShort = (v?: string) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }
  const fmtFull = (v?: string) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : fullFmt.format(d)
  }

  const today = todayQ.data
  const week = today?.week ?? []
  const signedIn = today?.signedIn ?? false
  const consecutive = today?.consecutiveDays ?? 0

  return (
    <div className="space-y-4">
      <p className="text-body text-muted-foreground">{t('subtitle')}</p>

      {todayQ.isLoading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span className="whitespace-nowrap">{t('loading')}</span>
        </div>
      ) : todayQ.error ? (
        <div className="form-error-box">{(todayQ.error as Error).message}</div>
      ) : (
        <Card>
          <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-4 p-3 min-[640px]:flex-row min-[640px]:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div
                className={cn(
                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
                  signedIn
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {signedIn ? (
                  <Check className="h-6 w-6 shrink-0" />
                ) : (
                  <Calendar className="h-6 w-6 shrink-0" />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="truncate text-base font-semibold">
                  {signedIn ? t('signedIn') : t('notSignedIn')}
                </p>
                <div className="flex items-center gap-1 whitespace-nowrap text-body text-muted-foreground">
                  <Flame className="h-4 w-4 shrink-0 text-orange-500" />
                  {t('consecutiveDays', { days: consecutive })}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center gap-2 min-[640px]:items-end">
              <div className="flex items-center gap-1 whitespace-nowrap text-body text-muted-foreground">
                <Gift className="h-4 w-4 shrink-0 text-primary" />
                {t('todayReward')}:{' '}
                <span className="font-semibold tabular-nums text-foreground">
                  {formatZhihuiSigned(today?.todayReward ?? 0)}
                </span>
              </div>
              <Button
                className="whitespace-nowrap"
                onClick={() => signMut.mutate()}
                disabled={signedIn || signMut.isPending}
              >
                {signMut.isPending ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : signedIn ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <Calendar className="h-4 w-4 shrink-0" />
                )}
                {signedIn ? t('signedInBtn') : signMut.isPending ? t('signing') : t('signInBtn')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {signMut.isError && <div className="form-error-box">{(signMut.error as Error).message}</div>}
      {signMut.isSuccess && (
        <div className="rounded-lg border border-stroke-success-soft bg-emerald-500/10 p-3 text-body text-emerald-600 dark:text-emerald-400">
          {t('signInSuccess', { points: formatZhihui(signMut.data.points) })}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="flex items-center gap-1.5 whitespace-nowrap section-title-sm text-muted-foreground">
          <Calendar className="h-4 w-4 shrink-0" />
          {t('weekCalendar')}
        </h2>
        <div className="grid grid-cols-7 gap-2">
          {WEEKDAYS.map((d) => {
            const item = week.find((w) => w.day === d)
            const isSigned = item?.signed ?? false
            return (
              <div
                key={d}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-lg border border-stroke-default p-2 text-center transition-colors',
                  isSigned ? 'border-stroke-selected bg-primary/5' : 'hover:bg-accent/50',
                )}
              >
                <span className="whitespace-nowrap text-label text-muted-foreground">
                  {t(WEEKDAY_KEY[d] ?? 'dayUnknown')}
                </span>
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg text-label font-medium tabular-nums',
                    isSigned ? 'bg-cta text-cta-foreground' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {isSigned ? (
                    <Check className="h-4 w-4 shrink-0" />
                  ) : item ? (
                    fmtShort(item.date)
                  ) : (
                    '-'
                  )}
                </span>
                <span className="whitespace-nowrap text-label tabular-nums text-muted-foreground">
                  {formatZhihuiSigned(item?.reward ?? 0)}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-1.5 whitespace-nowrap section-title-sm text-muted-foreground">
          <Flame className="h-4 w-4 shrink-0" />
          {t('history')}
        </h2>
        {historyQ.isLoading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
            <span className="whitespace-nowrap">{t('loading')}</span>
          </div>
        ) : historyQ.error ? (
          <div className="form-error-box">{(historyQ.error as Error).message}</div>
        ) : historyQ.data && historyQ.data.length > 0 ? (
          <div className="overflow-hidden rounded-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead className="bg-muted/40 text-label text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">{t('dateLabel')}</th>
                    <th className="px-4 py-2 text-right font-medium">{t('rewardLabel')}</th>
                    <th className="hidden px-4 py-2 text-right font-medium min-[640px]:table-cell">
                      {t('consecutiveLabel')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {historyQ.data.map((h) => (
                    <tr key={h.signInDate} className="transition-colors hover:bg-accent/50">
                      <td className="whitespace-nowrap px-4 py-2 tabular-nums text-muted-foreground">
                        {fmtFull(h.signInDate)}
                      </td>
                      <td className="px-4 py-2 text-right font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatZhihuiSigned(h.rewardPoints)}
                      </td>
                      <td className="hidden px-4 py-2 text-right tabular-nums text-muted-foreground min-[640px]:table-cell">
                        {h.consecutiveDays}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
            <Calendar className="h-8 w-8 shrink-0 text-muted-foreground" />
            <p className="text-body text-muted-foreground">{t('empty')}</p>
          </div>
        )}
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
