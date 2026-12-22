// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, CheckCircle2, Brain, Calendar, Flame, Gauge } from 'lucide-react'
import { Card, CardContent, Button } from '@ihui/ui-react'
import { FeaturePageShell } from '@/components/layout'
import { ErrorState } from '@/components/common/ErrorState'
import {
  getDueReviews,
  getReviewStats,
  submitReview,
  type ReviewQuestion,
  type ReviewStats,
  type ReviewResult,
} from '@/api/edu-api'
import { createDateFormatter } from '@/lib/date-format'

type QualityLabelKey =
  'qualityForgotten' | 'qualityFailed' | 'qualityUncertain' | 'qualityGood' | 'qualityPerfect'

const QUALITY_OPTIONS: { value: number; labelKey: QualityLabelKey; tone: string }[] = [
  {
    value: 0,
    labelKey: 'qualityForgotten',
    tone: 'bg-destructive/10 text-destructive hover:bg-destructive/20',
  },
  {
    value: 2,
    labelKey: 'qualityFailed',
    tone: 'bg-orange-500/10 text-orange-600 hover:bg-orange-500/20',
  },
  {
    value: 3,
    labelKey: 'qualityUncertain',
    tone: 'bg-amber-500/10 text-amber-600 hover:bg-amber-500/20',
  },
  {
    value: 4,
    labelKey: 'qualityGood',
    tone: 'bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20',
  },
  {
    value: 5,
    labelKey: 'qualityPerfect',
    tone: 'bg-primary/10 text-primary hover:bg-primary/20',
  },
]

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: React.ReactNode
  hint?: string
}) {
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
          <Icon className="h-5 w-5 text-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-label text-muted-foreground">{label}</div>
          <div className="mt-0.5 text-heading font-semibold leading-none">{value}</div>
          {hint && <div className="mt-1 text-label text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  )
}

export default function ReviewPage() {
  const t = useTranslations('learn.dailyReview')
  const tc = useTranslations('common')
  const [reviews, setReviews] = React.useState<ReviewQuestion[]>([])
  const [stats, setStats] = React.useState<ReviewStats | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [index, setIndex] = React.useState(0)
  const [revealed, setRevealed] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [result, setResult] = React.useState<ReviewResult | null>(null)
  const [reviewedCount, setReviewedCount] = React.useState(0)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([getDueReviews(1, 20), getReviewStats()])
      .then(([due, st]) => {
        if (cancelled) return
        setReviews(due?.list ?? [])
        setStats(st ?? null)
      })
      .catch((e: Error) => !cancelled && setError(toUserFriendlyMessage(e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const current = reviews[index]

  async function handleQuality(quality: number) {
    if (!current) return
    setSubmitting(true)
    try {
      const r = await submitReview(current.id, quality)
      setResult(r)
      setRevealed(true)
      setReviewedCount((c) => c + 1)
    } catch (e) {
      setError(toUserFriendlyMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  function handleNext() {
    setRevealed(false)
    setResult(null)
    setIndex((i) => i + 1)
  }

  if (loading) {
    return (
      <div className="px-4 flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-4">
        <ErrorState
          message={error || tc('loadFailed')}
          onRetry={() => setReloadKey((k) => k + 1)}
          retryLabel={tc('retry')}
        />
      </div>
    )
  }

  const finished = !current

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={Brain} domain="edu">
      <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
        <StatCard icon={Brain} label={t('statDue')} value={stats?.totalDue ?? 0} />
        <StatCard icon={CheckCircle2} label={t('statReviewedToday')} value={reviewedCount} />
        <StatCard icon={Flame} label={t('statStreak')} value={stats?.streak ?? 0} />
        <StatCard
          icon={Gauge}
          label={t('statAvgDifficulty')}
          value={stats?.avgEaseFactor?.toFixed(2) ?? '—'}
        />
      </div>

      {finished ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/10">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <h2 className="section-title">{t('finishedTitle')}</h2>
            <p className="text-body text-muted-foreground">
              {t('finishedHint', { count: reviewedCount })}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-4 p-3">
            <div className="flex items-center justify-between text-label text-muted-foreground">
              <span>{t('questionProgress', { current: index + 1, total: reviews.length })}</span>
              {current.subject && (
                <span className="rounded-md bg-muted px-2 py-0.5 text-label">
                  {current.subject}
                </span>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-label text-muted-foreground">{t('questionLabel')}</div>
              <div className="rounded-lg bg-muted/50 p-3 text-body leading-relaxed">
                {current.question}
              </div>
            </div>

            {!revealed ? (
              <>
                <div className="space-y-2">
                  <div className="text-label text-muted-foreground">{t('selfAssess')}</div>
                  <div className="flex flex-wrap gap-2">
                    {QUALITY_OPTIONS.map((opt) => (
                      <Button
                        key={opt.value}
                        variant="ghost"
                        size="sm"
                        disabled={submitting}
                        onClick={() => handleQuality(opt.value)}
                        className={`rounded-md border border-transparent px-3 text-label font-medium ${opt.tone}`}
                      >
                        {t(opt.labelKey)}
                      </Button>
                    ))}
                  </div>
                </div>
                {submitting && (
                  <div className="flex items-center text-label text-muted-foreground">
                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                    {t('submitting')}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="text-label text-muted-foreground">{t('answerLabel')}</div>
                  <div className="rounded-lg bg-emerald-500/5 p-3 text-body leading-relaxed">
                    {current.answer}
                  </div>
                </div>
                {current.explanation && (
                  <div className="space-y-2">
                    <div className="text-label text-muted-foreground">{t('explanationLabel')}</div>
                    <div className="rounded-lg bg-muted/50 p-3 text-body leading-relaxed">
                      {current.explanation}
                    </div>
                  </div>
                )}
                {result && (
                  <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-2 text-center text-label">
                    <div className="rounded-md bg-muted/50 p-2">
                      <div className="text-muted-foreground">{t('nextReview')}</div>
                      <div className="mt-1 font-medium">
                        {createDateFormatter('zh-CN', 'monthDay').format(
                          new Date(result.nextReview),
                        )}
                      </div>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2">
                      <div className="text-muted-foreground">{t('intervalDays')}</div>
                      <div className="mt-1 font-medium">{result.interval}</div>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2">
                      <div className="text-muted-foreground">{t('easeFactor')}</div>
                      <div className="mt-1 font-medium">{result.easeFactor.toFixed(2)}</div>
                    </div>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button size="sm" onClick={handleNext}>
                    {t('nextQuestion')}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-2 text-label text-muted-foreground">
        <Calendar className="h-3.5 w-3.5" />
        {t('progressLine', {
          done: Math.min(index + (revealed ? 1 : 0), reviews.length),
          total: reviews.length,
        })}
      </div>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
