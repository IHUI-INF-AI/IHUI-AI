// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { CalendarRange, CheckCircle2, Copy, ExternalLink, RefreshCw, TriangleAlert, Wand2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
import {
  NEWS_ISSUE_KIND_LABELS,
  newsIssueToMarkdown,
  type NewsEngineIssue,
  type NewsIssueKind,
} from '@ihui/shared/news'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'

const KINDS: NewsIssueKind[] = ['daily', 'weekly', 'monthly']

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('zh-CN', { hour12: false })
}

export function NewsEngineIssueDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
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

  const loadList = React.useCallback(async (prefer?: NewsEngineIssue) => {
    setLoading(true)
    try {
      const res = await fetchApi<{ issues: NewsEngineIssue[] }>('/api/admin/news/issues?limit=16')
      if (!res.success) throw new Error(res.error || '读取自动刊物失败')
      setIssues(res.data.issues)
      const next = prefer ?? res.data.issues[0] ?? null
      setActive(next)
      setTone('ok')
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '读取自动刊物失败')
    } finally {
      setLoading(false)
    }
  }, [])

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
      if (!res.success) throw new Error(res.error || '出刊失败')
      setActive(res.data.issue)
      setTone('ok')
      setMessage(`已生成 ${NEWS_ISSUE_KIND_LABELS[res.data.issue.kind]} ${res.data.issue.period}，共 ${res.data.issue.itemCount} 条`)
      await loadList(res.data.issue)
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '出刊失败')
    } finally {
      setBusy('')
    }
  }

  async function handleScheduled() {
    setBusy('scheduled')
    setMessage('')
    try {
      const res = await fetchApi<{ generated: Array<{ kind: NewsIssueKind; period: string; itemCount: number }>; skipped: Array<{ kind: NewsIssueKind; period: string; reason: string }> }>(
        '/api/admin/news/issues/run-scheduled',
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      )
      if (!res.success) throw new Error(res.error || '执行定时出刊失败')
      setTone('ok')
      setMessage(
        res.data.generated.length > 0
          ? `定时出刊完成：生成 ${res.data.generated.map((g) => `${g.kind}:${g.period}`).join('、')}`
          : `当前没有到期的期号，跳过 ${res.data.skipped.length} 项`,
      )
      await loadList()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '执行定时出刊失败')
    } finally {
      setBusy('')
    }
  }

  async function handleCopy() {
    if (!active) return
    try {
      await navigator.clipboard.writeText(newsIssueToMarkdown(active))
      setTone('ok')
      setMessage('Markdown 全文已复制')
    } catch {
      setTone('warn')
      setMessage('复制失败，请检查浏览器剪贴板权限')
    }
  }

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-5xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-primary" aria-hidden />
            自动成刊 · 日报 / 周报 / 月报
          </DialogTitle>
          <DialogDescription>
            从自有信源引擎按北京时间自动汇编刊物：一事一条、持续跟踪事件累计计分，每日 08:25 定时出刊，也可随时手动生成或补刊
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

        <section className="flex flex-wrap items-end gap-2 rounded-2xl bg-muted/40 p-4">
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">刊物类型</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as NewsIssueKind)}
              className="h-8 rounded-lg bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus"
            >
              {KINDS.map((item) => (
                <option key={item} value={item}>{NEWS_ISSUE_KIND_LABELS[item]}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">期号（留空自动上一期）</span>
            <input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder={kind === 'daily' ? '2026-12-21' : kind === 'weekly' ? '2026-W52' : '2026-12'}
              className="h-8 w-36 rounded-lg bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus"
            />
          </label>
          <label className="inline-flex h-8 items-center gap-1.5 text-caption">
            <input type="checkbox" checked={useModel} onChange={(e) => setUseModel(e.target.checked)} />
            模型撰写总述
          </label>
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">模型（可留空）</span>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="留空用默认模型"
              disabled={!useModel}
              className="h-8 w-40 rounded-lg bg-background px-2.5 outline-none focus:ring-2 focus:ring-line-focus disabled:opacity-50"
            />
          </label>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={busy !== ''}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-caption font-medium text-primary-foreground disabled:opacity-60"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden />
            {busy === 'generate' ? '出刊中…' : '生成刊物'}
          </button>
          <button
            type="button"
            onClick={handleScheduled}
            disabled={busy !== ''}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-background px-3 text-caption font-medium text-foreground disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', busy === 'scheduled' && 'animate-spin')} aria-hidden />
            {busy === 'scheduled' ? '判定中…' : '执行定时出刊'}
          </button>
        </section>

        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <section className="space-y-2">
            <h3 className="text-body-sm font-semibold">刊物归档</h3>
            {loading && issues.length === 0 ? (
              <div className="h-40 animate-pulse rounded-2xl bg-muted" role="status" aria-label="刊物列表加载中" />
            ) : issues.length === 0 ? (
              <p className="rounded-xl bg-muted/40 p-3 text-caption text-muted-foreground">还没有刊物，先生成一期日报试试。</p>
            ) : (
              <ul className="space-y-1.5">
                {issues.map((issue) => {
                  const selected = active?.kind === issue.kind && active?.period === issue.period
                  return (
                    <li key={`${issue.kind}:${issue.period}`}>
                      <button
                        type="button"
                        onClick={() => setActive(issue)}
                        className={cn(
                          'w-full rounded-xl px-3 py-2 text-left text-caption transition-colors',
                          selected ? 'bg-primary/12 text-primary' : 'bg-muted/40 hover:bg-muted',
                        )}
                      >
                        <span className="flex items-center justify-between gap-2 font-medium">
                          <span>{issue.title}</span>
                          <span className="shrink-0 text-muted-foreground">{issue.itemCount} 条</span>
                        </span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          生成于 {formatTime(issue.generatedAt)}
                        </span>
                      </button>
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
                      收录 {active.itemCount} 条 · 覆盖 {active.sourceCount} 家信源 · {active.model ? `模型 ${active.model}` : '规则引擎'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-background px-3 text-caption font-medium"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden />
                    复制 Markdown
                  </button>
                </div>
                {active.overview ? (
                  <p className="rounded-xl bg-background/70 p-3 text-body-sm leading-relaxed">{active.overview}</p>
                ) : null}
                <div className="space-y-4">
                  {active.sections.map((section) => (
                    <div key={section.key} className="space-y-2">
                      <div>
                        <h4 className="text-body-sm font-semibold">{section.title}</h4>
                        {section.intro ? (
                          <p className="mt-0.5 text-caption text-muted-foreground">{section.intro}</p>
                        ) : null}
                      </div>
                      <ol className="space-y-2">
                        {section.items.map((item, index) => (
                          <li key={item.id} className="rounded-xl bg-background/75 p-3">
                            <div className="flex items-start gap-2">
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[11px] font-semibold text-primary">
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
                                <p className="mt-1 text-caption leading-relaxed text-muted-foreground">{item.summary}</p>
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                  {item.sourceName} · {item.sourceTier} · 评分 {item.score}
                                  {item.recurring ? ` · 持续跟踪 ${item.appearances} 天` : ''}
                                </p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-caption text-muted-foreground">选择左侧刊物查看全文，或直接生成一期。</p>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}