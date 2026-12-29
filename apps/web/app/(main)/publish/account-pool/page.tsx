// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 发布账号池(2026-11-25)。
 *
 * 一个入口回答三件事:
 *   1. 每个平台有几个号、几个活着(不是"cookie 名还在"的假活);
 *   2. 下一轮体检什么时候跑、上次为什么失败;
 *   3. 掉了的号在这里一键重扫,扫完自动回池。
 *
 * 数据源: GET /api/publish/pools(+ /{id} 取成员)。取号在发布任务里自动发生,
 * 本页只做管理,不代替发布。
 */

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import {
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Plus,
  Activity,
  Clock3,
  QrCode,
  type LucideIcon,
} from 'lucide-react'
import { Loading, Button, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { AiAssistButton } from '@/components/ai/ai-assist'
import {
  listPublishPools,
  bootstrapPublishPools,
  getPublishPool,
  probePublishPool,
  probePublishAccount,
  getPublishKeeperStatus,
  type PublishPool,
  type PublishPoolMember,
} from '@ihui/api-client'
import { PlatformIcon } from '@/components/publish/platform-icon'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { PageShell } from '@/components/common'

/** 重新授权扫码弹窗仅在点击重新授权时按需加载。 */
const ScanLoginDialog = dynamic(
  () => import('../accounts/ScanLoginDialog').then((m) => m.ScanLoginDialog),
  { loading: () => null },
)
import { Tooltip } from '@/components/feedback'

type KeeperStatus = {
  enabled: boolean
  active: boolean
  tickSeconds: number
  intervalMinutes: number
  concurrency: number
  timeoutSeconds: number
  lastTickAt: string | null
  lastError: string | null
}

const POOL_STATUS: Record<string, { labelKey: string; className: string; icon: LucideIcon }> = {
  healthy: {
    labelKey: 'poolHealthy',
    className: 'text-emerald-600 bg-emerald-50',
    icon: ShieldCheck,
  },
  degraded: {
    labelKey: 'poolDegraded',
    className: 'text-amber-600 bg-amber-50',
    icon: ShieldAlert,
  },
  empty: {
    labelKey: 'poolEmpty',
    className: 'text-muted-foreground bg-muted border-line-container',
    icon: ShieldX,
  },
  pending: {
    labelKey: 'poolPending',
    className: 'text-sky-600 bg-sky-50',
    icon: Clock3,
  },
  paused: {
    labelKey: 'poolPaused',
    className: 'text-muted-foreground bg-muted border-line-container',
    icon: ShieldX,
  },
  active: {
    labelKey: 'poolActive',
    className: 'text-emerald-600 bg-emerald-50',
    icon: ShieldCheck,
  },
}

const SESSION_STATUS: Record<string, { labelKey: string; className: string }> = {
  healthy: { labelKey: 'onlineShort', className: 'text-emerald-600 bg-emerald-50' },
  unknown: { labelKey: 'unknown', className: 'text-muted-foreground bg-muted' },
  degraded: { labelKey: 'abnormal', className: 'text-amber-600 bg-amber-50' },
  expiring: { labelKey: 'expiring', className: 'text-amber-600 bg-amber-50' },
  reauth_required: { labelKey: 'reauth', className: 'text-rose-600 bg-rose-50' },
}

type PoolTranslate = ReturnType<typeof useTranslations>

const PLATFORM_KEYS: Record<string, string> = {
  wechat: 'platformWechat',
  douyin: 'platformDouyin',
  kuaishou: 'platformKuaishou',
  xiaohongshu: 'platformXiaohongshu',
  weibo: 'platformWeibo',
  csdn: 'platformCsdn',
  juejin: 'platformJuejin',
  shipinhao: 'platformShipinhao',
  zhihu: 'platformZhihu',
  bilibili: 'platformBilibili',
  toutiao: 'platformToutiao',
  baijiahao: 'platformBaijiahao',
  qq: 'platformQq',
  netease: 'platformNetease',
  cnblogs: 'platformCnblogs',
  jianshu: 'platformJianshu',
  oschina: 'platformOschina',
  youtube: 'platformYoutube',
}

function fmt(value: string | null | undefined, locale: string): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(locale, { hour12: false })
}

function relative(value: string | null | undefined, t: PoolTranslate): string {
  if (!value) return '—'
  const diff = Date.now() - new Date(value).getTime()
  if (Number.isNaN(diff)) return '—'
  const min = Math.round(diff / 60000)
  if (min < 1) return t('justNow')
  if (min < 60) return t('minutesAgo', { n: min })
  const h = Math.round(min / 60)
  if (h < 24) return t('hoursAgo', { n: h })
  return t('daysAgo', { n: Math.round(h / 24) })
}

function poolName(platform: string, t: PoolTranslate): string {
  const key = PLATFORM_KEYS[platform]
  return key ? t(key) : platform
}

