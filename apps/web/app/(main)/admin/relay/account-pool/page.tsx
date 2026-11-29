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
  ChevronLeft,
  ChevronRight,
  Copy,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Eye,
  EyeOff,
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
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
import { BackButton } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { useConfirm } from '@/hooks/use-confirm'
import { useTauriIpcReady } from '@/hooks/use-desktop'
import { useWorkPanelStore } from '@/stores/work-panel'
import {
  closeDockedBrowser,
  doubaoWebLoginAutofill,
  doubaoWebLoginProbe,
  openStoreAccountBrowser,
  storeAccountBrowserUrl,
  storeAccountKeepaliveTarget,
  storeAccountProbe,
  storeAccountSession,
  DOUBAO_WEB_LOGIN_URL,
  type StoreCookieSummary,
  type StoreProbeReport,
} from '@/lib/tauri-bridge'
import {
  RELAY_WEB_LOGIN,
  RELAY_WEB_LOGIN_PROVIDERS,
  doubaoProbeToImportAccount,
  relayWebLoginAccountToImport,
  type RelayWebLoginProvider,
} from '@/lib/relay-web-login'
import {
  STORE_CATEGORY_LABEL,
  STORE_PLATFORMS,
  isStoreLoggedOutUrl,
  storePlatformOf,
  type StorePlatform,
} from '@ihui/shared/constants/store-platforms'

/** 平台 → 网页重登能力(未登记的平台返回 null:该平台没进注册表,按钮 Tooltip 如实说明) */
function relayWebLoginCap(providerCode: string) {
  if (!(RELAY_WEB_LOGIN_PROVIDERS as readonly string[]).includes(providerCode)) return null
  return RELAY_WEB_LOGIN[providerCode as RelayWebLoginProvider]
}

interface StoreSessionState {
  url: string | null
  cookie: StoreCookieSummary | null
  keepalive: string | null
  /** true = 本次从打开的窗口实时识别;false = 窗口未打开,回落到上次识别的接口 */
  keepaliveLive: boolean
}

/**
 * 应用上架平台账号 → 独立浏览器 profile 键。
 * uid 可能含中文/超长字符,先做稳定短哈希再拼平台码(ASCII、<64 字符,删了重加同 uid 仍接回原登录态)。
 */
