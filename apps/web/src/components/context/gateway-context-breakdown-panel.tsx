// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 用量 › 上下文拆解面板（2026-12-21，对标 Magpie context breakdown）。
 * 展示最近 10 条网关请求的上下文分桶估算（仅内存快照）+ 按智能体汇总的省油分与标签。
 * 2026-12-27 P14：管理端（全局）与开发者自助页（仅本人）共用这一份视图组件，
 * 仅通过 apiBase / queryKey 区分取数入口，不再复制第二套面板。
 */
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Gauge, Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent, StatusPill } from '@ihui/ui-react'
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

interface GatewayContextBreakdownPanelProps {
  /** 取数端点：管理端看全局，开发者页只看当前登录用户自己的最近请求。 */
  apiBase?: string
  queryKey?: readonly unknown[]
  enabled?: boolean
}

export function GatewayContextBreakdownPanel({
  apiBase = '/api/admin/relay/context-breakdown',
  queryKey = ['admin', 'relay', 'context-breakdown'],
  enabled = true,
}: GatewayContextBreakdownPanelProps = {}) {
  const t = useTranslations('admin.contextBreakdownPanel')
  const q = useQuery({
    queryKey,
    enabled,
    queryFn: async () => {
      const r = await fetchApi<View>(apiBase)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })
  const view = q.data
  const labelOf = (key: Category) => view?.categories.find((c) => c.key === key)?.label ?? key

  return (
    <div className="space-y-3" data-testid="gateway-context-breakdown-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-body font-medium">
            <Gauge className="h-4 w-4" aria-hidden />
            {t('title')}
          </h2>
          <p className="text-label text-muted-foreground">
            {t('desc', { max: view?.maxEntries ?? 10 })}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void q.refetch()}
          disabled={q.isFetching}
        >
          <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          {t('refresh')}
        </Button>
      </div>

      {q.isLoading ? (
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </div>
      ) : q.error ? (
        <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
      ) : (
        <>
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-2 p-3">
              <div className="text-body font-medium">{t('agentsTitle')}</div>
              {(view?.agents.length ?? 0) === 0 ? (
                <p className="text-label text-muted-foreground">{t('emptyAgents')}</p>
              ) : (
                <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                  {view?.agents.map((a) => (
                    <div key={a.agent} className="space-y-1 rounded-md bg-muted/40 p-2 text-label">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{a.agent}</span>
                        <StatusPill
                          className={`rounded-md px-2 py-0.5 text-label ${scoreClass(a.score)}`}
                        >
                          {t('score', { score: a.score })}
                        </StatusPill>
                      </div>
                      <div className="text-muted-foreground">
                        {t('stats', {
                          requests: a.requests,
                          avg: fmtTokens(a.avgTokens),
                          max: fmtTokens(a.maxTokens),
                        })}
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
                <span className="text-body font-medium">{t('recent')}</span>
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
                <p className="text-label text-muted-foreground">{t('emptyEntries')}</p>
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
                            {t('points', { score: e.score })}
                          </span>
                        </span>
                      </div>
                      <div
                        className="flex h-2 w-full overflow-hidden rounded-xs bg-background"
                        role="img"
                        aria-label={t('ariaComposition', {
                          items: e.buckets
                            .map((b) => `${labelOf(b.category)} ${b.tokens} token`)
                            .join(t('separator')),
                        })}
                      >
                        {e.buckets.map((b) =>
                          b.share > 0 ? (
                            <span
                              key={b.category}
                              className={BUCKET_COLOR[b.category]}
                              style={{ width: `${b.share}%` }}
                              data-tooltip={t('bucketTitle', {
                                label: labelOf(b.category),
                                tokens: b.tokens,
                                share: b.share,
                              })}
                            />
                          ) : null,
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                        {e.buckets
                          .filter((b) => b.tokens > 0)
                          .map((b) => (
                            <span key={b.category}>
                              {t('bucketItem', {
                                label: labelOf(b.category),
                                tokens: fmtTokens(b.tokens),
                                share: b.share,
                              })}
                            </span>
                          ))}
                      </div>
                      {e.topItems.length > 0 ? (
                        <div className="text-muted-foreground">
                          {t('topPrefix')}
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
