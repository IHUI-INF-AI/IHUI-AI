// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Star, Download, User, Bell, BellOff, Eye, EyeOff, Loader2 } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { Badge } from '@/components/data'
import { Button, TapTarget } from '@ihui/ui-react'
import type { SkillMarketEntry } from '@ihui/shared/skills/market'
import {
  fetchSkillOwnership,
  setSkillListing,
  type SkillOwnership,
} from '@ihui/api-client/endpoints/skills-market'
import {
  rateSkill,
  fetchSkillRatings,
  fetchSkillSubscription,
  subscribeSkill,
  unsubscribeSkill,
} from '@/lib/skills-market-api'

/**
 * 技能市场详情弹层（2026-12-09 从 PageClient 抽出）。
 *
 * 抽出的原因：列表已改由共享屏 `SkillMarketListScreen` 渲染，但详情是纯 Web 弹层
 * （评分表单 / 订阅 / owner 上下架），共享屏没有也不能有对应物，留在页面里由宿主自持。
 * 行为与抽出前逐行一致，只把 `qc.invalidateQueries` 的目标固化为 `['skills-market']` 前缀。
 */

const SkillIcon = semanticIconComponent('skill')

/** 评分星渲染:满星按 score 取整,支持半读(仅展示,不做输入) */
function RatingStars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={
            i <= Math.round(score)
              ? 'h-3 w-3 fill-amber-400 text-amber-400'
              : 'h-3 w-3 text-muted-foreground/30'
          }
        />
      ))}
    </span>
  )
}

