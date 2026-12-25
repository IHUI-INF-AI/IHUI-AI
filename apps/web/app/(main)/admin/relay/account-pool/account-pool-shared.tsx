// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import { formatNumber } from '@/lib/format'
import { Tooltip } from '@/components/feedback'
import {
  RELAY_WEB_LOGIN,
  RELAY_WEB_LOGIN_PROVIDERS,
  type RelayWebLoginProvider,
} from '@/lib/relay-web-login'
import { storePlatformOf, type StorePlatform } from '@ihui/shared/constants/store-platforms'
import type { StoreCookieSummary } from '@/lib/tauri-bridge'

export function relayWebLoginCap(providerCode: string) {
  if (!(RELAY_WEB_LOGIN_PROVIDERS as readonly string[]).includes(providerCode)) return null
  return RELAY_WEB_LOGIN[providerCode as RelayWebLoginProvider]
}

export interface StoreSessionState {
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
export function storeProfileKey(row: {
  id: string
  providerCode: string
  uid: string | null
}): string {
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
export function storePlatformLogin(row: { providerCode: string; extraMetadata: unknown }): {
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

export const PAGE_SIZE = 20
export { selectClassCompactAuto as selectClass } from '@/lib/form-styles'
export const textareaClass =
  'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus font-mono text-xs'

/** 号池统一命名规约 = 官方绑定手机号全号;掩码形态名(如 180******69)需补全/归位 */
export const MASKED_PHONE_NAME = /^\d{3}\*{2,8}\d{2,4}$/
/** 大陆 11 位手机号全号(与后端 complete-phone 判据同口径,掩码形态直接拒) */
export const FULL_PHONE_CN = /^1[3-9]\d{9}$/

// 账号级代理与代理池同口径:只接受 http(s)/socks5
const PROXY_PROTOCOLS = new Set(['http:', 'https:', 'socks5:'])

export function isSupportedProxyUrl(raw: string): boolean {
  try {
    return PROXY_PROTOCOLS.has(new URL(raw).protocol)
  } catch {
    return false
  }
}

/** 代理池列表脱敏展示:只留协议+主机,账密不渲染、不进 title */
export function maskProxyDisplay(raw?: string | null, hiddenLabel = '-'): string {
  if (!raw) return '-'
  try {
    const u = new URL(raw)
    return `${u.protocol}//${u.username || u.password ? '***@' : ''}${u.host}`
  } catch {
    return hiddenLabel
  }
}

export const PROVIDER_OPTIONS = [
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
export type ProviderCode = (typeof PROVIDER_OPTIONS)[number]

/** 平台展示名(登录本机 toast/确认框话术用;未知平台回落代码本身) */
export const LOCAL_LOGIN_LABEL: Partial<Record<ProviderCode, string>> = {
  trae: 'Trae',
  workbuddy: 'WorkBuddy',
  codearts: 'CodeArts',
  qoder: 'Qoder',
  codex: 'Codex',
  opencode: 'OpenCode',
  minimax: 'MiniMax Code',
  zcode: 'ZCode',
  loomy: 'Loomy',
  grokbot: 'GrokBot',
  cursor: 'Cursor',
}

const LOCAL_LOGIN_LABEL_KEYS: Partial<Record<ProviderCode, string>> = {
  doubao: 'providerDoubao',
  lingma: 'providerLingma',
  raccoon: 'providerRaccoon',
}

/** 平台展示名:中文品牌走词库,其余回落到拉丁品牌名/平台代码 */
export function localLoginLabel(provider: ProviderCode, tf: (key: string) => string): string {
  const key = LOCAL_LOGIN_LABEL_KEYS[provider]
  return key ? tf(key) : (LOCAL_LOGIN_LABEL[provider] ?? provider)
}

/**
 * 「登录本机」不支持矩阵(2026-10-28 与 API 同步:loomy/doubao 已落地写回配方):
 * 与 API 的 LOCAL_LOGIN_UNSUPPORTED_REASONS 同口径 —— 支持平台可点,不支持平台 disabled
 * 并在 tooltip 点名原因,不做假入口(判据见各平台提取器头注)。
 */
export const LOCAL_LOGIN_UNSUPPORTED_KEY: Partial<Record<ProviderCode, string>> = {
  lingma: 'unsupportedLingma',
  grokbot: 'unsupportedGrokbot',
  cursor: 'unsupportedCursor',
}

/**
 * 写前「先关客户端、写完自动拉起」的平台(2026-10-28 与 scripts/local-login.mjs 的
 * CLIENT_IMAGES + trae 同口径):落点会被运行中的 GUI 用内存态覆写,不先关就是假绿。
 * workbuddy 由 scripts/workbuddy-login-local.mjs 同形先关后写再拉起(未运行还要先拉起
 * 冷启动,后端 restartClient:true,2026-10-28 补)。
 * codex/opencode 是 CLI,每次启动现读 auth.json,写了即生效,不需要碰进程。
 */
export const LOCAL_LOGIN_RESTARTS_CLIENT: ReadonlySet<ProviderCode> = new Set<ProviderCode>([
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
export interface UsageData {
  summary?: UsageSummary | null
  details?: UsageDetailRow[] | null
}
export interface AccountRow {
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
export interface ListData {
  list: AccountRow[]
  total: number
  page: number
  pageSize: number
  poolHealth?: PoolHealth | null
}
/** O64 签到点查视图(端点 22 回显;found=false 的两种形态:noEngine 平台无签到引擎 / 未同步) */
export interface CheckinStatusItem {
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
export interface ListEnvelope<T> {
  list?: T[] | null
  total?: number | null
}
export type ProxyStatus = 'active' | 'dead' | 'exhausted'
export interface ProxyPoolRow {
  id: string
  proxyUrl?: string | null
  providerCode?: string | null
  boundAccountId?: string | null
  status?: string | null
  failCount?: number | null
  lastPickedAt?: string | null
  lastCheckedAt?: string | null
}
export interface ModelCatalogRow {
  id: string
  providerCode?: string | null
  alias?: string | null
  upstreamModel?: string | null
  displayName?: string | null
  enabled?: boolean | null
  createdAt?: string | null
  updatedAt?: string | null
}
export type PoolTab = 'accounts' | 'store' | 'proxy' | 'catalog'
export interface ImportItem {
  index: number
  name: string | null
  uid: string | null
  status: 'imported' | 'updated' | 'skipped' | 'failed'
  reason?: string
}
export interface ImportResult {
  providerCode: string
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
  items: ImportItem[]
}
/** POST /admin/relay/accounts/:id/complete-phone 的 data 形状(掩码名回填官方绑定全号) */
export interface CompletePhoneResult {
  id: string
  oldName: string
  name: string
  changed: boolean
  message: string
  checkinSync?: { pushed?: number; pending?: boolean; error?: string | null } | null
}
/** POST /admin/relay/account-pool/match-phone 的 data 形状(批量归位结果分桶) */
export interface MatchPhoneResult {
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
export interface RenewalCapabilityItem {
  providerCode: string
  /** 适配器是否已注册:false ⇒ 能力位无从判定,只能标"未判定" */
  adapterRegistered: boolean
  autoRenewalSupported: boolean
  accounts: number
}
export interface RenewalCapabilityData {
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
export function RenewalNote({ cap }: { cap: RenewalCapabilityItem | undefined }) {
  const t = useTranslations('admin.accountPoolShared')
  if (!cap) return null
  if (!cap.adapterRegistered) {
    return (
      <Tooltip content={t('renewalUnverifiedHint')}>
        <span className="whitespace-nowrap rounded-md bg-red-500/10 px-1.5 py-0.5 text-size-badge text-red-600 dark:text-red-400">
          {t('renewalUnverified')}
        </span>
      </Tooltip>
    )
  }
  if (cap.autoRenewalSupported) return null
  return (
    <Tooltip content={t('renewalNoneHint', { count: cap.accounts })}>
      <span className="whitespace-nowrap rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge text-amber-600 dark:text-amber-400">
        {t('renewalNone')}
      </span>
    </Tooltip>
  )
}

export const HEALTH_CLASS: Record<string, string> = {
  unknown: 'bg-muted text-muted-foreground',
  healthy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  degraded: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  down: 'bg-red-500/10 text-red-600 dark:text-red-400',
}
export const HEALTH_LABEL_KEY: Record<string, string> = {
  unknown: 'healthUnknown',
  healthy: 'healthHealthy',
  degraded: 'healthDegraded',
  down: 'healthDown',
}

// 体检徽章(admin 面写死中文映射即可,门 70 排除 admin;i18n  parity 不涉)
export const VERDICT_LABEL_KEY: Record<string, string> = {
  usable: 'verdictUsable',
  'expiring-soon': 'verdictExpiringSoon',
  'expired-renewable': 'verdictExpiredRenewable',
  'expired-dead': 'verdictExpiredDead',
  'envelope-only': 'verdictEnvelopeOnly',
  indeterminate: 'verdictIndeterminate',
}
export const VERDICT_CLASS: Record<string, string> = {
  usable: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  'expiring-soon': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'expired-renewable': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'expired-dead': 'bg-red-500/10 text-red-600 dark:text-red-400',
  'envelope-only': 'bg-muted text-muted-foreground',
  indeterminate: 'bg-muted text-muted-foreground',
}
export const VERDICT_HINT_KEY: Record<string, string> = {
  'envelope-only': 'verdictHintEnvelopeOnly',
  'expired-dead': 'verdictHintExpiredDead',
  'expired-renewable': 'verdictHintExpiredRenewable',
  usable: '',
  'expiring-soon': 'verdictHintExpiringSoon',
  indeterminate: 'verdictHintIndeterminate',
}

export const IMPORT_STATUS_LABEL_KEY: Record<string, string> = {
  imported: 'statusImported',
  updated: 'statusUpdated',
  skipped: 'statusSkipped',
  failed: 'statusFailed',
}

export const PROXY_STATUS_LABEL_KEY: Record<ProxyStatus, string> = {
  active: 'statusActive',
  dead: 'statusDead',
  exhausted: 'statusExhausted',
}
export const PROXY_STATUS_CLASS: Record<ProxyStatus, string> = {
  active: 'border-transparent bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  dead: 'border-transparent bg-red-500/10 text-red-600 dark:text-red-400',
  exhausted: 'border-transparent bg-amber-500/10 text-amber-600 dark:text-amber-400',
}

export function toProxyStatus(v: string | null | undefined): ProxyStatus {
  return v === 'dead' || v === 'exhausted' ? v : 'active'
}

export function pickList<T>(data: T[] | ListEnvelope<T> | null | undefined): T[] {
  if (!data) return []
  return Array.isArray(data) ? data : (data.list ?? [])
}

export function pickTotal<T>(data: T[] | ListEnvelope<T> | null | undefined): number {
  if (!data) return 0
  return Array.isArray(data) ? data.length : (data.total ?? data.list?.length ?? 0)
}

export const EXAMPLE_JSON = `[
  {
    "name": "account-a",
    "token": "eyJ...",
    "refreshToken": "eyJ...",
    "deviceId": "...",
    "machineId": "...",
    "enabled": true,
    "cookies": "..."
  }
]`

export function fmtNum(v: number | null | undefined): string {
  return formatNumber(v, { empty: '-' })
}

/** POST /admin/relay/accounts/:id/quota 的 data 形状(平台给不到的字段一律留空,不兜 0) */
export interface QuotaResult {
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
export function formatQuotaLine(
  q: NonNullable<QuotaResult['quota']>,
  tf: (key: string, values?: Record<string, string | number>) => string,
): string {
  const unit = q.unit ?? tf('quotaUnit')
  const sub = q.subscriptionName ? `(${q.subscriptionName}) ` : ''
  const remaining =
    q.remaining ?? (q.used !== undefined && q.total !== undefined ? q.total - q.used : undefined)
  const pct =
    q.ratio !== undefined && q.ratio >= 0 && q.ratio <= 1
      ? tf('quotaUsedPct', { pct: (q.ratio * 100).toFixed(1) })
      : ''
  if (remaining !== undefined && q.total !== undefined) {
    return `${sub}${tf('quotaBalanceTotal', {
      remaining: fmtNum(remaining),
      total: fmtNum(q.total),
      unit,
      pct,
    })}`
  }
  if (remaining !== undefined) return `${sub}${tf('quotaBalanceSingle', { remaining: fmtNum(remaining), unit })}`
  if (q.used !== undefined) return `${sub}${tf('quotaUsedSingle', { used: fmtNum(q.used), unit })}`
  return tf('quotaUnrecognized')
}

/** POST /admin/relay/accounts/:id/models 的 data 形状(模型条目不编造,id 给不到就缺省) */
export interface ModelsResult {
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
export function failRatePct(v: number | null | undefined): number | null {
  if (v === null || v === undefined) return null
  return v <= 1 ? v * 100 : v
}

export function fmtDetailValue(
  v: unknown,
  f: Intl.DateTimeFormat,
  labels?: { yes: string; no: string },
): string {
  if (v === null || v === undefined) return '-'
  if (typeof v === 'boolean') return labels ? (v ? labels.yes : labels.no) : String(v)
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