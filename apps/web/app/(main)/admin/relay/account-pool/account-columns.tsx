// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  Button,
  CalendarCheck,
  Copy,
  Cpu,
  FileText,
  Loading,
  LogIn,
  MonitorDown,
  PartyPopper,
  Pencil,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Switch,
  Wallet,
  StatusPill,
} from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Tooltip } from '@/components/feedback'
import type { Column } from '@/components/data/DataTable'

type TFn = (key: string, values?: Record<string, string | number>) => string
import {
  HEALTH_CLASS,
  HEALTH_LABEL_KEY,
  LOCAL_LOGIN_RESTARTS_CLIENT,
  LOCAL_LOGIN_UNSUPPORTED_KEY,
  MASKED_PHONE_NAME,
  RenewalNote,
  VERDICT_CLASS,
  VERDICT_HINT_KEY,
  VERDICT_LABEL_KEY,
  localLoginLabel,
  failRatePct,
  fmtNum,
  relayWebLoginCap,
  type AccountRow,
  type CheckinStatusItem,
  type ProviderCode,
  type RenewalCapabilityItem,
} from './account-pool-shared'

interface MutationFlag<TArg> {
  mutate: (arg: TArg) => void
  isPending: boolean
  variables: TArg | undefined
}

interface ConfirmConfigLike {
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  hideCancel?: boolean
}

interface AccountColumnsContext {
  tf: TFn
  checkinItems: Record<string, CheckinStatusItem>
  checkinRunMut: MutationFlag<string>
  resyncMut: MutationFlag<string>
  toggleMut: MutationFlag<string>
  setSharedMut: MutationFlag<{ id: string; shared: boolean }>
  loginLocalMut: MutationFlag<string>
  healthMut: MutationFlag<string>
  quotaMut: MutationFlag<string>
  modelsMut: MutationFlag<string>
  deleteMut: MutationFlag<string>
  confirm: (config: ConfirmConfigLike) => Promise<boolean>
  desktop: boolean
  fmt: Intl.DateTimeFormat
  relogin: { id: string; phase: string } | null
  renewalByProvider: Map<string, RenewalCapabilityItem>
  renewalCapabilityQuery: { isError: boolean }
  openClaimDialog: (ids: string[], action: 'claim' | 'release') => void
  openEdit: (row: AccountRow) => void
  copyUid: (uid: string) => void
  setCompleting: (row: AccountRow) => void
  setUsageAccountId: (id: string) => void
  startRelogin: (row: AccountRow) => void
}

export function accountRowState(k: AccountRow, checkinItems: Record<string, CheckinStatusItem>) {
  const expMs = k.tokenExpiresAt ? new Date(k.tokenExpiresAt).getTime() : null
  const now = Date.now()
  const expiringSoon = expMs !== null && expMs - now < 24 * 3600 * 1000
  const expired = expMs !== null && expMs <= now
  const soon = k.expiresSoon === true || expiringSoon
  const claimed = k.claimStatus === 'claimed'
  const failPct = failRatePct(k.usageSummary?.failRate24h)
  const ci = checkinItems[k.id]
  const relCap = relayWebLoginCap(k.providerCode)
  return { expMs, expiringSoon, expired, soon, claimed, failPct, ci, relCap }
}