/** 详情弹层:完整元数据 + 评分列表 + 评分表单 + 订阅开关 */
export function SkillDetailDialog({
  entry,
  onClose,
}: {
  entry: SkillMarketEntry
  onClose: () => void
}) {
  const t = useTranslations('skillMarket')
  const qc = useQueryClient()
  const [score, setScore] = React.useState(5)
  const [comment, setComment] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)

  const {
    data: ratings,
    refetch: refetchRatings,
    isLoading: ratingsLoading,
  } = useQuery({
    queryKey: ['skills-market', 'ratings', entry.name],
    queryFn: () => fetchSkillRatings(entry.name),
  })

  // 订阅状态(打开弹层时拉取;接口不可用时按未订阅处理,不阻塞弹层)
  const { data: subscription } = useQuery({
    queryKey: ['skills-market', 'subscription', entry.name],
    queryFn: () => fetchSkillSubscription(entry.name),
    staleTime: 0,
  })
  const subscribed = subscription?.subscribed ?? false

  /**
   * owner 判定(P2-14):只有上架者本人看见"上下架"按钮。
   * 隐藏按钮只是体验 —— 真正的授权在 POST /skills/:name/listing 里按 userId 再校一次,
   * 不得反过来把服务端校验当成可省略的一环。
   */
  const { data: ownership } = useQuery({
    queryKey: ['skills-market', 'ownership', entry.name],
    queryFn: async (): Promise<SkillOwnership | null> => {
      const r = await fetchSkillOwnership(entry.name)
      return r.success ? (r.data ?? null) : null
    },
    staleTime: 0,
    retry: false,
  })
  const [listingToggling, setListingToggling] = React.useState(false)

  const handleToggleListing = async () => {
    if (!ownership || listingToggling) return
    const next = !ownership.enabled
    setListingToggling(true)
    try {
      const r = await setSkillListing(entry.name, next)
      if (!r.success) throw new Error(r.error ?? 'failed')
      toast.success(
        next ? t('relistSuccess', { name: entry.name }) : t('unlistSuccess', { name: entry.name }),
      )
      void qc.invalidateQueries({ queryKey: ['skills-market'] })
    } catch {
      toast.error(t('actionFailed'))
    } finally {
      setListingToggling(false)
    }
  }

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['skills-market', 'list'] })
    void refetchRatings()
  }

  const handleSubmitRating = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      await rateSkill(entry.name, { score, comment: comment.trim() || undefined })
      toast.success(t('ratingSuccess'))
      setComment('')
      refresh()
    } catch {
      toast.error(t('actionFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubscribe = async () => {
    try {
      const next = subscribed
        ? await unsubscribeSkill(entry.name)
        : await subscribeSkill(entry.name)
      toast.success(
        next.subscribed
          ? t('subscribed', { name: entry.name })
          : t('unsubscribed', { name: entry.name }),
      )
    } catch {
      toast.error(t('actionFailed'))
    }
  }

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={entry.name}
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border bg-card p-5 shadow-elevation-lg">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <SkillIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-foreground">{entry.name}</h2>
              <Badge variant="primary">v{entry.version}</Badge>
              <Badge variant="default">{entry.license}</Badge>
              <span className="text-label font-semibold text-amber-600 dark:text-amber-400">
                {(entry.priceCents ?? 0) > 0
                  ? `¥${((entry.priceCents ?? 0) / 100).toFixed(2)}`
                  : t('free')}
              </span>
              {ownership && !ownership.enabled && <Badge variant="default">{t('unlisted')}</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <RatingStars score={entry.rating} />
                {entry.rating.toFixed(1)} · {t('ratingCount', { count: entry.ratingCount })}
              </span>
              <span className="inline-flex items-center gap-1">
                <Download className="h-3 w-3" />
                {t('installs', { count: entry.installCount })}
              </span>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                {entry.author}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-3 text-body leading-relaxed text-foreground/90">{entry.description}</p>
        {entry.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {entry.tags.map((tg) => (
              <Badge key={tg} variant="default">
                {tg}
              </Badge>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2">
          <Button onClick={() => void handleSubscribe()}>
            {subscribed ? (
              <>
                <BellOff className="mr-1.5 h-3.5 w-3.5" />
                {t('unsubscribe')}
              </>
            ) : (
              <>
                <Bell className="mr-1.5 h-3.5 w-3.5" />
                {t('subscribe')}
              </>
            )}
          </Button>
          <Button variant="outline" onClick={onClose}>
            {t('close')}
          </Button>
          {ownership?.isOwner && (
            <Button
              variant="outline"
              onClick={() => void handleToggleListing()}
              disabled={listingToggling}
            >
              {listingToggling ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : ownership.enabled ? (
                <EyeOff className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Eye className="mr-1.5 h-3.5 w-3.5" />
              )}
              {ownership.enabled ? t('unlist') : t('relist')}
            </Button>
          )}
        </div>

        {/* 评分区 */}
        <div className="mt-5 space-y-2 pt-4">
          <h3 className="text-body font-semibold text-foreground">{t('ratingsTitle')}</h3>
          {ratingsLoading && (
            <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t('loading')}
            </div>
          )}
          {!ratingsLoading && (ratings ?? []).length === 0 && (
            <p className="text-label text-muted-foreground">{t('noRatings')}</p>
          )}
          {(ratings ?? []).map((r) => (
            <div key={r.id} className="rounded-md border bg-muted/30 p-2.5">
              <div className="flex items-center gap-2 text-label">
                <span className="font-medium text-foreground">{r.userName}</span>
                <RatingStars score={r.score} />
                <span className="ml-auto text-muted-foreground">{r.createdAt.slice(0, 10)}</span>
              </div>
              {r.comment && (
                <p className="mt-1 text-label leading-relaxed text-muted-foreground">{r.comment}</p>
              )}
            </div>
          ))}

          {/* 评分表单 */}
          <div className="mt-3 space-y-2 rounded-md border p-3">
            <p className="text-label font-medium text-foreground">{t('rateTitle')}</p>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label={t('yourScore')}>
              {[1, 2, 3, 4, 5].map((i) => (
                <TapTarget
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={score === i}
                  onClick={() => setScore(i)}
                  className="rounded-md p-0.5 transition-colors hover:bg-accent"
                >
                  <Star
                    className={
                      i <= score
                        ? 'h-4 w-4 fill-amber-400 text-amber-400'
                        : 'h-4 w-4 text-muted-foreground/40'
                    }
                  />
                </TapTarget>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('commentPlaceholder')}
              rows={2}
              className="w-full rounded-md border bg-card px-3 py-2 text-body text-foreground placeholder:text-muted-foreground"
            />
            <Button size="sm" onClick={() => void handleSubmitRating()} disabled={submitting}>
              {submitting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {t('submitRating')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
