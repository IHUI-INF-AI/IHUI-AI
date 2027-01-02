// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDate } from '@/lib/date-utils'

import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { AlertTriangle, PackageCheck, RefreshCw, Smartphone } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button, StatusPill } from '@ihui/ui-react'

export type ReleaseStatus = 'online' | 'reviewing' | 'rejected' | 'blocked' | 'not_submitted' | 'unknown'

interface ReleaseChannel {
  id: string
  category: 'miniapp' | 'android' | 'harmony' | 'ios' | 'desktop' | 'service' | 'extension' | 'cli' | 'sdk'
  name: string
  version: string | null
  status: ReleaseStatus
  detail: string
  checkedAt: string
  source: 'live' | 'snapshot' | 'manual' | 'unjudged'
}

interface Snapshot {
  schema: 1
  generatedAt: string
  targetVersion: string
  channels: ReleaseChannel[]
}

interface AppReleasePayload {
  generatedAt: string
  snapshot: Snapshot | null
  readError: string | null
  ageMs: number | null
  stale: boolean
}

const CHANNEL_KEY: Record<string, string> = {
  'wechat-miniapp': 'channels.wechat-miniapp',
  'alipay-miniapp': 'channels.alipay-miniapp',
  'douyin-miniapp': 'channels.douyin-miniapp',
  'kuaishou-miniapp': 'channels.kuaishou-miniapp',
  'baidu-miniapp': 'channels.baidu-miniapp',
  huawei: 'channels.huawei',
  harmony: 'channels.harmony',
  honor: 'channels.honor',
  oppo: 'channels.oppo',
  vivo: 'channels.vivo',
  xiaomi: 'channels.xiaomi',
  yyb: 'channels.yyb',
  '360': 'channels.360',
  meizu: 'channels.meizu',
  nubia: 'channels.nubia',
  appchina: 'channels.appchina',
  samsung: 'channels.samsung',
  'google-play': 'channels.google-play',
  apkpure: 'channels.apkpure',
  'app-store-ios': 'channels.app-store-ios',
  desktop: 'channels.desktop',
  web: 'channels.web',
  api: 'channels.api',
  'ai-service': 'channels.ai-service',
  extension: 'channels.extension',
  cli: 'channels.cli',
  'sdk-npm': 'channels.sdk-npm',
  'sdk-go': 'channels.sdk-go',
  'sdk-pypi': 'channels.sdk-pypi',
  'sdk-maven': 'channels.sdk-maven',
  'sdk-nuget': 'channels.sdk-nuget',
  'android-site': 'channels.android-site',
  migrate: 'channels.migrate',
  'cli-winget': 'channels.cli-winget',
  'cli-scoop': 'channels.cli-scoop',
  'cli-homebrew': 'channels.cli-homebrew',
  'cli-snap': 'channels.cli-snap',
}

function fmtTime(v?: string | null): string {
  if (!v) return '—'
  const t = Date.parse(v)
  if (!Number.isFinite(t)) return v
  return formatDate(new Date(t))
}

function statusTone(status: ReleaseStatus): string {
  if (status === 'online') return 'bg-success-tint text-success-text'
  if (status === 'reviewing') return 'bg-info-tint text-info-text'
  if (status === 'rejected' || status === 'blocked') return 'bg-destructive-soft text-danger-text'
  if (status === 'unknown') return 'bg-warning-tint text-warning-text'
  return 'bg-muted text-muted-foreground'
}

function isAbnormal(status: ReleaseStatus): boolean {
  return status === 'rejected' || status === 'blocked'
}