export default function AccountPoolPage() {
  const t = useTranslations('publishAccountPool')
  const locale = useLocale()
  const router = useRouter()
  const toast = useToast()
  const [pools, setPools] = React.useState<PublishPool[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState<Record<string, PublishPool | null>>({})
  const [keeper, setKeeper] = React.useState<KeeperStatus | null>(null)
  const [reauth, setReauth] = React.useState<{
    platform: string
    accountId: number
    name: string
  } | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const r = await listPublishPools()
      if (!r.success) throw new Error(r.error || t('loadFailed'))
      setPools(r.data?.items ?? [])
    } catch (e) {
      toast.error(toFriendlyOr(e, t('loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [toast, t])

  React.useEffect(() => {
    void load()
    void getPublishKeeperStatus().then((r) => {
      if (r.success) setKeeper(r.data ?? null)
    })
  }, [load])

  async function bootstrap() {
    setBusy('bootstrap')
    try {
      const r = await bootstrapPublishPools()
      if (!r.success) throw new Error(r.error || t('bootstrapFailed'))
      setPools(r.data?.items ?? [])
      toast.success(t('bootstrapDone'))
    } catch (e) {
      toast.error(toFriendlyOr(e, t('bootstrapFailed')))
    } finally {
      setBusy(null)
    }
  }

  async function togglePool(pool: PublishPool) {
    if (expanded[pool.poolId]) {
      setExpanded((prev) => ({ ...prev, [pool.poolId]: null }))
      return
    }
    try {
      const r = await getPublishPool(pool.poolId)
      if (!r.success) throw new Error(r.error || t('loadGenericFailed'))
      setExpanded((prev) => ({ ...prev, [pool.poolId]: r.data ?? null }))
    } catch (e) {
      toast.error(toFriendlyOr(e, t('loadGenericFailed')))
    }
  }

  async function probeAll(pool: PublishPool) {
    setBusy(`probe:${pool.poolId}`)
    try {
      const r = await probePublishPool(pool.poolId)
      if (!r.success) throw new Error(r.error || t('probeFailed'))
      const items = r.data?.items ?? []
      const ok = items.filter((i) => i.ok).length
      toast.success(
        t('probeDone', { platform: poolName(pool.platform, t), ok, total: items.length }),
      )
      await load()
      if (expanded[pool.poolId]) {
        const d = await getPublishPool(pool.poolId)
        if (d.success) setExpanded((prev) => ({ ...prev, [pool.poolId]: d.data ?? null }))
      }
    } catch (e) {
      toast.error(toFriendlyOr(e, t('probeFailed')))
    } finally {
      setBusy(null)
    }
  }

  async function probeOne(member: PublishPoolMember) {
    setBusy(`probe:${member.accountId}`)
    try {
      const r = await probePublishAccount(member.accountId)
      if (!r.success) throw new Error(r.error || t('probeFailed'))
      const data = r.data
      if (data?.ok) toast.success(`${member.displayName}:${t('online')}`)
      else toast.error(`${member.displayName}:${toUserFriendlyMessage(data) || t('expired')}`)
      await load()
    } catch (e) {
      toast.error(toFriendlyOr(e, t('probeFailed')))
    } finally {
      setBusy(null)
    }
  }

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div>
            <h1 className="text-display font-semibold tracking-tight">{t('pageTitle')}</h1>
            <p className="font-[weight:inherit] page-subtitle">{t('pageSubtitle')}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={cn(
              'font-[weight:inherit] flex items-center gap-1.5 rounded-md px-3 py-1.5 text-label',
              keeper?.active ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
            )}
          >
            <Activity className="h-3.5 w-3.5" />
            {t('keeperEngine')} {keeper?.active ? t('keeperRunning') : t('keeperStopped')}
            {keeper?.active && keeper?.lastTickAt
              ? ` · ${t('lastRound', { when: relative(keeper.lastTickAt, t) })}`
              : ''}
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={cn('mr-1.5 h-4 w-4', loading && 'animate-spin')} />
            {t('refresh')}
          </Button>
          <Button size="sm" onClick={() => void bootstrap()} disabled={busy === 'bootstrap'}>
            {busy === 'bootstrap' ? (
              <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
            ) : (
              <Plus className="mr-1.5 h-4 w-4" />
            )}
            {t('bootstrap')}
          </Button>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="font-[weight:inherit] flex items-center justify-center gap-2 py-16 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" /> {t('loadingPools')}
          </CardContent>
        </Card>
      ) : pools.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 py-[calc(var(--spacing-4xl)_+_var(--spacing-lg))] text-center">
            <div className="font-[weight:inherit] text-body text-muted-foreground">
              {t('emptyDesc')}
            </div>
            <Button onClick={() => void bootstrap()} disabled={busy === 'bootstrap'}>
              {t('bootstrap')}
            </Button>
            <div className="flex justify-center">
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'publish.account_pool_empty' }} />
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {pools.map((pool) => {
            const meta = POOL_STATUS[pool.status] ?? POOL_STATUS.empty!
            const Icon = meta.icon
            const detail = expanded[pool.poolId]
            return (
              <Card key={pool.poolId} className="overflow-hidden">
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <PlatformIcon platform={pool.platform} className="h-9 w-9 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-base font-semibold">
                            {poolName(pool.platform, t)}
                          </span>
                          <span className="font-[weight:inherit] text-label text-muted-foreground">
                            {pool.name}
                          </span>
                          <StatusPill
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-size-caption',
                              meta.className,
                            )}
                          >
                            <Icon className="h-3 w-3" />
                            {t(meta.labelKey)}
                          </StatusPill>
                        </div>
                        <div className="font-[weight:inherit] mt-1 flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground">
                          <span>{t('healthyRatio', { ok: pool.healthy, total: pool.total })}</span>
                          <span>{t('reauthCount', { n: pool.reauthRequired })}</span>
                          <span>{t('probeInterval', { n: pool.probeIntervalMinutes })}</span>
                          <span>
                            {t('strategy')}{' '}
                            {pool.strategy === 'least_recent'
                              ? t('strategyLeastRecent')
                              : pool.strategy === 'priority'
                                ? t('strategyPriority')
                                : t('strategyRoundRobin')}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => void togglePool(pool)}>
                        {detail ? t('collapseMembers') : t('viewMembers')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void probeAll(pool)}
                        disabled={busy === `probe:${pool.poolId}` || pool.total === 0}
                      >
                        {busy === `probe:${pool.poolId}` ? (
                          <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
                        ) : (
                          <ShieldCheck className="mr-1.5 h-4 w-4" />
                        )}
                        {t('probeNow')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push('/publish/accounts')}
                      >
                        {t('manageAccounts')}
                      </Button>
                    </div>
                  </div>

                  {detail?.members?.length ? (
                    <div className="rounded-lg space-y-2">
                      {(detail.members ?? []).map((member) => {
                        const s = SESSION_STATUS[member.session.status] ?? SESSION_STATUS.unknown!
                        return (
                          <div
                            key={member.accountId}
                            className="flex flex-wrap items-center gap-3 px-3 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-body font-medium">
                                  {member.displayName}
                                </span>
                                <StatusPill
                                  className={cn(
                                    'rounded-md px-2 py-0.5 text-size-caption',
                                    s.className,
                                  )}
                                >
                                  {t(s.labelKey)}
                                </StatusPill>
                                {member.accountStatus !== 'active' ? (
                                  <StatusPill className="rounded-md bg-muted px-2 py-0.5 text-size-caption text-muted-foreground">
                                    {t('accountDisabled')}
                                  </StatusPill>
                                ) : null}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-size-caption text-muted-foreground">
                                <span>
                                  {t('lastOnline', { when: relative(member.session.lastOkAt, t) })}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock3 className="h-3 w-3" />{' '}
                                  {t('nextProbe', {
                                    when: fmt(member.session.nextProbeAt, locale),
                                  })}
                                </span>
                                <span>
                                  {t('consecutiveFailures', {
                                    n: member.session.consecutiveFailures,
                                  })}
                                </span>
                                {member.session.lastError ? (
                                  <Tooltip content={member.session.lastError}>
                                    <span className="max-w-[420px] truncate text-rose-600">
                                      {member.session.lastError}
                                    </span>
                                  </Tooltip>
                                ) : null}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => void probeOne(member)}
                                disabled={busy === `probe:${member.accountId}`}
                              >
                                {busy === `probe:${member.accountId}` ? (
                                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                                ) : null}
                                {t('probe')}
                              </Button>
                              <Button
                                size="sm"
                                variant={
                                  member.session.status === 'reauth_required'
                                    ? 'default'
                                    : 'outline'
                                }
                                onClick={() =>
                                  setReauth({
                                    platform: member.platform,
                                    accountId: member.accountId,
                                    name: member.displayName,
                                  })
                                }
                              >
                                <QrCode className="mr-1 h-3.5 w-3.5" />
                                {member.session.status === 'reauth_required'
                                  ? t('relogin')
                                  : t('rescan')}
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : detail ? (
                    <div className="font-[weight:inherit] rounded-lg py-6 text-center text-body text-muted-foreground">
                      {t('noMembers')}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Card>
        <CardContent className="font-[weight:inherit] grid gap-3 p-4 text-label text-muted-foreground md:grid-cols-3">
          <div>
            <div className="font-medium text-foreground">{t('howSelectTitle')}</div>
            {t('howSelectDesc')}
          </div>
          <div>
            <div className="font-medium text-foreground">{t('howAliveTitle')}</div>
            {t('howAliveDesc')}
          </div>
          <div>
            <div className="font-medium text-foreground">{t('boundaryTitle')}</div>
            {t('boundaryDesc')}
          </div>
        </CardContent>
      </Card>

      {reauth ? (
        <ScanLoginDialog
          open={Boolean(reauth)}
          onOpenChange={(open) => {
            if (!open) setReauth(null)
          }}
          defaultPlatform={reauth?.platform}
          accountId={reauth?.accountId}
          onSuccess={() => {
            setReauth(null)
            toast.success(t('loginSuccess'))
            void load()
          }}
        />
      ) : null}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
