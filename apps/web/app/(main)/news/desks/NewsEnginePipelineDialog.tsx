// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { Activity, CheckCircle2, Cpu, Save, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
import {
  NEWS_PIPELINE_STEP_LABELS,
  type NewsPipelineConfig,
  type NewsPipelineStep,
  type NewsPipelineWriting,
  type NewsSelectBenchResult,
} from '@ihui/shared/news'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'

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

function formatTime(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('zh-CN', { hour12: false })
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
  const [config, setConfig] = React.useState<NewsPipelineConfig | null>(null)
  const [runs, setRuns] = React.useState<PipelineRunView[]>([])
  const [articles, setArticles] = React.useState<PipelineArticleView[]>([])
  const [bench, setBench] = React.useState<NewsSelectBenchResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState<'' | 'save' | 'run' | 'bench' | 'feedback'>('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState<'ok' | 'warn'>('ok')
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
      if (!cfgRes.success) throw new Error(cfgRes.error || '读取流水线配置失败')
      setConfig(cfgRes.data.config)
      setRuns(runsRes.success ? runsRes.data.runs : [])
      setArticles(articlesRes.success ? articlesRes.data.articles : [])
      setTone('ok')
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (open) void loadAll()
  }, [open, loadAll])

  async function handleSave() {
    if (!config) return
    setBusy('save')
    setMessage('')
    try {
      const res = await fetchApi<{ config: NewsPipelineConfig }>('/api/admin/news/pipeline/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      if (!res.success) throw new Error(res.error || '保存失败')
      setConfig(res.data.config)
      setTone('ok')
      setMessage('流水线配置已保存')
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  async function handleRun() {
    setBusy('run')
    setMessage('')
    try {
      const res = await fetchApi<{ processedCount: number; selectedCount: number; prefilterPassed: number; candidates: number }>(
        '/api/admin/news/pipeline/run',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ limit: config?.batchSize ?? 8 }),
        },
      )
      if (!res.success) throw new Error(res.error || '运行失败')
      const d = res.data
      setTone('ok')
      setMessage(`本轮处理 ${d.processedCount}/${d.candidates} 条，预筛通过 ${d.prefilterPassed} 条，入选 ${d.selectedCount} 条`)
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '运行失败')
    } finally {
      setBusy('')
    }
  }

  async function handleBench() {
    setBusy('bench')
    try {
      const res = await fetchApi<{ report: NewsSelectBenchResult }>('/api/admin/news/pipeline/select-bench')
      if (!res.success) throw new Error(res.error || '评测失败')
      setBench(res.data.report)
      setTone('ok')
      setMessage(`SelectBench 已完成：${res.data.report.total} 条人工标注`)
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '评测失败')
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
      if (!res.success) throw new Error(res.error || '保存反馈失败')
      setTone('ok')
      setMessage('人工评分与入选更正已保存，雷达刷新后生效')
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '保存反馈失败')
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
            资讯生产流水线
          </DialogTitle>
          <DialogDescription>
            预筛 → 独立首评/复评 → 中文写作 → 事实核验 → 人工更正与 SelectBench 校准；每步可单独指定模型，预算耗尽自动回退规则引擎
          </DialogDescription>
        </DialogHeader>

        {message ? (
          <div
            role="status"
            className={cn(
              'flex items-start gap-2 rounded-xl px-3 py-2 text-caption',
              tone === 'ok' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
            )}
          >
            {tone === 'ok' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> : <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />}
            <span>{message}</span>
          </div>
        ) : null}

        {loading && !config ? (
          <div className="h-48 animate-pulse rounded-2xl bg-muted" role="status" aria-label="流水线配置加载中" />
        ) : config ? (
          <>
            <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-body-sm font-semibold">流水线配置</h3>
                  <p className="text-caption text-muted-foreground">模型名留空时该步骤走共享规则；模型调用只经本机账号池通道</p>
                </div>
                <div className="flex items-center gap-3 text-caption">
                  <label className="inline-flex items-center gap-1.5">
                    <input type="checkbox" checked={config.enabled} onChange={(e) => patchConfig({ enabled: e.target.checked })} />
                    启用流水线
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input type="checkbox" checked={config.useModel} onChange={(e) => patchConfig({ useModel: e.target.checked })} />
                    启用模型
                  </label>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {STEPS.map((step) => (
                  <label key={step} className="space-y-1 text-caption">
                    <span className="text-muted-foreground">{NEWS_PIPELINE_STEP_LABELS[step]}模型</span>
                    <input
                      value={config.models[step]}
                      onChange={(e) => patchModel(step, e.target.value)}
                      placeholder="留空=规则引擎"
                      className="h-8 w-full rounded-lg bg-background px-2.5 text-caption outline-none focus:ring-2 focus:ring-line-focus"
                    />
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1 text-caption">
                  <span className="text-muted-foreground">每轮条数</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={config.batchSize}
                    onChange={(e) => patchConfig({ batchSize: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })}
                    className="h-8 w-20 rounded-lg bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus"
                  />
                </label>
                <label className="space-y-1 text-caption">
                  <span className="text-muted-foreground">模型调用预算</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={config.budgetLimit}
                    onChange={(e) => patchConfig({ budgetLimit: Math.max(0, Math.min(200, Number(e.target.value) || 0)) })}
                    className="h-8 w-20 rounded-lg bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={busy !== ''}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-caption font-medium text-background disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden />
                  {busy === 'save' ? '保存中…' : '保存配置'}
                </button>
                <button
                  type="button"
                  onClick={handleRun}
                  disabled={busy !== ''}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-caption font-medium text-primary-foreground disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  {busy === 'run' ? '运行中…' : '运行一轮'}
                </button>
                <button
                  type="button"
                  onClick={handleBench}
                  disabled={busy !== ''}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-background px-3 text-caption font-medium text-foreground disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  {busy === 'bench' ? '评测中…' : 'SelectBench 校准'}
                </button>
              </div>
            </section>

            {bench ? (
              <section className="grid grid-cols-2 gap-2 rounded-2xl bg-emerald-500/8 p-3 text-caption sm:grid-cols-5">
                <div><p className="text-muted-foreground">人工标注</p><p className="text-title-sm font-semibold">{bench.total}</p></div>
                <div><p className="text-muted-foreground">准确率</p><p className="text-title-sm font-semibold">{Math.round(bench.accuracy * 100)}%</p></div>
                <div><p className="text-muted-foreground">精确率</p><p className="text-title-sm font-semibold">{Math.round(bench.precision * 100)}%</p></div>
                <div><p className="text-muted-foreground">召回率</p><p className="text-title-sm font-semibold">{Math.round(bench.recall * 100)}%</p></div>
                <div><p className="text-muted-foreground">F1</p><p className="text-title-sm font-semibold">{Math.round(bench.f1 * 100)}%</p></div>
              </section>
            ) : null}

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-body-sm font-semibold">最近条目与人工评分</h3>
                <span className="text-caption text-muted-foreground">评分与入选可直接更正，写入 SelectBench 标注</span>
              </div>
              <div className="space-y-2">
                {articles.map((article) => (
                  <article key={article.id} className="space-y-2 rounded-2xl bg-card p-3 shadow-sm">
                    <div className="flex flex-wrap items-center gap-1.5 text-caption">
                      <span className={cn('rounded-md px-1.5 py-0.5 font-medium', article.selected ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground')}>
                        {article.selected ? '已入选' : '未入选'}
                      </span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 tabular-nums">{article.score} 分</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5">{article.sourceName} · {article.sourceTier}</span>
                      {article.processed ? (
                        <span className={cn('rounded-md px-1.5 py-0.5', article.prefilterPassed && article.factCheckPassed ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/12 text-amber-800 dark:text-amber-300')}>
                          预筛{article.prefilterPassed ? '过' : '拦'} · 核验{article.factCheckPassed ? '过' : '未过'}
                        </span>
                      ) : (
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-muted-foreground">待处理</span>
                      )}
                      <span className="ml-auto text-muted-foreground">{formatTime(article.publishedAt)}</span>
                    </div>
                    <p className="text-body-sm font-medium leading-snug">{article.title}</p>
                    {article.writing?.summary ? <p className="text-caption text-muted-foreground">{article.writing.summary}</p> : null}
                    {article.writing?.reason || article.reason ? <p className="text-caption text-primary">{article.writing?.reason || article.reason}</p> : null}
                    {article.factCheckIssues.length > 0 ? <p className="text-caption text-amber-700 dark:text-amber-300">{article.factCheckIssues.join('；')}</p> : null}
                    <div className="flex flex-wrap items-center gap-1.5 text-caption">
                      <select
                        aria-label={`人工评分 ${article.title}`}
                        value={scores[article.id] ?? article.humanScore ?? ''}
                        onChange={(e) => setScores((prev) => ({ ...prev, [article.id]: Number(e.target.value) }))}
                        className="h-7 rounded-lg bg-muted px-1.5 outline-none focus:ring-2 focus:ring-line-focus"
                      >
                        <option value="">人工评分</option>
                        {[90, 80, 70, 60, 40].map((v) => <option key={v} value={v}>{v} 分</option>)}
                      </select>
                      <select
                        aria-label={`入选更正 ${article.title}`}
                        value={overrides[article.id] === undefined ? (article.overrideSelected === null ? '' : String(article.overrideSelected)) : overrides[article.id] === null ? '' : String(overrides[article.id])}
                        onChange={(e) => setOverrides((prev) => ({ ...prev, [article.id]: e.target.value === '' ? null : e.target.value === 'true' }))}
                        className="h-7 rounded-lg bg-muted px-1.5 outline-none focus:ring-2 focus:ring-line-focus"
                      >
                        <option value="">不覆盖入选</option>
                        <option value="true">强制入选</option>
                        <option value="false">强制不入选</option>
                      </select>
                      <input
                        value={notes[article.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [article.id]: e.target.value }))}
                        placeholder="备注（可选）"
                        className="h-7 min-w-0 flex-1 rounded-lg bg-muted px-2 outline-none focus:ring-2 focus:ring-line-focus"
                      />
                      <button
                        type="button"
                        onClick={() => handleFeedback(article)}
                        disabled={busy !== ''}
                        className="h-7 rounded-lg bg-foreground px-2.5 font-medium text-background disabled:opacity-60"
                      >
                        保存更正
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-body-sm font-semibold">
                <Activity className="h-3.5 w-3.5" aria-hidden />
                运行记录
              </h3>
              {runs.length === 0 ? (
                <p className="rounded-xl bg-muted/40 px-3 py-4 text-caption text-muted-foreground">还没有运行记录，点「运行一轮」开始处理待处理条目。</p>
              ) : (
                <div className="space-y-1.5">
                  {runs.map((run) => (
                    <div key={run.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-muted/30 px-3 py-2 text-caption">
                      <span className="font-medium">{formatTime(run.startedAt)}</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5">{run.mode === 'model' ? '模型' : run.mode === 'mixed' ? '模型+规则' : '规则'}</span>
                      <span>候选 {run.candidates} · 预筛过 {run.prefilterPassed} · 处理 {run.processedCount} · 入选 {run.selectedCount}</span>
                      <span className="text-muted-foreground">模型调用 {run.modelCalls}/{run.budgetLimit} · {run.durationMs ?? 0}ms</span>
                      {run.errors.length > 0 ? <span className="text-amber-700 dark:text-amber-300">错误 {run.errors.length}</span> : null}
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