export function AppReleaseCard() {
  const t = useTranslations('admin.appReleaseCard')
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'ops-wallboard', 'app-release'],
    queryFn: () => apiOrThrow<AppReleasePayload>('/api/admin/ops-wallboard/app-release'),
    refetchInterval: 15_000,
    staleTime: 8_000,
    retry: 1,
  })

  const snap = data?.snapshot ?? null
  const channels = snap?.channels ?? []
  const counts = {
    online: channels.filter((c) => c.status === 'online').length,
    reviewing: channels.filter((c) => c.status === 'reviewing').length,
    blocked: channels.filter((c) => isAbnormal(c.status)).length,
    unknown: channels.filter((c) => c.status === 'unknown' || c.status === 'not_submitted').length,
  }
  const readFailed = !!error || (!isLoading && (!snap || !!data?.readError))
  const stale = !!data?.stale
  const miniapp = channels.filter((c) => c.category === 'miniapp')
  const harmony = channels.filter((c) => c.category === 'harmony')
  const android = channels.filter((c) => c.category === 'android')
  const other = channels.filter((c) => c.category !== 'miniapp' && c.category !== 'harmony' && c.category !== 'android')

  const statusLabel = (status: ReleaseStatus): string => {
    switch (status) {
      case 'online':
        return t('statusOnline')
      case 'reviewing':
        return t('statusReviewing')
      case 'rejected':
        return t('statusRejected')
      case 'blocked':
        return t('statusBlocked')
      case 'not_submitted':
        return t('statusNotSubmitted')
      default:
        return t('statusUnknown')
    }
  }

  const channelName = (c: ReleaseChannel): string => {
    const key = CHANNEL_KEY[c.id]
    if (!key) return c.name || c.id
    try {
      return t(key as never)
    } catch {
      return c.name || c.id
    }
  }

  return (
    <section className="ui-lift wb-panel relative flex min-h-0 flex-col rounded-lg bg-card">
      <header className="flex shrink-0 flex-wrap items-center gap-2 px-3 pt-2 pb-1">
        {/* 豁免类别:彩色效果光 */}
        <span className="h-3 w-[3px] rounded-xs bg-info shadow-[0_0_8px_color-mix(in_srgb,var(--color-info)_80%,transparent)]" />
        <Smartphone className="size-4 text-info-text/70" />
        <h2 className="wb-display text-size-body-sm font-semibold tracking-[0.18em] text-foreground uppercase">
          {t('title')}
        </h2>
        {snap?.targetVersion ? (
          <span className="wb-num rounded-md border border-line-container bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
            {t('targetVersion', { version: snap.targetVersion })}
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-1.5">
          {data?.generatedAt ? (
            <span className="wb-num hidden text-size-badge text-muted-foreground sm:inline">
              {t('updatedAt', { time: fmtTime(snap?.generatedAt ?? data.generatedAt) })}
            </span>
          ) : null}
          <StatusPill
            className={cn(
              'border border-line-container text-size-badge',
              readFailed
                ? 'bg-destructive-soft text-danger-text'
                : stale
                  ? 'bg-warning-tint text-warning-text'
                  : 'bg-success-tint text-success-text',
            )}
          >
            {readFailed ? t('unreadable') : stale ? t('stale') : t('live')}
          </StatusPill>
          <Button padX="1.5" padY="0.5"
            variant="tertiary"
            size="auto"
            type="button"
            onClick={() => void refetch()}
            aria-label={t('refresh')}
            className="flex items-center gap-1 rounded-md border border-line-container text-size-badge font-normal transition-colors hover:bg-secondary"
          >
            <RefreshCw className={cn('h-3 w-3', isFetching && 'animate-spin')} />
            <span>{t('refresh')}</span>
          </Button>
        </div>
      </header>

      <div className="font-[weight:inherit] min-h-0 flex-1 p-3 pt-1 text-body">
        {isLoading ? (
          <p className="text-muted-foreground">{t('reading')}</p>
        ) : readFailed ? (
          <div className="flex items-start gap-2 text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">{t('unreadableTitle')}</p>
              <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                {toFriendlyOr(error, data?.readError || t('noSnapshot'))}
              </p>
            </div>
          </div>
        ) : !snap ? (
          <p className="text-muted-foreground">{t('noSnapshot')}</p>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <SummaryTile
                icon={<PackageCheck className="h-3.5 w-3.5" />}
                label={t('summaryTotal')}
                value={channels.length}
                tone="text-foreground"
              />
              <SummaryTile
                label={t('summaryOnline')}
                value={counts.online}
                tone="text-success-text"
              />
              <SummaryTile
                label={t('summaryReviewing')}
                value={counts.reviewing}
                tone="text-info-text"
              />
              <SummaryTile
                label={t('summaryBlocked')}
                value={counts.blocked}
                tone={counts.blocked > 0 ? 'text-danger-text' : 'text-muted-foreground'}
              />
              <SummaryTile
                label={t('summaryUnknown')}
                value={counts.unknown}
                tone={counts.unknown > 0 ? 'text-warning-text' : 'text-muted-foreground'}
              />
            </div>

            <div className="grid gap-2.5 xl:grid-cols-2">
              <ChannelGroup
                title={t('groupMiniapp')}
                channels={miniapp}
                channelName={channelName}
                statusLabel={statusLabel}
                versionLabel={(v) => t('version', { version: v })}
                noVersion={t('noVersion')}
              />
              <div className="grid gap-2.5">
                {harmony.length > 0 ? (
                  <ChannelGroup
                    title={t('groupHarmony')}
                    channels={harmony}
                    channelName={channelName}
                    statusLabel={statusLabel}
                    versionLabel={(v) => t('version', { version: v })}
                    noVersion={t('noVersion')}
                  />
                ) : null}
                <ChannelGroup
                  title={t('groupAndroid')}
                  channels={android}
                  channelName={channelName}
                  statusLabel={statusLabel}
                  versionLabel={(v) => t('version', { version: v })}
                  noVersion={t('noVersion')}
                />
                {other.length > 0 ? (
                  <ChannelGroup
                    title={t('groupOther')}
                    channels={other}
                    channelName={channelName}
                    statusLabel={statusLabel}
                    versionLabel={(v) => t('version', { version: v })}
                    noVersion={t('noVersion')}
                  />
                ) : null}
              </div>
            </div>

            <p className="wb-num flex flex-wrap items-center gap-x-3 gap-y-1 text-size-badge text-muted-foreground">
              <span>{t('autoRefresh')}</span>
              <span>{t('checkedAt', { time: fmtTime(snap.generatedAt) })}</span>
              {stale ? <span className="text-warning-text/90">{t('staleHint')}</span> : null}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}

function SummaryTile({
  icon,
  label,
  value,
  tone,
}: {
  icon?: ReactNode
  label: string
  value: number
  tone: string
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line-container bg-card px-2 py-1.5">
      {icon ? <span className="text-muted-foreground">{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate text-size-badge text-muted-foreground">{label}</span>
      <span className={cn('wb-num text-size-body-sm font-semibold', tone)}>{value}</span>
    </div>
  )
}

function ChannelGroup({
  title,
  channels,
  channelName,
  statusLabel,
  versionLabel,
  noVersion,
}: {
  title: string
  channels: ReleaseChannel[]
  channelName: (c: ReleaseChannel) => string
  statusLabel: (s: ReleaseStatus) => string
  versionLabel: (v: string) => string
  noVersion: string
}) {
  return (
    <div className="rounded-lg border border-line-container bg-card">
      <header className="flex items-center gap-2 px-2.5 py-1.5">
        <h3 className="text-size-badge font-medium tracking-[0.14em] text-muted-foreground uppercase">
          {title}
        </h3>
        <span className="wb-num ml-auto text-size-badge text-muted-foreground">{channels.length}</span>
      </header>
      <ul className="space-y-0.5 px-1.5 pb-1.5">
        {channels.map((c) => (
          <li key={c.id} className="flex items-start gap-2 rounded-md px-1 py-1">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-label font-medium text-foreground">{channelName(c)}</span>
                <span className="wb-num text-size-badge text-muted-foreground">
                  {c.version ? versionLabel(c.version) : noVersion}
                </span>
                <StatusPill className={cn('ml-auto border border-line-container text-size-badge', statusTone(c.status))}>
                  {statusLabel(c.status)}
                </StatusPill>
              </div>
              {c.detail ? (
                <p className="mt-0.5 line-clamp-2 text-size-badge text-muted-foreground">{c.detail}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
