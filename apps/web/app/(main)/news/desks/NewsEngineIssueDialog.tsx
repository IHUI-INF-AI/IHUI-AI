// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  CalendarRange,
  CheckCircle2,
  Copy,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  NativeSelect,
  Button,
} from '@ihui/ui-react'
import { newsIssueToMarkdown, type NewsEngineIssue, type NewsIssueKind } from '@ihui/shared/news'
import { fetchApi } from '@/lib/api'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { cn } from '@/lib/utils'

const MagicIcon = semanticIconComponent('aiMagic')
const KINDS: NewsIssueKind[] = ['daily', 'weekly', 'monthly']
const KIND_LABEL_KEYS: Record<NewsIssueKind, string> = {
  daily: 'kindDaily',
  weekly: 'kindWeekly',
  monthly: 'kindMonthly',
}

function formatTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(locale, { hour12: false })
}

export function NewsEngineIssueDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('newsDialog.issue')
  const locale = useLocale()
  const [issues, setIssues] = React.useState<NewsEngineIssue[]>([])
  const [active, setActive] = React.useState<NewsEngineIssue | null>(null)
  const [kind, setKind] = React.useState<NewsIssueKind>('daily')
  const [period, setPeriod] = React.useState('')
  const [useModel, setUseModel] = React.useState(false)
  const [model, setModel] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState<'' | 'generate' | 'scheduled'>('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState<'ok' | 'warn'>('ok')

  const loadList = React.useCallback(
    async (prefer?: NewsEngineIssue) => {
      setLoading(true)
      try {
        const res = await fetchApi<{ issues: NewsEngineIssue[] }>(
          '/api/news/engine/issues?limit=16',
        )
        if (!res.success) throw new Error(res.error || t('errLoad'))
        setIssues(res.data.issues)
        const next = prefer ?? res.data.issues[0] ?? null
        setActive(next)
        setTone('ok')
      } catch (err) {
        setTone('warn')
        setMessage(toFriendlyOr(err, t('errLoad')))
      } finally {
        setLoading(false)
      }
    },
    [t],
  )

  React.useEffect(() => {
    if (open) void loadList()
  }, [open, loadList])

  async function handleGenerate() {
    setBusy('generate')
    setMessage('')
    try {
      const res = await fetchApi<{ issue: NewsEngineIssue }>('/api/admin/news/issues/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          period: period.trim() || undefined,
          useModel,
          model: model.trim() || undefined,
        }),
      })
      if (!res.success) throw new Error(res.error || t('errGenerate'))
      setActive(res.data.issue)
      setTone('ok')
      setMessage(
        t('generated', {
          kind: t(KIND_LABEL_KEYS[res.data.issue.kind]),
          period: res.data.issue.period,
          count: res.data.issue.itemCount,
        }),
      )
      await loadList(res.data.issue)
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errGenerate')))
    } finally {
      setBusy('')
    }
  }

  async function handleScheduled() {
    setBusy('scheduled')
    setMessage('')
    try {
      const res = await fetchApi<{
        generated: Array<{ kind: NewsIssueKind; period: string; itemCount: number }>
        skipped: Array<{ kind: NewsIssueKind; period: string; reason: string }>
      }>('/api/admin/news/issues/run-scheduled', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!res.success) throw new Error(res.error || t('errScheduled'))
      setTone('ok')
      setMessage(
        res.data.generated.length > 0
          ? t('scheduledDone', {
              list: res.data.generated.map((g) => `${g.kind}:${g.period}`).join(t('listSeparator')),
            })
          : t('scheduledSkipped', { count: res.data.skipped.length }),
      )
      await loadList()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errScheduled')))
    } finally {
      setBusy('')
    }
  }

  async function handleCopy() {
    if (!active) return
    try {
      await navigator.clipboard.writeText(newsIssueToMarkdown(active))
      setTone('ok')
      setMessage(t('copied'))
    } catch {
      setTone('warn')
      setMessage(t('copyFailed'))
    }
  }

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-5xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary" aria-hidden />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('desc')}</DialogDescription>
        </DialogHeader>

        {message ? (
          <div
            role="status"
            className={cn(
              'flex items-start gap-2 rounded-xl px-3 py-2 text-caption',
              tone === 'ok'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
            )}
          >
            {tone === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            ) : (
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            )}
            <span>{message}</span>
          </div>
        ) : null}

        <section className="flex flex-wrap items-end gap-2 rounded-2xl bg-muted/40 p-4">
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">{t('kindLabel')}</span>
            <NativeSelect
              value={kind}
              onChange={(e) => setKind(e.target.value as NewsIssueKind)}
              className="h-8 rounded-md bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus"
            >
              {KINDS.map((item) => (
                <option key={item} value={item}>
                  {t(KIND_LABEL_KEYS[item])}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">{t('periodLabel')}</span>
            <input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder={
                kind === 'daily' ? '2026-12-21' : kind === 'weekly' ? '2026-W52' : '2026-12'
              }
              className="h-8 w-36 rounded-md bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus"
            />
          </label>
          <label className="inline-flex h-8 items-center gap-1.5 text-caption">
            <input
              type="checkbox"
              checked={useModel}
              onChange={(e) => setUseModel(e.target.checked)}
            />
            {t('useModel')}
          </label>
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">{t('modelLabel')}</span>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={t('modelPlaceholder')}
              disabled={!useModel}
              className="h-8 w-40 rounded-md bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus disabled:opacity-50"
            />
          </label>
          <Button
            size="sm"
            variant="bare"
            type="button"
            onClick={handleGenerate}
            disabled={busy !== ''}
            className="inline-flex items-center gap-1.5 rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground disabled:opacity-60"
          >
            <MagicIcon className="h-3.5 w-3.5" aria-hidden />
            {busy === 'generate' ? t('generating') : t('generate')}
          </Button>
          <Button
            size="sm"
            variant="bare"
            type="button"
            onClick={handleScheduled}
            disabled={busy !== ''}
            className="inline-flex items-center gap-1.5 rounded-md bg-background px-3 text-caption font-medium text-foreground disabled:opacity-60"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', busy === 'scheduled' && 'animate-spin')}
              aria-hidden
            />
            {busy === 'scheduled' ? t('scheduling') : t('scheduled')}
          </Button>
        </section>

        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <section className="space-y-2">
            <h3 className="text-body-sm font-semibold">{t('archiveTitle')}</h3>
            {loading && issues.length === 0 ? (
              <div
                className="h-40 animate-pulse rounded-2xl bg-muted"
                role="status"
                aria-label={t('loadingAria')}
              />
            ) : issues.length === 0 ? (
              <p className="rounded-xl bg-muted/40 p-3 text-caption text-muted-foreground">
                {t('empty')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {issues.map((issue) => {
                  const selected = active?.kind === issue.kind && active?.period === issue.period
                  return (
                    <li key={`${issue.kind}:${issue.period}`}>
                      <Button
                        variant="bare"
                        type="button"
                        onClick={() => setActive(issue)}
                        className={cn(
                          'w-full rounded-md px-3 py-2 text-left text-caption transition-colors',
                          selected ? 'bg-primary/12 text-primary' : 'bg-muted/40 hover:bg-muted',
                        )}
                      >
                        <span className="flex items-center justify-between gap-2 font-medium">
                          <span>{issue.title}</span>
                          <span className="shrink-0 text-muted-foreground">
                            {t('itemCount', { count: issue.itemCount })}
                          </span>
                        </span>
                        <span className="mt-1 block text-size-caption text-muted-foreground">
                          {t('generatedAt', { time: formatTime(issue.generatedAt, locale) })}
                        </span>
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="min-w-0 space-y-3 rounded-2xl bg-muted/30 p-4">
            {active ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-title-sm font-semibold">{active.title}</h3>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {t('meta', { items: active.itemCount })}
                      {active.flashes.length > 0
                        ? t('flashCount', { count: active.flashes.length })
                        : ''}
                      {t('metaTail', { sources: active.sourceCount })}
                      {active.model ? t('modelUsed', { model: active.model }) : t('ruleEngine')}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="bare"
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-background px-3 text-caption font-medium"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden />
                    {t('copyMarkdown')}
                  </Button>
                </div>
                {active.overview ? (
                  <p className="rounded-xl bg-background/70 p-3 text-body-sm leading-relaxed">
                    {active.overview}
                  </p>
                ) : null}
                <div className="space-y-4">
                  {active.sections.map((section) => (
                    <div key={section.key} className="space-y-2">
                      <div>
                        <h4 className="text-body-sm font-semibold">{section.title}</h4>
                        {section.intro ? (
                          <p className="mt-0.5 text-caption text-muted-foreground">
                            {section.intro}
                          </p>
                        ) : null}
                      </div>
                      <ol className="space-y-2">
                        {section.items.map((item, index) => (
                          <li key={item.id} className="rounded-xl bg-background/75 p-3">
                            <div className="flex items-start gap-2">
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/12 text-size-caption font-semibold text-primary">
                                {index + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-start gap-1 text-body-sm font-medium hover:text-primary"
                                >
                                  <span>{item.title}</span>
                                  <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                                </a>
                                <p className="mt-1 text-caption leading-relaxed text-muted-foreground">
                                  {item.summary}
                                </p>
                                <p className="mt-1 text-size-caption text-muted-foreground">
                                  {item.sourceName} · {item.sourceTier} ·{' '}
                                  {t('score', { score: item.score })}
                                  {item.recurring
                                    ? t('recurring', { count: item.appearances ?? 0 })
                                    : ''}
                                </p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                  {active.flashes.length > 0 ? (
                    <div className="space-y-2">
                      <div>
                        <h4 className="text-body-sm font-semibold">{t('flashesTitle')}</h4>
                        <p className="mt-0.5 text-caption text-muted-foreground">
                          {t('flashesDesc')}
                        </p>
                      </div>
                      <ul className="space-y-1.5">
                        {active.flashes.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-start justify-between gap-3 rounded-lg bg-background/60 px-3 py-2 text-caption"
                          >
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="min-w-0 flex-1 font-medium hover:text-primary"
                            >
                              {item.title}
                            </a>
                            <span className="shrink-0 text-size-caption text-muted-foreground">
                              {item.sourceName}
                              {item.reason ? ` · ${item.reason}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-caption text-muted-foreground">
                {t('emptyDetail')}
              </p>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
