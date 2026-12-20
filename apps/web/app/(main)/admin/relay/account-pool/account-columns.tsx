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
  Loader2,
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
} from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Tooltip } from '@/components/feedback'
import type { Column } from '@/components/data/DataTable'
import {
  HEALTH_CLASS,
  HEALTH_LABEL,
  LOCAL_LOGIN_LABEL,
  LOCAL_LOGIN_RESTARTS_CLIENT,
  LOCAL_LOGIN_UNSUPPORTED,
  MASKED_PHONE_NAME,
  RenewalNote,
  VERDICT_CLASS,
  VERDICT_HINT,
  VERDICT_LABEL,
  failRatePct,
  fmtNum,
  relayWebLoginCap,
  type AccountRow,
  type CheckinStatusItem,
  type ProviderCode,
  type RenewalCapabilityItem,
} from './account-pool-shared'

export interface MutationFlag<TArg> {
  mutate: (arg: TArg) => void
  isPending: boolean
  variables: TArg | undefined
}

export interface ConfirmConfigLike {
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  hideCancel?: boolean
}

export interface AccountColumnsContext {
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
      title: '名称',
      render: (k) => (
        <>
          <div className="flex flex-wrap items-center gap-1 font-medium">
            {k.name}
            {k.ownerUserId && (
              <span className="whitespace-nowrap rounded-md bg-sky-500/10 px-1.5 py-0.5 text-label font-normal text-sky-600 dark:text-sky-400">
                个人池
              </span>
            )}
            {k.sharedToOps && (
              <span className="whitespace-nowrap rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-label font-normal text-emerald-600 dark:text-emerald-400">
                已共享
              </span>
            )}
            {k.expiresSoon === true && (
              <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600 dark:text-amber-400">
                即将过期
              </span>
            )}
            {MASKED_PHONE_NAME.test(k.name) && (
              <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600 dark:text-amber-400">
                待补全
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
      title: '共享',
      render: (k) =>
        k.ownerUserId ? (
          <div className="flex items-center gap-2">
            <Tooltip content="开：对所有用户/匿名开放（进入运营选路）；关：仅个人池可用">
              <span className="inline-flex">
                <Switch
                  checked={k.sharedToOps}
                  disabled={setSharedMut.isPending}
                  onCheckedChange={() => setSharedMut.mutate({ id: k.id, shared: !k.sharedToOps })}
                  aria-label={`${k.name} 共享到运营池开关`}
                />
              </span>
            </Tooltip>
            <span className="whitespace-nowrap text-label text-muted-foreground">
              {k.sharedToOps ? '共享中' : '仅个人'}
            </span>
          </div>
        ) : (
          <span className="whitespace-nowrap rounded-md bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400">
            运营池(全局)
          </span>
        ),
    },
    {
      key: 'provider',
      title: (
        <div className="flex flex-wrap items-center gap-1">
          <span>平台</span>
          {/* 能力位读数没到手时明确说"未判定",不能让整列空白冒充"全平台都能续期" */}
          {renewalCapabilityQuery.isError && (
            <Tooltip content="续期能力位读数未到手,本列的平台标注不可用">
              <span className="whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-size-badge font-normal text-muted-foreground">
                续期能力未判定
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
            <Tooltip content="复制 uid">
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
      title: '健康',
      render: (k) => (
        <span
          className={`whitespace-nowrap rounded-md px-2 py-0.5 text-label ${
            HEALTH_CLASS[k.healthStatus] ?? HEALTH_CLASS.unknown
          }`}
        >
          {HEALTH_LABEL[k.healthStatus] ?? k.healthStatus}
        </span>
      ),
    },
    {
      key: 'verdict',
      title: '体检',
      render: (k) =>
        k.verdict ? (
          <Tooltip
            content={
              VERDICT_HINT[k.verdict]
                ? `${k.verdict}：${VERDICT_HINT[k.verdict]}`
                : `剩余 ${k.tokenRemainingDays ?? '?'} 天`
            }
          >
            <span className="inline-flex items-center gap-1">
              <span
                className={`whitespace-nowrap rounded-md px-2 py-0.5 text-label ${
                  VERDICT_CLASS[k.verdict] ?? VERDICT_CLASS.indeterminate
                }`}
              >
                {VERDICT_LABEL[k.verdict] ?? k.verdict}
              </span>
              {typeof k.idleDays === 'number' && (
                <span className="text-label tabular-nums text-muted-foreground">
                  闲置{Math.round(k.idleDays)}天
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
      title: '熔断',
      render: (k) =>
        k.circuitBreakReason ? (
          <Tooltip content={k.circuitBreakReason}>
            <span className="inline-flex">
              <span className="flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-0.5 text-label text-red-600 dark:text-red-400">
                <ShieldAlert className="h-3 w-3" />
                熔断
              </span>
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'checkin',
      title: '签到',
      render: (k) => {
        const { ci } = rowState(k)
        if (k.checkinSync?.pending === true) {
          return (
            <Tooltip
              content={`${
                k.checkinSync.pendingKind === 'state' ? '状态' : '凭证'
              }同步待重试(第 ${k.checkinSync.attempts ?? 0} 次)${
                k.checkinSync.lastError ? `:${k.checkinSync.lastError}` : ''
              }`}
            >
              <span className="inline-flex">
                <span className="flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-label text-amber-600 dark:text-amber-400">
                  <RefreshCw className="h-3 w-3" />
                  待重试
                </span>
              </span>
            </Tooltip>
          )
        }
        if (ci?.noEngine === true) {
          return <span className="text-label text-muted-foreground">无签到引擎</span>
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
                  {ci.lastRecord?.ok ? '已签' : '未签'}
                </span>
                {ci.lastRecord?.credits !== null && ci.lastRecord?.credits !== undefined && (
                  <span className="tabular-nums text-muted-foreground">
                    积分 {ci.lastRecord.credits}
                  </span>
                )}
                {ci.cooldownUntil && (
                  <span className="text-amber-600 dark:text-amber-400">
                    冷却至 {fmt.format(new Date(ci.cooldownUntil))}
                  </span>
                )}
              </div>
            </div>
          )
        }
        return <span className="text-label text-muted-foreground">未同步</span>
      },
    },
    {
      key: 'usage24h',
      title: '24h 用量',
      align: 'right',
      render: (k) => {
        const { failPct } = rowState(k)
        return k.usageSummary ? (
          <div className="flex flex-col items-end gap-0.5 text-label tabular-nums">
            <span>{fmtNum(k.usageSummary.calls24h)} 次</span>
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
      title: 'token 到期',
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
      title: '优先级',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.priority}</span>,
    },
    {
      key: 'weight',
      title: '权重',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.weight}</span>,
    },
    {
      key: 'totalCalls',
      title: '累计调用',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.totalCalls}</span>,
    },
    {
      key: 'consecutiveFailures',
      title: '连续失败',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.consecutiveFailures}</span>,
    },
    {
      key: 'refreshFailureCount',
      title: '刷新失败',
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.refreshFailureCount}</span>,
    },
    {
      key: 'proxy',
      title: '代理',
      render: (k) =>
        k.hasProxy ? (
          <Tooltip content={`代理：${k.proxyUrlMasked ?? '已配置（脱敏）'}`}>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              私有
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">直连</span>
        ),
    },
    {
      key: 'lastUsedAt',
      title: '最近使用',
      render: (k) => (
        <span className="text-label text-muted-foreground">
          {k.lastUsedAt ? fmt.format(new Date(k.lastUsedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'claim',
      title: '认领',
      render: (k) => {
        const { claimed } = rowState(k)
        return claimed ? (
          <Tooltip
            content={`认领人:${k.claimedBy ?? '-'} 时间:${
              k.claimedAt ? fmt.format(new Date(k.claimedAt)) : '-'
            } 备注:${k.claimNote ?? '-'}`}
          >
            <span className="inline-flex">
              <span className="max-w-[10rem] truncate rounded-md bg-blue-500/10 px-2 py-0.5 text-label text-blue-600 dark:text-blue-400">
                已认领{k.claimedBy ? ` · ${k.claimedBy}` : ''}
              </span>
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        )
      },
    },
    {
      key: 'enabled',
      title: '启用',
      render: (k) => (
        <Switch
          checked={k.isEnabled}
          disabled={toggleMut.isPending}
          onCheckedChange={() => toggleMut.mutate(k.id)}
          aria-label={`${k.name} 启用开关`}
        />
      ),
    },
    {
      key: 'tempUnschedulable',
      title: '摘除',
      render: (k) =>
        k.tempUnschedulable ? (
          <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-label text-amber-600 dark:text-amber-400">
            已摘除
          </span>
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'actions',
      title: '操作',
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
                补全
              </Button>
            )}
            <Tooltip content="健康检查">
              <span className="inline-flex">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={healthMut.isPending}
                  onClick={() => healthMut.mutate(k.id)}
                >
                  {healthMut.isPending && healthMut.variables === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="重推签到同步">
              <span className="inline-flex">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="重推签到同步"
                  disabled={resyncMut.isPending}
                  onClick={() => resyncMut.mutate(k.id)}
                >
                  {resyncMut.isPending && resyncMut.variables === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CalendarCheck className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="立即签到">
              <span className="inline-flex">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="立即签到"
                  disabled={checkinRunMut.isPending}
                  onClick={() => checkinRunMut.mutate(k.id)}
                >
                  {checkinRunMut.isPending && checkinRunMut.variables === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <PartyPopper className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            {(() => {
              const provider = k.providerCode as ProviderCode
              const unsupported = LOCAL_LOGIN_UNSUPPORTED[provider]
              const label = LOCAL_LOGIN_LABEL[provider] ?? k.providerCode
              const willRestart = LOCAL_LOGIN_RESTARTS_CLIENT.has(provider)
              return (
                <Tooltip
                  content={
                    unsupported
                      ? `登录本机不可用:${unsupported}`
                      : `登录本机:把该号写进本机 ${label} 客户端登录态(写前自动备份原文件,可回滚)${
                          willRestart
                            ? ';写前自动关闭客户端、写完自动重新打开'
                            : ';CLI 下次启动即生效'
                        }`
                  }
                >
                  <span className="inline-flex">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="登录本机"
                      disabled={loginLocalMut.isPending || Boolean(unsupported)}
                      onClick={() => {
                        void confirm({
                          title: `把「${k.name}」登录到本机 ${label}?`,
                          description: willRestart
                            ? `会替换本机当前 ${label} 登录态(写入前自动备份原文件)。写入前会自动关闭 ${label} 并在写入完成后重新打开 —— 客户端运行中直接写会被它退出时的内存态覆盖,所以必须先关后写。请先保存手头未保存的文件。`
                            : `会替换本机当前 ${label} 登录态(写入前自动备份原文件)。CLI 每次启动现读登录态,写完即生效,无需重启。`,
                          confirmText: '写入并替换',
                        }).then((ok) => {
                          if (ok) loginLocalMut.mutate(k.id)
                        })
                      }}
                    >
                      {loginLocalMut.isPending && loginLocalMut.variables === k.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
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
                    ? '一键重登:停靠浏览器打开登录页,换新票自动覆盖凭证(保留原 refreshToken)'
                    : relCap.reason
                  : '该平台未登记网页重登链(出路见告警话术:导入账号 JSON)'
              }
            >
              <span className="inline-flex">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="一键重登"
                  disabled={relogin !== null || !desktop}
                  onClick={() => startRelogin(k)}
                >
                  {relogin?.id === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogIn className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="查余额">
              <span className="inline-flex">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={quotaMut.isPending}
                  onClick={() => quotaMut.mutate(k.id)}
                >
                  {quotaMut.isPending && quotaMut.variables === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wallet className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="可用模型">
              <span className="inline-flex">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={modelsMut.isPending}
                  onClick={() => modelsMut.mutate(k.id)}
                >
                  {modelsMut.isPending && modelsMut.variables === k.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Cpu className="h-4 w-4" />
                  )}
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="调用日志">
              <span className="inline-flex">
                <Button size="sm" variant="ghost" onClick={() => setUsageAccountId(k.id)}>
                  <FileText className="h-4 w-4" />
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="切换启用">
              <span className="inline-flex">
                <Button
                  size="sm"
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
              {claimed ? '释放' : '认领'}
            </Button>
            <Tooltip content="编辑">
              <span className="inline-flex">
                <Button size="sm" variant="ghost" onClick={() => openEdit(k)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              </span>
            </Tooltip>
            <Tooltip content="删除">
              <span className="inline-flex">
                <RowDeleteButton
                  size="sm"
                  variant="ghost"
                  disabled={deleteMut.isPending}
                  onClick={() => {
                    void confirm({
                      title: `删除账号 "${k.name}"?`,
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
