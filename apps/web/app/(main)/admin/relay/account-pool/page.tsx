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
import {
  Badge,
  Button,
  CalendarCheck,
  Checkbox,
  Copy,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FileText,
  Input,
  Label,
  Loader2,
  LogIn,
  MonitorDown,
  PartyPopper,
  Pencil,
  Power,
  RefreshCw,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ShieldAlert,
  ShieldCheck,
  Switch,
  Plus,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Trash2,
  TriangleAlert,
  Users,
  Wallet,
  Cpu,
} from '@ihui/ui-react'
import { Globe } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { BackButton, ListPager } from '@/components/common'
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
import {
  STORE_CATEGORY_LABEL,
  STORE_PLATFORMS,
  isStoreLoggedOutUrl,
} from '@ihui/shared/constants/store-platforms'

import { ImportAccountDialog } from './components/import-account-dialog'
import { DoubaoLoginDialog } from './components/doubao-login-dialog'
import { UsageDetailSheet } from './components/usage-detail-sheet'
import { EditAccountDialog } from './components/edit-account-dialog'
import { importRelayAccounts } from './account-import'

import {
  relayWebLoginCap,
  type StoreSessionState,
  storeProfileKey,
  storePlatformLogin,
  PAGE_SIZE,
  selectClass,
  textareaClass,
  MASKED_PHONE_NAME,
  FULL_PHONE_CN,
  PROVIDER_OPTIONS,
  type ProviderCode,
  LOCAL_LOGIN_LABEL,
  LOCAL_LOGIN_UNSUPPORTED,
  LOCAL_LOGIN_RESTARTS_CLIENT,
  type AccountRow,
  type ListData,
  type CheckinStatusItem,
  type PoolTab,
  type CompletePhoneResult,
  type MatchPhoneResult,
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
  const [completePhone, setCompletePhone] = React.useState('')
  const [matchOpen, setMatchOpen] = React.useState(false)
  const [matchText, setMatchText] = React.useState('')
  // 认领/释放参数面板:claim 收 note,release 收 force(后端参数完整暴露,不再静默丢参)
  const [claimDialog, setClaimDialog] = React.useState<{
    ids: string[]
    action: 'claim' | 'release'
  } | null>(null)
  const [claimNote, setClaimNote] = React.useState('')
  const [releaseForce, setReleaseForce] = React.useState(false)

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

  // 同平台多账号:每个账号独立浏览器配置,切换/新增/删除都在这里
  const [storeAddOpen, setStoreAddOpen] = React.useState(false)
  const [storeAddProvider, setStoreAddProvider] = React.useState<string>(
    STORE_PLATFORMS[0]?.providerCode ?? '',
  )
  const [storeAddName, setStoreAddName] = React.useState('')
  const [storeAddUid, setStoreAddUid] = React.useState('')
  const [storeProbe, setStoreProbe] = React.useState<{
    title: string
    report: StoreProbeReport
  } | null>(null)
  const openStoreAdd = () => {
    setStoreAddProvider(STORE_PLATFORMS[0]?.providerCode ?? '')
    setStoreAddName('')
    setStoreAddUid('')
    setStoreAddOpen(true)
  }
  const createStoreMut = useMutation({
    mutationFn: async (body: { providerCode: string; name: string; uid: string }) => {
      const r = await fetchApi<{ created: boolean; id: string }>(
        '/api/admin/relay/store-accounts',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已新增应用上架平台账号')
      setStoreAddOpen(false)
      setStoreAddName('')
      setStoreAddUid('')
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
    },
    onError: (e: Error) => toast.error(e.message || '新增应用上架平台账号失败'),
  })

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

  // 补全手机号:掩码名账号回填官方绑定全号(后端校验前 3 后 2 吻合,不吻合 400 如实报)
  const completePhoneMut = useMutation({
    mutationFn: async (vars: { id: string; phone: string }) => {
      const r = await fetchApi<CompletePhoneResult>(
        `/api/admin/relay/accounts/${vars.id}/complete-phone`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: vars.phone }),
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      const msg = d.message || `已补全为 ${d.name},签到副本已同步`
      toast.success(d.checkinSync?.pending ? `${msg};签到同步待重试` : msg)
      setCompleting(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '补全手机号失败'),
  })

  // 批量归位:粘贴候选全号(每行一个),后端按掩码前后缀归位号池内掩码名账号并改名
  const matchPhoneMut = useMutation({
    mutationFn: async (phones: string[]) => {
      const r = await fetchApi<MatchPhoneResult>('/api/admin/relay/account-pool/match-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phones }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      const summary = `归位 ${d.matched.length} 条,歧义 ${d.ambiguous.length},无命中 ${d.unmatched.length},非法 ${d.rejected.length}`
      if (d.matched.length > 0) toast.success(summary)
      else toast(summary)
      setMatchOpen(false)
      setMatchText('')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '批量归位失败'),
  })

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const allOnPageSelected = list.length > 0 && list.every((k) => selectedIds.includes(k.id))
  const toggleSelectAllOnPage = () =>
    setSelectedIds((prev) =>
      allOnPageSelected
        ? prev.filter((id) => !list.some((k) => k.id === id))
        : [...new Set([...prev, ...list.map((k) => k.id)])],
    )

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

  const claimMut = useMutation({
    mutationFn: async (vars: {
      ids: string[]
      action: 'claim' | 'release'
      note?: string
      force?: boolean
    }) => {
      const body =
        vars.action === 'claim' ? { note: vars.note || undefined } : { force: vars.force === true }
      const results = await Promise.allSettled(
        vars.ids.map(async (id) => {
          const r = await fetchApi<unknown>(`/api/admin/relay/accounts/${id}/${vars.action}`, {
            method: 'POST',
            body: JSON.stringify(body),
          })
          if (!r.success) throw new Error(r.error)
        }),
      )
      const failed = results.filter((x) => x.status === 'rejected').length
      return { total: vars.ids.length, failed }
    },
    onSuccess: (d, vars) => {
      const label = vars.action === 'claim' ? '认领' : '释放'
      if (d.failed === 0) toast.success(`已${label} ${d.total} 个账号`)
      else toast.error(`${label}:成功 ${d.total - d.failed} / 失败 ${d.failed}`)
      setSelectedIds([])
      setClaimDialog(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '操作失败'),
  })

  const openClaimDialog = (ids: string[], action: 'claim' | 'release') => {
    setClaimNote('')
    setReleaseForce(false)
    setClaimDialog({ ids, action })
  }

  const openEdit = (k: AccountRow) => setEditing(k)

  const submitCompletePhone = (e: React.FormEvent) => {
    e.preventDefault()
    if (!completing) return
    const phone = completePhone.trim()
    if (!FULL_PHONE_CN.test(phone)) {
      toast.error('请输入 11 位大陆手机号全号(1[3-9] 开头,掩码不接受)')
      return
    }
    completePhoneMut.mutate({ id: completing.id, phone })
  }

  const submitMatchPhone = (e: React.FormEvent) => {
    e.preventDefault()
    const phones = matchText
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
    if (phones.length === 0) {
      toast.error('每行一个手机号全号,至少填一行')
      return
    }
    if (phones.length > 200) {
      toast.error(`单次最多提交 200 个候选号,当前 ${phones.length} 个`)
      return
    }
    matchPhoneMut.mutate(phones)
  }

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

  const storeSessionBadge = (row: AccountRow): { text: string; cls: string } => {
    const state = storeSessionQuery.data?.[row.id]
    if (!state?.url) return { text: '未打开', cls: 'bg-muted text-muted-foreground' }
    const { platform } = storePlatformLogin(row)
    if (platform && isStoreLoggedOutUrl(state.url, platform)) {
      return { text: '需重登', cls: 'bg-red-500/10 text-red-600 dark:text-red-400' }
    }
    const cookie = state.cookie
    if (cookie && cookie.httpOnlyPersistentCookies === 0 && cookie.httpOnlySessionCookies > 0) {
      return { text: '会话态', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' }
    }
    if (cookie && cookie.httpOnlyPersistentCookies > 0) {
      return {
        text: '持久登录',
        cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      }
    }
    return { text: '已打开', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' }
  }

  const storeSessionDetail = (row: AccountRow): string => {
    const state = storeSessionQuery.data?.[row.id]
    if (!state?.url) return '登录窗未打开'
    const cookie = state.cookie
    if (!cookie) return '窗口已打开,但未能读取 Cookie 摘要'
    const fmtTs = (ts: number) => new Date(ts * 1000).toLocaleString(locale)
    const parts = [
      `Cookie 共 ${cookie.total} 个`,
      `持久 ${cookie.persistentCookies}`,
      `会话 ${cookie.sessionCookies}`,
      `HttpOnly 持久 ${cookie.httpOnlyPersistentCookies}`,
    ]
    if (cookie.earliestExpiry) parts.push(`最早到期 ${fmtTs(cookie.earliestExpiry)}`)
    if (cookie.latestExpiry) parts.push(`最晚到期 ${fmtTs(cookie.latestExpiry)}`)
    parts.push(
      state.keepalive
        ? `保活接口 GET ${state.keepalive}${state.keepaliveLive ? '' : '(上次识别)'}`
        : '保活接口未识别(回退站点根)',
    )
    return parts.join(' · ')
  }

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

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div className="flex items-end justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
            <Users className="h-6 w-6 text-primary" />
            账号池管理
          </h1>
          <p className="mt-1 text-body text-muted-foreground">
            第三方 AI IDE 账号导入、调度与健康检查
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button variant="outline" onClick={() => setMatchOpen(true)}>
            批量归位
          </Button>
          <Button
            variant="outline"
            onClick={() => installShortcutMut.mutate()}
            disabled={installShortcutMut.isPending}
          >
            <MonitorDown className="h-4 w-4" />
            {installShortcutMut.isPending ? '安装中…' : '安装桌面切号'}
          </Button>
          <Button variant="outline" onClick={() => setDoubaoOpen(true)}>
            <Globe className="h-4 w-4" />
            豆包网页加号
          </Button>
          <Button onClick={() => setImportOpen(true)}>
            <Plus className="h-4 w-4" />
            导入账号
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as PoolTab)}>
        <TabsList>
          <TabsTrigger value="accounts">账号池</TabsTrigger>
          <TabsTrigger value="store">{STORE_CATEGORY_LABEL}</TabsTrigger>
          <TabsTrigger value="proxy">代理池</TabsTrigger>
          <TabsTrigger value="catalog">模型目录</TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-4">
          {showRefillBanner && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700 dark:text-amber-400">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              <span>
                已过期 {poolHealth?.expiredCount ?? 0} 个,可用 {poolHealth?.availableCount ?? 0}{' '}
                个,建议补池
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
              placeholder="搜索 name / uid / deviceId"
              wrapperClassName="max-w-xs flex-1"
            />
            <Select
              value={provider || 'all'}
              onValueChange={(v) => {
                setPage(1)
                setProvider(v === 'all' ? '' : v)
              }}
            >
              <SelectTrigger className={selectClass} aria-label="平台">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部平台</SelectItem>
                {PROVIDER_OPTIONS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={enabled}
              onValueChange={(v) => {
                setPage(1)
                setEnabled(v as 'all' | 'true' | 'false')
              }}
            >
              <SelectTrigger className={selectClass} aria-label="启用状态">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="true">已启用</SelectItem>
                <SelectItem value="false">已禁用</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={health}
              onValueChange={(v) => {
                setPage(1)
                setHealth(v as typeof health)
              }}
            >
              <SelectTrigger className={selectClass} aria-label="健康状态">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部健康</SelectItem>
                <SelectItem value="unknown">未知</SelectItem>
                <SelectItem value="healthy">健康</SelectItem>
                <SelectItem value="degraded">降级</SelectItem>
                <SelectItem value="down">异常</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={owner}
              onValueChange={(v) => {
                setPage(1)
                setOwner(v as typeof owner)
              }}
            >
              <SelectTrigger className={selectClass} aria-label="归属">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ops">运营池</SelectItem>
                <SelectItem value="me">我的个人池</SelectItem>
                <SelectItem value="shared">已共享</SelectItem>
                <SelectItem value="all">全部归属</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stroke-selected bg-primary/5 px-3 py-2 text-body">
              <span className="text-muted-foreground">已选 {selectedIds.length} 项</span>
              <Button
                size="sm"
                variant="outline"
                disabled={sweepMut.isPending}
                onClick={() => sweepMut.mutate(selectedIds)}
              >
                {sweepMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldAlert className="h-4 w-4" />
                )}
                批量巡检
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={claimMut.isPending}
                onClick={() => openClaimDialog(selectedIds, 'claim')}
              >
                批量认领
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={claimMut.isPending}
                onClick={() => openClaimDialog(selectedIds, 'release')}
              >
                批量释放
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={unshareSelectedMut.isPending}
                onClick={() => {
                  const ids = list
                    .filter((k) => selectedIds.includes(k.id) && k.ownerUserId)
                    .map((k) => k.id)
                  if (ids.length === 0) {
                    toast.error('选中项里没有个人池账号（运营池账号本来就全局可用）')
                    return
                  }
                  unshareSelectedMut.mutate(ids)
                }}
              >
                批量取消共享
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                取消选择
              </Button>
            </div>
          )}

          <div className="rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead className="bg-muted/50 text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
                  <tr>
                    <th className="px-3 py-2 text-left">
                      <Checkbox
                        checked={allOnPageSelected}
                        onCheckedChange={toggleSelectAllOnPage}
                        aria-label="全选本页"
                      />
                    </th>
                    <th className="px-3 py-2 text-left">名称</th>
                    <th className="px-3 py-2 text-left">共享</th>
                    <th className="px-3 py-2 text-left">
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
                    </th>
                    <th className="px-3 py-2 text-left">uid</th>
                    <th className="px-3 py-2 text-left">健康</th>
                    <th className="px-3 py-2 text-left">体检</th>
                    <th className="px-3 py-2 text-left">熔断</th>
                    <th className="px-3 py-2 text-left">签到</th>
                    <th className="px-3 py-2 text-right">24h 用量</th>
                    <th className="px-3 py-2 text-left">token 到期</th>
                    <th className="px-3 py-2 text-right">优先级</th>
                    <th className="px-3 py-2 text-right">权重</th>
                    <th className="px-3 py-2 text-right">累计调用</th>
                    <th className="px-3 py-2 text-right">连续失败</th>
                    <th className="px-3 py-2 text-right">刷新失败</th>
                    <th className="px-3 py-2 text-left">代理</th>
                    <th className="px-3 py-2 text-left">最近使用</th>
                    <th className="px-3 py-2 text-left">认领</th>
                    <th className="px-3 py-2 text-left">启用</th>
                    <th className="px-3 py-2 text-left">摘除</th>
                    <th className="px-3 py-2 text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <tr key={`sk-${i}`}>
                        <td colSpan={21} className="px-3 py-2">
                          <Skeleton className="h-6 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : isError ? (
                    <tr>
                      <td colSpan={21} className="px-3 py-8 text-center text-red-500">
                        加载失败:{error instanceof Error ? error.message : '未知错误'}
                      </td>
                    </tr>
                  ) : list.length === 0 ? (
                    <tr>
                      <td colSpan={21} className="px-3 py-8 text-center text-muted-foreground">
                        暂无数据
                      </td>
                    </tr>
                  ) : (
                    list.map((k) => {
                      const expMs = k.tokenExpiresAt ? new Date(k.tokenExpiresAt).getTime() : null
                      const now = Date.now()
                      const expiringSoon = expMs !== null && expMs - now < 24 * 3600 * 1000
                      const expired = expMs !== null && expMs <= now
                      const soon = k.expiresSoon === true || expiringSoon
                      const claimed = k.claimStatus === 'claimed'
                      const failPct = failRatePct(k.usageSummary?.failRate24h)
                      const ci = checkinItems[k.id]
                      const relCap = relayWebLoginCap(k.providerCode)
                      return (
                        <tr key={k.id} className={soon ? 'bg-amber-500/5' : undefined}>
                          <td className="px-3 py-2">
                            <Checkbox
                              checked={selectedIds.includes(k.id)}
                              onCheckedChange={() => toggleSelect(k.id)}
                              aria-label={`选择 ${k.name}`}
                            />
                          </td>
                          <td className="px-3 py-2">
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
                              <div
                                className="max-w-[16rem] truncate text-label text-red-500"
                                title={k.lastErrorMessage}
                              >
                                {k.lastErrorMessage}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {k.ownerUserId ? (
                              <div className="flex items-center gap-2">
                                <Tooltip content="开：对所有用户/匿名开放（进入运营选路）；关：仅个人池可用">
                                  <span className="inline-flex">
                                    <Switch
                                      checked={k.sharedToOps}
                                      disabled={setSharedMut.isPending}
                                      onCheckedChange={() =>
                                        setSharedMut.mutate({ id: k.id, shared: !k.sharedToOps })
                                      }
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
                            )}
                          </td>
                          <td className="px-3 py-2 text-label">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="whitespace-nowrap">{k.providerCode}</span>
                              <RenewalNote cap={renewalByProvider.get(k.providerCode)} />
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {k.uid ? (
                              <div className="flex items-center gap-1">
                                <span className="font-mono text-label" title={k.uid}>
                                  {k.uid.length > 12 ? `${k.uid.slice(0, 8)}…` : k.uid}
                                </span>
                                <Tooltip content="复制 uid">
                                  <span className="inline-flex">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 w-6 p-0"
                                      onClick={() => copyUid(k.uid!)}
                                    >
                                      <Copy className="h-3 w-3" />
                                    </Button>
                                  </span>
                                </Tooltip>
                              </div>
                            ) : (
                              <span className="text-label text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`whitespace-nowrap rounded-md px-2 py-0.5 text-label ${
                                HEALTH_CLASS[k.healthStatus] ?? HEALTH_CLASS.unknown
                              }`}
                            >
                              {HEALTH_LABEL[k.healthStatus] ?? k.healthStatus}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            {k.verdict ? (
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
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {k.circuitBreakReason ? (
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
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {k.checkinSync?.pending === true ? (
                              <Tooltip
                                content={`${
                                  k.checkinSync.pendingKind === 'state' ? '状态' : '凭证'
                                }同步待重试(第 ${k.checkinSync.attempts ?? 0} 次)${
                                  k.checkinSync.lastError ? `:${k.checkinSync.lastError}` : ''
                                }`}
                              >
                                <span className="inline-flex">
                                  <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-label text-amber-600 dark:text-amber-400">
                                    待同步
                                  </span>
                                </span>
                              </Tooltip>
                            ) : ci && ci.found ? (
                              <div className="flex flex-col gap-0.5 text-label">
                                <span
                                  className={
                                    ci.lastRecord?.ok
                                      ? 'text-green-600 dark:text-green-400'
                                      : 'text-muted-foreground'
                                  }
                                >
                                  {ci.lastRecord?.ok ? '已签' : '未签'}
                                </span>
                                {ci.lastRecord?.credits !== null &&
                                  ci.lastRecord?.credits !== undefined && (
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
                            ) : ci?.noEngine === true ? (
                              <span className="text-label text-muted-foreground">无签到引擎</span>
                            ) : (
                              <span className="text-label text-muted-foreground">未同步</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {k.usageSummary ? (
                              <div className="flex flex-col items-end gap-0.5 text-label tabular-nums">
                                <span>{fmtNum(k.usageSummary.calls24h)} 次</span>
                                <span className="text-muted-foreground">
                                  {fmtNum(k.usageSummary.tokens24h)} tok
                                </span>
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
                              <span className="block text-right text-label text-muted-foreground">
                                -
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-label">
                            {expMs !== null ? (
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
                            )}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{k.priority}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{k.weight}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{k.totalCalls}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {k.consecutiveFailures}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {k.refreshFailureCount}
                          </td>
                          <td className="px-3 py-2 text-label">
                            {k.hasProxy ? (
                              <Tooltip content={`代理：${k.proxyUrlMasked ?? '已配置（脱敏）'}`}>
                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400">
                                  <ShieldCheck className="h-3 w-3" />
                                  私有
                                </span>
                              </Tooltip>
                            ) : (
                              <span className="text-muted-foreground">直连</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-label text-muted-foreground">
                            {k.lastUsedAt ? fmt.format(new Date(k.lastUsedAt)) : '-'}
                          </td>
                          <td className="px-3 py-2">
                            {claimed ? (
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
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <Switch
                              checked={k.isEnabled}
                              disabled={toggleMut.isPending}
                              onCheckedChange={() => toggleMut.mutate(k.id)}
                              aria-label={`${k.name} 启用开关`}
                            />
                          </td>
                          <td className="px-3 py-2">
                            {k.tempUnschedulable ? (
                              <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-label text-amber-600 dark:text-amber-400">
                                已摘除
                              </span>
                            ) : (
                              <span className="text-label text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center justify-end gap-1">
                              {MASKED_PHONE_NAME.test(k.name) && (
                                <Button
                                  size="xs"
                                  variant="ghost"
                                  className="px-2 text-label"
                                  onClick={() => {
                                    setCompleting(k)
                                    setCompletePhone('')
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
                                        {loginLocalMut.isPending &&
                                        loginLocalMut.variables === k.id ? (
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
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setUsageAccountId(k.id)}
                                  >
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
                                disabled={claimMut.isPending}
                                onClick={() =>
                                  openClaimDialog([k.id], claimed ? 'release' : 'claim')
                                }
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
                                  <Button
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
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </span>
                              </Tooltip>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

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
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-body font-medium">
                <MonitorDown className="h-4 w-4 text-primary" />
                {STORE_CATEGORY_LABEL}
              </div>
              <p className="max-w-3xl text-label text-muted-foreground">
                这里只存商店开发者后台的账号标识与登录入口,不存密码。桌面端每个账号使用独立的浏览器配置(profile),登录态落本机磁盘;同一平台多个账号互不覆盖,关闭窗口或重启应用后再打开仍是该账号的登录态。注意:旧内置浏览器标签里的登录态不会共享到独立账号窗口,接口分析也只分析独立窗口。窗口打开后会识别平台自己的高频心跳
                GET,每 10 分钟带 Cookie
                错峰重放一次;识别不到才回退站点根。不采集、不保存请求头值到磁盘。同一平台同时登录多个账号可能被平台互相挤下线,建议按需切换;平台侧会话过期/风控验证仍需重登一次。
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={openStoreAdd}>
                <Plus className="h-4 w-4" />
                新增账号
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  void storeQuery.refetch()
                  void storeSessionQuery.refetch()
                }}
                disabled={storeQuery.isFetching}
              >
                <RefreshCw className={`h-4 w-4 ${storeQuery.isFetching ? 'animate-spin' : ''}`} />
                刷新
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead className="bg-muted/50 text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
                  <tr>
                    <th className="px-3 py-2 text-left">平台</th>
                    <th className="px-3 py-2 text-left">账号</th>
                    <th className="px-3 py-2 text-left">uid / 开发者 ID</th>
                    <th className="px-3 py-2 text-left">登录态</th>
                    <th className="px-3 py-2 text-left">登录入口</th>
                    <th className="px-3 py-2 text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {storeQuery.isLoading ? (
                    Array.from({ length: 7 }).map((_, i) => (
                      <tr key={`store-sk-${i}`}>
                        <td colSpan={6} className="px-3 py-2">
                          <Skeleton className="h-6 w-full" />
                        </td>
                      </tr>
                    ))
                  ) : storeQuery.isError ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-red-500">
                        加载失败:
                        {storeQuery.error instanceof Error ? storeQuery.error.message : '未知错误'}
                      </td>
                    </tr>
                  ) : storeList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-10 text-center">
                        <p className="text-muted-foreground">
                          应用上架平台账号还没写入号池(内置 7 个平台可一键补齐)
                        </p>
                        <Button
                          className="mt-3"
                          disabled={seedStoreMut.isPending}
                          onClick={() => seedStoreMut.mutate()}
                        >
                          {seedStoreMut.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          写入内置 7 个平台
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    storeList.map((k) => {
                      const { platform, loginUrl } = storePlatformLogin(k)
                      const label = platform?.label ?? k.providerCode
                      const note = platform?.note
                      const session = storeSessionBadge(k)
                      const sessionState = storeSessionQuery.data?.[k.id]
                      return (
                        <tr key={k.id}>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1 font-medium">
                              {label}
                              {note && (
                                <span className="whitespace-nowrap rounded-md bg-sky-500/10 px-1.5 py-0.5 text-label font-normal text-sky-600 dark:text-sky-400">
                                  {note}
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-label text-muted-foreground">
                              {k.providerCode}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-medium">{k.name}</td>
                          <td className="px-3 py-2 font-mono text-label text-muted-foreground">
                            {k.uid ?? '-'}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-label ${session.cls}`}
                              title={storeSessionDetail(k)}
                            >
                              {session.text}
                            </span>
                            {sessionState?.url && sessionState.cookie && (
                              <div className="mt-0.5 whitespace-nowrap text-label text-muted-foreground">
                                持久 {sessionState.cookie.persistentCookies} · 会话{' '}
                                {sessionState.cookie.sessionCookies}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-label">
                            {loginUrl ? (
                              <span
                                className="block max-w-[20rem] truncate text-muted-foreground"
                                title={loginUrl}
                              >
                                {loginUrl}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">未登记</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                disabled={!loginUrl}
                                onClick={() => void openStoreLogin(k)}
                              >
                                <LogIn className="h-4 w-4" />
                                打开 / 切换
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void detectStoreSession(k)}
                              >
                                <ShieldCheck className="h-4 w-4" />
                                检测
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void analyzeStoreAccount(k)}
                              >
                                <Cpu className="h-4 w-4" />
                                分析
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label="删除账号"
                                onClick={() => removeStoreAccount(k)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <Dialog open={storeAddOpen} onOpenChange={setStoreAddOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>新增应用上架平台账号</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>平台</Label>
                  <Select value={storeAddProvider} onValueChange={setStoreAddProvider}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择平台" />
                    </SelectTrigger>
                    <SelectContent>
                      {STORE_PLATFORMS.map((p) => (
                        <SelectItem key={p.providerCode} value={p.providerCode}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-add-name">账号名称</Label>
                  <Input
                    id="store-add-name"
                    value={storeAddName}
                    maxLength={128}
                    placeholder="例如:智汇AI社区"
                    onChange={(e) => setStoreAddName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-add-uid">uid / 开发者 ID</Label>
                  <Input
                    id="store-add-uid"
                    value={storeAddUid}
                    maxLength={128}
                    placeholder="同平台下唯一,用作账号切换与去重键"
                    onChange={(e) => setStoreAddUid(e.target.value)}
                  />
                </div>
                <p className="text-label text-muted-foreground">
                  新增后立即拥有独立的浏览器配置;首次点「打开 / 切换」登录一次,之后随时切回该账号。
                </p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setStoreAddOpen(false)}>
                  取消
                </Button>
                <Button
                  disabled={createStoreMut.isPending || !storeAddName.trim() || !storeAddUid.trim()}
                  onClick={() =>
                    createStoreMut.mutate({
                      providerCode: storeAddProvider,
                      name: storeAddName.trim(),
                      uid: storeAddUid.trim(),
                    })
                  }
                >
                  {createStoreMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  新增
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog
            open={storeProbe !== null}
            onOpenChange={(o) => {
              if (!o) setStoreProbe(null)
            }}
          >
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>接口分析 · {storeProbe?.title ?? ''}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="rounded-md bg-muted px-3 py-2 text-label">
                  当前保活接口:
                  {storeProbe?.report.target ? (
                    <code className="ml-1 font-mono">GET {storeProbe.report.target}</code>
                  ) : (
                    <span className="ml-1 text-muted-foreground">未识别(回退站点根)</span>
                  )}
                  {storeProbe?.report.targetSource ? (
                    <Badge variant="outline" className="ml-2">
                      {storeProbe.report.targetSource === 'hint' ? '预置入口' : '运行时识别'}
                    </Badge>
                  ) : null}
                </div>
                <div className="max-h-[50vh] overflow-auto rounded-md border border-border">
                  <table className="w-full text-label">
                    <thead className="sticky top-0 bg-muted text-label uppercase text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5 text-left">方法</th>
                        <th className="px-2 py-1.5 text-left">路径 / 查询</th>
                        <th className="px-2 py-1.5 text-right">次数</th>
                        <th className="px-2 py-1.5 text-left">请求头(脱敏)</th>
                        <th className="px-2 py-1.5 text-left">请求体参数名</th>
                        <th className="px-2 py-1.5 text-left">可重放</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(storeProbe?.report.rows ?? []).map((r, i) => (
                        <tr
                          key={`${r.method}-${r.path}-${i}`}
                          className="align-top even:bg-muted/30"
                        >
                          <td className="px-2 py-1.5 font-mono">{r.method}</td>
                          <td className="max-w-[22rem] break-all px-2 py-1.5 font-mono">
                            {r.path}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono">{r.count}</td>
                          <td className="max-w-[18rem] px-2 py-1.5 font-mono">
                            {r.headers.length === 0 ? (
                              <span className="text-muted-foreground">-</span>
                            ) : (
                              <div className="space-y-0.5">
                                {r.headers.map((h, j) => (
                                  <div key={`${h.name}-${j}`} className="break-all">
                                    {h.name}: {h.value}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="max-w-[14rem] break-all px-2 py-1.5 font-mono">
                            {r.bodyKeys.length === 0 ? (
                              <span className="text-muted-foreground">-</span>
                            ) : (
                              r.bodyKeys.join(', ')
                            )}
                          </td>
                          <td className="px-2 py-1.5">
                            {r.replaySafe ? (
                              <span className="text-emerald-600 dark:text-emerald-400">是</span>
                            ) : (
                              <span className="text-muted-foreground">否</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-label text-muted-foreground">
                  请求头值只存在账号窗口的页面内存,展示时敏感值已脱敏;请求体只记录参数名、不记录值。POST
                  等非 GET 请求只展示,不自动重放。至少出现 2 次的同源请求才会列出。
                </p>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={async () => {
                    if (!storeProbe) return
                    try {
                      await navigator.clipboard.writeText(
                        JSON.stringify(storeProbe.report, null, 2),
                      )
                      toast.success('分析结果已复制')
                    } catch {
                      toast.error('复制失败')
                    }
                  }}
                >
                  复制 JSON
                </Button>
                <Button onClick={() => setStoreProbe(null)}>关闭</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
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

      <Dialog open={!!completing} onOpenChange={(o) => !o && setCompleting(null)}>
        <DialogContent>
          <form onSubmit={submitCompletePhone} className="space-y-4">
            <DialogHeader>
              <DialogTitle>补全手机号{completing ? `:${completing.name}` : ''}</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="a-complete-phone">官方绑定手机号(11 位全号)</Label>
              <Input
                id="a-complete-phone"
                value={completePhone}
                onChange={(e) => setCompletePhone(e.target.value)}
                placeholder="如 18012345669"
                autoComplete="off"
                spellCheck={false}
                required
              />
              <p className="text-size-caption text-muted-foreground">
                号池命名规约 = 官方绑定手机号全号;全号前 3 后 2 需与该掩码名吻合,不吻合会被拒绝。
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCompleting(null)}>
                取消
              </Button>
              <Button type="submit" disabled={completePhoneMut.isPending}>
                {completePhoneMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                提交补全
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={matchOpen} onOpenChange={(o) => !o && setMatchOpen(false)}>
        <DialogContent className="max-w-2xl">
          <form onSubmit={submitMatchPhone} className="space-y-4">
            <DialogHeader>
              <DialogTitle>批量归位手机号</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="a-match-phones">候选手机号(每行一个 11 位全号,1~200 个)</Label>
              <textarea
                id="a-match-phones"
                rows={10}
                value={matchText}
                onChange={(e) => setMatchText(e.target.value)}
                placeholder="每行粘贴一个手机号全号,如:18012345669"
                className={textareaClass}
              />
              <p className="text-label text-muted-foreground">
                后端按掩码前 3 后 2
                归位号池内掩码名账号并统一改名为全号;歧义/无命中/非法只汇总报数。
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMatchOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={matchPhoneMut.isPending}>
                {matchPhoneMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                提交归位
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <UsageDetailSheet
        account={usageAccount}
        onOpenChange={(open) => {
          if (!open) setUsageAccountId(null)
        }}
      />

      {/* 可用模型点查结果(qoder=本机 CLI 登录态清单,scope 一行如实标注) */}
      <Dialog open={modelsView !== null} onOpenChange={(o) => !o && setModelsView(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>可用模型{modelsView?.name ? `:${modelsView.name}` : ''}</DialogTitle>
          </DialogHeader>
          {modelsView && (
            <div className="space-y-3">
              <p className="text-label text-muted-foreground">
                {modelsView.result.scope === 'local-cli-login'
                  ? '清单来源:本机 Qoder CLI 登录态(当前登录账号;自定义模型 ID 因 CLI 显示上限截断,转发请用名称或 auto)'
                  : '清单来源:上游账号凭据点查'}
                {' · '}
                {new Date(modelsView.result.queriedAt).toLocaleString()}
              </p>
              {modelsView.result.models.length === 0 ? (
                <p className="py-4 text-center text-body text-muted-foreground">清单为空</p>
              ) : (
                <div className="max-h-80 space-y-1 overflow-auto rounded-md border border-border p-2">
                  {modelsView.result.models.map((m, i) => (
                    <div key={`${m.name}-${i}`} className="flex items-center gap-2 text-body">
                      <span className="truncate" title={m.id ?? m.name}>
                        {m.name}
                      </span>
                      {m.idTruncated ? (
                        <span className="whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                          ID 截断
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={claimDialog !== null} onOpenChange={(o) => !o && setClaimDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {claimDialog?.action === 'claim' ? '批量认领账号' : '批量释放认领'}
            </DialogTitle>
          </DialogHeader>
          {claimDialog?.action === 'claim' ? (
            <div className="space-y-2">
              <Label htmlFor="claim-note">备注(可选,最多 500 字)</Label>
              <Input
                id="claim-note"
                value={claimNote}
                maxLength={500}
                onChange={(e) => setClaimNote(e.target.value)}
                placeholder="认领原因,记录到账号认领信息"
              />
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <Checkbox
                id="release-force"
                checked={releaseForce}
                onCheckedChange={(v) => setReleaseForce(v === true)}
              />
              <div className="space-y-1">
                <Label htmlFor="release-force">强制释放他人认领</Label>
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  默认仅能释放本人认领的账号;勾选后可强制释放他人认领(操作会记 warn 审计日志)。
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setClaimDialog(null)}>
              取消
            </Button>
            <Button
              disabled={claimMut.isPending || !claimDialog}
              onClick={() => {
                if (!claimDialog) return
                claimMut.mutate({
                  ids: claimDialog.ids,
                  action: claimDialog.action,
                  note: claimNote.trim() || undefined,
                  force: releaseForce,
                })
              }}
            >
              {claimMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : claimDialog?.action === 'claim' ? (
                '确认认领'
              ) : (
                '确认释放'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </div>
  )
}

import { ProxyPoolPanel, ModelCatalogPanel } from './pool-panels'
