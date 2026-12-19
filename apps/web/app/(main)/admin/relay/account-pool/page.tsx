// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { fetchApi } from '@/lib/api'
import { apiFailureToError } from '@ihui/shared/utils'
import { Button, CalendarCheck, Copy, FileText, Loader2, LogIn, MonitorDown, PartyPopper, Pencil, Power, RefreshCw, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, ShieldAlert, ShieldCheck, Switch, Plus, Tabs, TabsContent, TabsList, TabsTrigger, Trash2, TriangleAlert, Users, Wallet, Cpu } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Globe } from 'lucide-react'
import { ListPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { useConfirm } from '@/hooks/use-confirm'
import { useTauriIpcReady } from '@/hooks/use-desktop'
import { useWorkPanelStore } from '@/stores/work-panel'
import {
  closeDockedBrowser,
  openStoreAccountBrowser,
  storeAccountBrowserUrl,
  storeAccountKeepaliveTarget,
  storeAccountProbe,
  storeAccountSession,
  type StoreProbeReport,
} from '@/lib/tauri-bridge'
import { relayWebLoginAccountToImport } from '@/lib/relay-web-login'
import { STORE_CATEGORY_LABEL, isStoreLoggedOutUrl } from '@ihui/shared/constants/store-platforms'

import { ImportAccountDialog } from './components/import-account-dialog'
import { DoubaoLoginDialog } from './components/doubao-login-dialog'
import { UsageDetailSheet } from './components/usage-detail-sheet'
import { EditAccountDialog } from './components/edit-account-dialog'
import { StoreAddDialog, StoreProbeDialog } from './components/store-account-dialogs'
import {
  ClaimDialog,
  CompletePhoneDialog,
  MatchPhoneDialog,
  ModelsDialog,
} from './components/account-pool-dialogs'
import { importRelayAccounts } from './account-import'
import { ProxyPoolPanel, ModelCatalogPanel } from './pool-panels'
import { buildStoreColumns } from './store-accounts-view'
import { accountRowState, buildAccountColumns } from './account-columns'
import { AccountPoolHeader, AccountPoolToolbar } from './pool-toolbar'
import { StoreAccountsTab } from './store-accounts-tab'

import {
  relayWebLoginCap,
  type StoreSessionState,
  storeProfileKey,
  storePlatformLogin,
  PAGE_SIZE,
  selectClass,
  MASKED_PHONE_NAME,
  PROVIDER_OPTIONS,
  type ProviderCode,
  LOCAL_LOGIN_LABEL,
  LOCAL_LOGIN_UNSUPPORTED,
  LOCAL_LOGIN_RESTARTS_CLIENT,
  type AccountRow,
  type ListData,
  type CheckinStatusItem,
  type PoolTab,
  type RenewalCapabilityItem,
  type RenewalCapabilityData,
  RenewalNote,
  HEALTH_CLASS,
  HEALTH_LABEL,
  VERDICT_LABEL,
  VERDICT_CLASS,
  VERDICT_HINT,
  fmtNum,
  type QuotaResult,
  formatQuotaLine,
  type ModelsResult,
  failRatePct,
} from './account-pool-shared'

export default function AdminRelayAccountPoolPage() {
  const locale = useLocale()
  const t = useTranslations('accountPool')
  const tCheckin = useTranslations('checkin')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [enabled, setEnabled] = React.useState<'all' | 'true' | 'false'>('all')
  const [health, setHealth] = React.useState<'all' | 'unknown' | 'healthy' | 'degraded' | 'down'>(
    'all',
  )
  // 归属(2026-10-31 机主令:admin 管理页要有"我的个人池"视图):ops=运营池(存量默认)
  // me=我的个人池 all=全部归属 shared=已共享到运营池(全局开放标记,2026-11-07 立)
  const [owner, setOwner] = React.useState<'ops' | 'me' | 'all' | 'shared'>('ops')
  const [importOpen, setImportOpen] = React.useState(false)
  // 一键重登(2026-10-27 第 3 格):进行中的账号 id + 阶段;null = 空闲。
  // 能力登记在 @/lib/relay-web-login(单一源);trae/workbuddy 有实证链,其余明示未判定。
  const [relogin, setRelogin] = React.useState<{
    id: string
    phase: 'waiting' | 'importing'
  } | null>(null)
  const reloginDockTabRef = React.useRef<string | null>(null)
  const reloginDockSeenRef = React.useRef(false)
  // 豆包网页加号(2026-11-17):手机号在本页填一次 → 停靠豆包登录页(autofill 代填)→
  // 轮询内嵌窗 cookie jar + 上游掩码一致性核验 → ok 走同一条导入通道入池。
  // 能力与载荷形状单源在 @/lib/relay-web-login + tauri-bridge(本组件零硬编码)。
  const [doubaoOpen, setDoubaoOpen] = React.useState(false)

  const [editing, setEditing] = React.useState<AccountRow | null>(null)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [usageAccountId, setUsageAccountId] = React.useState<string | null>(null)
  const [tab, setTab] = React.useState<PoolTab>('accounts')
  // 补全手机号 / 批量归位(号池命名规约 = 官方绑定手机号全号,掩码名需归位)
  const [completing, setCompleting] = React.useState<AccountRow | null>(null)
  const [matchOpen, setMatchOpen] = React.useState(false)
  // 认领/释放参数面板:claim 收 note,release 收 force(后端参数完整暴露,不再静默丢参)
  const [claimDialog, setClaimDialog] = React.useState<{
    ids: string[]
    action: 'claim' | 'release'
  } | null>(null)

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (search) p.set('search', search)
    if (provider) p.set('provider', provider)
    if (enabled !== 'all') p.set('enabled', enabled)
    if (health !== 'all') p.set('health', health)
    p.set('owner', owner)
    return p.toString()
  }, [page, search, provider, enabled, health, owner])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/accounts?${qs}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const poolHealth = data?.poolHealth ?? null
  const showRefillBanner =
    poolHealth !== null && ((poolHealth.needRefill ?? false) || (poolHealth.expiredCount ?? 0) > 0)

  // ── 应用上架平台(2026-11-14 立):与 AI 账号池同表不同类,单独查询互不污染 ──
  const storeQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'store'],
    queryFn: async () => {
      // 商店账号可能超过单页上限:按 total 拉全量,避免第 101 个账号在页面上"消失"。
      const first = await fetchApi<ListData>(
        '/api/admin/relay/accounts?category=store&owner=all&page=1&pageSize=100',
      )
      if (!first.success) throw new Error(first.error)
      let list = first.data.list
      const total = first.data.total
      const pages = Math.min(Math.ceil(total / 100), 10)
      for (let p = 2; p <= pages; p += 1) {
        const next = await fetchApi<ListData>(
          `/api/admin/relay/accounts?category=store&owner=all&page=${p}&pageSize=100`,
        )
        if (!next.success) throw new Error(next.error)
        list = list.concat(next.data.list)
      }
      return { ...first.data, list }
    },
  })
  const storeList = storeQuery.data?.list ?? []

  const storeColumns = buildStoreColumns({
    sessionStates: storeSessionQuery.data,
    locale,
    openStoreLogin,
    detectStoreSession,
    analyzeStoreAccount,
    removeStoreAccount,
  })
  const seedStoreMut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ inserted: number; existing: number; total: number }>(
        '/api/admin/relay/store-accounts/seed',
        { method: 'POST' },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      toast.success(`已补齐 ${d.inserted} 个平台(${d.existing} 个已存在)`)
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
    },
    onError: (e: Error) => toast.error(e.message || '写入应用上架平台账号失败'),
  })

  // 同平台多账号:每个账号独立浏览器配置,新增/切换/删除都在独立弹窗与本页表格完成
  const [storeAddOpen, setStoreAddOpen] = React.useState(false)
  const [storeProbe, setStoreProbe] = React.useState<{
    title: string
    report: StoreProbeReport
  } | null>(null)

  // ── 平台续期能力位(2026-10-29 立):能力位与在册账号数都由后端现读,页面只投影 ──
  const renewalCapabilityQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'renewal-capability'],
    queryFn: async () => {
      const r = await fetchApi<RenewalCapabilityData>(
        '/api/admin/relay/account-pool/renewal-capability',
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    // 能力位只在适配器变更时会动,不跟着翻页刷
    staleTime: 5 * 60 * 1000,
  })
  const renewalByProvider = React.useMemo(() => {
    const m = new Map<string, RenewalCapabilityItem>()
    for (const i of renewalCapabilityQuery.data?.items ?? []) m.set(i.providerCode, i)
    return m
  }, [renewalCapabilityQuery.data])

  const usageAccount =
    usageAccountId === null ? null : (list.find((k) => k.id === usageAccountId) ?? null)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })

  // ── O64 号池↔签到:页内 uid 批量点查(设计 §11 数据源;单页 ≤20,不做全表拉取) ──
  const pageIdsKey = list.map((k) => k.id).join(',')
  const checkinStatusQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'checkin-status', pageIdsKey],
    enabled: list.length > 0,
    queryFn: async () => {
      const r = await fetchApi<{ items: Record<string, CheckinStatusItem> }>(
        '/api/admin/relay/account-pool/checkin-status',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: list.map((k) => k.id) }),
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data.items
    },
    staleTime: 30_000,
  })
  const checkinItems = checkinStatusQuery.data ?? {}

  const resyncMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{ pushed: number; skipped: number }>(
        `/api/admin/relay/accounts/${id}/checkin-resync`,
        { method: 'POST' },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      toast.success(`已重推签到同步(成功 ${d.pushed} 条)`)
      invalidate()
      void checkinStatusQuery.refetch()
    },
    onError: (e: Error) => toast.error(e.message || '重推签到同步失败'),
  })

  const checkinRunMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{
        record: { ok?: boolean; credits?: number | null; message?: string | null } | null
      }>(`/api/admin/relay/accounts/${id}/checkin-run`, { method: 'POST' })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      const record = d.record
      const message = record?.message?.trim()
      if (record?.ok === true) {
        const credits = record.credits
        toast.success(t('checkinSuccess'), {
          description:
            credits !== null && credits !== undefined
              ? `${tCheckin('colCreditsDelta')} +${credits}`
              : undefined,
        })
      } else if (record?.ok === false) {
        toast.error(message || t('actionFailed'))
      } else {
        toast.warning(`${t('checkin')}: ${tCheckin('resultUnknown')}`, {
          description: message || undefined,
        })
      }
    },
    onSettled: () => {
      void checkinStatusQuery.refetch()
    },
    onError: (e: Error) => toast.error(e.message || t('actionFailed')),
  })

  const toggleMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{ id: string; isEnabled: boolean }>(
        `/api/admin/relay/accounts/${id}/toggle`,
        { method: 'POST' },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      toast.success(d.isEnabled ? '已启用' : '已禁用')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '操作失败'),
  })

  // 共享到运营池(2026-11-07 立,全局开放标记模型):保留个人归属的同时对他人/匿名全局开放
  const setSharedMut = useMutation({
    mutationFn: async (vars: { id: string; shared: boolean }) => {
      const r = await fetchApi<{ id: string; sharedToOps: boolean; changed: boolean }>(
        `/api/admin/relay/accounts/${vars.id}/${vars.shared ? 'share' : 'unshare'}`,
        { method: 'POST' },
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (d) => {
      toast.success(d.sharedToOps ? '已共享到运营池(全局开放)' : '已取消共享(仅个人池)')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '共享操作失败'),
  })

  // 批量取消共享(2026-11-23):选中项逐个走 unshare 出口(服务端唯一正当出口,含 cred bump
  // 与签到同步);逐条计数,失败明细带回不静默
  const unshareSelectedMut = useMutation({
    mutationFn: async (ids: string[]) => {
      let ok = 0
      const failed: string[] = []
      for (const id of ids) {
        const r = await fetchApi<{ id: string; sharedToOps: boolean; changed: boolean }>(
          `/api/admin/relay/accounts/${id}/unshare`,
          { method: 'POST' },
        )
        if (r.success) {
          ok++
        } else {
          failed.push(`${id.slice(0, 8)}:${apiFailureToError(r).message}`)
        }
      }
      return { ok, failed }
    },
    onSuccess: (d) => {
      toast.success(
        `已取消共享 ${d.ok} 个账号${d.failed.length > 0 ? `，${d.failed.length} 个失败` : ''}`,
        d.failed.length > 0 ? { description: d.failed.join('\n') } : undefined,
      )
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '批量取消共享失败'),
  })

  // 登录本机(2026-10-27 全平台):把号池账号写进本机客户端登录态(写前自动备份)
  const loginLocalMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{
        providerCode: string
        uid: string
        replacedUid: string | null
        targetFile: string
        backupFile: string
        notes: string[]
        tokenNearExpiry: boolean
        refreshed: boolean
        restartHint: string
        clientProduct?: string
        clientWasRunning?: boolean
        clientClosed?: boolean
        clientForced?: boolean
        clientRestarted?: boolean
        clientLaunchError?: string
        /**
         * 超时放宽到 150s:该端点在客户端运行中时要走「优雅关闭(最多 15s)→ 补一轮(8s)→
         * 强杀后复核(8s)→ 写盘 → 拉起并复核(3s)」;workbuddy 还多一段冷启动(未运行先
         * 拉起再关再写再重启),最坏预算 ~150s。用默认 30s 会出现
         * 「浏览器先超时报错,服务端随后其实写成功了」的假失败(2026-10-28 与六平台
         * 进程控制同批补;API 侧 SPAWN_TIMEOUT_MS=150s 同批放宽)。
         */
      }>(`/api/admin/relay/accounts/${id}/login-local`, { method: 'POST', timeoutMs: 150_000 })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      const label = LOCAL_LOGIN_LABEL[d.providerCode as ProviderCode] ?? d.providerCode
      const replaced = d.replacedUid ? `,已替换原登录 ${d.replacedUid}` : ''
      const clientName = d.clientProduct || label
      const clientNote = d.clientWasRunning
        ? d.clientRestarted
          ? `\n写前已${d.clientForced ? '强制' : '自动'}关闭 ${clientName} 并重新打开(运行中的客户端会用内存态覆写登录态)`
          : `\n写前已关闭 ${clientName},但未能自动重新打开${d.clientLaunchError ? `(${d.clientLaunchError})` : ''}:请手动打开客户端`
        : ''
      toast.success(`已把 uid=${d.uid} 写进本机 ${label}${replaced};${d.restartHint}`, {
        description:
          `落点:${d.targetFile}\n备份:${d.backupFile || '(原文件不存在,本次为新建)'}` +
          clientNote +
          (d.notes.length > 0 ? `\n${d.notes.join('\n')}` : '') +
          (d.tokenNearExpiry
            ? '\n这枚票已临期:客户端启动后会自行续期' +
              (d.providerCode === 'trae' ? ',号池由 10 分钟一次的同步回灌' : '')
            : ''),
      })
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '写入本机登录态失败'),
  })

  // 安装桌面切号快捷方式(2026-11-15 立):一键驱动 api 宿主机跑仓内唯一真相源安装器
  // scripts/install-relay-shortcut.ps1。同机边界与上面「登录本机」一致:不同机 / 缺 pwsh /
  // 缺安装器时后端 409 点名出路,toast 原样转述 —— 前端绝不猜"装没装上"。
  const installShortcutMut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{
        installed: Array<{ link: string; target: string; icon: string }>
        warnings: string[]
        installerExitCode: number
      }>('/api/admin/relay/desktop-shortcut/install', {
        method: 'POST',
        timeoutMs: 60_000,
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (d) => {
      if (d.installed.length === 0) {
        toast.warning('安装器已跑完,但没有新建快捷方式(桌面入口缺失会被点名跳过)', {
          description: d.warnings.length > 0 ? d.warnings.join('\n') : undefined,
        })
        return
      }
      toast.success(`已在桌面生成 ${d.installed.length} 枚「AI 客户端一键切号」快捷方式`, {
        description:
          d.installed.map((s) => `${s.link}\n  目标:${s.target}\n  图标:${s.icon}`).join('\n') +
          (d.warnings.length > 0 ? `\n${d.warnings.join('\n')}` : ''),
      })
    },
    onError: (e: Error) => toast.error(e.message || '桌面切号快捷方式安装失败'),
  })

  const healthMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{ id: string; ok: boolean; error: string | null }>(
        `/api/admin/relay/accounts/${id}/health`,
        { method: 'POST' },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      if (d.ok) toast.success('健康检查通过')
      else toast.error(`健康检查异常:${d.error ?? '未知错误'}`)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '健康检查失败'),
  })

  const quotaMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<QuotaResult>(`/api/admin/relay/accounts/${id}/quota`, {
        method: 'POST',
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      if (d.ok && d.quota) toast.success(formatQuotaLine(d.quota))
      else toast.error(`余额查询失败:${d.error ?? '未判定'}`)
    },
    onError: (e: Error) => toast.error(e.message || '余额查询失败'),
  })

  // 模型清单点查:成功弹 Dialog(清单可能 10+ 条,toast 放不下);失败 toast 如实报
  const [modelsView, setModelsView] = React.useState<{ name: string; result: ModelsResult } | null>(
    null,
  )
  const modelsMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<ModelsResult>(`/api/admin/relay/accounts/${id}/models`, {
        method: 'POST',
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d, id) => {
      if (d.ok) {
        const acc = list.find((k) => k.id === id)
        setModelsView({ name: acc?.name ?? id, result: d })
      } else {
        toast.error(`模型清单查询失败:${d.error ?? '未判定'}`)
      }
    },
    onError: (e: Error) => toast.error(e.message || '模型清单查询失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{ id: string }>(`/api/admin/relay/accounts/${id}`, {
        method: 'DELETE',
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已删除')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '删除失败'),
  })

  const importMut = useMutation({
    mutationFn: importRelayAccounts,
    onSuccess: (d) => {
      setRelogin(null)
      toast.success(
        `导入完成:新增 ${d.imported} / 更新 ${d.updated} / 跳过 ${d.skipped} / 失败 ${d.failed}`,
      )
      invalidate()
    },
    onError: (e: Error) => {
      setRelogin(null)
      toast.error(e.message || '导入失败')
    },
  })

  const sweepMut = useMutation({
    mutationFn: async (ids: string[]) => {
      const r = await fetchApi<unknown>('/api/admin/relay/account-pool/sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (_d, ids) => {
      toast.success(`已提交 ${ids.length} 个账号的巡检`)
      setSelectedIds([])
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '巡检失败'),
  })

  const openClaimDialog = (ids: string[], action: 'claim' | 'release') => {
    setClaimDialog({ ids, action })
  }

  const openEdit = (k: AccountRow) => setEditing(k)

  // ── 一键重登(第 3 格):凭据死了在页内直接唤起网页登录换票,走同一条导入通道覆盖凭证 ──
  const desktop = useTauriIpcReady()
  // 嵌入页检测(与签到页同判据:内嵌浏览器工具条注入脚本定义 window.__ihuiNav;
  // 内容页没有 IPC,probe 全被 capability 拒,入口必须只在桌面主窗可用)
  const [embedBrowser, setEmbedBrowser] = React.useState(false)
  React.useEffect(() => {
    if (typeof (window as unknown as { __ihuiNav?: unknown }).__ihuiNav === 'function') {
      setEmbedBrowser(true)
    }
  }, [])

  // 收尾共用:关登录 Tab(没别的 Tab 时面板一并收)+ 销毁原生 webview。
  const endReloginDock = React.useCallback(() => {
    const store = useWorkPanelStore.getState()
    const tabId = reloginDockTabRef.current
    reloginDockTabRef.current = null
    reloginDockSeenRef.current = false
    if (tabId) store.closeTab(tabId)
    if (useWorkPanelStore.getState().tabs.length === 0) store.closePanel()
    void closeDockedBrowser()
  }, [])

  const startRelogin = (k: AccountRow) => {
    const cap = relayWebLoginCap(k.providerCode)
    if (!cap) return
    if (cap.kind === 'none') {
      toast.error(cap.reason)
      return
    }
    if (!desktop || embedBrowser) {
      toast.error('一键重登要在桌面主窗里用:内嵌浏览器内容页没有 IPC,读不到登录 Cookie')
      return
    }
    reloginDockSeenRef.current = false
    setRelogin({ id: k.id, phase: 'waiting' })
    reloginDockTabRef.current = useWorkPanelStore
      .getState()
      .openDockedTab(cap.loginUrl, cap.tabTitle)
  }

  // 每个账号一个独立 WebView2 配置目录(profile):登录态落盘且互不覆盖。
  // 这里只读「已打开窗口」的当前 URL,用注册表里的登录/SSO 主机做保守掉线判定;
  // 窗口没开就是未打开,不臆测已登录。
  const storeSessionQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'store-session', storeList.map((k) => k.id)],
    enabled: desktop && !embedBrowser && storeList.length > 0,
    staleTime: 5_000,
    // 只读已打开窗口的 URL,不新开窗口、不触发平台请求;登录页跳转 30s 内可见
    refetchInterval: 30_000,
    queryFn: async () => {
      const entries = await Promise.all(
        storeList.map(async (k) => {
          const key = storeProfileKey(k)
          const [url, cookie, liveKeepalive] = await Promise.all([
            storeAccountBrowserUrl(key),
            storeAccountSession(key),
            storeAccountKeepaliveTarget(key),
          ])
          // 实时识别到的接口落本机 localStorage,窗口关了也能展示上次识别结果
          const keepaliveKey = `ihui.store.keepalive.${key}`
          let keepalive = liveKeepalive
          if (liveKeepalive) {
            try {
              localStorage.setItem(keepaliveKey, liveKeepalive)
            } catch {
              // 隐私模式/配额满:不回写,不影响保活
            }
          } else {
            try {
              keepalive = localStorage.getItem(keepaliveKey)
            } catch {
              keepalive = null
            }
          }
          return [
            k.id,
            {
              url,
              cookie,
              keepalive,
              keepaliveLive: liveKeepalive !== null,
            } satisfies StoreSessionState,
          ] as const
        }),
      )
      return Object.fromEntries(entries) as Record<string, StoreSessionState>
    },
  })

  /**
   * 应用上架平台「打开 / 切换账号」:桌面主窗为每个账号开独立 WebView2 窗口
   * (data_directory 按账号隔离),已打开则导航并聚焦;网页端退化为新标签。
   */
  const openStoreLogin = async (row: AccountRow) => {
    const { platform, loginUrl } = storePlatformLogin(row)
    if (!loginUrl) {
      toast.error('该平台未登记登录入口')
      return
    }
    const label = platform?.label ?? row.providerCode
    if (desktop && !embedBrowser) {
      const err = await openStoreAccountBrowser(
        loginUrl,
        storeProfileKey(row),
        `${label} · ${row.name}`,
        {
          // 只有内置种子账号才注入平台登录态:同平台新增的第二账号必须从干净 profile 起步,
          // 否则会被种成种子账号(切换后显示已登录,实际进的是别人的号)
          platformCode:
            platform && row.uid?.trim() === platform.defaultUid ? row.providerCode : undefined,
          apiHosts: platform?.apiHosts,
          keepaliveHint: platform?.keepaliveHint,
        },
      )
      if (err) {
        toast.error(err)
        return
      }
      toast.success(`已打开 ${label} 独立登录窗`, {
        description:
          '该账号使用独立浏览器配置,登录态落盘;关闭窗口/重启应用后再打开仍是此账号的登录态',
      })
      void storeSessionQuery.refetch()
      return
    }
    window.open(loginUrl, '_blank', 'noopener,noreferrer')
    toast.success(`已在新标签打开 ${label} 登录页`, {
      description: '浏览器保存 Cookie 后,刷新号池页面仍是登录态',
    })
  }

  const detectStoreSession = async (row: AccountRow) => {
    if (!desktop || embedBrowser) {
      toast.error('登录态检测要在桌面主窗里用')
      return
    }
    const key = storeProfileKey(row)
    const [url, cookie, keepalive] = await Promise.all([
      storeAccountBrowserUrl(key),
      storeAccountSession(key),
      storeAccountKeepaliveTarget(key),
    ])
    if (!url) {
      toast.info('该账号的登录窗还没打开,点「打开 / 切换」后登录一次')
      void storeSessionQuery.refetch()
      return
    }
    const { platform } = storePlatformLogin(row)
    if (platform && isStoreLoggedOutUrl(url, platform)) {
      toast.error(`${platform.label} 已掉线,请点「打开 / 切换」重新登录`)
    } else {
      const detail = cookie
        ? `Cookie 持久 ${cookie.persistentCookies} · 会话 ${cookie.sessionCookies} · HttpOnly 持久 ${cookie.httpOnlyPersistentCookies}`
        : '未能读取 Cookie 摘要'
      const ping = keepalive ? `保活接口 GET ${keepalive}` : '保活接口未识别(回退站点根)'
      if (cookie && cookie.httpOnlyPersistentCookies === 0 && cookie.httpOnlySessionCookies > 0) {
        toast.warning('当前只有会话 Cookie,关闭窗口或重启后可能掉线', {
          description: `登录时请勾选「记住我 / 保持登录」。${detail};${ping}`,
        })
      } else {
        toast.success('未检测到登录跳转', {
          description: `${detail};${ping};平台未暴露登录态接口,如窗口里要求登录,点「打开 / 切换」重登即可`,
        })
      }
    }
    void storeSessionQuery.refetch()
  }

  const removeStoreAccount = (row: AccountRow) => {
    const { platform } = storePlatformLogin(row)
    const label = platform?.label ?? row.providerCode
    void confirm({
      title: `删除「${label} · ${row.name}」?`,
      description:
        '只删除号池里的账号条目,不会清除本机该账号的独立浏览器登录态;重新添加同一平台 + 同一 uid 会接回原登录态。',
      confirmText: '删除',
      variant: 'destructive',
    }).then((ok) => {
      if (ok) deleteMut.mutate(row.id)
    })
  }

  const analyzeStoreAccount = async (row: AccountRow) => {
    if (!desktop || embedBrowser) {
      toast.error('接口分析要在桌面主窗里用')
      return
    }
    let report: StoreProbeReport | null
    try {
      report = await storeAccountProbe(storeProfileKey(row))
    } catch (e) {
      toast.error('接口分析命令不可用,桌面端可能还是旧版本', {
        description: `${e instanceof Error ? e.message : String(e)};重新构建/更新桌面端后再试`,
      })
      return
    }
    if (!report || report.rows.length === 0) {
      toast.info('还没抓到请求', {
        description:
          '分析只对通过本页「打开 / 切换」打开的独立账号窗口生效;旧内置浏览器标签的登录态不共享。请在独立窗口里登录并停留一会儿,等平台自身轮询几次后再分析',
      })
      return
    }
    const { platform } = storePlatformLogin(row)
    setStoreProbe({
      title: `${platform?.label ?? row.providerCode} · ${row.name}`,
      report,
    })
  }

  // 轮询探测(2.5s):ok ⇒ 关登录 Tab + 走导入通道覆盖凭证(preserveMissingRefresh 保住
  // 库内旧 refreshToken —— 重登只换得到 access,不保留就把能自续的号抹成待重登死号);
  // 见过窗口之后又没了 = 用户关窗 ⇒ 复位;waiting/error 继续等,6.5min 超时兜底。
  // 平台与载荷形状都由注册表条目给出(cap.providerCode / cap.probe 已在注册表内归一),
  // 页内不硬编码任何 provider。
  React.useEffect(() => {
    if (!relogin || relogin.phase !== 'waiting') return
    const row = list.find((k) => k.id === relogin.id)
    const cap = row ? relayWebLoginCap(row.providerCode) : null
    if (!cap || cap.kind === 'none') return
    let stopped = false
    const poll = async () => {
      if (stopped) return
      try {
        const probe = await cap.probe()
        if (stopped) return
        if (probe.status === 'waiting' && !probe.windowGone) reloginDockSeenRef.current = true
        if (probe.status === 'ok') {
          stopped = true
          endReloginDock()
          setRelogin({ id: relogin.id, phase: 'importing' })
          importMut.mutate({
            providerCode: cap.providerCode,
            accounts: [relayWebLoginAccountToImport(probe.account)],
            preserveMissingRefresh: true,
          })
        } else if (probe.status === 'waiting' && probe.windowGone && reloginDockSeenRef.current) {
          stopped = true
          endReloginDock()
          setRelogin(null)
          toast.error('登录窗已关闭,重登未完成')
        }
      } catch {
        // 瞬态(窗口未建好/IPC 注入竞态):下一轮再试
      }
    }
    const timer = setInterval(() => void poll(), 2500)
    return () => {
      stopped = true
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- importMut 是稳定引用,进依赖只会空转
  }, [relogin, list, desktop, embedBrowser, endReloginDock])

  React.useEffect(() => {
    if (!relogin || relogin.phase !== 'waiting') return
    const timer = setTimeout(() => {
      endReloginDock()
      setRelogin(null)
      toast.error('等了 6 分半还没等到登录完成,已退出;确认网络后可再点一次重试')
    }, 390_000)
    return () => clearTimeout(timer)
  }, [relogin, endReloginDock])

  const copyUid = (uid: string) => {
    navigator.clipboard?.writeText(uid).then(
      () => toast.success('已复制 uid'),
      () => toast.error('复制失败'),
    )
  }

  const accountColumns = buildAccountColumns({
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
  })

  return (
    <AdminPageContainer>
      <AccountPoolHeader
        refreshing={isFetching}
        onRefresh={() => refetch()}
        onMatchOpen={() => setMatchOpen(true)}
        installing={installShortcutMut.isPending}
        onInstallShortcut={() => installShortcutMut.mutate()}
        onDoubaoOpen={() => setDoubaoOpen(true)}
        onImportOpen={() => setImportOpen(true)}
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as PoolTab)}>
        <TabsList>
          <TabsTrigger value="accounts">账号池</TabsTrigger>
          <TabsTrigger value="store">{STORE_CATEGORY_LABEL}</TabsTrigger>
          <TabsTrigger value="proxy">代理池</TabsTrigger>
          <TabsTrigger value="catalog">模型目录</TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-4">
          <AccountPoolToolbar
            showRefillBanner={showRefillBanner}
            poolHealth={poolHealth}
            search={search}
            setPage={setPage}
            setSearch={setSearch}
            provider={provider}
            setProvider={setProvider}
            enabled={enabled}
            setEnabled={setEnabled}
            health={health}
            setHealth={setHealth}
            owner={owner}
            setOwner={setOwner}
            selectedIds={selectedIds}
            setSelectedIds={setSelectedIds}
            sweepMut={sweepMut}
            openClaimDialog={openClaimDialog}
            unshareSelectedMut={unshareSelectedMut}
            list={list}
            toast={toast}
          />
          {isError ? (
            <div className="rounded-md px-3 py-8 text-center text-red-500">
              加载失败:{error instanceof Error ? error.message : '未知错误'}
            </div>
          ) : (
            <DataTable
              columns={accountColumns}
              data={list}
              rowKey={(k) => k.id}
              selectable
              selectedKeys={selectedIds}
              onSelectionChange={(keys) => setSelectedIds(keys.map(String))}
              loading={isLoading}
              loadingRows={8}
              rowClassName={(k) => (accountRowState(k, checkinItems).soon ? 'bg-amber-500/5' : undefined)}
              emptyState={<div className="py-4 text-center text-muted-foreground">暂无数据</div>}
            />
          )}
          <ListPager
            summary={`共 ${total} 条`}
            page={page}
            totalPages={totalPages}
            pageLabel={`${page} / ${totalPages}`}
            prevLabel={'上一页'}
            nextLabel={'下一页'}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </TabsContent>

        <TabsContent value="store" className="space-y-4">
          <StoreAccountsTab
            storeColumns={storeColumns}
            storeList={storeList}
            storeQuery={storeQuery}
            storeSessionQuery={storeSessionQuery}
            storeAddOpen={storeAddOpen}
            onStoreAddOpenChange={setStoreAddOpen}
            storeProbe={storeProbe}
            onStoreProbeChange={setStoreProbe}
            seedPending={seedStoreMut.isPending}
            onSeed={() => seedStoreMut.mutate()}
          />
        </TabsContent>

        <TabsContent value="proxy" className="space-y-4">
          <ProxyPoolPanel />
        </TabsContent>

        <TabsContent value="catalog" className="space-y-4">
          <ModelCatalogPanel />
        </TabsContent>
      </Tabs>
      <EditAccountDialog
        account={editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      />
      <DoubaoLoginDialog
        open={doubaoOpen}
        onOpenChange={setDoubaoOpen}
        available={desktop && !embedBrowser}
        onImported={() => setRelogin(null)}
      />
      <ImportAccountDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => setRelogin(null)}
      />
      <UsageDetailSheet
        account={usageAccount}
        onOpenChange={(open) => {
          if (!open) setUsageAccountId(null)
        }}
      />
      <CompletePhoneDialog
        account={completing}
        onOpenChange={(o) => {
          if (!o) setCompleting(null)
        }}
        onDone={invalidate}
      />
      <MatchPhoneDialog open={matchOpen} onOpenChange={setMatchOpen} onDone={invalidate} />
      <ModelsDialog view={modelsView} onOpenChange={(o) => !o && setModelsView(null)} />
      <ClaimDialog
        request={claimDialog}
        onOpenChange={(o) => {
          if (!o) setClaimDialog(null)
        }}
        onDone={() => {
          setSelectedIds([])
          invalidate()
        }}
      />

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
