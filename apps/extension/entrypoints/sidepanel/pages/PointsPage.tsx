// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PointsPage — 积分中心(/me/points,2026-08-21 立)。
 * 展示当前积分与签到状态,数据来自 GET /points;支持签到 POST /api/sign-in。
 */
import { useEffect, useState } from 'react'
import { BookOpen, Gift, MessageCircle, PartyPopper, Star, Check } from 'lucide-react'
import { getPoints, signIn, type PointsInfo } from '@ihui/api-client'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { useI18n } from '../../../src/i18n'

function fmt(n: number | undefined): string {
  if (typeof n !== 'number') return '—'
  return (n / 100).toFixed(2)
}

export default function PointsPage() {
  const { t } = useI18n()
  const [data, setData] = useState<PointsInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getPoints()
      if (res.success) setData(res.data)
      else setError(res.error || t('common.failed'))
    } catch {
      setError(t('common.failed'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 挂载时加载一次
  }, [])

  const onSignIn = async () => {
    setError('')
    try {
      const res = await signIn()
      if (res.success) {
        await load()
      } else {
        setError(res.error || t('common.failed'))
      }
    } catch {
      setError(t('common.failed'))
    }
  }

  if (loading) {
    return (
      <div className="text-center text-muted-foreground py-8 px-4 text-sm">
        {t('common.loading')}
      </div>
    )
  }
  if (error && !data) {
    return (
      <div className="m-2 bg-destructive/10 text-destructive px-2.5 py-2 ui-card rounded-lg border border-line-danger text-xs">
        <div className="mb-2">{error}</div>
        <Button size="auto" variant="bare"
          type="button"
          onClick={load}
          className="gap-0 px-2 py-1 rounded-md border border-line-danger bg-transparent text-destructive text-xs cursor-pointer hover:bg-destructive/10"
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <div className="p-3 md:p-4 flex flex-col gap-2.5">
      <div className="flex items-center justify-between pb-2">
        <h3 className="m-0 text-sm font-semibold">{t('apps.points')}</h3>
      </div>
      {data ? (
        <>
          <Card>
            <CardContent className="p-4 flex flex-col items-center gap-1 text-center">
              <div className="text-xs text-muted-foreground">{t('page.points.balance')}</div>
              <div className="text-size-display-xl font-semibold tabular-nums">
                <Star className="h-6 w-6 inline-block -mt-1 text-amber-500" aria-hidden />{' '}
                {fmt(data.balanceCents)}
              </div>
              {data.todaySignedIn ? (
                <Button size="auto" variant="bare"
                  type="button"
                  disabled
                  className="gap-0 mt-1 px-3 py-1 text-xs rounded-md border border-line-container bg-muted/50 text-muted-foreground cursor-not-allowed"
                >
                  <Check className="h-3.5 w-3.5 inline-block -mt-0.5" aria-hidden />{' '}
                  {t('page.points.todaySigned')}
                </Button>
              ) : (
                <Button size="auto" variant="bare"
                  type="button"
                  onClick={onSignIn}
                  className="gap-0 mt-1 px-3 py-1 text-xs rounded-md border border-line-container bg-card text-foreground cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  {t('page.points.signIn')}
                </Button>
              )}
            </CardContent>
          </Card>
          <div className="grid grid-cols-3 gap-2">
            <Card>
              <CardContent className="p-3 min-[640px]:p-3 text-center">
                <div className="text-xs text-muted-foreground">{t('page.points.totalEarned')}</div>
                <div className="text-sm font-semibold tabular-nums mt-1">
                  {fmt(data.totalEarnedCents)}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 min-[640px]:p-3 text-center">
                <div className="text-xs text-muted-foreground">{t('page.points.totalSpent')}</div>
                <div className="text-sm font-semibold tabular-nums mt-1">
                  {fmt(data.totalSpentCents)}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3 min-[640px]:p-3 text-center">
                <div className="text-xs text-muted-foreground">{t('page.points.streak')}</div>
                <div className="text-sm font-semibold tabular-nums mt-1">
                  {fmt(data.continuousDays)}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
      <Card>
        <div className="px-4 pt-3 pb-2 text-xs text-muted-foreground font-semibold">
          {t('page.points.earnTitle')}
        </div>
        <CardContent className="p-4 pt-1 flex flex-col gap-1.5 text-sm">
          <div className="flex items-center gap-2">
            <Gift size={18} className="shrink-0 text-current" aria-hidden />{' '}
            {t('page.points.earn1')}
          </div>
          <div className="flex items-center gap-2">
            <BookOpen size={18} className="shrink-0 text-current" aria-hidden />{' '}
            {t('page.points.earn2')}
          </div>
          <div className="flex items-center gap-2">
            <MessageCircle size={18} className="shrink-0 text-current" aria-hidden />{' '}
            {t('page.points.earn3')}
          </div>
          <div className="flex items-center gap-2">
            <PartyPopper size={18} className="shrink-0 text-current" aria-hidden />{' '}
            {t('page.points.earn4')}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