function storeProfileKey(row: { id: string; providerCode: string; uid: string | null }): string {
  const uid = row.uid?.trim()
  let key = row.id
  if (uid) {
    let h = 0x811c9dc5
    for (let i = 0; i < uid.length; i++) {
      h ^= uid.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    key = (h >>> 0).toString(36)
  }
  return `${row.providerCode}__${key}`
}

/** 应用上架平台账号的登录入口:优先注册表,回落导入时落进 extraMetadata 的 loginUrl */
function storePlatformLogin(row: { providerCode: string; extraMetadata: unknown }): {
  platform: StorePlatform | null
  loginUrl: string | null
} {
  const platform = storePlatformOf(row.providerCode)
  if (platform) return { platform, loginUrl: platform.loginUrl }
  const meta = row.extraMetadata
  if (meta && typeof meta === 'object') {
    const raw = (meta as { loginUrl?: unknown }).loginUrl
    if (typeof raw === 'string' && raw.trim()) return { platform: null, loginUrl: raw.trim() }
  }
  return { platform: null, loginUrl: null }
}

const PAGE_SIZE = 20
const selectClass =
  'h-8 rounded-md border border-input bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'
const textareaClass =
  'flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus font-mono text-xs'

/** 号池统一命名规约 = 官方绑定手机号全号;掩码形态名(如 180******69)需补全/归位 */
const MASKED_PHONE_NAME = /^\d{3}\*{2,8}\d{2,4}$/
/** 大陆 11 位手机号全号(与后端 complete-phone 判据同口径,掩码形态直接拒) */
const FULL_PHONE_CN = /^1[3-9]\d{9}$/

// 账号级代理与代理池同口径:只接受 http(s)/socks5
const PROXY_PROTOCOLS = new Set(['http:', 'https:', 'socks5:'])

function isSupportedProxyUrl(raw: string): boolean {
  try {
    return PROXY_PROTOCOLS.has(new URL(raw).protocol)
  } catch {
    return false
  }
}

/** 代理池列表脱敏展示:只留协议+主机,账密不渲染、不进 title */
function maskProxyDisplay(raw?: string | null): string {
  if (!raw) return '-'
  try {
    const u = new URL(raw)
    return `${u.protocol}//${u.username || u.password ? '***@' : ''}${u.host}`
  } catch {
    return '已隐藏'
  }
}

const PROVIDER_OPTIONS = [
  'trae',
  'workbuddy',
  'codearts',
  'qoder',
  'codex',
  'opencode',
  'minimax',
  'zcode',
  'loomy',
  'doubao',
  'lingma',
  'grokbot',
  'raccoon',
  'cursor',
] as const
type ProviderCode = (typeof PROVIDER_OPTIONS)[number]

/** 平台展示名(登录本机 toast/确认框话术用;未知平台回落代码本身) */
const LOCAL_LOGIN_LABEL: Partial<Record<ProviderCode, string>> = {
  trae: 'Trae',
  workbuddy: 'WorkBuddy',
  codearts: 'CodeArts',
  qoder: 'Qoder',
  codex: 'Codex',
  opencode: 'OpenCode',
  minimax: 'MiniMax Code',
  zcode: 'ZCode',
  loomy: 'Loomy',
  doubao: '豆包',
  lingma: '灵码',
  grokbot: 'GrokBot',
  raccoon: '小浣熊',
  cursor: 'Cursor',
}

/**
 * 「登录本机」不支持矩阵(2026-10-28 与 API 同步:loomy/doubao 已落地写回配方):
 * 与 API 的 LOCAL_LOGIN_UNSUPPORTED_REASONS 同口径 —— 支持平台可点,不支持平台 disabled
 * 并在 tooltip 点名原因,不做假入口(判据见各平台提取器头注)。
 */
const LOCAL_LOGIN_UNSUPPORTED: Partial<Record<ProviderCode, string>> = {
  lingma: '字段级登录态形状尚未实证(本机未安装),没有可验证的写回配方',
  grokbot: '本机凭证是 sandSealedFile 密封串,没有明文 token 可重建',
  cursor: '无本机登录写回配方,请用 scripts/lib/cursor-auth-extract.mjs 提取 state.vscdb 后导入',
}

/**
 * 写前「先关客户端、写完自动拉起」的平台(2026-10-28 与 scripts/local-login.mjs 的
 * CLIENT_IMAGES + trae 同口径):落点会被运行中的 GUI 用内存态覆写,不先关就是假绿。
 * workbuddy 由 scripts/workbuddy-login-local.mjs 同形先关后写再拉起(未运行还要先拉起
 * 冷启动,后端 restartClient:true,2026-10-28 补)。
 * codex/opencode 是 CLI,每次启动现读 auth.json,写了即生效,不需要碰进程。
 */
const LOCAL_LOGIN_RESTARTS_CLIENT: ReadonlySet<ProviderCode> = new Set<ProviderCode>([
  'trae',
  'workbuddy',
  'codearts',
  'qoder',
  'minimax',
  'zcode',
  'doubao',
  'loomy',
  // 小浣熊 Electron 主进程运行中会用内存态覆写 auth.json ⇒ 与 GUI 族同口径先关后写
  'raccoon',
])
// 24h 用量摘要。后端契约字段均为 number,但后端尚未合并时可能整体缺失,
// 故全部可选并做容错渲染(缺字段显示 "-",不阻塞 typecheck)。
interface UsageSummary {
  calls24h?: number | null
  tokens24h?: number | null
  failRate24h?: number | null
}
interface PoolHealth {
  expiredCount?: number | null
  availableCount?: number | null
  needRefill?: boolean | null
}
interface UsageDetailRow {
  [key: string]: unknown
}
interface UsageData {
  summary?: UsageSummary | null
  details?: UsageDetailRow[] | null
}
interface AccountRow {
  id: string
  providerCode: string
  /** 归属用户 id;null = 运营池(全局)—— 名称列的"个人池"徽章判据 */
  ownerUserId: string | null
  /** 全局开放标记(2026-11-07 立):true = 保留个人归属的同时对他人/匿名全局开放 */
  sharedToOps: boolean
  uid: string | null
  name: string
  deviceId: string | null
  machineId: string | null
  tokenExpiresAt: string | null
  refreshExpiresAt: string | null
  priority: number
  weight: number
  isEnabled: boolean
  tempUnschedulable: boolean
  healthStatus: string
  healthCheckedAt: string | null
  lastErrorMessage: string | null
  lastUsedAt: string | null
  lastRefreshAt: string | null
  refreshFailureCount: number
  consecutiveFailures: number
  hasProxy: boolean
  /** 后端脱敏投影:scheme://***@host:port;明文账密/路径/查询串不返回前端 */
  proxyUrlMasked: string | null
  totalCalls: number
  extraMetadata: unknown
  createdAt: string
  updatedAt: string
  usageSummary?: UsageSummary | null
  circuitBreakReason?: string | null
  expiresSoon?: boolean | null
  /** 体检结论机器枚(判据单源 @ihui/shared,UI 只映射文案不重写判据) */
  verdict?: string | null
  tokenRemainingDays?: number | null
  idleDays?: number | null
  claimStatus?: string | null
  claimedBy?: string | null
  claimedAt?: string | null
  claimNote?: string | null
  /** O64:extraMetadata.checkinSync 子键投影(号池↔签到同步态;后端只回该子键,cosy 等不回) */
  checkinSync?: {
    pending?: boolean
    pendingKind?: 'cred' | 'state' | null
    pendingAt?: string | null
    lastError?: string | null
    attempts?: number
    lastSyncedAt?: string | null
  } | null
}
interface ListData {
  list: AccountRow[]
  total: number
  page: number
  pageSize: number
  poolHealth?: PoolHealth | null
}
/** O64 签到点查视图(端点 22 回显;found=false 的两种形态:noEngine 平台无签到引擎 / 未同步) */
interface CheckinStatusItem {
  ok?: boolean
  found: boolean
  noEngine?: boolean
  error?: string | null
  accountId?: number | null
  name?: string | null
  enabled?: boolean | null
  poolCredVersion?: number | null
  poolSyncedAt?: string | null
  poolDeletedAt?: string | null
  pendingCred?: boolean
  cooldownUntil?: string | null
  lastRecord?: {
    ok: boolean
    action: string | null
    credits: number | null
    createdAt: string | null
  } | null
}
interface ListEnvelope<T> {
  list?: T[] | null
  total?: number | null
}
type ProxyStatus = 'active' | 'dead' | 'exhausted'
interface ProxyPoolRow {
  id: string
  proxyUrl?: string | null
  providerCode?: string | null
  boundAccountId?: string | null
  status?: string | null
  failCount?: number | null
  lastPickedAt?: string | null
  lastCheckedAt?: string | null
}
interface ModelCatalogRow {
  id: string
  providerCode?: string | null
  alias?: string | null
  upstreamModel?: string | null
  displayName?: string | null
  enabled?: boolean | null
  createdAt?: string | null
  updatedAt?: string | null
}
type PoolTab = 'accounts' | 'store' | 'proxy' | 'catalog'
interface ImportItem {
  index: number
  name: string | null
  uid: string | null
  status: 'imported' | 'updated' | 'skipped' | 'failed'
  reason?: string
}
interface ImportResult {
  providerCode: string
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
  items: ImportItem[]
}
/** POST /admin/relay/accounts/:id/complete-phone 的 data 形状(掩码名回填官方绑定全号) */
interface CompletePhoneResult {
  id: string
  oldName: string
  name: string
  changed: boolean
  message: string
  checkinSync?: { pushed?: number; pending?: boolean; error?: string | null } | null
}
/** POST /admin/relay/account-pool/match-phone 的 data 形状(批量归位结果分桶) */
interface MatchPhoneResult {
  scannedMasked: number
  matched: Array<{
    id: string
    oldName: string
    name: string
    checkinSync?: { pushed?: number; pending?: boolean; error?: string | null } | null
  }>
  ambiguous: Array<{ id: string; name: string; candidates: string[] }>
  unmatched: Array<{ id: string; name: string }>
  rejected: Array<{ phone: string; reason: string }>
}

/**
 * 平台续期能力位(GET /api/admin/relay/account-pool/renewal-capability)。
 * 判据住后端适配器注册表(`isRefreshableProviderCode`),**前端不写平台名单** ——
 * 名单一旦在两侧各存一份,面板就会在下一次接入平台时开始说谎。
 */
interface RenewalCapabilityItem {
  providerCode: string
  /** 适配器是否已注册:false ⇒ 能力位无从判定,只能标"未判定" */
  adapterRegistered: boolean
  autoRenewalSupported: boolean
  accounts: number
}
interface RenewalCapabilityData {
  items: RenewalCapabilityItem[]
  unlistedProviderCodes: string[]
}

/**
 * 平台列的续期标注:
 * - 读数没到(查询失败/未注册该平台) ⇒ 什么都不写(没判过就不开口);
 * - 可自动续期 ⇒ 不占版面;
 * - 适配器在册但确无续期通道 ⇒ 明示"无自动续期",运维据此知道掉线只能重采凭证;
 * - 适配器不在册 ⇒ 单列"未判定",绝不并入"无自动续期"那一档。
 */
function RenewalNote({ cap }: { cap: RenewalCapabilityItem | undefined }) {
  if (!cap) return null
  if (!cap.adapterRegistered) {
    return (
      <Tooltip content="上游适配器未在册,续期能力位读不到">
        <span className="whitespace-nowrap rounded-md bg-red-500/10 px-1.5 py-0.5 text-size-badge text-red-600 dark:text-red-400">
          续期未判定
        </span>
      </Tooltip>
    )
  }
  if (cap.autoRenewalSupported) return null
  return (
    <Tooltip
      content={`该平台没有 refreshToken 续期通道,共 ${cap.accounts} 个号;掉线后调度器无法自动续,只能重新采集凭证`}
    >
      <span className="whitespace-nowrap rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge text-amber-600 dark:text-amber-400">
        无自动续期
      </span>
    </Tooltip>
  )
}

const HEALTH_CLASS: Record<string, string> = {
  unknown: 'bg-muted text-muted-foreground',
  healthy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  degraded: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  down: 'bg-red-500/10 text-red-600 dark:text-red-400',
}
const HEALTH_LABEL: Record<string, string> = {
  unknown: '未知',
  healthy: '健康',
  degraded: '降级',
  down: '异常',
}

// 体检徽章(admin 面写死中文映射即可,门 70 排除 admin;i18n  parity 不涉)
const VERDICT_LABEL: Record<string, string> = {
  usable: '可用',
  'expiring-soon': '临期',
  'expired-renewable': '可救回',
  'expired-dead': '待重登',
  'envelope-only': '仅同机',
  indeterminate: '未知',
}
const VERDICT_CLASS: Record<string, string> = {
  usable: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  'expiring-soon': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'expired-renewable': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'expired-dead': 'bg-red-500/10 text-red-600 dark:text-red-400',
  'envelope-only': 'bg-muted text-muted-foreground',
  indeterminate: 'bg-muted text-muted-foreground',
}
const VERDICT_HINT: Record<string, string> = {
  'envelope-only': '信封凭据仅同机可解,号池无法代刷',
  'expired-dead': '无 refreshToken,调度救不回,需重新登录/导出',
  'expired-renewable': '过期但有票,临期/保活档会自动续',
  usable: '',
  'expiring-soon': '1 天内到期,保活档会兜住;本机用则开一次客户端',
  indeterminate: '读不到到期,以健康检查为准',
}

const IMPORT_STATUS_LABEL: Record<string, string> = {
  imported: '新增',
  updated: '更新',
  skipped: '跳过',
  failed: '失败',
}

const PROXY_STATUS_LABEL: Record<ProxyStatus, string> = {
  active: '可用',
  dead: '失效',
  exhausted: '耗尽',
}
const PROXY_STATUS_CLASS: Record<ProxyStatus, string> = {
  active: 'border-transparent bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  dead: 'border-transparent bg-red-500/10 text-red-600 dark:text-red-400',
  exhausted: 'border-transparent bg-amber-500/10 text-amber-600 dark:text-amber-400',
}

function toProxyStatus(v: string | null | undefined): ProxyStatus {
  return v === 'dead' || v === 'exhausted' ? v : 'active'
}

function pickList<T>(data: T[] | ListEnvelope<T> | null | undefined): T[] {
  if (!data) return []
  return Array.isArray(data) ? data : (data.list ?? [])
}

function pickTotal<T>(data: T[] | ListEnvelope<T> | null | undefined): number {
  if (!data) return 0
  return Array.isArray(data) ? data.length : (data.total ?? data.list?.length ?? 0)
}

const EXAMPLE_JSON = `[
  {
    "name": "账号A",
    "token": "eyJ...",
    "refreshToken": "eyJ...",
    "deviceId": "...",
    "machineId": "...",
    "enabled": true,
    "cookies": "..."
  }
]`

function fmtNum(v: number | null | undefined): string {
  return v === null || v === undefined ? '-' : v.toLocaleString()
}

/** POST /admin/relay/accounts/:id/quota 的 data 形状(平台给不到的字段一律留空,不兜 0) */
interface QuotaResult {
  id: string
  providerCode: string
  ok: boolean
  error: string | null
  quota: {
    used?: number
    total?: number
    remaining?: number
    ratio?: number
    unit?: string
    resetsAt?: string
    /** 订阅档名(workbuddy 实证:summary 的 SubscriptionPackageName,如"体验版") */
    subscriptionName?: string
    packs?: Array<{ name?: string; limit?: number; remaining?: number; endAt?: string }>
  } | null
  queriedAt: string
}

// 余额一行话:优先"剩余/总额";平台只给已用时按 total 换算,两者都给不到就不编数字。
function formatQuotaLine(q: NonNullable<QuotaResult['quota']>): string {
  const unit = q.unit ?? '额度'
  const sub = q.subscriptionName ? `(${q.subscriptionName}) ` : ''
  const remaining =
    q.remaining ?? (q.used !== undefined && q.total !== undefined ? q.total - q.used : undefined)
  const pct =
    q.ratio !== undefined && q.ratio >= 0 && q.ratio <= 1
      ? ` · 已用 ${(q.ratio * 100).toFixed(1)}%`
      : ''
  if (remaining !== undefined && q.total !== undefined) {
    return `${sub}余额 ${fmtNum(remaining)} / ${fmtNum(q.total)} ${unit}${pct}`
  }
  if (remaining !== undefined) return `${sub}余额 ${fmtNum(remaining)} ${unit}`
  if (q.used !== undefined) return `${sub}已用 ${fmtNum(q.used)} ${unit}`
  return '余额接口已应答,但字段未识别(未判定)'
}

/** POST /admin/relay/accounts/:id/models 的 data 形状(模型条目不编造,id 给不到就缺省) */
interface ModelsResult {
  id: string
  providerCode: string
  ok: boolean
  error: string | null
  /** 清单语义:upstream-account=该账号凭据点查;local-cli-login=本机 CLI 登录态(qoder) */
  scope: string | null
  models: Array<{ name: string; id?: string; idTruncated?: boolean }>
  queriedAt: string
}

// failRate24h 契约未指明是 0–1 比例还是 0–100 百分数:≤1 视为比例换算,否则按百分数直显。
function failRatePct(v: number | null | undefined): number | null {
  if (v === null || v === undefined) return null
  return v <= 1 ? v * 100 : v
}

function fmtDetailValue(v: unknown, f: Intl.DateTimeFormat): string {
  if (v === null || v === undefined) return '-'
  if (typeof v === 'boolean') return v ? '是' : '否'
  if (typeof v === 'number') return v.toLocaleString()
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
      const d = new Date(v)
      if (!Number.isNaN(d.getTime())) return f.format(d)
    }
    return v
  }
  return JSON.stringify(v)
}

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
  const [doubaoPhase, setDoubaoPhase] = React.useState<'idle' | 'waiting' | 'importing'>('idle')
  const [doubaoPhone, setDoubaoPhone] = React.useState('')
  const doubaoDockTabRef = React.useRef<string | null>(null)
  const [importProvider, setImportProvider] = React.useState<ProviderCode | ''>('')
  const [importText, setImportText] = React.useState('')
  const [importResult, setImportResult] = React.useState<ImportResult | null>(null)
  // ⑤ 拖拽/点选文件(2026-10-26,机主「更傻瓜」):第三方工具导出的备份 .json 拖进来即可
  const importFileRef = React.useRef<HTMLInputElement | null>(null)
  const [importDragOver, setImportDragOver] = React.useState(false)
  const [importFileName, setImportFileName] = React.useState('')
  // 读文件只填文本框,解析/入库仍走同一条 submitImport 通道(不另起第二份导入判据)
  const applyImportFile = (file: File | null | undefined): void => {
    if (!file) return
    const name = file.name || 'pasted.json'
    if (!/\.(json|txt)$/i.test(name)) {
      toast.error('只接受 .json / .txt 账号导出文件')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(`文件过大(${Math.round(file.size / 1048576)}MB),单次上限 8MB`)
      return
    }
    file
      .text()
      .then((t) => {
        if (!t.trim()) {
          toast.error('文件是空的')
          return
        }
        setImportText(t)
        setImportFileName(name)
        toast.success(`已读取「${name}」,点「提交导入」入池`)
      })
      .catch(() => toast.error('读取文件失败,请改用「粘贴」'))
  }
  // 导出包顶层自带 providerCode 时自动选平台(用户手选过则尊重手选)
  const autofillProviderFromPayload = (parsed: unknown): void => {
    if (importProvider) return
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    const raw = (parsed as { providerCode?: unknown }).providerCode
    const alt = (parsed as { provider?: unknown }).provider
    const v = typeof raw === 'string' ? raw : typeof alt === 'string' ? alt : ''
    if ((PROVIDER_OPTIONS as readonly string[]).includes(v)) setImportProvider(v as ProviderCode)
  }

  const [editing, setEditing] = React.useState<AccountRow | null>(null)
  const [editForm, setEditForm] = React.useState({
    name: '',
    priority: '0',
    weight: '1',
    tempUnschedulable: false,
  })
  // 代理:keep=不改动(默认),set=替换,clear=移除;避免打开编辑即把已有代理清空
  const [proxyMode, setProxyMode] = React.useState<'keep' | 'set' | 'clear'>('keep')
  const [proxyDraft, setProxyDraft] = React.useState('')
  const [proxyVisible, setProxyVisible] = React.useState(false)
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

  const usageQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'usage', usageAccountId],
    enabled: usageAccountId !== null,
    queryFn: async () => {
      const r = await fetchApi<UsageData>(
        `/api/admin/relay/account-pool/usage/${usageAccountId}?days=7`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const usageAccountName =
    usageAccountId === null ? null : (list.find((k) => k.id === usageAccountId)?.name ?? null)
  const usageDetailRows = usageQuery.data?.details ?? []
  const usageDetailCols = React.useMemo(() => {
    const rows = usageQuery.data?.details ?? []
    const cols: string[] = []
    const seen = new Set<string>()
    for (const row of rows.slice(0, 50)) {
      for (const key of Object.keys(row)) {
        if (!seen.has(key)) {
          seen.add(key)
          cols.push(key)
        }
      }
    }
    return cols
  }, [usageQuery.data])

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

  const editMut = useMutation({
    mutationFn: async (vars: { id: string; body: Record<string, unknown> }) => {
      const r = await fetchApi<{ id: string }>(`/api/admin/relay/accounts/${vars.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vars.body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已保存')
      setEditing(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '保存失败'),
  })

  const importMut = useMutation({
    mutationFn: async (body: {
      providerCode: string
      accounts: unknown[]
      /** 一键重登专用:本批未带 refreshToken 时保留库内旧票(重登只换得到 access) */
      preserveMissingRefresh?: boolean
    }) => {
      const r = await fetchApi<ImportResult>('/api/admin/relay/accounts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d) => {
      setImportResult(d)
      setImportFileName('')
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

  const openEdit = (k: AccountRow) => {
    setEditing(k)
    setEditForm({
      name: k.name,
      priority: String(k.priority),
      weight: String(k.weight),
      tempUnschedulable: k.tempUnschedulable,
    })
    setProxyMode('keep')
    setProxyDraft('')
    setProxyVisible(false)
  }

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    if (!editForm.name.trim()) {
      toast.error('名称必填')
      return
    }
    const body: Record<string, unknown> = {
      name: editForm.name.trim(),
      priority: Number(editForm.priority) || 0,
      weight: Number(editForm.weight) || 1,
      tempUnschedulable: editForm.tempUnschedulable,
    }
    // 只有显式更换/清除才带 proxyUrl;keep 状态绝不提交,防止覆盖已有代理
    if (proxyMode === 'set') {
      const proxy = proxyDraft.trim()
      if (!proxy) {
        toast.error('请输入代理地址')
        return
      }
      if (!isSupportedProxyUrl(proxy)) {
        toast.error('代理地址必须是 http(s)/socks5 协议')
        return
      }
      body.proxyUrl = proxy
    } else if (proxyMode === 'clear') {
      body.proxyUrl = null
    }
    editMut.mutate({ id: editing.id, body })
  }

  const submitImport = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = importText.trim()
    if (!raw) {
      toast.error('把 .json 拖进来、点「选文件」,或直接粘贴账号导出 JSON')
      return
    }
    let accounts: unknown[]
    let parsedTop: unknown
    try {
      parsedTop = JSON.parse(raw)
      if (Array.isArray(parsedTop)) {
        accounts = parsedTop
      } else if (
        parsedTop &&
        typeof parsedTop === 'object' &&
        Array.isArray((parsedTop as { accounts?: unknown }).accounts)
      ) {
        accounts = (parsedTop as { accounts: unknown[] }).accounts
      } else if (parsedTop && typeof parsedTop === 'object' && !Array.isArray(parsedTop)) {
        // 单条账号对象也吃(最傻瓜:workbuddy-switch 等工具常一文件一号)
        accounts = [parsedTop]
      } else {
        toast.error('JSON 需为账号数组、{ accounts: [...] } 整包或单条对象')
        return
      }
    } catch {
      toast.error('JSON 解析失败,请检查格式')
      return
    }
    autofillProviderFromPayload(parsedTop)
    if (!importProvider) {
      toast.error('请选择平台(或让导出 JSON 顶层带 providerCode)')
      return
    }
    if (accounts.length === 0) {
      toast.error('accounts 为空')
      return
    }
    if (accounts.length > 500) {
      toast.error(`单次最多导入 500 条,当前 ${accounts.length} 条`)
      return
    }
    importMut.mutate({ providerCode: importProvider, accounts })
  }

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

  // ── 豆包网页加号(2026-11-17):收尾/发起/轮询,与一键重登同一停靠通道、同一条导入通道 ──
  const endDoubaoDock = React.useCallback(() => {
    const store = useWorkPanelStore.getState()
    const tabId = doubaoDockTabRef.current
    doubaoDockTabRef.current = null
    if (tabId) store.closeTab(tabId)
    if (useWorkPanelStore.getState().tabs.length === 0) store.closePanel()
    void closeDockedBrowser()
  }, [])

  const startDoubaoWebLogin = () => {
    if (!desktop || embedBrowser) {
      toast.error('豆包网页加号要在桌面主窗里用:内嵌浏览器内容页没有 IPC,读不到登录 Cookie')
      return
    }
    const phone = doubaoPhone.replace(/[\s-]/g, '')
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      toast.error('请先填写 11 位中国大陆手机号(这个号只填这一次,登录核验后自动入池)')
      return
    }
    endDoubaoDock()
    setDoubaoPhase('waiting')
    doubaoDockTabRef.current = useWorkPanelStore
      .getState()
      .openDockedTab(DOUBAO_WEB_LOGIN_URL, '豆包网页登录(号池加号)')
    // 代填尽力而为:页面渲染有先后,没填上也只是多敲一次手机号,不影响后续核验。
    void doubaoWebLoginAutofill(phone).catch(() => {})
  }

  // 轮询探测(2.5s):ok ⇒ 收登录窗 + 走导入通道;no_window 只在「见过窗之后」判定用户关窗;
  // error ⇒ 如实报(Rust 侧掩码一致性拒绝也走这一态);6 分半超时兜底(与一键重登同节拍)。
  // autofill 补打前 4 轮:建窗/导航是异步的,首帧填不上就在这几轮里追上。
  React.useEffect(() => {
    if (doubaoPhase !== 'waiting') return
    let stopped = false
    let seenWindow = false
    let rounds = 0
    const phone = doubaoPhone.replace(/[\s-]/g, '')
    const tick = async () => {
      if (stopped) return
      rounds += 1
      try {
        if (rounds <= 4) await doubaoWebLoginAutofill(phone).catch(() => {})
        const probe = await doubaoWebLoginProbe(phone)
        if (stopped) return
        if (probe.status === 'no_window') {
          if (seenWindow) {
            stopped = true
            endDoubaoDock()
            setDoubaoPhase('idle')
            toast.error('登录窗已关闭,加号未完成')
          }
          return
        }
        seenWindow = true
        if (probe.status === 'ok') {
          stopped = true
          endDoubaoDock()
          setDoubaoPhase('importing')
          importMut.mutate({
            providerCode: 'doubao',
            accounts: [doubaoProbeToImportAccount(phone, probe.cookies)],
          })
          return
        }
        if (probe.status === 'error') {
          stopped = true
          endDoubaoDock()
          setDoubaoPhase('idle')
          toast.error(probe.message)
        }
      } catch {
        // 瞬态(窗口未建好/IPC 注入竞态):下一轮再试
      }
    }
    const timer = setInterval(() => void tick(), 2500)
    const deadline = setTimeout(() => {
      if (stopped) return
      stopped = true
      clearInterval(timer)
      endDoubaoDock()
      setDoubaoPhase('idle')
      toast.error('等了 6 分半还没等到登录完成,已退出;确认网络后可再点一次重试')
    }, 390_000)
    return () => {
      stopped = true
      clearInterval(timer)
      clearTimeout(deadline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- importMut 稳定引用;phone 在 waiting 期间冻结
  }, [doubaoPhase, doubaoPhone, endDoubaoDock])

  const closeDoubaoDialog = () => {
    setDoubaoOpen(false)
    if (doubaoPhase !== 'importing') {
      endDoubaoDock()
      setDoubaoPhase('idle')
    }
  }

  const copyUid = (uid: string) => {
    navigator.clipboard?.writeText(uid).then(
      () => toast.success('已复制 uid'),
      () => toast.error('复制失败'),
    )
  }

  const closeImport = () => {
    setImportOpen(false)
    setImportResult(null)
    setImportText('')
    setImportProvider('')
    setImportFileName('')
    setImportDragOver(false)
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

          <div className="flex items-center justify-between">
            <span className="text-body text-muted-foreground">共 {total} 条</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                上一页
              </Button>
              <span className="text-body text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                下一页
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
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
                          className="border-t border-border align-top"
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

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <form onSubmit={submitEdit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>编辑账号{editing ? `:${editing.name}` : ''}</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="a-name">名称</Label>
              <Input
                id="a-name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="a-priority">优先级</Label>
                <Input
                  id="a-priority"
                  type="number"
                  value={editForm.priority}
                  onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="a-weight">权重</Label>
                <Input
                  id="a-weight"
                  type="number"
                  min="1"
                  value={editForm.weight}
                  onChange={(e) => setEditForm({ ...editForm, weight: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="a-temp"
                checked={editForm.tempUnschedulable}
                onCheckedChange={(v) => setEditForm({ ...editForm, tempUnschedulable: v })}
              />
              <Label htmlFor="a-temp" className="text-body text-muted-foreground">
                临时摘除(暂不参与调度)
              </Label>
            </div>
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <div className="text-body font-medium leading-none">账号代理</div>
                    <p className="mt-1 text-size-caption text-muted-foreground">
                      仅对该账号生效，不进入共享代理池
                    </p>
                  </div>
                </div>
                <span
                  className={
                    editing?.hasProxy
                      ? 'shrink-0 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-size-caption text-emerald-600 dark:text-emerald-400'
                      : 'shrink-0 rounded-md border border-border px-2 py-0.5 text-size-caption text-muted-foreground'
                  }
                >
                  {editing?.hasProxy ? '已配置' : '直连'}
                </span>
              </div>

              {editing?.hasProxy && proxyMode === 'keep' ? (
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-background px-2 py-1.5 font-mono text-label">
                    {editing.proxyUrlMasked ?? '已配置（脱敏）'}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setProxyMode('set')
                      setProxyDraft('')
                      setProxyVisible(false)
                    }}
                  >
                    更换
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-muted-foreground"
                    onClick={() => setProxyMode('clear')}
                  >
                    清除
                  </Button>
                </div>
              ) : null}

              {!editing?.hasProxy && proxyMode === 'keep' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setProxyMode('set')
                    setProxyVisible(false)
                  }}
                >
                  设置代理
                </Button>
              ) : null}

              {proxyMode === 'set' ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Input
                      id="a-proxy"
                      type={proxyVisible ? 'text' : 'password'}
                      value={proxyDraft}
                      onChange={(e) => setProxyDraft(e.target.value)}
                      placeholder="http://user:pass@host:port 或 socks5://host:port"
                      autoComplete="off"
                      spellCheck={false}
                      className="pr-9 font-mono text-label"
                    />
                    <button
                      type="button"
                      className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
                      onClick={() => setProxyVisible((v) => !v)}
                      aria-label={proxyVisible ? '隐藏代理地址' : '显示代理地址'}
                    >
                      {proxyVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-size-caption text-muted-foreground">
                    支持 http(s):// 与 socks5://，保存后聊天、换票、巡检都走该出口。
                  </p>
                  {editing?.hasProxy ? (
                    <p className="text-size-caption text-muted-foreground">
                      当前：{editing.proxyUrlMasked ?? '已配置（脱敏）'}
                    </p>
                  ) : null}
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setProxyMode('keep')
                        setProxyDraft('')
                        setProxyVisible(false)
                      }}
                    >
                      取消
                    </Button>
                  </div>
                </div>
              ) : null}

              {proxyMode === 'clear' ? (
                <div className="space-y-2">
                  <p className="rounded-md bg-amber-500/10 px-2 py-1.5 text-size-caption text-amber-600 dark:text-amber-400">
                    保存后将移除该账号的代理，回落到共享代理池或直连。
                  </p>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setProxyMode('keep')}
                    >
                      撤销
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                取消
              </Button>
              <Button type="submit" disabled={editMut.isPending}>
                {editMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={doubaoOpen} onOpenChange={(o) => !o && closeDoubaoDialog()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>豆包网页加号</DialogTitle>
          </DialogHeader>
          {doubaoPhase === 'idle' && (
            <div className="space-y-4">
              <p className="text-body text-muted-foreground">
                手机号只在这里填一次:确认后会停靠豆包登录页(自动代填手机号),
                你只需接收并输入验证码。登录成功即自动抓会话入池 ——
                永久保活、自动签到、同步生产,全程不用再单独提供号码。
              </p>
              <div className="space-y-2">
                <Label htmlFor="doubao-add-phone">手机号</Label>
                <Input
                  id="doubao-add-phone"
                  value={doubaoPhone}
                  onChange={(e) => setDoubaoPhone(e.target.value)}
                  placeholder="11 位中国大陆手机号(该豆包号登录使用的号码)"
                  inputMode="tel"
                  maxLength={13}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeDoubaoDialog}>
                  取消
                </Button>
                <Button onClick={startDoubaoWebLogin} disabled={!desktop || embedBrowser}>
                  <LogIn className="h-4 w-4" />
                  开始登录
                </Button>
              </DialogFooter>
              {!desktop && (
                <p className="text-label text-muted-foreground">
                  此功能要在桌面主窗里用(需要内嵌浏览器 IPC 读登录 Cookie)
                </p>
              )}
            </div>
          )}
          {(doubaoPhase === 'waiting' || doubaoPhase === 'importing') && (
            <div className="flex items-center gap-2 py-4 text-body">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              {doubaoPhase === 'waiting'
                ? '等待你在停靠的登录页完成手机号验证码登录…(最长 6 分半)'
                : '登录完成,正在抓取会话并入池…'}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={(o) => !o && closeImport()}>
        <DialogContent className="max-w-2xl">
          <form onSubmit={submitImport} className="space-y-4">
            <DialogHeader>
              <DialogTitle>导入账号</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>平台</Label>
                <Select
                  value={importProvider || 'none'}
                  onValueChange={(v) => v !== 'none' && setImportProvider(v as ProviderCode)}
                >
                  <SelectTrigger aria-label="导入平台">
                    <SelectValue placeholder="选择平台" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      选择平台
                    </SelectItem>
                    {PROVIDER_OPTIONS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="a-import-json">账号导出 JSON</Label>
                <div className="flex items-center gap-1">
                  <input
                    ref={importFileRef}
                    type="file"
                    accept=".json,.txt,application/json,text/plain"
                    className="hidden"
                    onChange={(e) => applyImportFile(e.target.files?.[0])}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="px-2 text-label"
                    onClick={() => importFileRef.current?.click()}
                  >
                    <FileText className="mr-1 h-3 w-3" />
                    选文件
                  </Button>
                </div>
              </div>
              <textarea
                id="a-import-json"
                rows={10}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                onDragOver={(e) => {
                  e.preventDefault()
                  setImportDragOver(true)
                }}
                onDragLeave={() => setImportDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setImportDragOver(false)
                  applyImportFile(e.dataTransfer.files?.[0])
                }}
                placeholder='把 .json 备份文件拖进来 / 点「选文件」;也支持粘贴整包 { "accounts": [...] }、裸数组、单条,以及 workbuddy-switch 等第三方导出(access_token 形状由服务端自动归一)'
                className={
                  textareaClass +
                  ' transition-colors' +
                  (importDragOver
                    ? ' border-brand-accent-deep bg-primary/5 ring-1 ring-stroke-selected/40'
                    : '')
                }
              />
              <p className="text-label text-muted-foreground">
                {importFileName
                  ? `已载入文件 ${importFileName}（点「提交导入」才写进号池）`
                  : '字段:name / token / refreshToken / deviceId / machineId / enabled / cookies(proxyUrl 可选);第三方导出自动识别。示例:'}
              </p>
              <pre className="max-h-40 overflow-auto rounded-md bg-muted/50 p-2 text-label text-muted-foreground">
                {EXAMPLE_JSON}
              </pre>
            </div>
            {importResult && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-label">
                  <span className="text-muted-foreground">
                    导入结果(共 {importResult.total} 条):
                  </span>
                  <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400">
                    新增 {importResult.imported}
                  </span>
                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-blue-600 dark:text-blue-400">
                    更新 {importResult.updated}
                  </span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                    跳过 {importResult.skipped}
                  </span>
                  <span className="rounded-md bg-red-500/10 px-2 py-0.5 text-red-600 dark:text-red-400">
                    失败 {importResult.failed}
                  </span>
                </div>
                <div className="max-h-60 overflow-auto rounded-md border border-border">
                  <table className="w-full text-label">
                    <thead className="bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1 text-left">#</th>
                        <th className="px-2 py-1 text-left">名称</th>
                        <th className="px-2 py-1 text-left">uid</th>
                        <th className="px-2 py-1 text-left">状态</th>
                        <th className="px-2 py-1 text-left">原因</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importResult.items.map((it) => (
                        <tr
                          key={it.index}
                          className={
                            it.status === 'failed'
                              ? 'bg-red-500/5 text-red-600 dark:text-red-400'
                              : ''
                          }
                        >
                          <td className="px-2 py-1 tabular-nums">{it.index}</td>
                          <td className="px-2 py-1">{it.name ?? '-'}</td>
                          <td className="px-2 py-1 font-mono">{it.uid ?? '-'}</td>
                          <td className="px-2 py-1">
                            {IMPORT_STATUS_LABEL[it.status] ?? it.status}
                          </td>
                          <td
                            className="max-w-[16rem] truncate px-2 py-1"
                            title={it.reason ?? undefined}
                          >
                            {it.reason ?? '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeImport}>
                关闭
              </Button>
              <Button type="submit" disabled={importMut.isPending}>
                {importMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                提交导入
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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

      <Sheet open={usageAccountId !== null} onOpenChange={(o) => !o && setUsageAccountId(null)}>
        <SheetContent side="right" className="w-full gap-4 sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>调用日志{usageAccountName ? `:${usageAccountName}` : ''}</SheetTitle>
            <SheetDescription>近 7 天调用用量与明细</SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-3 overflow-auto pb-2">
            {usageQuery.isLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : usageQuery.isError ? (
              <p className="text-body text-red-500">
                加载失败:{usageQuery.error instanceof Error ? usageQuery.error.message : '未知错误'}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-label">
                  <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-muted-foreground">
                    调用 {fmtNum(usageQuery.data?.summary?.calls24h)} 次
                  </span>
                  <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-muted-foreground">
                    Tokens {fmtNum(usageQuery.data?.summary?.tokens24h)}
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-md px-2 py-1 tabular-nums ${
                      failRatePct(usageQuery.data?.summary?.failRate24h) !== null &&
                      (failRatePct(usageQuery.data?.summary?.failRate24h) ?? 0) > 30
                        ? 'bg-red-500/10 font-medium text-red-600 dark:text-red-400'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    失败率{' '}
                    {failRatePct(usageQuery.data?.summary?.failRate24h) === null
                      ? '-'
                      : `${failRatePct(usageQuery.data?.summary?.failRate24h)?.toFixed(1)}%`}
                  </span>
                </div>
                {usageDetailRows.length === 0 ? (
                  <p className="py-8 text-center text-body text-muted-foreground">暂无调用明细</p>
                ) : (
                  <div className="overflow-x-auto rounded-md border border-border">
                    <table className="w-full text-label">
                      <thead className="bg-muted/50 text-muted-foreground [&>tr>th]:whitespace-nowrap">
                        <tr>
                          {usageDetailCols.map((c) => (
                            <th key={c} className="px-2 py-1 text-left">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {usageDetailRows.map((row, i) => (
                          <tr key={i}>
                            {usageDetailCols.map((c) => {
                              const text = fmtDetailValue(row[c], fmt)
                              return (
                                <td
                                  key={c}
                                  className="max-w-[12rem] truncate px-2 py-1"
                                  title={text}
                                >
                                  {text}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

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

function ProxyPoolPanel() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState<'all' | ProxyStatus>('all')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({ proxyUrl: '', providerCode: '', boundAccountId: '' })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (status !== 'all') p.set('status', status)
    return p.toString()
  }, [page, status])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'proxy-pool', qs],
    queryFn: async () => {
      const r = await fetchApi<ListEnvelope<ProxyPoolRow> | ProxyPoolRow[]>(
        `/api/admin/relay/proxy-pool?${qs}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  React.useEffect(() => {
    if (isError && error) {
      toast.error(`代理池加载失败:${error instanceof Error ? error.message : '未知错误'}`)
    }
  }, [isError, error])

  const rows = pickList(data)
  const total = pickTotal(data)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'proxy-pool'] })

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<ProxyPoolRow>('/api/admin/relay/proxy-pool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已新增代理')
      setCreateOpen(false)
      setForm({ proxyUrl: '', providerCode: '', boundAccountId: '' })
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '新增代理失败'),
  })

  const statusMut = useMutation({
    mutationFn: async (vars: { id: string; status: ProxyStatus }) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${vars.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: vars.status }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('代理状态已更新')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '更新代理状态失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${id}`, { method: 'DELETE' })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('代理已删除')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '删除代理失败'),
  })

  const checkMut = useMutation({
    mutationFn: async (vars: { id: string; alive: boolean }) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${vars.id}/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alive: vars.alive }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.alive ? '已标记为存活' : '已标记为失效')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '活性标记失败'),
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const proxyUrl = form.proxyUrl.trim()
    if (!proxyUrl) {
      toast.error('代理地址必填')
      return
    }
    const body: Record<string, unknown> = { proxyUrl }
    if (form.providerCode) body.providerCode = form.providerCode
    const boundAccountId = form.boundAccountId.trim()
    if (boundAccountId) body.boundAccountId = boundAccountId
    createMut.mutate(body)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | ProxyStatus)
          }}
        >
          <SelectTrigger className={selectClass} aria-label="代理状态">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="active">可用</SelectItem>
            <SelectItem value="dead">失效</SelectItem>
            <SelectItem value="exhausted">耗尽</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          刷新
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新增代理
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="bg-muted/50 text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
              <tr>
                <th className="px-3 py-2 text-left">代理地址</th>
                <th className="px-3 py-2 text-left">平台</th>
                <th className="px-3 py-2 text-left">绑定账号</th>
                <th className="px-3 py-2 text-left">状态</th>
                <th className="px-3 py-2 text-right">失败次数</th>
                <th className="px-3 py-2 text-left">最近取用</th>
                <th className="px-3 py-2 text-left">最近检测</th>
                <th className="px-3 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`proxy-sk-${i}`}>
                    <td colSpan={8} className="px-3 py-2">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-red-500">
                    加载失败:{error instanceof Error ? error.message : '未知错误'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">
                    暂无代理
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const rowStatus = toProxyStatus(p.status)
                  return (
                    <tr key={p.id}>
                      <td
                        className="max-w-[18rem] truncate px-3 py-2 font-mono text-label"
                        title={p.proxyUrl ? maskProxyDisplay(p.proxyUrl) : undefined}
                      >
                        {maskProxyDisplay(p.proxyUrl)}
                      </td>
                      <td className="px-3 py-2 text-label">{p.providerCode ?? '-'}</td>
                      <td
                        className="max-w-[12rem] truncate px-3 py-2 font-mono text-label"
                        title={p.boundAccountId ?? undefined}
                      >
                        {p.boundAccountId ?? '-'}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className={PROXY_STATUS_CLASS[rowStatus]}>
                          {PROXY_STATUS_LABEL[rowStatus]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{p.failCount ?? 0}</td>
                      <td className="px-3 py-2 text-label text-muted-foreground">
                        {p.lastPickedAt ? fmt.format(new Date(p.lastPickedAt)) : '-'}
                      </td>
                      <td className="px-3 py-2 text-label text-muted-foreground">
                        {p.lastCheckedAt ? fmt.format(new Date(p.lastCheckedAt)) : '-'}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Select
                            value={rowStatus}
                            onValueChange={(v) =>
                              statusMut.mutate({ id: p.id, status: v as ProxyStatus })
                            }
                          >
                            <SelectTrigger className={selectClass} aria-label="修改代理状态">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">可用</SelectItem>
                              <SelectItem value="dead">失效</SelectItem>
                              <SelectItem value="exhausted">耗尽</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            size="xs"
                            variant="ghost"
                            className="px-2 text-label"
                            disabled={checkMut.isPending}
                            onClick={() => checkMut.mutate({ id: p.id, alive: true })}
                          >
                            有效
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            className="px-2 text-label"
                            disabled={checkMut.isPending}
                            onClick={() => checkMut.mutate({ id: p.id, alive: false })}
                          >
                            失效
                          </Button>
                          <Tooltip content="删除代理">
                            <span className="inline-flex">
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={deleteMut.isPending}
                                onClick={() => {
                                  void confirm({
                                    title: `删除代理 "${p.proxyUrl ?? p.id}"?`,
                                    variant: 'destructive',
                                  }).then((ok) => {
                                    if (ok) deleteMut.mutate(p.id)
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

      <div className="flex items-center justify-between">
        <span className="text-body text-muted-foreground">共 {total} 条</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            上一页
          </Button>
          <span className="text-body text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            下一页
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <DialogContent>
          <form onSubmit={submitCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>新增代理</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="p-url">代理地址</Label>
              <Input
                id="p-url"
                value={form.proxyUrl}
                onChange={(e) => setForm({ ...form, proxyUrl: e.target.value })}
                placeholder="http://127.0.0.1:7890"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-provider">平台(可选)</Label>
              <Select
                value={form.providerCode || 'none'}
                onValueChange={(v) => setForm({ ...form, providerCode: v === 'none' ? '' : v })}
              >
                <SelectTrigger id="p-provider" aria-label="代理平台">
                  <SelectValue placeholder="不限平台" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">不限平台</SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-bound">绑定账号 id(可选)</Label>
              <Input
                id="p-bound"
                value={form.boundAccountId}
                onChange={(e) => setForm({ ...form, boundAccountId: e.target.value })}
                placeholder="留空则作为共享代理轮换"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </>
  )
}

function ModelCatalogPanel() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [provider, setProvider] = React.useState('')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    providerCode: '',
    alias: '',
    upstreamModel: '',
    displayName: '',
  })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams()
    if (provider) p.set('provider', provider)
    return p.toString()
  }, [provider])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'model-catalog', qs],
    queryFn: async () => {
      const r = await fetchApi<ListEnvelope<ModelCatalogRow> | ModelCatalogRow[]>(
        `/api/admin/relay/model-catalog${qs ? `?${qs}` : ''}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  React.useEffect(() => {
    if (isError && error) {
      toast.error(`模型目录加载失败:${error instanceof Error ? error.message : '未知错误'}`)
    }
  }, [isError, error])

  const rows = pickList(data)
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'model-catalog'] })

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<ModelCatalogRow>('/api/admin/relay/model-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已新增模型别名')
      setCreateOpen(false)
      setForm({ providerCode: '', alias: '', upstreamModel: '', displayName: '' })
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '新增模型别名失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/model-catalog/${id}`, {
        method: 'DELETE',
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success('已删除模型别名')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message || '删除模型别名失败'),
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.providerCode) {
      toast.error('请选择平台')
      return
    }
    const alias = form.alias.trim()
    const upstreamModel = form.upstreamModel.trim()
    if (!alias || !upstreamModel) {
      toast.error('别名与上游模型必填')
      return
    }
    const body: Record<string, unknown> = {
      providerCode: form.providerCode,
      alias,
      upstreamModel,
    }
    const displayName = form.displayName.trim()
    if (displayName) body.displayName = displayName
    createMut.mutate(body)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={provider || 'all'} onValueChange={(v) => setProvider(v === 'all' ? '' : v)}>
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
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          刷新
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新增别名
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="bg-muted/50 text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
              <tr>
                <th className="px-3 py-2 text-left">平台</th>
                <th className="px-3 py-2 text-left">别名</th>
                <th className="px-3 py-2 text-left">上游模型</th>
                <th className="px-3 py-2 text-left">显示名</th>
                <th className="px-3 py-2 text-left">启用</th>
                <th className="px-3 py-2 text-left">创建时间</th>
                <th className="px-3 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`catalog-sk-${i}`}>
                    <td colSpan={7} className="px-3 py-2">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-red-500">
                    加载失败:{error instanceof Error ? error.message : '未知错误'}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                    暂无模型别名
                  </td>
                </tr>
              ) : (
                rows.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2 text-label">{m.providerCode ?? '-'}</td>
                    <td
                      className="max-w-[14rem] truncate px-3 py-2 font-mono text-label"
                      title={m.alias ?? undefined}
                    >
                      {m.alias ?? '-'}
                    </td>
                    <td
                      className="max-w-[16rem] truncate px-3 py-2 font-mono text-label"
                      title={m.upstreamModel ?? undefined}
                    >
                      {m.upstreamModel ?? '-'}
                    </td>
                    <td
                      className="max-w-[14rem] truncate px-3 py-2 text-label"
                      title={m.displayName ?? undefined}
                    >
                      {m.displayName ?? '-'}
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant="outline"
                        className={
                          m.enabled === false
                            ? 'border-transparent bg-muted text-muted-foreground'
                            : 'border-transparent bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {m.enabled === false ? '已停用' : '已启用'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-label text-muted-foreground">
                      {m.createdAt ? fmt.format(new Date(m.createdAt)) : '-'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip content="删除别名">
                          <span className="inline-flex">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={deleteMut.isPending}
                              onClick={() => {
                                void confirm({
                                  title: `删除别名 "${m.alias ?? m.id}"?`,
                                  variant: 'destructive',
                                }).then((ok) => {
                                  if (ok) deleteMut.mutate(m.id)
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <DialogContent>
          <form onSubmit={submitCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>新增模型别名</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label>平台</Label>
              <Select
                value={form.providerCode || 'none'}
                onValueChange={(v) => v !== 'none' && setForm({ ...form, providerCode: v })}
              >
                <SelectTrigger aria-label="模型平台">
                  <SelectValue placeholder="选择平台" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    选择平台
                  </SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="m-alias">对外别名</Label>
                <Input
                  id="m-alias"
                  value={form.alias}
                  onChange={(e) => setForm({ ...form, alias: e.target.value })}
                  placeholder="如 kimi-k2"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="m-upstream">上游模型</Label>
                <Input
                  id="m-upstream"
                  value={form.upstreamModel}
                  onChange={(e) => setForm({ ...form, upstreamModel: e.target.value })}
                  placeholder="如 kimi-k2-0905-preview"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-display">显示名(可选)</Label>
              <Input
                id="m-display"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="管理面/目录回显名称"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
