// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { GitMerge, Lock, Trash2, WandSparkles } from 'lucide-react'
import {
  Input,
  Loading,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Button,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

interface ClusterCandidateView {
  pairKey: string
  articleAId: string
  articleATitle: string
  articleASource: string
  articleAPublishedAt: string | null
  articleBId: string
  articleBTitle: string
  articleBSource: string
  articleBPublishedAt: string | null
  heuristicRelation: 'same_event' | 'follow_up' | 'unrelated'
  similarity: number
  sharedEntities: number
  timeGapHours: number
  confidence: number
  reason: string
  cachedRelation: 'same_event' | 'follow_up' | 'unrelated' | null
  cachedReason: string
  reviewed: boolean
}

interface ClusterOverrideView {
  articleId: string
  articleTitle: string
  sourceName: string
  action: 'force_join' | 'force_isolate'
  anchorArticleId: string | null
  anchorTitle: string | null
  note: string
  updatedAt: string
}

interface TriageSummary {
  status: string
  candidates: number
  processed: number
  persisted: number
  reviewed: number
  modelCalls: number
  budgetLimit: number
  budgetExceeded: boolean
  errors: string[]
}

const RELATION_LABEL_KEYS: Record<string, string> = {
  same_event: 'relationSame',
  follow_up: 'relationFollow',
  unrelated: 'relationUnrelated',
}

function formatTime(iso: string | null, locale: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(locale, { hour12: false })
}

export function NewsEngineClusterDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
}) {
  const t = useTranslations('newsDialog.cluster')
  const locale = useLocale()
  const [candidates, setCandidates] = React.useState<ClusterCandidateView[]>([])
  const [overrides, setOverrides] = React.useState<ClusterOverrideView[]>([])
  const [classifyModel, setClassifyModel] = React.useState('')
  const [reviewModel, setReviewModel] = React.useState('')
  const [budget, setBudget] = React.useState(20)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState<'ok' | 'warn'>('ok')
  const [triage, setTriage] = React.useState<TriageSummary | null>(null)

  const loadAll = React.useCallback(async () => {
    setLoading(true)
    setMessage('')
    try {
      const [candRes, overrideRes] = await Promise.all([
        fetchApi<{ candidates: ClusterCandidateView[] }>(
          '/api/admin/news/clusters/candidates?limit=30',
        ),
        fetchApi<{ overrides: ClusterOverrideView[] }>(
          '/api/admin/news/clusters/overrides?limit=30',
        ),
      ])
      if (!candRes.success) throw new Error(candRes.error || t('errCandidates'))
      setCandidates(candRes.data.candidates)
      setOverrides(overrideRes.success ? overrideRes.data.overrides : [])
      setTone('ok')
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errLoad')))
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    if (open) void loadAll()
  }, [open, loadAll])

  async function handleTriage() {
    setBusy('triage')
    setMessage('')
    try {
      const res = await fetchApi<TriageSummary>('/api/admin/news/clusters/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classifyModel, reviewModel, budgetLimit: budget, limit: 30 }),
      })
      if (!res.success) throw new Error(res.error || t('errTriage'))
      setTriage(res.data)
      setTone(res.data.status === 'completed' ? 'ok' : 'warn')
      setMessage(
        res.data.status === 'completed'
          ? t('triageDone', {
              processed: res.data.processed,
              reviewed: res.data.reviewed,
              persisted: res.data.persisted,
            })
          : (res.data.errors[0] ?? t('notRun')),
      )
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errTriage')))
    } finally {
      setBusy('')
    }
  }

  async function saveOverride(
    articleId: string,
    action: 'force_join' | 'force_isolate',
    anchorArticleId?: string,
  ) {
    setBusy(articleId)
    try {
      const res = await fetchApi('/api/admin/news/clusters/overrides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId,
          action,
          anchorArticleId,
          note: 'Web 事件聚簇治理面板人工锁定',
        }),
      })
      if (!res.success) throw new Error(res.error || t('errSave'))
      setTone('ok')
      setMessage(action === 'force_join' ? t('joined') : t('isolated'))
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errSave')))
    } finally {
      setBusy('')
    }
  }

  async function removeOverride(articleId: string) {
    setBusy(articleId)
    try {
      const res = await fetchApi(`/api/admin/news/clusters/overrides/${articleId}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error || t('errUnlock'))
      setTone('ok')
      setMessage(t('unlocked'))
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errUnlock')))
    } finally {
      setBusy('')
    }
  }

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-4xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-primary" aria-hidden />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('desc')}</DialogDescription>
        </DialogHeader>

        {message ? (
          <div
            role="status"
            className={
              tone === 'ok'
                ? 'rounded-xl bg-emerald-500/10 px-3 py-2 text-caption text-emerald-700 dark:text-emerald-300'
                : 'rounded-xl bg-amber-500/12 px-3 py-2 text-caption text-amber-700 dark:text-amber-300'
            }
          >
            {message}
          </div>
        ) : null}

        <section className="space-y-2 rounded-2xl bg-muted/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-body-sm font-semibold">{t('triageTitle')}</h3>
              <p className="text-caption text-muted-foreground">{t('triageDesc')}</p>
            </div>
            <Button
              size="sm"
              variant="bare"
              type="button"
              disabled={busy === 'triage' || !classifyModel.trim()}
              onClick={() => void handleTriage()}
              className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 text-caption font-medium text-background disabled:opacity-50"
            >
              {busy === 'triage' ? (
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              ) : (
                <WandSparkles className="h-3.5 w-3.5" aria-hidden />
              )}
              {t('runTriage')}
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="space-y-1 text-caption text-muted-foreground">
              {t('classifyModel')}
              <Input
                value={classifyModel}
                onChange={(e) => setClassifyModel(e.target.value)}
                placeholder={t('classifyPlaceholder')}
                className="h-8 w-full rounded-md border-0 bg-background px-2 text-body-sm text-foreground shadow-none outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-selected"
              />
            </label>
            <label className="space-y-1 text-caption text-muted-foreground">
              {t('reviewModel')}
              <Input
                value={reviewModel}
                onChange={(e) => setReviewModel(e.target.value)}
                placeholder={t('reviewPlaceholder')}
                className="h-8 w-full rounded-md border-0 bg-background px-2 text-body-sm text-foreground shadow-none outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-selected"
              />
            </label>
            <label className="space-y-1 text-caption text-muted-foreground">
              {t('budget')}
              <Input
                type="number"
                min={1}
                max={120}
                value={budget}
                onChange={(e) => setBudget(Math.max(1, Number(e.target.value) || 1))}
                className="h-8 w-full rounded-md border-0 bg-background px-2 text-body-sm tabular-nums text-foreground shadow-none outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-selected"
              />
            </label>
          </div>
          {triage ? (
            <p className="text-caption text-muted-foreground">
              {t('triageStats', {
                candidates: triage.candidates,
                processed: triage.processed,
                calls: triage.modelCalls,
                limit: triage.budgetLimit,
              })}
              {triage.budgetExceeded ? ` · ${t('budgetExceeded')}` : ''}
            </p>
          ) : null}
        </section>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-body-sm font-semibold">{t('candidatesTitle')}</h3>
            <Button
              variant="bare"
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="rounded-md bg-muted px-2 py-1 text-caption font-medium text-foreground hover:bg-accent disabled:opacity-60"
            >
              {loading ? t('refreshing') : t('refresh')}
            </Button>
          </div>
          {candidates.length === 0 && !loading ? (
            <p className="rounded-xl bg-muted/30 p-4 text-caption text-muted-foreground">
              {t('emptyCandidates')}
            </p>
          ) : null}
          <ul className="space-y-2">
            {candidates.map((c) => (
              <li key={c.pairKey} className="rounded-xl bg-muted/30 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-badge">
                  <span className="rounded-md bg-foreground px-1.5 py-0.5 font-medium text-background">
                    {t('ruleLabel', {
                      relation: RELATION_LABEL_KEYS[c.heuristicRelation]
                        ? t(RELATION_LABEL_KEYS[c.heuristicRelation]!)
                        : c.heuristicRelation,
                    })}
                  </span>
                  {c.cachedRelation ? (
                    <span className="rounded-md bg-primary/12 px-1.5 py-0.5 font-medium text-primary">
                      {t('modelLabel', {
                        relation: RELATION_LABEL_KEYS[c.cachedRelation]
                          ? t(RELATION_LABEL_KEYS[c.cachedRelation]!)
                          : c.cachedRelation,
                      })}
                      {c.reviewed ? t('reviewedSuffix') : ''}
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">
                    {t('similarity', { value: Math.round(c.similarity * 100) })}
                  </span>
                  <span className="text-muted-foreground">
                    {t('sharedEntities', { count: c.sharedEntities })}
                  </span>
                  <span className="text-muted-foreground">
                    {t('gapHours', { hours: c.timeGapHours })}
                  </span>
                </div>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  <div className="rounded-lg bg-background p-2">
                    <p className="text-badge text-muted-foreground">
                      {c.articleASource} · {formatTime(c.articleAPublishedAt, locale)}
                    </p>
                    <p className="line-clamp-2 text-caption font-medium text-foreground">
                      {c.articleATitle}
                    </p>
                  </div>
                  <div className="rounded-lg bg-background p-2">
                    <p className="text-badge text-muted-foreground">
                      {c.articleBSource} · {formatTime(c.articleBPublishedAt, locale)}
                    </p>
                    <p className="line-clamp-2 text-caption font-medium text-foreground">
                      {c.articleBTitle}
                    </p>
                  </div>
                </div>
                {c.cachedReason || c.reason ? (
                  <p className="mt-1.5 text-caption text-muted-foreground">
                    {c.cachedReason
                      ? t('modelReason', { reason: c.cachedReason })
                      : t('ruleReason', { reason: c.reason })}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button
                    variant="bare"
                    type="button"
                    disabled={busy === c.articleBId || busy === c.articleAId}
                    onClick={() => void saveOverride(c.articleBId, 'force_join', c.articleAId)}
                    className="rounded-md bg-emerald-500/12 px-2 py-1 text-caption font-medium text-emerald-700 hover:bg-emerald-500/18 disabled:opacity-50 dark:text-emerald-300"
                  >
                    {t('joinBtoA')}
                  </Button>
                  <Button
                    variant="bare"
                    type="button"
                    disabled={busy === c.articleBId || busy === c.articleAId}
                    onClick={() => void saveOverride(c.articleAId, 'force_join', c.articleBId)}
                    className="rounded-md bg-emerald-500/12 px-2 py-1 text-caption font-medium text-emerald-700 hover:bg-emerald-500/18 disabled:opacity-50 dark:text-emerald-300"
                  >
                    {t('joinAtoB')}
                  </Button>
                  <Button
                    variant="bare"
                    type="button"
                    disabled={busy === c.articleBId}
                    onClick={() => void saveOverride(c.articleBId, 'force_isolate')}
                    className="rounded-md bg-amber-500/12 px-2 py-1 text-caption font-medium text-amber-700 hover:bg-amber-500/18 disabled:opacity-50 dark:text-amber-300"
                  >
                    {t('isolateB')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-body-sm font-semibold">{t('overridesTitle')}</h3>
          {overrides.length === 0 ? (
            <p className="rounded-xl bg-muted/30 p-4 text-caption text-muted-foreground">
              {t('emptyOverrides')}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {overrides.map((o) => (
                <li
                  key={o.articleId}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/30 px-3 py-2 text-caption"
                >
                  <Lock
                    className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300"
                    aria-hidden
                  />
                  <span className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                    {o.action === 'force_join' ? t('forceJoin') : t('forceIsolate')}
                  </span>
                  <span className="min-w-0 flex-1 font-medium text-foreground">
                    {o.articleTitle}
                  </span>
                  {o.anchorTitle ? (
                    <span className="min-w-0 flex-[1.4] text-muted-foreground">
                      {t('anchor', { title: o.anchorTitle })}
                    </span>
                  ) : null}
                  <Button
                    variant="bare"
                    type="button"
                    disabled={busy === o.articleId}
                    onClick={() => void removeOverride(o.articleId)}
                    className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-caption text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden />
                    {t('unlock')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  )
}
