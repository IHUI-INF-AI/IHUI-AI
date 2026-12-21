// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { CheckCircle2, Database, FlaskConical, Plus, Power, RefreshCw, Trash2, TriangleAlert } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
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
  alerts: Array<{ level: string; code: string; sourceId?: string; sourceName?: string; message: string }>
  runs: Array<{ id: string; trigger: string; sources: number; inserted: number; failed: number; durationMs: number; budgetLimit: number; budgetExhausted: boolean; createdAt: string }>
}

interface ProbeView {
  sourceName: string
  fetched: number
  durationMs: number
  items: Array<{ title: string; url: string; summary: string; publishedAt: string | null }>
}

function formatTime(iso: string | null): string {
  if (!iso) return '从未'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('zh-CN', { hour12: false })
}

export function NewsSourceOpsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [sources, setSources] = React.useState<SourceView[]>([])
  const [diag, setDiag] = React.useState<DiagnosticsView | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [busy, setBusy] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState<'ok' | 'warn'>('ok')
  const [probe, setProbe] = React.useState<ProbeView | null>(null)
  const [backfillId, setBackfillId] = React.useState('')
  const [since, setSince] = React.useState(() => new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10))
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
      if (!srcRes.success) throw new Error(srcRes.error || '读取信源失败')
      setSources(srcRes.data.sources)
      if (diagRes.success) setDiag(diagRes.data)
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

  async function runAction(key: string, text: string, action: () => Promise<string>) {
    setBusy(key)
    setMessage('')
    try {
      const okMessage = await action()
      setTone('ok')
      setMessage(okMessage)
      await loadAll()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '操作失败')
    } finally {
      setBusy('')
    }
  }

  async function handleProbe(source: SourceView) {
    await runAction(`probe:${source.id}`, '', async () => {
      const res = await fetchApi<ProbeView>(`/api/admin/news/sources/${source.id}/probe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      if (!res.success) throw new Error(res.error || '试抓失败')
      setProbe(res.data)
      return `${source.name} 试抓成功：${res.data.fetched} 条，用时 ${res.data.durationMs} 毫秒`
    })
  }

  async function handleToggle(source: SourceView) {
    await runAction(`toggle:${source.id}`, '', async () => {
      const res = await fetchApi<{ source: SourceView }>(`/api/admin/news/sources/${source.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !source.enabled }),
      })
      if (!res.success) throw new Error(res.error || '更新失败')
      return `${source.name} 已${!source.enabled ? '启用' : '停用'}`
    })
  }

  async function handleBackfill() {
    if (!backfillId) return
    const source = sources.find((item) => item.id === backfillId)
    await runAction('backfill', '', async () => {
      const res = await fetchApi<{ inserted: number; fetched: number; since: string }>(`/api/admin/news/sources/${backfillId}/backfill`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ since, maxItemsPerFetch: maxItems }),
      })
      if (!res.success) throw new Error(res.error || '补抓失败')
      return `${source?.name ?? '信源'} 已从 ${res.data.since.slice(0, 10)} 补抓：抓取 ${res.data.fetched} 条、新入库 ${res.data.inserted} 条`
    })
  }

  async function handleDelete(source: SourceView) {
    if (typeof window !== 'undefined' && !window.confirm(`确认删除信源「${source.name}」？已有文章存档时只会停用并保留历史。`)) return
    await runAction(`delete:${source.id}`, '', async () => {
      const res = await fetchApi<{ deleted: boolean; disabled?: boolean; reason?: string }>(`/api/admin/news/sources/${source.id}`, { method: 'DELETE' })
      if (!res.success) throw new Error(res.error || '删除失败')
      return res.data.deleted ? `${source.name} 已删除` : res.data.reason ?? `${source.name} 已停用`
    })
  }

  async function handleAdd() {
    if (!newName.trim() || !newUrl.trim()) return
    await runAction('add', '', async () => {
      const res = await fetchApi<{ source: SourceView }>('/api/admin/news/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), url: newUrl.trim(), sourceType: 'rss', tier: 'T2' }),
      })
      if (!res.success) throw new Error(res.error || '新增失败')
      setNewName('')
      setNewUrl('')
      return `已新增信源：${res.data.source.name}`
    })
  }

  async function handleIngest() {
    await runAction('ingest', '', async () => {
      const res = await fetchApi<{ sources: number; inserted: number; failed: number; budgetExhausted: boolean }>('/api/admin/news/ingest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      })
      if (!res.success) throw new Error(res.error || '触发采集失败')
      return `采集完成：${res.data.sources} 个信源、新入库 ${res.data.inserted} 条、失败 ${res.data.failed} 个${res.data.budgetExhausted ? '（触发预算熔断）' : ''}`
    })
  }

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-5xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" aria-hidden />
            信源运营台 · 试抓 / 补抓 / 全文 / 诊断
          </DialogTitle>
          <DialogDescription>
            按产出自适应调整抓取频率、固定起点补抓、抓取全文归档；失败源、超 24 小时停滞、低产信源与预算熔断集中告警
          </DialogDescription>
        </DialogHeader>

        {message ? (
          <div role="status" className={cn('flex items-start gap-2 rounded-xl px-3 py-2 text-caption', tone === 'ok' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/12 text-amber-800 dark:text-amber-300')}>
            {tone === 'ok' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> : <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />}
            <span>{message}</span>
          </div>
        ) : null}

        {diag ? (
          <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-3 text-caption">
                <span>信源总数 <b>{diag.total}</b></span>
                <span>启用 <b>{diag.enabled}</b></span>
                <span className={diag.failing > 0 ? 'text-red-600 dark:text-red-400' : ''}>失败 <b>{diag.failing}</b></span>
                <span className={diag.stale > 0 ? 'text-amber-700 dark:text-amber-300' : ''}>停滞 <b>{diag.stale}</b></span>
                <span>低产 <b>{diag.lowYield}</b></span>
              </div>
              <button type="button" onClick={handleIngest} disabled={busy !== ''} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-caption font-medium text-primary-foreground disabled:opacity-60">
                <RefreshCw className={cn('h-3.5 w-3.5', busy === 'ingest' && 'animate-spin')} aria-hidden />
                {busy === 'ingest' ? '采集中…' : '立即强制采集一轮'}
              </button>
            </div>
            {diag.alerts.length > 0 ? (
              <ul className="max-h-28 space-y-1 overflow-y-auto text-caption">
                {diag.alerts.slice(0, 8).map((alert, index) => (
                  <li key={`${alert.code}:${alert.sourceId ?? index}`} className={cn('rounded-lg px-2 py-1', alert.level === 'error' ? 'bg-red-500/10 text-red-700 dark:text-red-300' : alert.level === 'warn' ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300' : 'bg-background/70 text-muted-foreground')}>
                    {alert.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-caption text-emerald-700 dark:text-emerald-300">当前没有失败、停滞、低产或预算熔断告警。</p>
            )}
            <p className="text-[11px] text-muted-foreground">
              最近采集：{diag.runs[0] ? `${formatTime(diag.runs[0].createdAt)} · ${diag.runs[0].trigger} · 入库 ${diag.runs[0].inserted} · 失败 ${diag.runs[0].failed} · 预算 ${diag.runs[0].budgetLimit}` : '暂无运行记录'}
            </p>
          </section>
        ) : null}

        <section className="flex flex-wrap items-end gap-2 rounded-2xl bg-muted/40 p-4">
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">补抓信源</span>
            <select value={backfillId} onChange={(e) => setBackfillId(e.target.value)} className="h-8 w-44 rounded-lg bg-background px-2 outline-none focus:ring-2 focus:ring-line-focus">
              <option value="">选择信源</option>
              {sources.filter((s) => s.sourceType === 'rss' || s.sourceType === 'web_list' || s.sourceType === 'json_list').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">固定起点</span>
            <input type="date" value={since} onChange={(e) => setSince(e.target.value)} className="h-8 rounded-lg bg-background px-2 outline-none focus:ring-2 focus:ring-line-focus" />
          </label>
          <label className="space-y-1 text-caption">
            <span className="text-muted-foreground">单次上限</span>
            <input type="number" min={1} max={200} value={maxItems} onChange={(e) => setMaxItems(Math.max(1, Math.min(200, Number(e.target.value) || 1)))} className="h-8 w-20 rounded-lg bg-background px-2 outline-none focus:ring-2 focus:ring-line-focus" />
          </label>
          <button type="button" onClick={handleBackfill} disabled={!backfillId || busy !== ''} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-background px-3 text-caption font-medium disabled:opacity-50">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden />
            {busy === 'backfill' ? '补抓中…' : '固定起点补抓'}
          </button>
          <button type="button" onClick={() => setAdding((v) => !v)} className="inline-flex h-8 items-center gap-1 rounded-lg bg-background px-3 text-caption font-medium">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            新增信源
          </button>
        </section>

        {adding ? (
          <section className="flex flex-wrap items-end gap-2 rounded-2xl bg-muted/40 p-4">
            <label className="space-y-1 text-caption">
              <span className="text-muted-foreground">名称</span>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如 某官方博客" className="h-8 w-48 rounded-lg bg-background px-2 outline-none focus:ring-2 focus:ring-line-focus" />
            </label>
            <label className="space-y-1 text-caption">
              <span className="text-muted-foreground">RSS / Atom 地址</span>
              <input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://…/rss.xml" className="h-8 w-80 rounded-lg bg-background px-2 outline-none focus:ring-2 focus:ring-line-focus" />
            </label>
            <button type="button" onClick={handleAdd} disabled={!newName.trim() || !newUrl.trim() || busy !== ''} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-caption font-medium text-primary-foreground disabled:opacity-50">
              {busy === 'add' ? '保存中…' : '保存信源'}
            </button>
          </section>
        ) : null}

        {probe ? (
          <section className="space-y-2 rounded-2xl bg-sky-500/8 p-4">
            <div className="flex items-center justify-between text-caption font-medium">
              <span>试抓预览 · {probe.sourceName}（{probe.fetched} 条）</span>
              <button type="button" onClick={() => setProbe(null)} className="text-muted-foreground hover:text-foreground">关闭预览</button>
            </div>
            <ol className="space-y-1 text-caption">
              {probe.items.slice(0, 5).map((item) => (
                <li key={item.url} className="truncate rounded-lg bg-background/70 px-2 py-1">
                  <a href={item.url} target="_blank" rel="noreferrer" className="hover:text-primary">{item.title}</a>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section className="space-y-1.5">
          {loading && sources.length === 0 ? (
            <div className="h-48 animate-pulse rounded-2xl bg-muted" role="status" aria-label="信源加载中" />
          ) : (
            sources.map((source) => (
              <div key={source.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/35 px-3 py-2 text-caption">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', source.enabled ? (source.lastFetchStatus === 'error' ? 'bg-red-500' : 'bg-emerald-500') : 'bg-muted-foreground/40')} aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{source.name}</span>
                <span className="text-muted-foreground">{source.sourceType}</span>
                <span className="text-muted-foreground">7 日 <b className="text-foreground">{source.articles7d}</b> 篇</span>
                <span className="text-muted-foreground">合计 {source.articlesTotal}</span>
                <span className="rounded-md bg-background px-1.5 py-0.5 text-[11px]">自适应 {source.adaptiveIntervalMinutes} 分钟</span>
                <span className="text-[11px] text-muted-foreground">上次 {formatTime(source.lastFetchAt)}</span>
                <button type="button" onClick={() => handleProbe(source)} disabled={busy !== ''} className="inline-flex h-7 items-center gap-1 rounded-lg bg-background px-2 text-[11px] font-medium disabled:opacity-50">
                  <FlaskConical className="h-3 w-3" aria-hidden />
                  {busy === `probe:${source.id}` ? '试抓中…' : '试抓'}
                </button>
                <button type="button" onClick={() => handleToggle(source)} disabled={busy !== ''} className="inline-flex h-7 items-center gap-1 rounded-lg bg-background px-2 text-[11px] font-medium disabled:opacity-50">
                  <Power className="h-3 w-3" aria-hidden />
                  {source.enabled ? '停用' : '启用'}
                </button>
                <button type="button" onClick={() => handleDelete(source)} disabled={busy !== ''} className="inline-flex h-7 items-center gap-1 rounded-lg bg-background px-2 text-[11px] font-medium text-red-600 disabled:opacity-50 dark:text-red-400">
                  <Trash2 className="h-3 w-3" aria-hidden />
                  删除
                </button>
              </div>
            ))
          )}
        </section>
      </DialogContent>
    </Dialog>
  )
}