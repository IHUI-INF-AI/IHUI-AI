// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Star, TrendingUp, Coins, Award, Calendar, Clock, Loader2 } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { moneyNumberFormatPoints, moneyNumberFormatPointsCount } from '@ihui/shared/ui'
import { cn } from '@/lib/utils'
import { dailyCreditCountdown } from '@ihui/shared/utils/daily-credit-expiry'
import { useMinuteNow } from '@/hooks/use-minute-now'
import { formatZhihui } from './format'
import type { PointsData, LevelData } from './types'

const fmtCardPoints = (points: number | undefined) =>
  moneyNumberFormatPoints(points, { empty: '-' })
const fmtCardPointsCount = (points: number) =>
  moneyNumberFormatPointsCount(points)

function StatCard({
  icon: Icon,
  label,
  value,
  points,
  hint,
  loading,
  primary,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value?: number | string
  points?: number
  hint?: string
  loading?: boolean
  primary?: boolean
}) {
  return (
    <Card className="transition-colors hover:bg-accent">
      <CardContent className="min-[640px]:p-3 space-y-1.5 p-3">
        <div className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Icon className={cn('h-3.5 w-3.5 shrink-0', primary && 'text-primary')} />
          <span className="whitespace-nowrap">{label}</span>
        </div>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <>
            <div className="text-display font-bold tabular-nums tracking-tight">
              {points !== undefined ? (
                <MoneyNumberText
                  value={points}
                  format={fmtCardPoints}
                  formatCount={fmtCardPointsCount}
                  tone="neutral"
                />
              ) : (
                (value ?? '-')
              )}
            </div>
            {hint ? (
              <div className="text-label leading-snug text-muted-foreground">{hint}</div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}

interface Props {
  points?: PointsData
  level?: LevelData
  pointsLoading: boolean
  levelLoading: boolean
  /** 页内切到「签到」标签；不传时回落到独立签到地址。 */
  onOpenSignIn?: () => void
}

export function PointsSummary({ points, level, pointsLoading, levelLoading, onOpenSignIn }: Props) {
  const t = useTranslations('points')
  const progress =
    level && level.nextLevelPoints
      ? Math.min(100, Math.round((level.currentPoints / level.nextLevelPoints) * 100))
      : 100
  const remaining = level?.nextLevelPoints
    ? Math.max(0, level.nextLevelPoints - level.currentPoints)
    : 0
  const hasDailyRemaining = !!points && (points.dailyRemaining ?? 0) > 0
  const now = useMinuteNow(hasDailyRemaining && !!points?.dailyExpiresAt)
  const countdown = points?.dailyExpiresAt ? dailyCreditCountdown(points.dailyExpiresAt, now) : null
  const showDailyHint =
    hasDailyRemaining && !!points?.dailyGranted && (!countdown || !countdown.expired)

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Image
              src="/images/common/ai-token.svg"
              alt=""
              aria-hidden
              width={24}
              height={24}
              className="h-6 w-6"
              unoptimized
            />
            <h1 className="page-heading">{t('title')}</h1>
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
          {showDailyHint && points ? (
            <p
              className="flex items-start gap-1.5 text-label font-medium text-amber-700 dark:text-amber-300"
              data-testid="daily-credit-expiry"
            >
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">
                {t('dailyCreditHint', {
                  remaining: formatZhihui(points.dailyRemaining ?? 0),
                  granted: formatZhihui(points.dailyGranted ?? 0),
                  hours: countdown?.hours ?? 0,
                  minutes: countdown?.minutes ?? 0,
                })}
              </span>
            </p>
          ) : null}
        </div>
        {onOpenSignIn ? (
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 whitespace-nowrap"
            onClick={onOpenSignIn}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            {t('signInLink')}
          </Button>
        ) : (
          <Link href="/assets?tab=zhihui-value" className="shrink-0">
            <Button variant="outline" size="sm" className="whitespace-nowrap">
              <Calendar className="h-4 w-4 shrink-0" />
              {t('signInLink')}
            </Button>
          </Link>
        )}
      </header>

      <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-4">
        <StatCard
          icon={Star}
          label={t('current')}
          points={points?.current}
          hint={
            points && points.permanentBalance !== null && points.permanentBalance !== undefined
              ? t('currentBreakdown', {
                  balance: formatZhihui(points.permanentBalance),
                  daily: formatZhihui(points.dailyRemaining ?? 0),
                  reserved: formatZhihui(points.reserved ?? 0),
                })
              : undefined
          }
          loading={pointsLoading}
          primary
        />
        <StatCard
          icon={TrendingUp}
          label={t('totalEarned')}
          points={points?.totalEarned}
          loading={pointsLoading}
        />
        <StatCard
          icon={Coins}
          label={t('totalSpent')}
          points={points?.totalSpent}
          loading={pointsLoading}
        />
        <StatCard
          icon={Award}
          label={t('level')}
          value={level ? `Lv.${level.level}` : undefined}
          loading={levelLoading}
        />
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex items-center justify-between gap-3 text-body">
            <span className="min-w-0 truncate font-medium">{level?.name ?? '-'}</span>
            <span className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">
              {level?.nextLevelName
                ? t('nextLevel', { name: level.nextLevelName, points: formatZhihui(remaining) })
                : t('maxLevel')}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-xs bg-muted">
            <div
              className="h-full rounded-md bg-primary transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </CardContent>
      </Card>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