// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { formatDate } from '@/lib/date-utils'
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RefreshCw, Route } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface QuotaOverview {
  generatedAt: string
  accounts: Array<{
    providerCode: string
    accounts: { total: number; enabled: number; schedulable: number }
    credit: {
      known: number
      unknown: number
      remainingTotal: number | null
      minRemaining: number | null
    }
    expiringIn24h: number
  }>
  keyPool: {
    providers: Array<{
      providerCode: string
      keys: { total: number; enabled: number; schedulable: number }
    }>
    balance: { known: number; unlimited: number; totalCents: number | null }
  }
}

interface PoolPolicyView {
  knobs: Array<{
    name: string
    envKey: string
    kind: string
    effective: unknown
    defaultValue: unknown
    differsFromDefault: boolean
    rawEnv?: string
    invalidEnv: boolean
    description: string
  }>
  registryComplete: boolean
  policy?: { strategy?: string }
  missingKnobs: string[]
  orphanKnobs: string[]
  deviatedKnobs: number
  invalidEnvKnobs: number
  allDefault: boolean
  hint?: string
}

interface RoutingGroupRow {
  id: string
  slug: string
  displayName?: string | null
  strategy: string
  remark?: string | null
  enabled?: boolean
  members?: Array<{
    id?: string
    model: string
    priority?: number
    weight?: number
    enabled?: boolean
  }>
}

interface PlanPreview {
  slug: string
  strategy: string
  intent: {
    tier: string
    score: number
    signals: string[]
    source?: string
    model?: string
  } | null
  ordered: Array<{ model: string; priority?: number; weight?: number; enabled?: boolean }>
  members: Array<{
    model: string
    priority: number
    weight: number
    score: number | null
    metric: Record<string, unknown> | null
  }>
}

const QUOTA_KEY = ['admin', 'relay', 'quota-overview'] as const
const POOL_KEY = ['admin', 'relay', 'pool-policy-view'] as const
const GROUPS_KEY = ['admin', 'relay', 'routing-groups-view'] as const

const fmtValue = (v: unknown) => (typeof v === 'boolean' ? (v ? '开' : '关') : String(v ?? '—'))

