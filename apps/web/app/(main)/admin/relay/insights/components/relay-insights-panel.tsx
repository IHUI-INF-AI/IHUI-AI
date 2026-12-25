// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { formatDate } from '@/lib/date-utils'
import { useTranslations } from 'next-intl'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, RefreshCw, Route } from 'lucide-react'
import { Button, Card, CardContent, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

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

export function RelayInsightsPanel() {
  const t = useTranslations('admin.relayInsights')
  const fmtValue = (v: unknown) =>
    typeof v === 'boolean' ? (v ? t('on') : t('off')) : String(v ?? '—')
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
      setPlanErr(toFriendlyOr(e, t('actionFailed')))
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
          <h2 className="text-body font-medium">{t('title')}</h2>
          <p className="text-label text-muted-foreground">{t('desc')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={refreshAll} disabled={refreshing}>
          <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          {t('refresh')}
        </Button>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body font-medium">{t('quotaTitle')}</span>
            {quota?.generatedAt ? (
              <span className="text-label text-muted-foreground">
                {t('generatedAt', { time: formatDate(new Date(quota.generatedAt)) })}
              </span>
            ) : null}
          </div>
          {quotaQ.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('loading')}
            </div>
          ) : quotaQ.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(quotaQ.error)}</p>
          ) : (
            <div className="space-y-2 text-label">
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {quota?.accounts.length === 0 ? (
                  <span className="text-muted-foreground">{t('accountsEmpty')}</span>
                ) : (
                  quota?.accounts.map((a) => (
                    <div key={a.providerCode} className="rounded-md bg-muted/40 p-2">
                      <div className="font-medium">{a.providerCode}</div>
                      <div className="text-muted-foreground">
                        {t('accountSummary', {
                          total: a.accounts.total,
                          enabled: a.accounts.enabled,
                          schedulable: a.accounts.schedulable,
                        })}
                      </div>
                      <div className="text-muted-foreground">
                        {t('creditSummary', {
                          known: a.credit.known,
                          unknown: a.credit.unknown,
                          total: a.credit.remainingTotal ?? '—',
                          min: a.credit.minRemaining ?? '—',
                        })}
                      </div>
                      <div
                        className={
                          a.expiringIn24h > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-muted-foreground'
                        }
                      >
                        {t('expiring24h', { count: a.expiringIn24h })}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="rounded-md bg-muted/40 p-2">
                <span className="font-medium">{t('keyPoolLabel')}</span>
                {t('keyPoolSummary', {
                  known: quota?.keyPool.balance.known ?? 0,
                  unlimited: quota?.keyPool.balance.unlimited ?? 0,
                  total: quota?.keyPool.balance.totalCents ?? '—',
                  providers: quota?.keyPool.providers.length ?? 0,
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="text-body font-medium">{t('routeTitle')}</div>
          <Textarea
            value={sample}
            onChange={(e) => setSample(e.target.value)}
            rows={2}
            maxLength={8000}
            placeholder={t('samplePlaceholder')}
            aria-label={t('sampleAria')}
            className="w-full rounded-md bg-background p-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          />
          {groupsQ.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('loading')}
            </div>
          ) : groupsQ.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(groupsQ.error)}</p>
          ) : groups.length === 0 ? (
            <p className="text-label text-muted-foreground">{t('noGroups')}</p>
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
                      {t('livePreview')}
                    </Button>
                  </div>
                  <div className="text-muted-foreground">
                    {t('groupMeta', {
                      slug: g.slug,
                      strategy: g.strategy,
                      count: g.members?.length ?? 0,
                    })}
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
                  ? t('intent', {
                      tier: plan.intent.tier,
                      score: plan.intent.score,
                      source: plan.intent.source ?? t('rules'),
                    }) + (plan.intent.model ? ` / ${plan.intent.model}` : '')
                  : ''}
              </div>
              {plan.intent?.signals?.length ? (
                <div className="text-muted-foreground">
                  {t('signals', { signals: plan.intent.signals.join(t('listSep')) })}
                </div>
              ) : null}
              <div>
                {t('attemptOrder', {
                  list: plan.ordered.length
                    ? plan.ordered.map((m, i) => `${i + 1}. ${m.model}`).join(' → ')
                    : t('noSchedulable'),
                })}
              </div>
              <div className="text-muted-foreground">
                {t('memberScores', {
                  list:
                    plan.members.map((m) => `${m.model}=${m.score ?? '—'}`).join(t('scoreSep')) ||
                    '—',
                })}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body font-medium">{t('poolTitle')}</span>
            {poolQ.isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
            ) : pool ? (
              <>
                <span className="rounded bg-sky-500/10 px-2 py-0.5 text-label text-sky-600 dark:text-sky-400">
                  {pool.policy?.strategy ?? '—'}
                </span>
                <span className="text-label text-muted-foreground">
                  {t('deviated', { count: pool.deviatedKnobs })}
                  {pool.invalidEnvKnobs > 0
                    ? t('invalidFallback', { count: pool.invalidEnvKnobs })
                    : ''}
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
                  {t('registryIncomplete', {
                    missing: pool.missingKnobs.join(t('listSep')) || t('none'),
                    orphans: pool.orphanKnobs.join(t('listSep')) || t('none'),
                  })}
                </p>
              ) : null}
              <div className="grid gap-2 text-label md:grid-cols-2 xl:grid-cols-3">
                {pool.knobs.map((k) => (
                  <div key={k.name} className="rounded-md bg-muted/40 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{k.envKey}</span>
                      {k.invalidEnv ? (
                        <span className="rounded bg-red-500/10 px-1.5 py-0.5 text-red-600 dark:text-red-400">
                          {t('dirtyFallback')}
                        </span>
                      ) : k.differsFromDefault ? (
                        <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-600 dark:text-sky-400">
                          {t('changed')}
                        </span>
                      ) : null}
                    </div>
                    <div>
                      {t('effectiveDefault', {
                        effective: fmtValue(k.effective),
                        def: fmtValue(k.defaultValue),
                      })}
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
