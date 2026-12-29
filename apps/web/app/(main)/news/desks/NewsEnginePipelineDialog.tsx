// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  Activity,
  CheckCircle2,
  Cpu,
  Save,
  ShieldCheck,
  Sparkles,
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
import { Checkbox } from '@/components/form'
import {
  type NewsPipelineConfig,
  type NewsPipelineStep,
  type NewsPipelineWriting,
  type NewsSelectBenchResult,
} from '@ihui/shared/news'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { NewsPipelineModelPanels } from './NewsPipelineModelPanels'

interface PipelineRunView {
  id: string
  status: string
  mode: string
  startedAt: string
  candidates: number
  prefilterPassed: number
  selectedCount: number
  processedCount: number
  modelCalls: number
  budgetLimit: number
  durationMs: number | null
  errors: string[]
}

interface PipelineArticleView {
  id: string
  title: string
  summary: string
  sourceName: string
  sourceTier: string
  publishedAt: string | null
  processed: boolean
  selected: boolean
  score: number
  reason: string
  writing: NewsPipelineWriting | null
  prefilterPassed: boolean
  factCheckPassed: boolean
  factCheckIssues: string[]
  humanScore: number | null
  overrideSelected: boolean | null
}

const STEPS: NewsPipelineStep[] = ['prefilter', 'scoreFirst', 'scoreSecond', 'write', 'factCheck']
const STEP_LABEL_KEYS: Record<NewsPipelineStep, string> = {
  prefilter: 'stepPrefilter',
  scoreFirst: 'stepScoreFirst',
  scoreSecond: 'stepScoreSecond',
  write: 'stepWrite',
  factCheck: 'stepFactCheck',
}

function formatTime(iso: string | null, locale: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(locale, { hour12: false })
}

