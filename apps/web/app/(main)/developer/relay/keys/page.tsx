// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  Key,
  Plus,
  Trash2,
  RotateCcw,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Power,
  Wallet,
  Terminal,
  Wifi,
} from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import {
  Button,
  Input,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
// 一键接入配置生成器(2026-09-16,对齐 Sub2API useKeyModal)
import { KeyUseDialog } from '@/components/developer/KeyUseDialog'
import { AiAlert } from '@/components/ai/ai-assist'

interface RelayKey {
  id: string
  name: string
  key: string
  permissions: string[]
  status: string
  rateLimit: number
  tokenBalance: number
  costBalanceCents: number
  tokenUsedTotal: number
  costUsedTotalCents: number
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

interface KeysData {
  list: RelayKey[]
}

// 2026-09-13 修复:原先的 read/write/admin/billing/webhook 不是合法权限点,
// 会被后端 isValidApiKeyPermission 全部过滤掉,导致新建 Key permissions 为空
// 2026-09-23 i18n 接线:本表只存 `developer.relayKeys` 族内的取词键名(渲染处 t(s.labelKey)),
// value 是后端权限点字面值,不得改动。
const SCOPES: Array<{ value: string; labelKey: string }> = [
  { value: 'chat:write', labelKey: 'scopeChat' },
  { value: 'models:read', labelKey: 'scopeModels' },
  { value: 'embeddings:write', labelKey: 'scopeEmbeddings' },
  { value: 'images:write', labelKey: 'scopeImages' },
  { value: 'audio:write', labelKey: 'scopeAudio' },
  { value: 'videos:write', labelKey: 'scopeVideos' },
]

function maskKey(k: string): string {
  if (k.length <= 8) return k
  return k.slice(0, 4) + '****' + k.slice(-4)
}

/** 额度三态文案(取词在组件内完成,模块层不取词) */
interface QuotaLabels {
  unlimited: string
  exhausted: string
}

interface QuotaCell {
  text: string
  danger: boolean
}

function formatToken(n: number, labels: QuotaLabels, num: Intl.NumberFormat): QuotaCell {
  if (n === -1) return { text: labels.unlimited, danger: false }
  if (n === 0) return { text: labels.exhausted, danger: true }
  return { text: num.format(n), danger: false }
}

function formatBalance(cents: number, labels: QuotaLabels, money: Intl.NumberFormat): QuotaCell {
  if (cents === -1) return { text: labels.unlimited, danger: false }
  if (cents === 0) return { text: labels.exhausted, danger: true }
  return { text: money.format(cents / 100), danger: false }
}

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
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const num = new Intl.NumberFormat(locale)
  // 金额一律走 Intl:币种符号由 locale 决定,不焊进文案
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const quotaLabels: QuotaLabels = {
    unlimited: t('unlimitedQuota'),
    exhausted: t('exhausted'),
  }

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['developer', 'relay', 'keys'],
    queryFn: () =>
      apiOrThrow<KeysData>('/api/developer/relay/keys').catch(() => ({ list: [] }) as KeysData),
    enabled: allow,
  })
  const list = data?.list ?? []
  // 2026-12-06 新增:近 7 天「测试连接」自检成功率看板(后端 JSONL 埋点聚合)
  const { data: probeStats } = useQuery({
    queryKey: ['developer', 'relay', 'probe-stats'],
    queryFn: () =>
      apiOrThrow<{
        days: number
        total: number
        ok: number
        fail: number
        rate: number | null
        failReasons: Array<{ name: string; count: number }>
      }>('/api/developer/relay/probe-stats?days=7').catch(() => null),
    enabled: allow,
    staleTime: 60_000,
  })

  // 2026-09-13 修复:原 POST /api/developer/keys + scopes 字段名均错误,
  // 改为中转站端点 /api/developer/relay/keys + permissions 字段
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
    onError: (e: Error) => toast.error(e.message),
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
    onError: (e: Error) => toast.error(e.message),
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
    onError: (e: Error) => toast.error(e.message),
  })
  // 2026-09-13 修复:原 /api/developer/keys/:id/reset 不是中转站端点;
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
    onError: (e: Error) => toast.error(e.message),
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
    onError: (e: Error) => toast.error(e.message),
  })

  // 2026-12-05 新增:彻底删除 Key(与吊销不同——吊销可恢复,删除不可恢复;
  // 后端 DELETE /api/developer/relay/keys/:id,前端强制二次确认)
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/developer/relay/keys/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'relay', 'keys'] })
      toast.success(t('deletedToast'))
    },
    onError: (e: Error) => toast.error(e.message),
  })

  // 钱包余额(打开充值弹窗时拉一次)
  React.useEffect(() => {
    if (!rechargeTarget) return
    apiOrThrow<{ balance: number }>('/api/wallet/balance')
      .then((d) => setWalletBalance(d.balance))
      .catch(() => setWalletBalance(null))
  }, [rechargeTarget])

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
    onError: (e: Error) => toast.error(e.message),
  })

  function copyKey(k: string) {
    navigator.clipboard?.writeText(k).then(
      () => toast.success(td('bootstrap.copied')),
      () => toast.error(td('bootstrap.copyFailed')),
    )
  }
  function toggleScope(s: string) {
    setScopes((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))
  }

  // 2026-09-30 登录态门:未登录时用登录引导替换数据区
  if (!allow) {
    return (
      <div className="px-4 py-4 space-y-4">
        <BackButton />
        <div>
          <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
            <Key className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <AuthGatePrompt message={t('needLogin')} />
      </div>
    )
  }

  return (
    <div className="px-4 py-4 space-y-4">
      <BackButton />
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
            <Key className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('createKey')}
        </Button>
      </div>

      {/* 2026-12-06 新增:近 7 天接入成功率看板——用真实自检数据回答「客户到底能不能连上」 */}
      {probeStats && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border bg-muted/30 px-4 py-3">
          <div>
            <p className="text-label text-muted-foreground">近 {probeStats.days} 天接入成功率</p>
            <p className="text-2xl font-bold tabular-nums">
              {probeStats.rate === null ? '—' : `${probeStats.rate}%`}
            </p>
          </div>
          <div className="text-label text-muted-foreground">
            {probeStats.total === 0 ? (
              <span>还没有自检记录：点任意 Key 的「测试连接」即可开始统计</span>
            ) : (
              <span>
                自检 {probeStats.total} 次 · 通过 {probeStats.ok} 次
                {probeStats.fail > 0 ? ` · 未通过 ${probeStats.fail} 次` : ''}
              </span>
            )}
          </div>
          {probeStats.failReasons.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-label">
              <span className="text-muted-foreground">未通过项：</span>
              {probeStats.failReasons.map((f) => (
                <span
                  key={f.name}
                  className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-400"
                >
                  {f.name} ×{f.count}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.relay.keys.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      <div className="rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {td('loading')}
          </div>
        ) : list.length === 0 ? (
          <p className="py-8 text-center text-body text-muted-foreground">{td('noData')}</p>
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
                        <span
                          className={cn(
                            'rounded-md px-2 py-0.5 text-label font-medium',
                            k.status === 'active'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                          )}
                        >
                          {k.status === 'active'
                            ? t('statusActive')
                            : td('capabilities.keyRevoked')}
                        </span>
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
                              [k.id]: { status: 'fail', msg: `测试失败：${(e as Error).message}` },
                            }))
                          }
                        }}
                      >
                        {probeState[k.id]?.status === 'loading' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5" aria-hidden />
                        )}
                        <span>测试连接</span>
                      </Button>
                      {/* 2026-12-05 新增:列表页「接入」——重置凭证并弹出完整凭证+一键接入命令,
                          面向非技术客户:不用先点「重置」再找弹窗 */}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (
                            await confirm({
                              title: `为「${k.name}」生成新的接入凭证？旧凭证会立即失效；若已有客户端在用，需要改用新凭证。`,
                              variant: 'destructive',
                            })
                          ) {
                            resetMut.mutate(k.id)
                          }
                        }}
                        disabled={resetMut.isPending}
                      >
                        <Terminal className="h-3.5 w-3.5" aria-hidden />
                        <span>接入</span>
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
                        onClick={() => resetMut.mutate(k.id)}
                        disabled={resetMut.isPending}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('reset')}
                      </Button>
                      {k.status === 'active' ? (
                        <Button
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
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t('revoke')}
                        </Button>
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
                      <Button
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
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t('delete')}
                      </Button>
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
            <div className="space-y-1">
              <Label className="text-body">{t('scopesLabel')}</Label>
              <div className="flex flex-wrap gap-2">
                {SCOPES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => toggleScope(s.value)}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-label transition-colors',
                      scopes.includes(s.value)
                        ? 'border-brand-accent-deep bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-accent',
                    )}
                  >
                    {t(s.labelKey)}
                  </button>
                ))}
              </div>
              <p className="text-label text-muted-foreground">
                {t('scopesHint', { chat: t('scopeChat'), models: t('scopeModels') })}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button
              onClick={() => createMut.mutate()}
              disabled={!name.trim() || createMut.isPending}
            >
              {createMut.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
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
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2">
                  <p className="min-w-0 text-label text-amber-700 dark:text-amber-400">
                    该密钥当前余额为
                    0：直接调用会提示「余额不足」。请先充值，从钱包划入额度后再使用。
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
                    去充值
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
                <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1.5 text-label">
                  {created
                    ? `${created.apiKey.key}.${secretVisible ? created.secret : maskKey(created.secret)}`
                    : ''}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => created && copyKey(`${created.apiKey.key}.${created.secret}`)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-label text-muted-foreground">{t('composedCredentialHint')}</p>
            </div>
            {/* 2026-12-05 新增：一键接入 Codex（面向非技术用户，一条命令完成安装+配置+验证） */}
            <div className="space-y-1 rounded-md border border-dashed border-primary/30 bg-primary/5 p-2.5">
              <Label className="text-body">{t('oneClickSetupLabel')}</Label>
              <div className="flex items-start gap-2">
                <code className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded-md bg-muted px-2 py-1.5 text-label">
                  powershell -ExecutionPolicy Bypass -Command &quot;irm
                  https://www.aizhs.top/downloads/ihui-codex-setup.ps1 -OutFile
                  $env:TEMP\ihui-codex-setup.ps1; &amp; $env:TEMP\ihui-codex-setup.ps1&quot;
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() =>
                    copyKey(
                      'powershell -ExecutionPolicy Bypass -Command "irm https://www.aizhs.top/downloads/ihui-codex-setup.ps1 -OutFile $env:TEMP\\ihui-codex-setup.ps1; & $env:TEMP\\ihui-codex-setup.ps1"',
                    )
                  }
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-label text-muted-foreground">{t('oneClickSetupHint')}</p>
              {/* 2026-12-06 新增:零门槛入口——不会开 PowerShell 的用户直接下载 .cmd 双击运行 */}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    if (!created) return
                    // 2026-12-06:把刚生成的完整凭证直接写进 .cmd——用户下载后双击即可，
                    // 不用再复制粘贴任何东西（真·傻瓜式）；文件只落在用户本机，不走服务端。
                    const credential = `${created.apiKey.key}.${created.secret}`
                    const lines = [
                      '@echo off',
                      'chcp 65001 >nul',
                      'title IHUI AI - Codex Setup',
                      `set "IHUI_KEY=${credential}"`,
                      'set "IHUI_BASE=https://www.aizhs.top/v1"',
                      'echo.',
                      'echo   IHUI AI - One-click Codex Setup',
                      'echo.',
                      "powershell -NoProfile -ExecutionPolicy Bypass -Command \"try { $p=Join-Path $env:TEMP 'ihui-codex-setup.ps1'; Invoke-WebRequest 'https://www.aizhs.top/downloads/ihui-codex-setup.ps1' -OutFile $p -UseBasicParsing; & $p } catch { Write-Host ('Download failed: ' + $_.Exception.Message) -ForegroundColor Red; pause }\"",
                      'if errorlevel 1 pause',
                    ]
                    const blob = new Blob([lines.join('\r\n')], {
                      type: 'application/octet-stream',
                    })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = 'IHUI-Codex-一键接入.cmd'
                    document.body.appendChild(a)
                    a.click()
                    a.remove()
                    setTimeout(() => URL.revokeObjectURL(url), 10000)
                  }}
                >
                  ⬇ 下载一键安装包（已含密钥，双击即装）
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => {
                    if (!created) return
                    // 2026-12-06:macOS 对齐版——生成 .command,双击由 Terminal 执行,
                    // 内部复用公网 .sh(自动装 Node/装 Codex/写配置/自检),密钥已写死。
                    const credential = `${created.apiKey.key}.${created.secret}`
                    const sh = [
                      '#!/bin/bash',
                      '# IHUI AI · macOS 一键接入 Codex（已含密钥；首次打开请右键 → 打开）',
                      'set -e',
                      `export IHUI_KEY="${credential}"`,
                      'export IHUI_BASE="https://www.aizhs.top/v1"',
                      'echo "正在安装，请稍候（约 1-2 分钟）..."',
                      'curl -fsSL https://www.aizhs.top/downloads/ihui-codex-setup.sh | bash',
                      'echo',
                      'read -n 1 -s -r -p "按任意键关闭窗口..."',
                    ]
                    const blob = new Blob([sh.join('\n')], { type: 'text/x-shellscript' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = 'IHUI-Codex-一键接入.command'
                    document.body.appendChild(a)
                    a.click()
                    a.remove()
                    setTimeout(() => URL.revokeObjectURL(url), 10000)
                  }}
                >
                  🍎 下载 Mac 一键包（.command）
                </Button>
                <a
                  href="/downloads/ihui-codex-setup.cmd"
                  download
                  className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-background px-2.5 py-1.5 text-label font-medium text-primary transition-colors hover:bg-primary/10"
                >
                  下载通用安装包（需粘贴密钥）
                </a>
              </div>
            </div>
            {/* 2026-12-05 新增:测试连接自检——用当前完整凭证请求平台模型列表,
                一次验证「凭证有效 + 网络可达 + 余额就绪」,客户不用来回问客服 */}
            <div className="space-y-1.5 rounded-md border bg-muted/30 p-2.5">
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
                          msg: `连接正常，平台可用模型 ${j.data?.length ?? 0} 个`,
                        })
                      } else if (r.status === 402) {
                        setTestState({
                          status: 'fail',
                          msg: '密钥有效，但余额不足：请先点「充值」再使用',
                        })
                      } else {
                        setTestState({
                          status: 'fail',
                          msg: `连接失败（HTTP ${r.status}），请重置后重试或联系客服`,
                        })
                      }
                    } catch (e) {
                      setTestState({ status: 'fail', msg: `网络异常：${(e as Error).message}` })
                    }
                  }}
                >
                  {testState.status === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5" aria-hidden />
                  )}
                  测试连接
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
              <p className="text-label text-muted-foreground">
                会请求平台模型列表，一次验证「凭证 + 网络 + 余额」是否就绪。
              </p>
            </div>
            {/* 2026-09-13 实测闭环补注:网关鉴权 Bearer 用 Key 标识(ihui_ 开头),sk_ Secret 仅用于 X-Api-Secret 辅助校验——不注明用户拿 sk_ 调用会 401 */}
            <p className="rounded-md bg-muted px-3 py-2 text-label text-muted-foreground">
              {t('gatewayHintA')}
              <code className="mx-1 rounded bg-background px-1 py-0.5">
                Authorization: Bearer &lt;{t('keyIdLabel')}&gt;
              </code>
              {t('gatewayHintB')}
            </p>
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
                <span className="ml-1 font-medium text-foreground">
                  {walletBalance === null ? '...' : money.format(walletBalance / 100)}
                </span>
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
              <Button variant="outline" onClick={() => setRechargeTarget(null)}>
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
                {rechargeMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t('rechargeConfirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
