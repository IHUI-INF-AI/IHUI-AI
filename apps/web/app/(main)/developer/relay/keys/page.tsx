// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  Key,
  Plus,
  RotateCcw,
  Copy,
  Eye,
  EyeOff,
  Power,
  Wallet,
  Terminal,
  Wifi,
} from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { availableZhihuiCents } from '@ihui/api-client'
import { copyTextToClipboard } from '@/lib/clipboard'
import {
  Loading,
  Badge,
  Button,
  Input,
  Label,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  SelectableChip,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, Empty, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import {
  GatewayKeyMcpEditor,
  type GatewayKeyMcpServer,
} from '@/components/developer/gateway-key-mcp-editor'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
// 一键接入配置生成器(2026-09-16,对齐 Sub2API useKeyModal)
import { KeyUseDialog } from '@/components/developer/KeyUseDialog'
import { GatewayKeyMcpPanel } from '@/components/developer/gateway-key-mcp-panel'
import {
  type KeysData,
  SCOPES,
  maskKey,
  type QuotaLabels,
  formatToken,
  formatBalance,
} from './key-helpers'
import { createDateFormatter } from '@/lib/date-format'
import { createNumberFormatter } from '@/lib/format'

export default function RelayKeysPage() {
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const locale = useLocale()
  const t = useTranslations('developer.relayKeys')
  // 复用开发者中心既有词表(developer.*)与通用词表(common.*),不造第二套
  const td = useTranslations('developer')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [scopes, setScopes] = React.useState<string[]>(['chat:write', 'models:read'])
  // 2026-09-13 修复:创建成功后展示明文 secret(仅此一次,后端只返回一次);
  // mode 区分「创建」与「重置」,重置同样会返回新 secret,复用同一弹窗展示
  const [created, setCreated] = React.useState<{
    mode: 'create' | 'reset'
    apiKey: { id: string; name: string; key: string }
    secret: string
  } | null>(null)
  // 2026-10-09 开卖闭环:Key 余额充值(钱包余额 → Key 余额)。新 Key 默认 0 余额,
  // 用户通过此弹窗从钱包划转;后端 POST /developer/relay/keys/:id/recharge。
  const [rechargeTarget, setRechargeTarget] = React.useState<{ id: string; name: string } | null>(
    null,
  )
  const [rechargeAmount, setRechargeAmount] = React.useState('')
  const [walletBalance, setWalletBalance] = React.useState<number | null>(null)
  const [walletBalanceError, setWalletBalanceError] = React.useState(false)
  const [walletReloadKey, setWalletReloadKey] = React.useState(0)
  const [secretVisible, setSecretVisible] = React.useState(false)
  const [visible, setVisible] = React.useState<Record<string, boolean>>({})
  // 2026-12-05 新增:创建/重置成功弹窗内的「测试连接」自检状态
  const [testState, setTestState] = React.useState<{
    status: 'idle' | 'loading' | 'ok' | 'fail'
    msg?: string
  }>({ status: 'idle' })
  // 2026-12-06 新增:列表页逐行「测试连接」自检状态(服务端 probe:状态/有效期/余额/权限)
  const [probeState, setProbeState] = React.useState<
    Record<string, { status: 'loading' | 'ok' | 'fail'; msg?: string }>
  >({})
  // 一键接入配置生成器弹窗状态(2026-09-16)
  const [useOpen, setUseOpen] = React.useState(false)
  const [useTarget, setUseTarget] = React.useState<{ id: string; name: string } | null>(null)
  const [mcpTargetId, setMcpTargetId] = React.useState<string | null>(null)
  const dateFmt = createDateFormatter(locale, 'shortDateTime')
  const num = createNumberFormatter(locale)
  // 金额一律走 Intl:币种符号由 locale 决定,不焊进文案
  const money = createNumberFormatter(locale, {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const quotaLabels: QuotaLabels = {
    unlimited: t('unlimitedQuota'),
    exhausted: t('exhausted'),
  }

  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['developer', 'relay', 'keys'],
    queryFn: () => apiOrThrow<KeysData>('/api/developer/relay/keys'),
    enabled: allow,
  })
  const list = data?.list ?? []
  const mcpServers: GatewayKeyMcpServer[] = data?.servers ?? []
  const mcpTarget = mcpTargetId ? (list.find((k) => k.id === mcpTargetId) ?? null) : null

  // P14 批次 A1：网关 Key 的 MCP 白名单回到用户自助；只调用户态接口，按登录用户归属校验
  const saveMcpMut = useMutation({
    mutationFn: ({ id, mcp }: { id: string; mcp: string[] | null }) =>
      apiOrThrow<{
        key: { id: string; mcp: string[]; mcpAll: boolean }
        servers: GatewayKeyMcpServer[]
      }>(`/api/developer/relay/keys/${encodeURIComponent(id)}/mcp`, {
        method: 'POST',
        body: JSON.stringify({ mcp }),
      }),
    onSuccess: (res, input) => {
      qc.setQueryData<KeysData>(['developer', 'relay', 'keys'], (prev) =>
        prev
          ? {
              ...prev,
              list: prev.list.map((k) =>
                k.id === input.id ? { ...k, mcp: res.key.mcp, mcpAll: res.key.mcpAll } : k,
              ),
              servers: res.servers,
            }
          : prev,
      )
      toast.success(input.mcp === null ? t('mcpSavedAll') : t('mcpSaved'))
      setMcpTargetId(null)
    },
    onError: (e) => toast.error(`${t('mcpSaveFailed')}：${toUserFriendlyMessage(e)}`),
  })
  // 2026-12-06 新增:近 7 天「测试连接」自检成功率看板(后端 JSONL 埋点聚合)
  const {
    data: probeStats,
    error: probeStatsError,
    refetch: refetchProbeStats,
  } = useQuery({
    queryKey: ['developer', 'relay', 'probe-stats'],
    queryFn: () =>
      apiOrThrow<{
        days: number
        total: number
        ok: number
        fail: number
        rate: number | null
        failReasons: Array<{ name: string; count: number }>
      }>('/api/developer/relay/probe-stats?days=7'),
    enabled: allow,
    staleTime: 60_000,
  })

  // 2026-09-13 修复:原 POST /api/developer/keys + scopes 字段名均错误,
  // 改为网关端点 /api/developer/relay/keys + permissions 字段
  const createMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ apiKey: { id: string; name: string; key: string }; secret: string }>(
        '/api/developer/relay/keys',
        {
          method: 'POST',
          body: JSON.stringify({ name, permissions: scopes }),
        },
      ),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      setOpen(false)
      setName('')
      setScopes(['chat:write', 'models:read'])
      setCreated({ mode: 'create', ...data })
      setSecretVisible(false)
      setTestState({ status: 'idle' })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  // 2026-09-16 升级:改用专用吊销端点 POST /keys/:id/revoke(软操作/幂等/单向迁移,
  // 服务端保留 Key 记录与调用日志);恢复仍走 PATCH status='active'。
  const revokeMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/developer/relay/keys/${id}/revoke`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      toast.success(t('revokedToast'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  // 2026-09-13 新增:误吊销可恢复,避免一次性不可逆操作
  const restoreMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/developer/relay/keys/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'active' }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      toast.success(t('enabledToast'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  // 2026-09-13 修复:原 /api/developer/keys/:id/reset 不是网关端点;
  // 改为 relay 侧新增的 reset 端点,新 secret 仅此一次返回,复用创建成功弹窗展示
  const resetMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow<{ apiKey: { id: string; name: string; key: string }; secret: string }>(
        `/api/developer/relay/keys/${id}/reset`,
        { method: 'POST' },
      ),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      setCreated({ mode: 'reset', ...data })
      setSecretVisible(false)
      setTestState({ status: 'idle' })
      toast.success(t('resetToast'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  // 2026-09-16 新增:重置当前 Key 的限流窗口用量计数(清空窗口统计,非重置 secret)
  const resetWindowsMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow<{ cleared: number }>(`/api/developer/relay/keys/${id}/reset-windows`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      toast.success(t('windowsCleared', { count: data.cleared }))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 2026-12-05 新增:彻底删除 Key(与吊销不同——吊销可恢复,删除不可恢复;
  // 后端 DELETE /api/developer/relay/keys/:id,前端强制二次确认)
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/developer/relay/keys/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      toast.success(t('deletedToast'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 钱包余额(打开充值弹窗时拉一次)
  React.useEffect(() => {
    if (!rechargeTarget) return
    let cancelled = false
    setWalletBalance(null)
    setWalletBalanceError(false)
    apiOrThrow<{
      balanceCents?: number
      availableCents?: number
      dailyCents?: number
      reservedCents?: number
    }>('/api/zhihui-value/account')
      .then((d) => {
        if (!cancelled) setWalletBalance(availableZhihuiCents(d))
      })
      .catch(() => {
        if (!cancelled) setWalletBalanceError(true)
      })
    return () => {
      cancelled = true
    }
  }, [rechargeTarget, walletReloadKey])

  const rechargeMut = useMutation({
    mutationFn: (input: { id: string; cents: number }) =>
      apiOrThrow<{ tokenBalance: number; costBalanceCents: number }>(
        `/api/developer/relay/keys/${input.id}/recharge`,
        {
          method: 'POST',
          body: JSON.stringify({ costDeltaCents: input.cents, tokenDelta: input.cents }),
        },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      toast.success(t('rechargeOk'))
      setRechargeTarget(null)
      setRechargeAmount('')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  async function copyKey(k: string) {
    const ok = await copyTextToClipboard(k)
    if (ok) toast.success(td('bootstrap.copied'))
    else toast.error(td('bootstrap.copyFailed'))
  }
  function toggleScope(s: string) {
    setScopes((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))
  }

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            <Key className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <AuthGatePrompt message={t('needLogin')} />
      </PageShell>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            <Key className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setName(t('defaultKeyName'))
            setOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          {t('createKey')}
        </Button>
      </div>

      {/* 2026-12-06 新增:近 7 天接入成功率看板——用真实自检数据回答「客户到底能不能连上」 */}
      {probeStatsError ? (
        <ErrorState
          message={t('statsLoadFailed')}
          hint={toUserFriendlyMessage(probeStatsError)}
          onRetry={() => void refetchProbeStats()}
          retryLabel={tc('retry')}
          dense
        />
      ) : null}
      {probeStats && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-muted/30 px-4 py-3">
          <div>
            <p className="text-label text-muted-foreground">
              {t('probeRateTitle', { days: probeStats.days })}
            </p>
            <p className="text-display font-bold tabular-nums">
              {probeStats.rate === null ? '—' : `${probeStats.rate}%`}
            </p>
          </div>
          <div className="text-label text-muted-foreground">
            {probeStats.total === 0 ? (
              <span>{t('probeEmpty')}</span>
            ) : (
              <span>
                {t('probeSummary', { total: probeStats.total, ok: probeStats.ok })}
                {probeStats.fail > 0 ? t('probeFailSuffix', { fail: probeStats.fail }) : ''}
              </span>
            )}
          </div>
          {probeStats.failReasons.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-label">
              <span className="text-muted-foreground">{t('probeFailReasons')}</span>
              {probeStats.failReasons.map((f) => (
                <span
                  key={f.name}
                  className="rounded-md bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-400"
                >
                  {f.name} ×{f.count}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <ErrorState
          message={t('keyLoadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      )}

      <div className="rounded-lg bg-card">
        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {td('loading')}
          </div>
        ) : list.length === 0 ? (
          <Empty title={td('noData')} variant="dense" />
        ) : (
          <div className="space-y-2 p-3">
            {list.map((k) => {
              const tok = formatToken(k.tokenBalance, quotaLabels, num)
              const bal = formatBalance(k.costBalanceCents, quotaLabels, money)
              return (
                <div key={k.id} className="rounded-md bg-muted/40 p-3">
                  {/* 2026-12-06 布局修复:窄容器(右侧工作区)下按钮组整组换行右对齐,不再横向截断「吊销」 */}
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-body font-medium">{k.name}</p>
                        <Badge
                          variant="outline"
                          className={cn(
                            'h-auto border-transparent hover:bg-transparent',
                            cn(
                              'rounded-md px-2 py-0.5 text-label font-medium',
                              k.status === 'active'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                            ),
                          )}
                        >
                          {k.status === 'active'
                            ? t('statusActive')
                            : td('capabilities.keyRevoked')}
                        </Badge>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                          {k.rateLimit}/min
                        </span>
                        {k.permissions.map((p) => (
                          <span
                            key={p}
                            className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <code className="text-label text-muted-foreground">
                          {visible[k.id] ? k.key : maskKey(k.key)}
                        </code>
                        <button
                          onClick={() => setVisible((v) => ({ ...v, [k.id]: !v[k.id] }))}
                          className="text-muted-foreground hover:text-foreground"
                          aria-label={t('toggleVisibility')}
                        >
                          {visible[k.id] ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          onClick={() => copyKey(k.key)}
                          className="text-muted-foreground hover:text-foreground"
                          aria-label={td('bootstrap.copy')}
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-label text-muted-foreground">
                        <span>
                          {t('tokenBalance')}
                          <span
                            className={cn(
                              'ml-0.5 font-medium',
                              tok.danger ? 'text-rose-600 dark:text-rose-400' : 'text-foreground',
                            )}
                          >
                            {tok.text}
                          </span>
                        </span>
                        <span>
                          {t('costBalance')}
                          <span
                            className={cn(
                              'ml-0.5 font-medium',
                              bal.danger ? 'text-rose-600 dark:text-rose-400' : 'text-foreground',
                            )}
                          >
                            {bal.text}
                          </span>
                        </span>
                        <span>
                          {t('tokenUsed')}
                          <span className="ml-0.5 font-medium text-foreground">
                            {num.format(k.tokenUsedTotal)}
                          </span>
                        </span>
                        <span>
                          {t('costUsed')}
                          <span className="ml-0.5 font-medium text-foreground">
                            {money.format(k.costUsedTotalCents / 100)}
                          </span>
                        </span>
                      </div>
                      <p className="mt-1 text-label text-muted-foreground">
                        {t('createdOn', { time: dateFmt.format(new Date(k.createdAt)) })}
                        {k.lastUsedAt && (
                          <>
                            {' · '}
                            {td('capabilities.lastUsedAt', {
                              time: dateFmt.format(new Date(k.lastUsedAt)),
                            })}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="ml-auto flex flex-wrap justify-end gap-1">
                      {/* 2026-12-06 新增:列表页常驻「测试连接」——服务端按状态/有效期/余额/权限四项自检,
                          客户不用等到调用报 402 才知道余额没充 */}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={probeState[k.id]?.status === 'loading'}
                        onClick={async () => {
                          setProbeState((s) => ({ ...s, [k.id]: { status: 'loading' } }))
                          try {
                            const r = await apiOrThrow<{
                              ok: boolean
                              summary: string
                              checks: Array<{ name: string; pass: boolean; message: string }>
                            }>(`/api/developer/relay/keys/${k.id}/probe`, { method: 'POST' })
                            const failed = r.checks.find((c) => !c.pass)
                            setProbeState((s) => ({
                              ...s,
                              [k.id]: {
                                status: r.ok ? 'ok' : 'fail',
                                msg: failed ? `${failed.name}：${failed.message}` : r.summary,
                              },
                            }))
                          } catch (e) {
                            setProbeState((s) => ({
                              ...s,
                              [k.id]: {
                                status: 'fail',
                                msg: t('probeError', { message: toUserFriendlyMessage(e) }),
                              },
                            }))
                          }
                        }}
                      >
                        {probeState[k.id]?.status === 'loading' ? (
                          <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5" aria-hidden />
                        )}
                        <span>{t('testConnection')}</span>
                      </Button>
                      {/* P14 批次 A1：MCP 白名单回到用户自助（按本人 Key 归属） */}
                      <Button size="sm" variant="outline" onClick={() => setMcpTargetId(k.id)}>
                        <Key className="h-3.5 w-3.5" aria-hidden />
                        <span>{t('mcpWhitelist')}</span>
                      </Button>
                      {/* 2026-12-05 新增:列表页「接入」——重置凭证并弹出完整凭证+一键接入命令,
                          面向非技术客户:不用先点「重置」再找弹窗 */}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (
                            await confirm({
                              title: t('regenerateConfirm', { name: k.name }),
                              variant: 'destructive',
                            })
                          ) {
                            resetMut.mutate(k.id)
                          }
                        }}
                        disabled={resetMut.isPending}
                      >
                        <Terminal className="h-3.5 w-3.5" aria-hidden />
                        <span>{t('connectAction')}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRechargeTarget({ id: k.id, name: k.name })
                          setRechargeAmount('')
                        }}
                      >
                        <Wallet className="h-3.5 w-3.5" aria-hidden />
                        <span>{t('recharge')}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setUseTarget({ id: k.id, name: k.name })
                          setUseOpen(true)
                        }}
                      >
                        <Key className="h-3.5 w-3.5" aria-hidden />
                        <span>{t('use')}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (
                            await confirm({
                              title: t('resetWindowsConfirm'),
                              variant: 'destructive',
                            })
                          ) {
                            resetWindowsMut.mutate(k.id)
                          }
                        }}
                        disabled={resetWindowsMut.isPending}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                        {t('resetWindows')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (
                            await confirm({
                              title: t('regenerateConfirm', { name: k.name }),
                              variant: 'destructive',
                            })
                          ) {
                            resetMut.mutate(k.id)
                          }
                        }}
                        disabled={resetMut.isPending}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('reset')}
                      </Button>
                      {k.status === 'active' ? (
                        <RowDeleteButton
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            if (
                              await confirm({
                                title: t('revokeConfirm'),
                                variant: 'destructive',
                              })
                            ) {
                              revokeMut.mutate(k.id)
                            }
                          }}
                          disabled={revokeMut.isPending}
                          className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                          tone="default"
                          iconClassName="h-3.5 w-3.5"
                        >
                          {t('revoke')}
                        </RowDeleteButton>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => restoreMut.mutate(k.id)}
                          disabled={restoreMut.isPending}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {t('enableAction')}
                        </Button>
                      )}
                      <RowDeleteButton
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (
                            await confirm({
                              title: t('deleteConfirm', { name: k.name }),
                              variant: 'destructive',
                            })
                          ) {
                            deleteMut.mutate(k.id)
                          }
                        }}
                        disabled={deleteMut.isPending}
                        className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                        tone="default"
                        iconClassName="h-3.5 w-3.5"
                      >
                        {t('delete')}
                      </RowDeleteButton>
                    </div>
                  </div>
                  {probeState[k.id]?.msg && (
                    <p
                      className={cn(
                        'mt-2 text-label',
                        probeState[k.id]?.status === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {probeState[k.id]?.msg}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <GatewayKeyMcpPanel />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('createKeyTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-body">{t('keyNameLabel')}</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('keyNamePlaceholder')}
              />
            </div>
            <details className="rounded-md px-3 py-2">
              <summary className="cursor-pointer text-label font-medium text-muted-foreground">
                {t('scopesLabel')}
              </summary>
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-2">
                  {SCOPES.map((s) => (
                    <SelectableChip
                      key={s.value}
                      size="sm"
                      className="px-2.5 py-1 text-label"
                      selected={scopes.includes(s.value)}
                      onClick={() => toggleScope(s.value)}
                    >
                      {t(s.labelKey)}
                    </SelectableChip>
                  ))}
                </div>
                <p className="text-label text-muted-foreground">
                  {t('scopesHint', { chat: t('scopeChat'), models: t('scopeModels') })}
                </p>
              </div>
            </details>
          </div>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button
              onClick={() => createMut.mutate()}
              disabled={!name.trim() || createMut.isPending}
            >
              {createMut.isPending && <Loading iconOnly size="md" className="mr-1 h-4 w-4" />}
              {t('create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 2026-09-13 新增:创建/重置成功后展示明文 secret,仅此一次可复制 */}
      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        {/* 2026-12-06 修复:DialogContent 为 grid + 隐式列 auto,长命令/凭证把列撑到 1249px,
            导致「去充值」「我已保存,关闭」被推到视口外不可见不可点。用 minmax(0,1fr) 强制列宽=容器宽。 */}
        <DialogContent className="grid-cols-[minmax(0,1fr)]">
          <DialogHeader>
            <DialogTitle>
              {created?.mode === 'reset' ? t('secretResetTitle') : t('keyCreatedTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="min-w-0 space-y-3 py-2">
            <Alert variant="warning" title={t('saveSecretNow')} description={t('secretOnceHint')} />
            {/* 2026-12-05 新增:余额为 0 时醒目提示——新 Key 默认 0 余额,客户接上即遇 402 */}
            {created &&
              typeof (created.apiKey as { tokenBalance?: number }).tokenBalance === 'number' &&
              ((created.apiKey as { tokenBalance?: number }).tokenBalance ?? 0) <= 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-500/10 px-3 py-2">
                  <p className="min-w-0 text-label text-amber-700 dark:text-amber-400">
                    {t('zeroBalanceHint')}
                  </p>
                  {/* 2026-12-06 新增:直达充值——点一下关掉本弹窗并打开充值弹窗,不让客户自己去找 */}
                  <Button
                    size="sm"
                    className="shrink-0"
                    onClick={() => {
                      if (!created) return
                      setCreated(null)
                      setRechargeTarget({ id: created.apiKey.id, name: created.apiKey.name })
                      setRechargeAmount('')
                    }}
                  >
                    <Wallet className="h-3.5 w-3.5" aria-hidden />
                    {t('recharge')}
                  </Button>
                </div>
              )}
            <div className="space-y-1">
              <Label className="text-body">{t('keyIdLabel')}</Label>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1.5 text-label">
                  {created?.apiKey.key}
                </code>
                <Button
                  aria-label={t('copyKeyAria')}
                  size="sm"
                  variant="outline"
                  onClick={() => created && copyKey(created.apiKey.key)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-body">Secret</Label>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1.5 text-label">
                  {created ? (secretVisible ? created.secret : maskKey(created.secret)) : ''}
                </code>
                <button
                  onClick={() => setSecretVisible((v) => !v)}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label={t('toggleVisibility')}
                >
                  {secretVisible ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
                <Button
                  aria-label={t('copySecretAria')}
                  size="sm"
                  variant="outline"
                  onClick={() => created && copyKey(created.secret)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            {/* 2026-12-05 新增:一键复制「完整接入凭证」——绝大多数 OpenAI 兼容客户端只有一个 Key 输入框,
                后端 2026-10-23 已支持 ihui_xxx.sk_yyy 组合形态单凭据(utils/api-key-credential.ts),此处直接下发。 */}
            <div className="space-y-1">
              <Label className="text-body">{t('composedCredentialLabel')}</Label>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded-md bg-muted px-2 py-1.5 text-label">
                  {created ? `${created.apiKey.key}.${created.secret}` : ''}
                </code>
                <Button
                  aria-label={t('copyCredentialAria')}
                  size="sm"
                  variant="outline"
                  onClick={() => created && copyKey(`${created.apiKey.key}.${created.secret}`)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-label text-muted-foreground">{t('composedCredentialHint')}</p>
            </div>
            <p className="text-label text-muted-foreground">
              {t('gatewayHintA')}{' '}
              <code className="rounded bg-muted px-1 py-0.5">
                Authorization: Bearer {created ? `${created.apiKey.key}.${created.secret}` : '…'}
              </code>{' '}
              {t('gatewayHintB')}
            </p>
            {/* 2026-12-07 去假功能:此前的「按系统自动出包」按钮生成的 .cmd/.command 只是
                再去下载 /downloads/ihui-codex-setup.ps1|sh —— 那两个脚本全仓(含 public)
                从来不存在,双击必然失败。连带 /downloads/start.html 也从未落地。
                改为给出已验证可用的东西:完整接入凭证 + 接口地址 + 手册里写明的手工配置步骤。 */}
            <div className="space-y-1.5 rounded-md bg-primary/5 p-2.5">
              <p className="text-label font-medium">{t('oneClickSetupLabel')}</p>
              <p className="text-label text-muted-foreground">{t('oneClickSetupHint')}</p>
              <Link
                href="/docs/manual/developer-access#other-clients"
                className="inline-block text-label text-primary hover:underline"
              >
                {t('manualSetupLink')}
              </Link>
            </div>
            {/* 2026-12-05 新增:测试连接自检——用当前完整凭证请求平台模型列表,
                一次验证「凭证有效 + 网络可达 + 余额就绪」,客户不用来回问客服 */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={testState.status === 'loading' || !created}
                onClick={async () => {
                  if (!created) return
                  setTestState({ status: 'loading' })
                  try {
                    const r = await fetch('/v1/models', {
                      headers: {
                        Authorization: `Bearer ${created.apiKey.key}.${created.secret}`,
                      },
                    })
                    if (r.ok) {
                      const j = (await r.json()) as { data?: unknown[] }
                      setTestState({
                        status: 'ok',
                        msg: t('testOk', { count: j.data?.length ?? 0 }),
                      })
                    } else if (r.status === 402) {
                      setTestState({
                        status: 'fail',
                        msg: t('testInsufficientBalance'),
                      })
                    } else {
                      setTestState({
                        status: 'fail',
                        msg: t('testHttpFailed', { status: r.status }),
                      })
                    }
                  } catch (e) {
                    setTestState({
                      status: 'fail',
                      msg: t('testNetworkError', { message: toUserFriendlyMessage(e) }),
                    })
                  }
                }}
              >
                {testState.status === 'loading' ? (
                  <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                ) : (
                  <Wifi className="h-3.5 w-3.5" aria-hidden />
                )}
                {t('testConnection')}
              </Button>
              {testState.msg && (
                <span
                  className={cn(
                    'text-label',
                    testState.status === 'ok'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400',
                  )}
                >
                  {testState.msg}
                </span>
              )}
            </div>
            {/* 2026-12-06 精简:网关 Bearer 用法只在文档保留一处,创建弹窗不再重复 */}
          </div>
          <DialogFooter>
            <Button onClick={() => setCreated(null)}>{t('savedClose')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <KeyUseDialog
        open={useOpen}
        onOpenChange={setUseOpen}
        keyId={useTarget?.id ?? ''}
        keyName={useTarget?.name ?? ''}
      />
      {rechargeTarget && (
        <Dialog open onOpenChange={(o) => !o && setRechargeTarget(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>{t('rechargeTitle', { name: rechargeTarget.name })}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="text-body text-muted-foreground">
                {t('walletBalance')}:
                {walletBalanceError ? (
                  <button
                    type="button"
                    className="ml-1 font-medium text-rose-600 underline underline-offset-2 dark:text-rose-400"
                    onClick={() => setWalletReloadKey((k) => k + 1)}
                  >
                    {t('balanceReadFailed')}
                  </button>
                ) : (
                  <span className="ml-1 font-medium text-foreground">
                    {walletBalance === null ? '...' : money.format(walletBalance / 100)}
                  </span>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="recharge-amount">{t('rechargeAmountLabel')}</Label>
                <Input
                  id="recharge-amount"
                  inputMode="decimal"
                  placeholder={t('rechargeAmountPlaceholder')}
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(e.target.value)}
                />
              </div>
              <p className="text-label text-muted-foreground">{t('rechargeHint')}</p>
            </div>
            <DialogFooter>
              <Button variant="tertiary" onClick={() => setRechargeTarget(null)}>
                {tc('cancel')}
              </Button>
              <Button
                disabled={rechargeMut.isPending || !rechargeAmount}
                onClick={() => {
                  const yuan = Number(rechargeAmount)
                  if (!Number.isFinite(yuan) || yuan <= 0) {
                    toast.error(t('rechargeInvalid'))
                    return
                  }
                  rechargeMut.mutate({
                    id: rechargeTarget.id,
                    cents: Math.round(yuan * 100),
                  })
                }}
              >
                {rechargeMut.isPending ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
                {t('rechargeConfirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {mcpTarget && (
        <Dialog open onOpenChange={(o) => !o && setMcpTargetId(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {t('mcpWhitelist')} · {mcpTarget.name}
              </DialogTitle>
              <DialogDescription>{t('mcpDesc')}</DialogDescription>
            </DialogHeader>
            <GatewayKeyMcpEditor
              keyId={mcpTarget.id}
              mcp={mcpTarget.mcp ?? []}
              servers={mcpServers}
              saving={saveMcpMut.isPending}
              labels={{
                mcpLabel: t('mcpLabel'),
                mcpPlaceholder: t('mcpPlaceholder'),
                save: t('mcpSave'),
                configured: t('mcpConfigured'),
              }}
              onSave={(id, mcp) => saveMcpMut.mutate({ id, mcp })}
            />
            <DialogFooter>
              <Button variant="tertiary" onClick={() => setMcpTargetId(null)}>
                {tc('close')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