export function RelayInsightsPanel() {
  const [sample, setSample] = React.useState('')
  const [plan, setPlan] = React.useState<PlanPreview | null>(null)
  const [planBusy, setPlanBusy] = React.useState('')
  const [planErr, setPlanErr] = React.useState('')

  const quotaQ = useQuery({
    queryKey: QUOTA_KEY,
    queryFn: async () => {
      const r = await fetchApi<QuotaOverview>('/api/admin/relay/quota-overview')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })
  const poolQ = useQuery({
    queryKey: POOL_KEY,
    queryFn: async () => {
      const r = await fetchApi<PoolPolicyView>('/api/admin/relay/pool-policy')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })
  const groupsQ = useQuery({
    queryKey: GROUPS_KEY,
    queryFn: async () => {
      const r = await fetchApi<{ list: RoutingGroupRow[] }>('/api/admin/relay/routing-groups')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const refreshAll = () => {
    void quotaQ.refetch()
    void poolQ.refetch()
    void groupsQ.refetch()
  }

  const runPlan = async (slug: string) => {
    setPlanBusy(slug)
    setPlanErr('')
    try {
      const messages = sample.trim() ? [{ role: 'user', content: sample.trim() }] : []
      const r = await fetchApi<PlanPreview>(
        `/api/admin/relay/routing-groups/${encodeURIComponent(slug)}/plan`,
        { method: 'POST', body: JSON.stringify({ messages }) },
      )
      if (!r.success) throw apiFailureToError(r)
      setPlan(r.data)
    } catch (e) {
      setPlanErr(errorMessageOr(e, String(e)))
    } finally {
      setPlanBusy('')
    }
  }

  const quota = quotaQ.data
  const pool = poolQ.data
  const groups = groupsQ.data?.list ?? []
  const refreshing = quotaQ.isFetching || poolQ.isFetching || groupsQ.isFetching

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-body font-medium">网关洞察</h2>
          <p className="text-label text-muted-foreground">
            配额总览、路由组实时预览、号池选号策略与隐私脱敏状态（配置改 .env 后重启 api 生效）。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={refreshAll} disabled={refreshing}>
          <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          刷新网关洞察
        </Button>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body font-medium">配额总览</span>
            {quota?.generatedAt ? (
              <span className="text-label text-muted-foreground">
                生成于 {formatDate(new Date(quota.generatedAt))}
              </span>
            ) : null}
          </div>
          {quotaQ.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载中...
            </div>
          ) : quotaQ.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(quotaQ.error)}</p>
          ) : (
            <div className="space-y-2 text-label">
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {quota?.accounts.length === 0 ? (
                  <span className="text-muted-foreground">账号池暂无数据</span>
                ) : (
                  quota?.accounts.map((a) => (
                    <div key={a.providerCode} className="rounded-md bg-muted/40 p-2">
                      <div className="font-medium">{a.providerCode}</div>
                      <div className="text-muted-foreground">
                        账号 {a.accounts.total} · 启用 {a.accounts.enabled} · 可调度{' '}
                        {a.accounts.schedulable}
                      </div>
                      <div className="text-muted-foreground">
                        积分：已知 {a.credit.known} / 未知 {a.credit.unknown} · 合计{' '}
                        {a.credit.remainingTotal ?? '—'} · 最低 {a.credit.minRemaining ?? '—'}
                      </div>
                      <div
                        className={
                          a.expiringIn24h > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-muted-foreground'
                        }
                      >
                        24 小时内到期 {a.expiringIn24h} 个
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="rounded-md bg-muted/40 p-2">
                <span className="font-medium">API Key 池：</span>
                已知余额 {quota?.keyPool.balance.known ?? 0} · 不限额度{' '}
                {quota?.keyPool.balance.unlimited ?? 0} · 合计余额（分）
                {quota?.keyPool.balance.totalCents ?? '—'} · Provider 数{' '}
                {quota?.keyPool.providers.length ?? 0}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="text-body font-medium">路由组实时预览（不发上游请求）</div>
          <textarea
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            rows={2}
            maxLength={8000}
            placeholder="可选：模拟本轮用户输入，intent 策略据此判断复杂度"
            aria-label="模拟本轮输入"
            className="w-full rounded-md bg-background p-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          />
          {groupsQ.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载中...
            </div>
          ) : groupsQ.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(groupsQ.error)}</p>
          ) : groups.length === 0 ? (
            <p className="text-label text-muted-foreground">暂无路由组，可在路由组管理里新建。</p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((g) => (
                <div key={g.id} className="rounded-md bg-muted/40 p-2 text-label">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{g.displayName || g.slug}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!!planBusy}
                      onClick={() => void runPlan(g.slug)}
                    >
                      {planBusy === g.slug ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <Route className="h-3.5 w-3.5" aria-hidden />
                      )}
                      实时预览
                    </Button>
                  </div>
                  <div className="text-muted-foreground">
                    slug：{g.slug} · 策略：{g.strategy} · 成员 {g.members?.length ?? 0}
                  </div>
                  {g.remark ? <div className="text-muted-foreground">{g.remark}</div> : null}
                </div>
              ))}
            </div>
          )}
          {planErr ? <p className="text-label text-destructive">{planErr}</p> : null}
          {plan ? (
            <div className="space-y-1 rounded-md bg-muted/40 p-2 text-label">
              <div className="font-medium">
                {plan.slug} · {plan.strategy}
                {plan.intent
                  ? ` · 意图 ${plan.intent.tier}（${plan.intent.score} 分，${plan.intent.source ?? '规则'}${plan.intent.model ? ` / ${plan.intent.model}` : ''}）`
                  : ''}
              </div>
              {plan.intent?.signals?.length ? (
                <div className="text-muted-foreground">
                  判定依据：{plan.intent.signals.join('、')}
                </div>
              ) : null}
              <div>
                尝试顺序：
                {plan.ordered.length
                  ? plan.ordered.map((m, i) => `${i + 1}. ${m.model}`).join(' → ')
                  : '无可调度成员'}
              </div>
              <div className="text-muted-foreground">
                成员打分：
                {plan.members.map((m) => `${m.model}=${m.score ?? '—'}`).join('；') || '—'}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body font-medium">号池选号策略</span>
            {poolQ.isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
            ) : pool ? (
              <>
                <span className="rounded bg-sky-500/10 px-2 py-0.5 text-label text-sky-600 dark:text-sky-400">
                  {pool.policy?.strategy ?? '—'}
                </span>
                <span className="text-label text-muted-foreground">
                  偏离默认 {pool.deviatedKnobs} 项
                  {pool.invalidEnvKnobs > 0 ? ` · 脏值回落 ${pool.invalidEnvKnobs} 项` : ''}
                </span>
              </>
            ) : null}
          </div>
          {poolQ.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(poolQ.error)}</p>
          ) : pool ? (
            <>
              {!pool.registryComplete ? (
                <p className="text-label text-amber-600 dark:text-amber-400">
                  策略登记不完整：缺 {pool.missingKnobs.join('、') || '无'}；多余{' '}
                  {pool.orphanKnobs.join('、') || '无'}
                </p>
              ) : null}
              <div className="grid gap-2 text-label md:grid-cols-2 xl:grid-cols-3">
                {pool.knobs.map((k) => (
                  <div key={k.name} className="rounded-md bg-muted/40 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{k.envKey}</span>
                      {k.invalidEnv ? (
                        <span className="rounded bg-red-500/10 px-1.5 py-0.5 text-red-600 dark:text-red-400">
                          脏值回落
                        </span>
                      ) : k.differsFromDefault ? (
                        <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-600 dark:text-sky-400">
                          已改
                        </span>
                      ) : null}
                    </div>
                    <div>
                      生效：{fmtValue(k.effective)} · 默认：{fmtValue(k.defaultValue)}
                    </div>
                    <div className="text-muted-foreground">{k.description}</div>
                  </div>
                ))}
              </div>
              {pool.hint ? <p className="text-label text-muted-foreground">{pool.hint}</p> : null}
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
