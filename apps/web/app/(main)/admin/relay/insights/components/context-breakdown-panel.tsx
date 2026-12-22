// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 用量 › 上下文拆解面板（2026-12-21，对标 Magpie context breakdown）。
 * 展示最近 10 条网关请求的上下文分桶估算（仅内存快照）+ 按智能体汇总的省油分与标签。
 */
import { useQuery } from '@tanstack/react-query'
import { Gauge, Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

type Category = 'system' | 'tools' | 'instructions' | 'files' | 'toolOutputs' | 'conversation'

interface Bucket {
  category: Category
  tokens: number
  share: number
}

interface TopItem {
  category: Category
  label: string
  tokens: number
}

interface Entry {
  id: string
  at: string
  model: string
  agent: string
  endpoint: string
  totalTokens: number
  score: number
  labels: string[]
  buckets: Bucket[]
  topItems: TopItem[]
}

interface AgentRow {
  agent: string
  requests: number
  avgTokens: number
  maxTokens: number
  score: number
  labels: string[]
  lastAt: string
}

interface View {
  entries: Entry[]
  agents: AgentRow[]
  categories: Array<{ key: Category; label: string }>
  maxEntries: number
}

const BUCKET_COLOR: Record<Category, string> = {
  system: 'bg-sky-500',
  tools: 'bg-violet-500',
  instructions: 'bg-amber-500',
  files: 'bg-emerald-500',
  toolOutputs: 'bg-rose-500',
  conversation: 'bg-slate-400',
}

function scoreClass(score: number): string {
  if (score >= 80) return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
  if (score >= 50) return 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
  return 'bg-red-500/10 text-red-600 dark:text-red-400'
}

function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

export function ContextBreakdownPanel() {
  const q = useQuery({
    queryKey: ['admin', 'relay', 'context-breakdown'],
    queryFn: async () => {
      const r = await fetchApi<View>('/api/admin/relay/context-breakdown')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })
  const view = q.data
  const labelOf = (key: Category) => view?.categories.find((c) => c.key === key)?.label ?? key

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-body font-medium">
            <Gauge className="h-4 w-4" aria-hidden />
            用量 › 上下文拆解
          </h2>
          <p className="text-label text-muted-foreground">
            只保留最近 {view?.maxEntries ?? 10}{' '}
            条网关请求（仅内存估算，不落库全文）：拆出系统提示词、工具定义、指令与技能、文件、其他工具输出、对话各占多少，并按智能体打
            0-100 省油分。
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void q.refetch()}
          disabled={q.isFetching}
        >
          <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          刷新拆解
        </Button>
      </div>

      {q.isLoading ? (
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          加载中...
        </div>
      ) : q.error ? (
        <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
      ) : (
        <>
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-2 p-3">
              <div className="text-body font-medium">按智能体汇总</div>
              {(view?.agents.length ?? 0) === 0 ? (
                <p className="text-label text-muted-foreground">
                  还没有网关请求经过，发一条对话或调一次接口后再看。
                </p>
              ) : (
                <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                  {view?.agents.map((a) => (
                    <div key={a.agent} className="space-y-1 rounded-md bg-muted/40 p-2 text-label">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{a.agent}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-label ${scoreClass(a.score)}`}
                        >
                          省油分 {a.score}
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        请求 {a.requests} 次 · 平均 {fmtTokens(a.avgTokens)} · 峰值{' '}
                        {fmtTokens(a.maxTokens)} token
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {a.labels.map((l) => (
                          <span
                            key={l}
                            className="rounded bg-background px-1.5 py-0.5 text-label text-muted-foreground"
                          >
                            {l}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="min-[640px]:p-3 space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-body font-medium">最近请求</span>
                <div className="flex flex-wrap gap-2 text-label text-muted-foreground">
                  {(view?.categories ?? []).map((c) => (
                    <span key={c.key} className="inline-flex items-center gap-1">
                      <span className={`h-2 w-2 rounded-xs ${BUCKET_COLOR[c.key]}`} aria-hidden />
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
              {(view?.entries.length ?? 0) === 0 ? (
                <p className="text-label text-muted-foreground">暂无最近请求快照。</p>
              ) : (
                <div className="space-y-2">
                  {view?.entries.map((e) => (
                    <div key={e.id} className="space-y-1.5 rounded-md bg-muted/40 p-2 text-label">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">
                          {e.agent} · {e.model}
                          <span className="ml-2 font-normal text-muted-foreground">
                            {e.endpoint}
                          </span>
                        </span>
                        <span className="flex items-center gap-2 text-muted-foreground">
                          {new Date(e.at).toLocaleTimeString('zh-CN')}
                          <span className="font-medium text-foreground">
                            {fmtTokens(e.totalTokens)} token
                          </span>
                          <span className={`rounded-md px-2 py-0.5 ${scoreClass(e.score)}`}>
                            {e.score} 分
                          </span>
                        </span>
                      </div>
                      <div
                        className="flex h-2 w-full overflow-hidden rounded-xs bg-background"
                        role="img"
                        aria-label={`上下文构成：${e.buckets.map((b) => `${labelOf(b.category)} ${b.tokens} token`).join('，')}`}
                      >
                        {e.buckets.map((b) =>
                          b.share > 0 ? (
                            <span
                              key={b.category}
                              className={BUCKET_COLOR[b.category]}
                              style={{ width: `${b.share}%` }}
                              title={`${labelOf(b.category)} ${b.tokens} token（${b.share}%）`}
                            />
                          ) : null,
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                        {e.buckets
                          .filter((b) => b.tokens > 0)
                          .map((b) => (
                            <span key={b.category}>
                              {labelOf(b.category)} {fmtTokens(b.tokens)}（{b.share}%）
                            </span>
                          ))}
                      </div>
                      {e.topItems.length > 0 ? (
                        <div className="text-muted-foreground">
                          大头：
                          {e.topItems
                            .slice(0, 3)
                            .map((t) => `${t.label} ${fmtTokens(t.tokens)}`)
                            .join(' · ')}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-1">
                        {e.labels.map((l) => (
                          <span
                            key={l}
                            className="rounded bg-background px-1.5 py-0.5 text-muted-foreground"
                          >
                            {l}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
