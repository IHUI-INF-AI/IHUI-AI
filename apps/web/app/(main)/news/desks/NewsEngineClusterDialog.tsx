// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { GitMerge, Loader2, Lock, Trash2, WandSparkles } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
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

const RELATION_LABEL: Record<string, string> = {
  same_event: '同事件',
  follow_up: '后续进展',
  unrelated: '无关系',
}

function formatTime(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('zh-CN', { hour12: false })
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
        fetchApi<{ candidates: ClusterCandidateView[] }>('/api/admin/news/clusters/candidates?limit=30'),
        fetchApi<{ overrides: ClusterOverrideView[] }>('/api/admin/news/clusters/overrides?limit=30'),
      ])
      if (!candRes.success) throw new Error(candRes.error || '读取事件候选对失败')
      setCandidates(candRes.data.candidates)
      setOverrides(overrideRes.success ? overrideRes.data.overrides : [])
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

  async function handleTriage() {
    setBusy('triage')
    setMessage('')
    try {
      const res = await fetchApi<TriageSummary>('/api/admin/news/clusters/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classifyModel, reviewModel, budgetLimit: budget, limit: 30 }),
      })
      if (!res.success) throw new Error(res.error || '模型复核失败')
      setTriage(res.data)
      setTone(res.data.status === 'completed' ? 'ok' : 'warn')
      setMessage(
        res.data.status === 'completed'
          ? `模型三分类完成：处理 ${res.data.processed} 对，复核 ${res.data.reviewed} 对，写入 ${res.data.persisted} 对`
          : res.data.errors[0] ?? '未执行',
      )
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '模型复核失败')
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
        body: JSON.stringify({ articleId, action, anchorArticleId, note: 'Web 事件聚簇治理面板人工锁定' }),
      })
      if (!res.success) throw new Error(res.error || '保存归属锁定失败')
      setTone('ok')
      setMessage(action === 'force_join' ? '已强制并入同一事件，刷新后生效' : '已强制单独成簇，刷新后生效')
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '保存归属锁定失败')
    } finally {
      setBusy('')
    }
  }

  async function removeOverride(articleId: string) {
    setBusy(articleId)
    try {
      const res = await fetchApi(`/api/admin/news/clusters/overrides/${articleId}`, { method: 'DELETE' })
      if (!res.success) throw new Error(res.error || '解除锁定失败')
      setTone('ok')
      setMessage('已解除人工锁定，恢复规则与模型自动聚簇')
      await loadAll()
      onDone?.()
    } catch (err) {
      setTone('warn')
      setMessage(err instanceof Error ? err.message : '解除锁定失败')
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
            事件聚簇治理
          </DialogTitle>
          <DialogDescription>
            标题与共享实义词候选召回 → 规则三分类 → 模型三分类与复核 → 人工归属锁定；所有改动保存后事件榜实时生效
          </DialogDescription>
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
              <h3 className="text-body-sm font-semibold">模型三分类与复核</h3>
              <p className="text-caption text-muted-foreground">只处理尚未缓存的可疑候选对；低置信度自动交复核模型二次判定</p>
            </div>
            <button
              type="button"
              disabled={busy === 'triage' || !classifyModel.trim()}
              onClick={() => void handleTriage()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-caption font-medium text-background disabled:opacity-50"
            >
              {busy === 'triage' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <WandSparkles className="h-3.5 w-3.5" aria-hidden />}
              运行模型三分类
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="space-y-1 text-caption text-muted-foreground">
              分类模型
              <input
                value={classifyModel}
                onChange={(e) => setClassifyModel(e.target.value)}
                placeholder="例如 trae/deepseek-v4.1-flash-1214"
                className="h-8 w-full rounded-lg bg-background px-2 text-body-sm text-foreground outline-none ring-1 ring-border focus:ring-2 focus:ring-primary/40"
              />
            </label>
            <label className="space-y-1 text-caption text-muted-foreground">
              复核模型
              <input
                value={reviewModel}
                onChange={(e) => setReviewModel(e.target.value)}
                placeholder="留空则不复核"
                className="h-8 w-full rounded-lg bg-background px-2 text-body-sm text-foreground outline-none ring-1 ring-border focus:ring-2 focus:ring-primary/40"
              />
            </label>
            <label className="space-y-1 text-caption text-muted-foreground">
              调用预算上限
              <input
                type="number"
                min={1}
                max={120}
                value={budget}
                onChange={(e) => setBudget(Math.max(1, Number(e.target.value) || 1))}
                className="h-8 w-full rounded-lg bg-background px-2 text-body-sm tabular-nums text-foreground outline-none ring-1 ring-border focus:ring-2 focus:ring-primary/40"
              />
            </label>
          </div>
          {triage ? (
            <p className="text-caption text-muted-foreground">
              候选 {triage.candidates} 对 · 已处理 {triage.processed} 对 · 模型调用 {triage.modelCalls}/{triage.budgetLimit}
              {triage.budgetExceeded ? ' · 已触发预算熔断' : ''}
            </p>
          ) : null}
        </section>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-body-sm font-semibold">可疑同事件候选对</h3>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="rounded-md bg-muted px-2 py-1 text-caption font-medium text-foreground hover:bg-accent disabled:opacity-60"
            >
              {loading ? '刷新中…' : '刷新候选'}
            </button>
          </div>
          {candidates.length === 0 && !loading ? (
            <p className="rounded-xl bg-muted/30 p-4 text-caption text-muted-foreground">当前 7 天报道中没有需要人工判定的可疑候选对。</p>
          ) : null}
          <ul className="space-y-2">
            {candidates.map((c) => (
              <li key={c.pairKey} className="rounded-xl bg-muted/30 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-badge">
                  <span className="rounded-md bg-foreground px-1.5 py-0.5 font-medium text-background">
                    规则：{RELATION_LABEL[c.heuristicRelation] ?? c.heuristicRelation}
                  </span>
                  {c.cachedRelation ? (
                    <span className="rounded-md bg-primary/12 px-1.5 py-0.5 font-medium text-primary">
                      模型：{RELATION_LABEL[c.cachedRelation]}{c.reviewed ? ' · 已复核' : ''}
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">相似度 {Math.round(c.similarity * 100)}%</span>
                  <span className="text-muted-foreground">共享实义词 {c.sharedEntities}</span>
                  <span className="text-muted-foreground">相隔 {c.timeGapHours} 小时</span>
                </div>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  <div className="rounded-lg bg-background p-2">
                    <p className="text-badge text-muted-foreground">{c.articleASource} · {formatTime(c.articleAPublishedAt)}</p>
                    <p className="line-clamp-2 text-caption font-medium text-foreground">{c.articleATitle}</p>
                  </div>
                  <div className="rounded-lg bg-background p-2">
                    <p className="text-badge text-muted-foreground">{c.articleBSource} · {formatTime(c.articleBPublishedAt)}</p>
                    <p className="line-clamp-2 text-caption font-medium text-foreground">{c.articleBTitle}</p>
                  </div>
                </div>
                {c.cachedReason || c.reason ? (
                  <p className="mt-1.5 text-caption text-muted-foreground">
                    {c.cachedReason ? `模型理由：${c.cachedReason}` : `规则理由：${c.reason}`}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy === c.articleBId || busy === c.articleAId}
                    onClick={() => void saveOverride(c.articleBId, 'force_join', c.articleAId)}
                    className="rounded-md bg-emerald-500/12 px-2 py-1 text-caption font-medium text-emerald-700 hover:bg-emerald-500/18 disabled:opacity-50 dark:text-emerald-300"
                  >
                    B 强制并入 A
                  </button>
                  <button
                    type="button"
                    disabled={busy === c.articleBId || busy === c.articleAId}
                    onClick={() => void saveOverride(c.articleAId, 'force_join', c.articleBId)}
                    className="rounded-md bg-emerald-500/12 px-2 py-1 text-caption font-medium text-emerald-700 hover:bg-emerald-500/18 disabled:opacity-50 dark:text-emerald-300"
                  >
                    A 强制并入 B
                  </button>
                  <button
                    type="button"
                    disabled={busy === c.articleBId}
                    onClick={() => void saveOverride(c.articleBId, 'force_isolate')}
                    className="rounded-md bg-amber-500/12 px-2 py-1 text-caption font-medium text-amber-700 hover:bg-amber-500/18 disabled:opacity-50 dark:text-amber-300"
                  >
                    强制隔离 B
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-body-sm font-semibold">已有人工归属锁定</h3>
          {overrides.length === 0 ? (
            <p className="rounded-xl bg-muted/30 p-4 text-caption text-muted-foreground">还没有人工锁定；强制合并或隔离后会出现在这里，可随时解除。</p>
          ) : (
            <ul className="space-y-1.5">
              {overrides.map((o) => (
                <li key={o.articleId} className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/30 px-3 py-2 text-caption">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden />
                  <span className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                    {o.action === 'force_join' ? '强制合并' : '强制隔离'}
                  </span>
                  <span className="min-w-0 flex-1 font-medium text-foreground">{o.articleTitle}</span>
                  {o.anchorTitle ? (
                    <span className="min-w-0 flex-[1.4] text-muted-foreground">锚点：{o.anchorTitle}</span>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy === o.articleId}
                    onClick={() => void removeOverride(o.articleId)}
                    className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-caption text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden />
                    解除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  )
}