export function NewsEnginePipelineDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
}) {
  const t = useTranslations('newsDialog.pipeline')
  const locale = useLocale()
  const [config, setConfig] = React.useState<NewsPipelineConfig | null>(null)
  const [runs, setRuns] = React.useState<PipelineRunView[]>([])
  const [articles, setArticles] = React.useState<PipelineArticleView[]>([])
  const [bench, setBench] = React.useState<NewsSelectBenchResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState<'' | 'save' | 'run' | 'bench' | 'feedback'>('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState<'ok' | 'warn'>('ok')
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [scores, setScores] = React.useState<Record<string, number>>({})
  const [overrides, setOverrides] = React.useState<Record<string, boolean | null>>({})
  const [notes, setNotes] = React.useState<Record<string, string>>({})

  const loadAll = React.useCallback(async () => {
    setLoading(true)
    setMessage('')
    try {
      const [cfgRes, runsRes, articlesRes] = await Promise.all([
        fetchApi<{ config: NewsPipelineConfig }>('/api/admin/news/pipeline/config'),
        fetchApi<{ runs: PipelineRunView[] }>('/api/admin/news/pipeline/runs?limit=6'),
        fetchApi<{ articles: PipelineArticleView[] }>('/api/admin/news/pipeline/articles?limit=12'),
      ])
      if (!cfgRes.success) throw new Error(cfgRes.error || t('errConfig'))
      setConfig(cfgRes.data.config)
      setRuns(runsRes.success ? runsRes.data.runs : [])
      setArticles(articlesRes.success ? articlesRes.data.articles : [])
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

  async function handleSave() {
    if (!config) return
    setBusy('save')
    setMessage('')
    try {
      const res = await fetchApi<{ config: NewsPipelineConfig }>(
        '/api/admin/news/pipeline/config',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config),
        },
      )
      if (!res.success) throw new Error(res.error || t('errSave'))
      setConfig(res.data.config)
      setRefreshKey((value) => value + 1)
      setTone('ok')
      setMessage(t('saved'))
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errSave')))
    } finally {
      setBusy('')
    }
  }

  async function handleRun() {
    setBusy('run')
    setMessage('')
    try {
      const res = await fetchApi<{
        processedCount: number
        selectedCount: number
        prefilterPassed: number
        candidates: number
      }>('/api/admin/news/pipeline/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: config?.batchSize ?? 8 }),
      })
      if (!res.success) throw new Error(res.error || t('errRun'))
      const d = res.data
      setTone('ok')
      setMessage(
        t('runDone', {
          processed: d.processedCount,
          candidates: d.candidates,
          prefilter: d.prefilterPassed,
          selected: d.selectedCount,
        }),
      )
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errRun')))
    } finally {
      setBusy('')
    }
  }

  async function handleBench() {
    setBusy('bench')
    try {
      const res = await fetchApi<{ report: NewsSelectBenchResult }>(
        '/api/admin/news/pipeline/select-bench',
      )
      if (!res.success) throw new Error(res.error || t('errBench'))
      setBench(res.data.report)
      setTone('ok')
      setMessage(t('benchDone', { total: res.data.report.total }))
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errBench')))
    } finally {
      setBusy('')
    }
  }

  async function handleFeedback(article: PipelineArticleView) {
    setBusy('feedback')
    try {
      const res = await fetchApi('/api/admin/news/pipeline/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId: article.id,
          humanScore: scores[article.id] ?? article.humanScore ?? undefined,
          overrideSelected:
            overrides[article.id] === undefined ? article.overrideSelected : overrides[article.id],
          note: notes[article.id] ?? '',
        }),
      })
      if (!res.success) throw new Error(res.error || t('errFeedback'))
      setTone('ok')
      setMessage(t('feedbackSaved'))
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(toFriendlyOr(err, t('errFeedback')))
    } finally {
      setBusy('')
    }
  }

  function patchConfig(patch: Partial<NewsPipelineConfig>) {
    setConfig((prev) => (prev ? { ...prev, ...patch } : prev))
  }

  function patchModel(step: NewsPipelineStep, value: string) {
    setConfig((prev) => (prev ? { ...prev, models: { ...prev.models, [step]: value } } : prev))
  }

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-4xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" aria-hidden />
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

        {loading && !config ? (
          <div
            className="h-48 animate-pulse rounded-2xl bg-muted"
            role="status"
            aria-label={t('loadingAria')}
          />
        ) : config ? (
          <>
            <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-body-sm font-semibold">{t('configTitle')}</h3>
                  <p className="text-caption text-muted-foreground">{t('configDesc')}</p>
                </div>
                <div className="flex items-center gap-3 text-caption">
                  <label className="inline-flex items-center gap-1.5">
                    <Checkbox
                      checked={config.enabled}
                      onChange={(checked) => patchConfig({ enabled: checked })}
                    />
                    {t('enablePipeline')}
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <Checkbox
                      checked={config.useModel}
                      onChange={(checked) => patchConfig({ useModel: checked })}
                    />
                    {t('enableModel')}
                  </label>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {STEPS.map((step) => (
                  <label key={step} className="space-y-1 text-caption">
                    <span className="text-muted-foreground">
                      {t('stepModel', { step: t(STEP_LABEL_KEYS[step]) })}
                    </span>
                    <Input
                      value={config.models[step]}
                      onChange={(e) => patchModel(step, e.target.value)}
                      placeholder={t('modelPlaceholder')}
                      className="h-8 w-full rounded-md border-0 bg-background px-2.5 text-caption shadow-none outline-none focus:ring-2 focus:ring-line-focus"
                    />
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1 text-caption">
                  <span className="text-muted-foreground">{t('batchSize')}</span>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={config.batchSize}
                    onChange={(e) =>
                      patchConfig({
                        batchSize: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                      })
                    }
                    className="h-8 w-20 rounded-md border-0 bg-background px-2.5 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
                  />
                </label>
                <label className="space-y-1 text-caption">
                  <span className="text-muted-foreground">{t('budget')}</span>
                  <Input
                    type="number"
                    min={0}
                    max={200}
                    value={config.budgetLimit}
                    onChange={(e) =>
                      patchConfig({
                        budgetLimit: Math.max(0, Math.min(200, Number(e.target.value) || 0)),
                      })
                    }
                    className="h-8 w-20 rounded-md border-0 bg-background px-2.5 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
                  />
                </label>
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  onClick={handleSave}
                  disabled={busy !== ''}
                  className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 text-caption font-medium text-background disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden />
                  {busy === 'save' ? t('saving') : t('saveConfig')}
                </Button>
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  onClick={handleRun}
                  disabled={busy !== ''}
                  className="inline-flex items-center gap-1.5 rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  {busy === 'run' ? t('running') : t('runOne')}
                </Button>
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  onClick={handleBench}
                  disabled={busy !== ''}
                  className="inline-flex items-center gap-1.5 rounded-md bg-background px-3 text-caption font-medium text-foreground disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  {busy === 'bench' ? t('benchmarking') : t('selectBench')}
                </Button>
              </div>
            </section>

            <NewsPipelineModelPanels refreshKey={refreshKey} />

            {bench ? (
              <section className="grid grid-cols-2 gap-2 rounded-2xl bg-emerald-500/8 p-3 text-caption sm:grid-cols-5">
                <div>
                  <p className="text-muted-foreground">{t('annotated')}</p>
                  <p className="text-title-sm font-semibold">{bench.total}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('accuracy')}</p>
                  <p className="text-title-sm font-semibold">{Math.round(bench.accuracy * 100)}%</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('precision')}</p>
                  <p className="text-title-sm font-semibold">
                    {Math.round(bench.precision * 100)}%
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('recall')}</p>
                  <p className="text-title-sm font-semibold">{Math.round(bench.recall * 100)}%</p>
                </div>
                <div>
                  <p className="text-muted-foreground">F1</p>
                  <p className="text-title-sm font-semibold">{Math.round(bench.f1 * 100)}%</p>
                </div>
              </section>
            ) : null}

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-body-sm font-semibold">{t('recentTitle')}</h3>
                <span className="text-caption text-muted-foreground">{t('recentHint')}</span>
              </div>
              <div className="space-y-2">
                {articles.map((article) => (
                  <article
                    key={article.id}
                    className="space-y-2 rounded-lg bg-card p-3 shadow-elevation-sm"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-caption">
                      <span
                        className={cn(
                          'rounded-md px-1.5 py-0.5 font-medium',
                          article.selected
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {article.selected ? t('selected') : t('notSelected')}
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 tabular-nums">
                        {t('scoreValue', { score: article.score })}
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5">
                        {article.sourceName} · {article.sourceTier}
                      </span>
                      {article.processed ? (
                        <span
                          className={cn(
                            'rounded-md px-1.5 py-0.5',
                            article.prefilterPassed && article.factCheckPassed
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
                          )}
                        >
                          {t('statusJoin', {
                            prefilter: article.prefilterPassed
                              ? t('prefilterPass')
                              : t('prefilterBlock'),
                            fact: article.factCheckPassed ? t('factPass') : t('factFail'),
                          })}
                        </span>
                      ) : (
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-muted-foreground">
                          {t('pending')}
                        </span>
                      )}
                      <span className="ml-auto text-muted-foreground">
                        {formatTime(article.publishedAt, locale)}
                      </span>
                    </div>
                    <p className="text-body-sm font-medium leading-snug">{article.title}</p>
                    {article.writing?.summary ? (
                      <p className="text-caption text-muted-foreground">
                        {article.writing.summary}
                      </p>
                    ) : null}
                    {article.writing?.reason || article.reason ? (
                      <p className="text-caption text-primary">
                        {article.writing?.reason || article.reason}
                      </p>
                    ) : null}
                    {article.factCheckIssues.length > 0 ? (
                      <p className="text-caption text-amber-700 dark:text-amber-300">
                        {article.factCheckIssues.join(t('issueSeparator'))}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-1.5 text-caption">
                      <NativeSelect
                        aria-label={t('ariaScore', { title: article.title })}
                        value={scores[article.id] ?? article.humanScore ?? ''}
                        onChange={(e) =>
                          setScores((prev) => ({ ...prev, [article.id]: Number(e.target.value) }))
                        }
                        className="h-7 rounded-md bg-muted px-1.5 outline-none focus:ring-2 focus:ring-line-focus"
                      >
                        <option value="">{t('humanScore')}</option>
                        {[90, 80, 70, 60, 40].map((v) => (
                          <option key={v} value={v}>
                            {t('scoreOption', { value: v })}
                          </option>
                        ))}
                      </NativeSelect>
                      <NativeSelect
                        aria-label={t('ariaOverride', { title: article.title })}
                        value={
                          overrides[article.id] === undefined
                            ? article.overrideSelected === null
                              ? ''
                              : String(article.overrideSelected)
                            : overrides[article.id] === null
                              ? ''
                              : String(overrides[article.id])
                        }
                        onChange={(e) =>
                          setOverrides((prev) => ({
                            ...prev,
                            [article.id]: e.target.value === '' ? null : e.target.value === 'true',
                          }))
                        }
                        className="h-7 rounded-md bg-muted px-1.5 outline-none focus:ring-2 focus:ring-line-focus"
                      >
                        <option value="">{t('noOverride')}</option>
                        <option value="true">{t('forceSelect')}</option>
                        <option value="false">{t('forceReject')}</option>
                      </NativeSelect>
                      <Input
                        value={notes[article.id] ?? ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [article.id]: e.target.value }))
                        }
                        placeholder={t('notePlaceholder')}
                        className="h-7 min-w-0 flex-1 rounded-md border-0 bg-muted px-2 shadow-none outline-none focus:ring-2 focus:ring-line-focus"
                      />
                      <Button
                        size="xs"
                        variant="bare"
                        type="button"
                        onClick={() => handleFeedback(article)}
                        disabled={busy !== ''}
                        className="rounded-md bg-foreground px-2.5 font-medium text-[length:inherit] text-background disabled:opacity-60"
                      >
                        {t('saveFeedback')}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-body-sm font-semibold">
                <Activity className="h-3.5 w-3.5" aria-hidden />
                {t('runsTitle')}
              </h3>
              {runs.length === 0 ? (
                <p className="rounded-xl bg-muted/40 px-3 py-4 text-caption text-muted-foreground">
                  {t('runsEmpty')}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {runs.map((run) => (
                    <div
                      key={run.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-muted/30 px-3 py-2 text-caption"
                    >
                      <span className="font-medium">{formatTime(run.startedAt, locale)}</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5">
                        {run.mode === 'model'
                          ? t('modeModel')
                          : run.mode === 'mixed'
                            ? t('modeMixed')
                            : t('modeRule')}
                      </span>
                      <span>
                        {t('runSummary', {
                          candidates: run.candidates,
                          prefilter: run.prefilterPassed,
                          processed: run.processedCount,
                          selected: run.selectedCount,
                        })}
                      </span>
                      <span className="text-muted-foreground">
                        {t('modelCalls', {
                          calls: run.modelCalls,
                          limit: run.budgetLimit,
                          duration: run.durationMs ?? 0,
                        })}
                      </span>
                      {run.errors.length > 0 ? (
                        <span className="text-amber-700 dark:text-amber-300">
                          {t('errors', { count: run.errors.length })}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
