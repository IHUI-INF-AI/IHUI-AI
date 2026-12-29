// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  CheckCircle2,
  Database,
  FlaskConical,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import {
  Input,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  NativeSelect,
  Button,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useConfirm } from '@/hooks/use-confirm'
import { cn } from '@/lib/utils'

interface SourceView {
  id: string
  name: string
  url: string
  sourceType: string
  status: string
  enabled: boolean
  adaptiveIntervalMinutes: number
  lastFetchAt: string | null
  lastFetchStatus: string | null
  lastFetchCount: number
  lastError: string | null
  articles7d: number
  articlesTotal: number
  staleHours: number | null
  config: { since?: string; maxItemsPerFetch?: number; adaptive?: boolean }
}

interface DiagnosticsView {
  total: number
  enabled: number
  failing: number
  stale: number
  lowYield: number
  alerts: Array<{
    level: string
    code: string
    sourceId?: string
    sourceName?: string
    message: string
  }>
  runs: Array<{
    id: string
    trigger: string
    sources: number
    inserted: number
    failed: number
    durationMs: number
    budgetLimit: number
    budgetExhausted: boolean
    createdAt: string
  }>
}

interface ProbeView {
  sourceName: string
  fetched: number
  durationMs: number
  items: Array<{ title: string; url: string; summary: string; publishedAt: string | null }>
}

function formatTime(iso: string | null, locale: string, neverLabel: string): string {
  if (!iso) return neverLabel
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(locale, { hour12: false })
}