export function buildAccountColumns(ctx: AccountColumnsContext): Column<AccountRow>[] {
  const {
    tf,
    checkinItems,
    checkinRunMut,
    resyncMut,
    toggleMut,
    setSharedMut,
    loginLocalMut,
    healthMut,
    quotaMut,
    modelsMut,
    deleteMut,
    confirm,
    desktop,
    fmt,
    relogin,
    renewalByProvider,
    renewalCapabilityQuery,
    openClaimDialog,
    openEdit,
    copyUid,
    setCompleting,
    setUsageAccountId,
    startRelogin,
  } = ctx
  const rowState = (k: AccountRow) => accountRowState(k, checkinItems)
  return [
    {
      key: 'name',
      title: tf('colName'),
      render: (k) => (
        <>
          <div className="flex flex-wrap items-center gap-1 font-medium">
            {k.name}
            {k.ownerUserId && (
              <span className="whitespace-nowrap rounded-md bg-sky-500/10 px-1.5 py-0.5 text-label font-normal text-sky-600 dark:text-sky-400">
                {tf('personalPool')}
              </span>
            )}
            {k.sharedToOps && (
              <span className="whitespace-nowrap rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-label font-normal text-emerald-600 dark:text-emerald-400">
                {tf('sharedBadge')}
              </span>
            )}
            {k.expiresSoon === true && (
              <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600 dark:text-amber-400">
                {tf('expiringSoon')}
              </span>
            )}
            {MASKED_PHONE_NAME.test(k.name) && (
              <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600 dark:text-amber-400">
                {tf('needsCompleteBadge')}
              </span>
            )}
          </div>
          {k.lastErrorMessage && (
            <Tooltip content={k.lastErrorMessage}>
              <div className="max-w-[16rem] truncate text-label text-red-500">
                {k.lastErrorMessage}
              </div>
            </Tooltip>
          )}
        </>
      ),
    },
    {
      key: 'shared',
      title: tf('colShared'),
      render: (k) =>
        k.ownerUserId ? (
          <div className="flex items-center gap-2">
            <Tooltip content={tf('sharedTooltip')}>
              <span className="inline-flex">
                <Switch
                  checked={k.sharedToOps}
                  disabled={setSharedMut.isPending}
                  onCheckedChange={() => setSharedMut.mutate({ id: k.id, shared: !k.sharedToOps })}
                  aria-label={tf('sharedAria', { name: k.name })}
                />
              </span>
            </Tooltip>
            <span className="whitespace-nowrap text-label text-muted-foreground">
              {k.sharedToOps ? tf('sharing') : tf('personalOnly')}
            </span>
          </div>
        ) : (
          <StatusPill className="whitespace-nowrap rounded-md bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400">
            {tf('opsPoolGlobal')}
          </StatusPill>
        ),
    },
    {
      key: 'provider',
      title: (
        <div className="flex flex-wrap items-center gap-1">
          <span>{tf('colProvider')}</span>
          {/* 能力位读数没到手时明确说"未判定",不能让整列空白冒充"全平台都能续期" */}
          {renewalCapabilityQuery.isError && (
            <Tooltip content={tf('renewalUnverifiedHint')}>
              <span className="whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-size-badge font-normal text-muted-foreground">
                {tf('renewalUnverified')}
              </span>
            </Tooltip>
          )}
        </div>
      ),
      render: (k) => (
        <div className="flex flex-wrap items-center gap-1 text-label">
          <span className="whitespace-nowrap">{k.providerCode}</span>
          <RenewalNote cap={renewalByProvider.get(k.providerCode)} />
        </div>
      ),
    },
    {
      key: 'uid',
      title: 'uid',
      render: (k) =>
        k.uid ? (
          <div className="flex items-center gap-1">
            <Tooltip content={k.uid}>
              <span className="font-mono text-label">
                {k.uid.length > 12 ? `${k.uid.slice(0, 8)}…` : k.uid}
              </span>
            </Tooltip>
            <Tooltip content={tf('copyUid')}>
              <span className="inline-flex">
                <Button size="icon-3xs" onClick={() => copyUid(k.uid!)} variant="icon-muted">
                  <Copy />
                </Button>
              </span>
            </Tooltip>
          </div>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'health',
      title: tf('colHealth'),
      render: (k) => (
        <StatusPill
          className={`whitespace-nowrap rounded-md px-2 py-0.5 text-label ${
            HEALTH_CLASS[k.healthStatus] ?? HEALTH_CLASS.unknown
          }`}
        >
          {HEALTH_LABEL_KEY[k.healthStatus]
            ? tf(HEALTH_LABEL_KEY[k.healthStatus]!)
            : k.healthStatus}
        </StatusPill>
      ),
    },
    {
      key: 'verdict',
      title: tf('colVerdict'),
      render: (k) =>
        k.verdict ? (
          <Tooltip
            content={
              VERDICT_HINT_KEY[k.verdict]
                ? tf('verdictTooltip', {
                    verdict: VERDICT_LABEL_KEY[k.verdict]
                      ? tf(VERDICT_LABEL_KEY[k.verdict]!)
                      : k.verdict,
                    hint: tf(VERDICT_HINT_KEY[k.verdict]!),
                  })
                : tf('remainingDays', { days: k.tokenRemainingDays ?? '?' })
            }
          >
            <span className="inline-flex items-center gap-1">
              <StatusPill
                className={`whitespace-nowrap rounded-md px-2 py-0.5 text-label ${
                  VERDICT_CLASS[k.verdict] ?? VERDICT_CLASS.indeterminate
                }`}
              >
                {VERDICT_LABEL_KEY[k.verdict] ? tf(VERDICT_LABEL_KEY[k.verdict]!) : k.verdict}
              </StatusPill>
              {typeof k.idleDays === 'number' && (
                <span className="text-label tabular-nums text-muted-foreground">
                  {tf('idleDays', { days: Math.round(k.idleDays) })}
                </span>
              )}
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'circuit',
      title: tf('colCircuit'),
      render: (k) =>
        k.circuitBreakReason ? (
          <Tooltip content={k.circuitBreakReason}>
            <span className="inline-flex">
              <StatusPill className="flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-0.5 text-label text-red-600 dark:text-red-400">
                <ShieldAlert className="h-3 w-3" />
                {tf('circuitBroken')}
              </StatusPill>
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'checkin',
      title: tf('colCheckin'),
      render: (k) => {
        const { ci } = rowState(k)
        if (k.checkinSync?.pending === true) {
          return (
            <Tooltip
              content={tf('checkinPendingTooltip', {
                kind:
                  k.checkinSync.pendingKind === 'state'
                    ? tf('pendingKindState')
                    : tf('pendingKindCredential'),
                attempts: k.checkinSync.attempts ?? 0,
                error: k.checkinSync.lastError ? `:${k.checkinSync.lastError}` : '',
              })}
            >
              <span className="inline-flex">
                <StatusPill className="flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-label text-amber-600 dark:text-amber-400">
                  <RefreshCw className="h-3 w-3" />
                  {tf('retryPending')}
                </StatusPill>
              </span>
            </Tooltip>
          )
        }
        if (ci?.noEngine === true) {
          return <span className="text-label text-muted-foreground">{tf('noCheckinEngine')}</span>
        }
        if (ci) {
          return (
            <div className="flex flex-col gap-0.5 text-label">
              <div className="flex items-center gap-1">
                <span
                  className={
                    ci.lastRecord?.ok
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-muted-foreground'
                  }
                >
                  {ci.lastRecord?.ok ? tf('checkedIn') : tf('notCheckedIn')}
                </span>
                {ci.lastRecord?.credits !== null && ci.lastRecord?.credits !== undefined && (
                  <span className="tabular-nums text-muted-foreground">
                    {tf('credits', { credits: ci.lastRecord.credits })}
                  </span>
                )}
                {ci.cooldownUntil && (
                  <span className="text-amber-600 dark:text-amber-400">
                    {tf('cooldownUntil', { time: fmt.format(new Date(ci.cooldownUntil)) })}
                  </span>
                )}
              </div>
            </div>
          )
        }
        return <span className="text-label text-muted-foreground">{tf('notSynced')}</span>
      },
    },
    {
      key: 'usage24h',
      title: tf('colUsage24h'),
      align: 'right',
      render: (k) => {
        const { failPct } = rowState(k)
        return k.usageSummary ? (
          <div className="flex flex-col items-end gap-0.5 text-label tabular-nums">
            <span>{tf('callsCount', { count: fmtNum(k.usageSummary.calls24h) })}</span>
            <span className="text-muted-foreground">{fmtNum(k.usageSummary.tokens24h)} tok</span>
            <span
              className={
                failPct !== null && failPct > 30
                  ? 'font-medium text-red-600 dark:text-red-400'
                  : 'text-muted-foreground'
              }
            >
              {failPct === null ? '-' : `${failPct.toFixed(1)}%`}
            </span>
          </div>
        ) : (
          <span className="block text-right text-label text-muted-foreground">-</span>
        )
      },
    },
    {
      key: 'tokenExpiresAt',
      title: tf('colTokenExpiresAt'),
      render: (k) => {
        const { expMs, expired, expiringSoon } = rowState(k)
        return expMs !== null ? (
          <span
            className={
              expired
                ? 'font-medium text-red-600 dark:text-red-400'
                : expiringSoon
                  ? 'font-medium text-amber-600 dark:text-amber-400'
                  : 'text-muted-foreground'
            }
          >
            {fmt.format(new Date(k.tokenExpiresAt!))}
          </span>
        ) : (
          <span className="text-muted-foreground">-</span>
        )
      },
    },
    {
      key: 'priority',
      title: tf('colPriority'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.priority}</span>,
    },
    {
      key: 'weight',
      title: tf('colWeight'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.weight}</span>,
    },
    {
      key: 'totalCalls',
      title: tf('colTotalCalls'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.totalCalls}</span>,
    },
    {
      key: 'consecutiveFailures',
      title: tf('colConsecutiveFailures'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.consecutiveFailures}</span>,
    },
    {
      key: 'refreshFailureCount',
      title: tf('colRefreshFailureCount'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.refreshFailureCount}</span>,
    },
    {
      key: 'proxy',
      title: tf('colProxy'),
      render: (k) =>
        k.hasProxy ? (
          <Tooltip
            content={tf('proxyTooltip', { url: k.proxyUrlMasked ?? tf('proxyMaskedConfigured') })}
          >
            <StatusPill className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              {tf('proxyPrivate')}
            </StatusPill>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">{tf('proxyDirect')}</span>
        ),
    },
    {
      key: 'lastUsedAt',
      title: tf('colLastUsed'),
      render: (k) => (
        <span className="text-label text-muted-foreground">
          {k.lastUsedAt ? fmt.format(new Date(k.lastUsedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'claim',
      title: tf('colClaim'),
      render: (k) => {
        const { claimed } = rowState(k)
        return claimed ? (
          <Tooltip
            content={tf('claimedTooltip', {
              by: k.claimedBy ?? '-',
              at: k.claimedAt ? fmt.format(new Date(k.claimedAt)) : '-',
              note: k.claimNote ?? '-',
            })}
          >
            <span className="inline-flex">
              <StatusPill className="max-w-[10rem] truncate rounded-md bg-blue-500/10 px-2 py-0.5 text-label text-blue-600 dark:text-blue-400">
                {tf('claimedBadge', {
                  by: k.claimedBy ? tf('claimedBySuffix', { by: k.claimedBy }) : '',
                })}
              </StatusPill>
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        )
      },
    },
    {
      key: 'enabled',
      title: tf('colEnabled'),
      render: (k) => (
        <Switch
          checked={k.isEnabled}
          disabled={toggleMut.isPending}
          onCheckedChange={() => toggleMut.mutate(k.id)}
          aria-label={tf('enableAria', { name: k.name })}
        />
      ),
    },
    {
      key: 'tempUnschedulable',
      title: tf('colRemoved'),
      render: (k) =>
        k.tempUnschedulable ? (
          <StatusPill className="rounded-md bg-amber-500/10 px-2 py-0.5 text-label text-amber-600 dark:text-amber-400">
            {tf('removedBadge')}
          </StatusPill>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'actions',
      title: tf('colActions'),
      align: 'right',
      render: (k) => {
        const { claimed, relCap } = rowState(k)
        return (
          <div className="flex items-center justify-end gap-1">
            {MASKED_PHONE_NAME.test(k.name) && (
              <Button
                size="xs"
                variant="ghost"
                className="px-2 text-label"
                onClick={() => {
                  setCompleting(k)
                }}
              >
                {tf('complete')}
              </Button>
            )}
            <Tooltip content={tf('healthCheck')}>
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={healthMut.isPending}
                  onClick={() => healthMut.mutate(k.id)}
                >
                  {healthMut.isPending && healthMut.variables === k.id ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('resyncCheckin')}>
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={tf('resyncCheckin')}
                  disabled={resyncMut.isPending}
                  onClick={() => resyncMut.mutate(k.id)}
                >
                  {resyncMut.isPending && resyncMut.variables === k.id ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <CalendarCheck className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('checkinNow')}>
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={tf('checkinNow')}
                  disabled={checkinRunMut.isPending}
                  onClick={() => checkinRunMut.mutate(k.id)}
                >
                  {checkinRunMut.isPending && checkinRunMut.variables === k.id ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <PartyPopper className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            {(() => {
              const provider = k.providerCode as ProviderCode
              const unsupportedKey = LOCAL_LOGIN_UNSUPPORTED_KEY[provider]
              const unsupported = unsupportedKey ? tf(unsupportedKey) : undefined
              const label = localLoginLabel(provider, tf)
              const willRestart = LOCAL_LOGIN_RESTARTS_CLIENT.has(provider)
              return (
                <Tooltip
                  content={
                    unsupported
                      ? tf('loginLocalUnavailable', { reason: unsupported })
                      : tf('loginLocalTooltip', {
                          label,
                          suffix: willRestart
                            ? tf('loginLocalRestartSuffix')
                            : tf('loginLocalCliSuffix'),
                        })
                  }
                >
                  <span className="inline-flex">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={tf('loginLocalAria')}
                      disabled={loginLocalMut.isPending || Boolean(unsupported)}
                      onClick={() => {
                        void confirm({
                          title: tf('loginLocalConfirmTitle', { name: k.name, label }),
                          description: willRestart
                            ? tf('loginLocalConfirmDescRestart', { label })
                            : tf('loginLocalConfirmDescCli', { label }),
                          confirmText: tf('writeAndReplace'),
                        }).then((ok) => {
                          if (ok) loginLocalMut.mutate(k.id)
                        })
                      }}
                    >
                      {loginLocalMut.isPending && loginLocalMut.variables === k.id ? (
                        <Loading iconOnly size="md" className="h-4 w-4" />
                      ) : (
                        <MonitorDown className="h-4 w-4" />
                      )}
                    </Button>
                  </span>
                </Tooltip>
              )
            })()}
            <Tooltip
              content={
                relCap
                  ? relCap.kind !== 'none'
                    ? tf('reloginTooltipReady')
                    : relCap.reason
                  : tf('reloginTooltipUnlisted')
              }
            >
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={tf('reloginAria')}
                  disabled={relogin !== null || !desktop}
                  onClick={() => startRelogin(k)}
                >
                  {relogin?.id === k.id ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <LogIn className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('queryQuota')}>
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={quotaMut.isPending}
                  onClick={() => quotaMut.mutate(k.id)}
                >
                  {quotaMut.isPending && quotaMut.variables === k.id ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Wallet className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('availableModels')}>
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={modelsMut.isPending}
                  onClick={() => modelsMut.mutate(k.id)}
                >
                  {modelsMut.isPending && modelsMut.variables === k.id ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Cpu className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('callLogs')}>
              <span className="inline-flex">
                <Button size="icon-sm" variant="ghost" onClick={() => setUsageAccountId(k.id)}>
                  <FileText className="h-4 w-4" />
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('toggleEnabled')}>
              <span className="inline-flex">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={toggleMut.isPending}
                  onClick={() => toggleMut.mutate(k.id)}
                >
                  <Power className="h-4 w-4" />
                </Button>
              </span>
            </Tooltip>
            <Button
              size="xs"
              variant="ghost"
              className="px-2 text-label"
              onClick={() => openClaimDialog([k.id], claimed ? 'release' : 'claim')}
            >
              {claimed ? tf('releaseAction') : tf('claimAction')}
            </Button>
            <Tooltip content={tf('editAction')}>
              <span className="inline-flex">
                <Button size="icon-sm" variant="ghost" onClick={() => openEdit(k)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={tf('deleteAction')}>
              <span className="inline-flex">
                <RowDeleteButton
                  size="sm"
                  variant="ghost"
                  disabled={deleteMut.isPending}
                  onClick={() => {
                    void confirm({
                      title: tf('deleteConfirmTitle', { name: k.name }),
                      variant: 'destructive',
                    }).then((ok) => {
                      if (ok) deleteMut.mutate(k.id)
                    })
                  }}
                  tone="default"
                  iconClassName="h-4 w-4"
                />
              </span>
            </Tooltip>
          </div>
        )
      },
    },
  ]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