export function NewsSourceOpsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('newsDialog.sourceOps')
  const locale = useLocale()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [sources, setSources] = React.useState<SourceView[]>([])
  const [diag, setDiag] = React.useState<DiagnosticsView | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState<'ok' | 'warn'>('ok')
  const [probe, setProbe] = React.useState<ProbeView | null>(null)
  const [backfillId, setBackfillId] = React.useState('')
  const [since, setSince] = React.useState(() =>
    new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10),
  )
  const [maxItems, setMaxItems] = React.useState(30)
  const [newName, setNewName] = React.useState('')
  const [newUrl, setNewUrl] = React.useState('')
  const [adding, setAdding] = React.useState(false)

  const loadAll = React.useCallback(async () => {
    setLoading(true)
    try {
      const [srcRes, diagRes] = await Promise.all([
        fetchApi<{ sources: SourceView[] }>('/api/admin/news/sources'),
        fetchApi<DiagnosticsView>('/api/admin/news/sources/diagnostics'),
      ])
      if (!srcRes.success) throw new Error(srcRes.error || t('errSources'))
      setSources(srcRes.data.sources)
      if (diagRes.success) setDiag(diagRes.data)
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

  async function runAction(key: string, _text: string, action: () => Promise<string>) {
    setBusy(key)
    setMessage('')
    try {
      const okMessage = await action()
      setTone('ok')
      setMessage(okMessage)
      await loadAll()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errAction')))
    } finally {
      setBusy('')
    }
  }

  async function handleProbe(source: SourceView) {
    await runAction(`probe:${source.id}`, '', async () => {
      const res = await fetchApi<ProbeView>(`/api/admin/news/sources/${source.id}/probe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!res.success) throw new Error(res.error || t('errProbe'))
      setProbe(res.data)
      return t('probeDone', {
        name: source.name,
        fetched: res.data.fetched,
        duration: res.data.durationMs,
      })
    })
  }

  async function handleToggle(source: SourceView) {
    await runAction(`toggle:${source.id}`, '', async () => {
      const res = await fetchApi<{ source: SourceView }>(`/api/admin/news/sources/${source.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !source.enabled }),
      })
      if (!res.success) throw new Error(res.error || t('errUpdate'))
      return t(source.enabled ? 'disabled' : 'enabled', { name: source.name })
    })
  }

  async function handleBackfill() {
    if (!backfillId) return
    const source = sources.find((item) => item.id === backfillId)
    await runAction('backfill', '', async () => {
      const res = await fetchApi<{ inserted: number; fetched: number; since: string }>(
        `/api/admin/news/sources/${backfillId}/backfill`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ since, maxItemsPerFetch: maxItems }),
        },
      )
      if (!res.success) throw new Error(res.error || t('errBackfill'))
      return t('backfillDone', {
        name: source?.name ?? t('sourceFallback'),
        since: res.data.since.slice(0, 10),
        fetched: res.data.fetched,
        inserted: res.data.inserted,
      })
    })
  }

  async function handleDelete(source: SourceView) {
    const ok = await confirm({
      title: t('confirmDelete', { name: source.name }),
      variant: 'destructive',
    })
    if (!ok) return
    await runAction(`delete:${source.id}`, '', async () => {
      const res = await fetchApi<{ deleted: boolean; disabled?: boolean; reason?: string }>(
        `/api/admin/news/sources/${source.id}`,
        { method: 'DELETE' },
      )
      if (!res.success) throw new Error(res.error || t('errDelete'))
      return res.data.deleted
        ? t('deleted', { name: source.name })
        : (res.data.reason ?? t('disabled', { name: source.name }))
    })
  }

  async function handleAdd() {
    if (!newName.trim() || !newUrl.trim()) return
    await runAction('add', '', async () => {
      const res = await fetchApi<{ source: SourceView }>('/api/admin/news/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          url: newUrl.trim(),
          sourceType: 'rss',
          tier: 'T2',
        }),
      })
      if (!res.success) throw new Error(res.error || t('errAdd'))
      setNewName('')
      setNewUrl('')
      return t('added', { name: res.data.source.name })
    })
  }

  async function handleIngest() {
    await runAction('ingest', '', async () => {
      const res = await fetchApi<{
        sources: number
        inserted: number
        failed: number
        budgetExhausted: boolean
      }>('/api/admin/news/ingest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      })
      if (!res.success) throw new Error(res.error || t('errIngest'))
      return `${t('ingestDone', { sources: res.data.sources, inserted: res.data.inserted, failed: res.data.failed })}${res.data.budgetExhausted ? t('budgetSuffix') : ''}`
    })
  }

  if (!open) return null

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] max-w-5xl grid-cols-1 overflow-x-hidden overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" aria-hidden />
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

          {diag ? (
            <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-3 text-caption">
                  <span>{t('statTotal', { count: diag.total })}</span>
                  <span>{t('statEnabled', { count: diag.enabled })}</span>
                  <span className={diag.failing > 0 ? 'text-red-600 dark:text-red-400' : ''}>
                    {t('statFailing', { count: diag.failing })}
                  </span>
                  <span className={diag.stale > 0 ? 'text-amber-700 dark:text-amber-300' : ''}>
                    {t('statStale', { count: diag.stale })}
                  </span>
                  <span>{t('statLowYield', { count: diag.lowYield })}</span>
                </div>
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  onClick={handleIngest}
                  disabled={busy !== ''}
                  className="inline-flex items-center gap-1.5 rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground disabled:opacity-60"
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', busy === 'ingest' && 'animate-spin')}
                    aria-hidden
                  />
                  {busy === 'ingest' ? t('ingesting') : t('ingestNow')}
                </Button>
              </div>
              {diag.alerts.length > 0 ? (
                <ul className="max-h-28 space-y-1 overflow-y-auto text-caption">
                  {diag.alerts.slice(0, 8).map((alert, index) => (
                    <li
                      key={`${alert.code}:${alert.sourceId ?? index}`}
                      className={cn(
                        'rounded-lg px-2 py-1',
                        alert.level === 'error'
                          ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                          : alert.level === 'warn'
                            ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                            : 'bg-background/70 text-muted-foreground',
                      )}
                    >
                      {alert.message}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-caption text-emerald-700 dark:text-emerald-300">
                  {t('noAlerts')}
                </p>
              )}
              <p className="text-size-caption text-muted-foreground">
                {diag.runs[0]
                  ? t('recentRun', {
                      summary: t('runSummary', {
                        time: formatTime(diag.runs[0].createdAt, locale, t('never')),
                        trigger: diag.runs[0].trigger,
                        inserted: diag.runs[0].inserted,
                        failed: diag.runs[0].failed,
                        limit: diag.runs[0].budgetLimit,
                      }),
                    })
                  : t('noRuns')}
              </p>
            </section>
          ) : null}

          <section className="flex flex-wrap items-end gap-2 rounded-2xl bg-muted/40 p-4">
            <label className="space-y-1 text-caption">
              <span className="text-muted-foreground">{t('backfillSource')}</span>
              <NativeSelect
                value={backfillId}
                onChange={(e) => setBackfillId(e.target.value)}
                className="h-8 w-44 rounded-md bg-background px-2 outline-none focus:ring-2 focus:ring-line-focus"
              >
                <option value="">{t('selectSource')}</option>
                {sources
                  .filter(
                    (s) =>
                      s.sourceType === 'rss' ||
                      s.sourceType === 'web_list' ||
                      s.sourceType === 'json_list',
                  )
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </NativeSelect>
            </label>
            <label className="space-y-1 text-caption">
              <span className="text-muted-foreground">{t('since')}</span>
              <Input
                type="date"
                value={since}
                onChange={(e) => setSince(e.target.value)}
                className="h-8 rounded-md border-0 bg-background px-2 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
              />
            </label>
            <label className="space-y-1 text-caption">
              <span className="text-muted-foreground">{t('maxItems')}</span>
              <Input
                type="number"
                min={1}
                max={200}
                value={maxItems}
                onChange={(e) =>
                  setMaxItems(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                }
                className="h-8 w-20 rounded-md border-0 bg-background px-2 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
              />
            </label>
            <Button
              size="sm"
              variant="bare"
              type="button"
              onClick={handleBackfill}
              disabled={!backfillId || busy !== ''}
              className="inline-flex items-center gap-1.5 rounded-md bg-background px-3 text-caption font-medium disabled:opacity-50"
            >
              <FlaskConical className="h-3.5 w-3.5" aria-hidden />
              {busy === 'backfill' ? t('backfilling') : t('backfillStart')}
            </Button>
            <Button
              size="sm"
              variant="bare"
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md bg-background px-3 text-caption font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              {t('addSource')}
            </Button>
          </section>

          {adding ? (
            <section className="flex flex-wrap items-end gap-2 rounded-2xl bg-muted/40 p-4">
              <label className="space-y-1 text-caption">
                <span className="text-muted-foreground">{t('name')}</span>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t('namePlaceholder')}
                  className="h-8 w-48 rounded-md border-0 bg-background px-2 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
                />
              </label>
              <label className="space-y-1 text-caption">
                <span className="text-muted-foreground">{t('rssUrl')}</span>
                <Input
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://…/rss.xml"
                  className="h-8 w-80 rounded-md border-0 bg-background px-2 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
                />
              </label>
              <Button
                size="sm"
                variant="bare"
                type="button"
                onClick={handleAdd}
                disabled={!newName.trim() || !newUrl.trim() || busy !== ''}
                className="inline-flex items-center gap-1.5 rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground disabled:opacity-50"
              >
                {busy === 'add' ? t('saving') : t('saveSource')}
              </Button>
            </section>
          ) : null}

          {probe ? (
            <section className="space-y-2 rounded-2xl bg-sky-500/8 p-4">
              <div className="flex items-center justify-between text-caption font-medium">
                <span>{t('probeTitle', { name: probe.sourceName, count: probe.fetched })}</span>
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => setProbe(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {t('closePreview')}
                </Button>
              </div>
              <ol className="space-y-1 text-caption">
                {probe.items.slice(0, 5).map((item) => (
                  <li key={item.url} className="truncate rounded-lg bg-background/70 px-2 py-1">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-primary"
                    >
                      {item.title}
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="space-y-1.5">
            {loading && sources.length === 0 ? (
              <div
                className="h-48 animate-pulse rounded-2xl bg-muted"
                role="status"
                aria-label={t('loadingAria')}
              />
            ) : (
              sources.map((source) => (
                <div
                  key={source.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/35 px-3 py-2 text-caption"
                >
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      source.enabled
                        ? source.lastFetchStatus === 'error'
                          ? 'bg-red-500'
                          : 'bg-emerald-500'
                        : 'bg-muted-foreground/40',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">{source.name}</span>
                  <span className="text-muted-foreground">{source.sourceType}</span>
                  <span className="text-muted-foreground">
                    {t.rich('sevenDay', {
                      count: source.articles7d,
                      b: (chunks) => <b className="text-foreground">{chunks}</b>,
                    })}
                  </span>
                  <span className="text-muted-foreground">
                    {t('total', { count: source.articlesTotal })}
                  </span>
                  <span className="rounded-md bg-background px-1.5 py-0.5 text-size-caption">
                    {t('adaptive', { minutes: source.adaptiveIntervalMinutes })}
                  </span>
                  <span className="text-size-caption text-muted-foreground">
                    {t('lastFetch', { time: formatTime(source.lastFetchAt, locale, t('never')) })}
                  </span>
                  <Button
                    size="xs"
                    variant="bare"
                    type="button"
                    onClick={() => handleProbe(source)}
                    disabled={busy !== ''}
                    className="inline-flex items-center gap-1 rounded-md bg-background px-2 text-size-caption font-medium disabled:opacity-50"
                  >
                    <FlaskConical className="h-3 w-3" aria-hidden />
                    {busy === `probe:${source.id}` ? t('probing') : t('probe')}
                  </Button>
                  <Button
                    size="xs"
                    variant="bare"
                    type="button"
                    onClick={() => handleToggle(source)}
                    disabled={busy !== ''}
                    className="inline-flex items-center gap-1 rounded-md bg-background px-2 text-size-caption font-medium disabled:opacity-50"
                  >
                    <Power className="h-3 w-3" aria-hidden />
                    {source.enabled ? t('disable') : t('enable')}
                  </Button>
                  <Button
                    size="xs"
                    variant="bare"
                    type="button"
                    onClick={() => handleDelete(source)}
                    disabled={busy !== ''}
                    className="inline-flex items-center gap-1 rounded-md bg-background px-2 text-size-caption font-medium text-red-600 disabled:opacity-50 dark:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden />
                    {t('remove')}
                  </Button>
                </div>
              ))
            )}
          </section>
        </DialogContent>
      </Dialog>
      <ConfirmDialogRenderer />
    </>
  )
}
