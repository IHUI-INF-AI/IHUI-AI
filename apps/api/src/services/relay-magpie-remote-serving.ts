// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 远端只读接口服务（2026-12-21 第 174 批）。
 *
 * 为另一台 Magpie 作为 Remote magpie 连接本项目时提供：
 * - GET /v1/magpie/limit：网关 Key 自身限额与完整权限标记；
 * - GET /v1/magpie/accounts：账号/Key 标识与可用模型（不含任何凭据）；
 * - GET /v1/magpie/quotas 与 /v1/magpie/quotas/cards：账号配额窗口快照与卡片；
 * - POST /v1/magpie/quotas/refresh：返回最新读取结果（只读数据库快照，不向厂商发请求）。
 */
import { eq } from 'drizzle-orm'
import { developerApiKeys } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { listMagpieProviders, type MagpieProviderView } from './relay-magpie-admin-providers.js'
import { permissionsOf } from './relay-magpie-admin-auth.js'
import { listRoutingGroups } from './relay-routing-group.js'

export class MagpieGatewayApiError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode: number, code: string) {
    super(message)
    this.name = 'MagpieGatewayApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

export interface MagpieGatewayCaller {
  id: string
  userId: string
  key: string
  permissions: string[]
  allowedModels?: string[] | null
}

type JsonRecord = Record<string, unknown>

export interface GatewayKeyPolicyRow {
  id: string
  userId: string
  name: string
  key: string
  permissions: unknown
  allowedModels: unknown
  expiresAt?: Date | string | null
  rateLimit5h?: number | null
  rateLimit1d?: number | null
  rateLimit7d?: number | null
  tokenBalance: number
  tokenUsedTotal: number
  costBalanceCents: number
  costUsedTotalCents: number
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {}
}

function toList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

function finiteNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10))
}

function modelIdOf(raw: unknown): string {
  const m = asRecord(raw)
  return String(m.id ?? m.modelId ?? m.model_id ?? m.name ?? '').trim()
}

function modelRowsOf(provider: MagpieProviderView, allowed: string[] | null): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const raw of provider.models ?? []) {
    const m = asRecord(raw)
    const rawId = modelIdOf(m)
    if (!rawId) continue
    const id = rawId.startsWith(`${provider.id}/`) ? rawId.slice(provider.id.length + 1) : rawId
    if (seen.has(id)) continue
    if (m.enabled === false || m.isRelayPublic === false || m.exposed === false) continue
    if (allowed && allowed.length > 0 && !modelAllowed(id, allowed, provider.id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

export function publicModelIdsOf(
  provider: MagpieProviderView,
  allowed: string[] | null = null,
): string[] {
  return modelRowsOf(provider, allowed)
}

export function modelAllowed(
  modelId: string,
  allowed: string[] | null,
  provider?: string,
): boolean {
  if (!allowed || allowed.length === 0) return true
  const full = provider && !modelId.includes('/') ? `${provider}/${modelId}` : modelId
  return allowed.some((pattern) => {
    const p = pattern.trim()
    if (!p) return false
    if (p === '*' || p === allPattern()) return true
    if (p.endsWith('/*'))
      return full.startsWith(`${p.slice(0, -1)}`) || modelId.startsWith(`${p.slice(0, -1)}`)
    return p === modelId || p === full
  })
}

function allPattern(): string {
  return 'all'
}

function policyOf(row: GatewayKeyPolicyRow): {
  permissions: string[]
  allowedModels: string[] | null
} {
  const permissions = permissionsOf(row.permissions)
  const allowed = toList(row.allowedModels)
  return { permissions, allowedModels: allowed.length ? allowed : null }
}

function present(value: number | null | undefined): boolean {
  return value !== null && value !== undefined
}

function isHeld(row: GatewayKeyPolicyRow, allowedModels: string[] | null): boolean {
  if (allowedModels && allowedModels.length > 0) return true
  if (present(row.rateLimit5h) || present(row.rateLimit1d) || present(row.rateLimit7d)) return true
  if (row.tokenBalance >= 0 || row.costBalanceCents >= 0) return true
  return false
}

/** 配额可见性：未受限 Key 直接可读；受限 Key 需要显式 `magpie:quotas` 权限。 */
export function assertQuotaVisible(row: GatewayKeyPolicyRow): void {
  const { permissions, allowedModels } = policyOf(row)
  if (isHeld(row, allowedModels) && !permissions.includes('magpie:quotas')) {
    throw new MagpieGatewayApiError('该网关 Key 受限，需开启配额可见权限', 403, 'gateway_key_held')
  }
}

/** 纯构造：网关 Key 自身的限额与完整标记。 */
export function buildLimitPayload(
  row: GatewayKeyPolicyRow,
  providers: Pick<MagpieProviderView, 'id'>[],
): JsonRecord {
  const { permissions, allowedModels } = policyOf(row)
  const limits: JsonRecord[] = []
  const heldTo: string[] = []
  if (present(row.rateLimit5h)) limits.push({ window: '5h', requests: row.rateLimit5h })
  if (present(row.rateLimit1d)) limits.push({ window: '1d', requests: row.rateLimit1d })
  if (present(row.rateLimit7d)) limits.push({ window: '7d', requests: row.rateLimit7d })
  if (row.tokenBalance >= 0) {
    limits.push({
      window: 'total',
      tokens: row.tokenBalance,
      usedTokens: row.tokenUsedTotal,
    })
    heldTo.push('budget')
  }
  if (row.costBalanceCents >= 0) {
    limits.push({
      window: 'total',
      costCents: row.costBalanceCents,
      usedCostCents: row.costUsedTotalCents,
    })
    if (!heldTo.includes('budget')) heldTo.push('budget')
  }
  if (allowedModels && allowedModels.length > 0) heldTo.push('models')
  if (permissions.includes('magpie:models:none')) heldTo.push('mcp')
  const expiresAt =
    row.expiresAt instanceof Date
      ? row.expiresAt.toISOString()
      : row.expiresAt
        ? String(row.expiresAt)
        : null
  const full =
    limits.length === 0 &&
    !(allowedModels && allowedModels.length > 0) &&
    !expiresAt &&
    !permissions.includes('magpie:models:none')
  return {
    key: { id: row.id, name: row.name, prefix: row.key, permissions },
    full,
    limited: limits.length > 0,
    heldTo,
    limits,
    limit: limits[0] ?? null,
    models: allowedModels,
    quotas: true,
    quotaProviders: providers.map((p) => p.id),
    expiresAt,
  }
}

/** 纯构造：远端账号/Key 列表（只输出标识与模型名，不输出凭据）。 */
export function buildAccountRows(
  providers: MagpieProviderView[],
  opts: { allowedModels?: string[] | null; provider?: string; includeModels?: boolean } = {},
): JsonRecord[] {
  const out: JsonRecord[] = []
  const allowed = opts.allowedModels ?? null
  for (const p of providers) {
    if (opts.provider && p.id !== opts.provider) continue
    const models = modelRowsOf(p, allowed)
    for (const a of p.accounts ?? []) {
      const pin = `${p.id}/${a.id}`
      out.push({
        provider: p.id,
        id: a.id,
        pin,
        kind: 'account',
        label: a.alias || a.name,
        user: a.user || a.name,
        plan: '',
        on: a.on,
        ...(opts.includeModels ? { models } : {}),
      })
    }
    for (const k of p.keyList ?? []) {
      const pin = `${p.id}/${k.id}`
      out.push({
        provider: p.id,
        id: k.id,
        pin,
        kind: 'key',
        label: k.name,
        user: '',
        plan: k.plan || '',
        on: k.on && !k.off,
        ...(opts.includeModels ? { models } : {}),
      })
    }
  }
  return out
}

export function normalizeQuotaWindows(raw: unknown): JsonRecord[] {
  if (!Array.isArray(raw)) return []
  const out: JsonRecord[] = []
  for (const item of raw.slice(0, 20)) {
    const w = asRecord(item)
    const name = String(w.name ?? w.label ?? w.window ?? '').trim()
    const usedRaw = finiteNumber(w.used ?? w.usedPercent ?? w.used_percent)
    const remainingRaw = finiteNumber(w.remaining ?? w.remainingPercent ?? w.remaining_percent)
    const used =
      usedRaw !== null
        ? clampPercent(usedRaw)
        : remainingRaw !== null
          ? clampPercent(100 - remainingRaw)
          : null
    const remaining =
      remainingRaw !== null
        ? clampPercent(remainingRaw)
        : used !== null
          ? clampPercent(100 - used)
          : null
    const resetsAt = w.resetsAt ?? w.resets_at ?? w.resetAt ?? w.reset_at ?? null
    if (!name && used === null && remaining === null && !resetsAt) continue
    out.push({
      name: name || 'window',
      ...(used !== null ? { used } : {}),
      ...(remaining !== null ? { remaining } : {}),
      ...(resetsAt ? { resetsAt: String(resetsAt) } : {}),
    })
  }
  return out
}

/** 纯构造：`/v1/magpie/quotas` 列表。 */
export function buildQuotaEntries(providers: MagpieProviderView[]): JsonRecord[] {
  const out: JsonRecord[] = []
  for (const p of providers) {
    for (const a of p.accounts ?? []) {
      out.push({
        provider: p.id,
        kind: 'subscription',
        user: a.user || a.name,
        label: a.alias || a.name,
        pin: `${p.id}/${a.id}`,
        on: a.on,
        windows: normalizeQuotaWindows(a.windows),
      })
    }
    for (const k of p.keyList ?? []) {
      if (typeof k.balance !== 'number' || !Number.isFinite(k.balance)) continue
      out.push({
        provider: p.id,
        kind: 'key',
        user: k.name,
        label: k.name,
        pin: `${p.id}/${k.id}`,
        on: k.on && !k.off,
        balance: k.balance,
      })
    }
  }
  return out
}

/** 纯构造：`/v1/magpie/quotas/cards` 卡片（客户端兼容字段）。 */
export function buildQuotaCards(providers: MagpieProviderView[]): JsonRecord[] {
  const out: JsonRecord[] = []
  for (const p of providers) {
    for (const a of p.accounts ?? []) {
      const windows = normalizeQuotaWindows(a.windows)
      const first = windows[0]
      const usedValues = windows
        .map((w) => finiteNumber(w.used))
        .filter((v): v is number => v !== null)
      const usedPercent = usedValues.length ? Math.max(...usedValues) : null
      const remainingPercent = usedPercent !== null ? clampPercent(100 - usedPercent) : null
      const label = a.alias || a.name
      out.push({
        id: `${p.id}/${a.id}`,
        name: `${label} · ${p.name}`,
        provider: p.id,
        kind: 'subscription',
        plan: '',
        status: a.on ? 'ok' : 'off',
        remainingPercent,
        usedPercent,
        resetsAt: first?.resetsAt ?? null,
        window: first?.name ?? null,
        note: usedValues.length ? null : '尚未读取配额窗口',
        windows,
      })
    }
    for (const k of p.keyList ?? []) {
      if (typeof k.balance !== 'number' || !Number.isFinite(k.balance)) continue
      out.push({
        id: `${p.id}/${k.id}`,
        name: `${k.name} · ${p.name}`,
        provider: p.id,
        kind: 'key',
        plan: k.plan || '',
        status: k.on && !k.off ? 'ok' : 'off',
        remainingPercent: null,
        usedPercent: null,
        resetsAt: null,
        window: null,
        note: `余额 ${k.balance}`,
      })
    }
  }
  return out
}

export async function getGatewayKeyRow(id: string): Promise<GatewayKeyPolicyRow> {
  const [row] = await dbRead
    .select({
      id: developerApiKeys.id,
      userId: developerApiKeys.userId,
      name: developerApiKeys.name,
      key: developerApiKeys.key,
      permissions: developerApiKeys.permissions,
      allowedModels: developerApiKeys.allowedModels,
      expiresAt: developerApiKeys.expiresAt,
      rateLimit5h: developerApiKeys.rateLimit5h,
      rateLimit1d: developerApiKeys.rateLimit1d,
      rateLimit7d: developerApiKeys.rateLimit7d,
      tokenBalance: developerApiKeys.tokenBalance,
      tokenUsedTotal: developerApiKeys.tokenUsedTotal,
      costBalanceCents: developerApiKeys.costBalanceCents,
      costUsedTotalCents: developerApiKeys.costUsedTotalCents,
    })
    .from(developerApiKeys)
    .where(eq(developerApiKeys.id, id))
    .limit(1)
  if (!row) throw new MagpieGatewayApiError('网关 Key 无效或已删除', 401, 'gateway_key_invalid')
  return {
    ...row,
    costBalanceCents: Number(row.costBalanceCents ?? -1),
    costUsedTotalCents: Number(row.costUsedTotalCents ?? 0),
  }
}

export async function getMagpieLimitStatus(caller: MagpieGatewayCaller): Promise<JsonRecord> {
  const row = await getGatewayKeyRow(caller.id)
  const state = await listMagpieProviders()
  return buildLimitPayload(row, state)
}

/**
 * 需要完整权限的网关 Key（对应 Magpie 的自动更新/Codex reset 权限闸）：
 * 受限 Key（预算、模型、账号或 `magpie:models:none`）返回 403 `gateway_key_held`；
 * `magpie:read` / `read` 只读 Key 返回 403 `gateway_key_read_only`。
 */
export async function assertMagpieFullAccess(caller: MagpieGatewayCaller): Promise<void> {
  const row = await getGatewayKeyRow(caller.id)
  const payload = buildLimitPayload(row, [])
  if (payload.full === true) return
  const permissions = permissionsOf(row.permissions)
  if (permissions.includes('magpie:read') || permissions.includes('read')) {
    throw new MagpieGatewayApiError(
      '该操作需要完整权限，只读 Key 不可用',
      403,
      'gateway_key_read_only',
    )
  }
  throw new MagpieGatewayApiError('该操作需要完整权限的网关 Key', 403, 'gateway_key_held')
}

/** 配额卡片刷新冷却判据（对齐 Magpie：同一张卡 30 秒内最多重读一次）。 */
export const QUOTA_REFRESH_COOLDOWN_MS = 30_000

/** 窗口名缩写（对齐 Magpie 状态栏：`5 hours` → `5h`、`Weekly` → `7d`）。 */
export function shortQuotaWindowName(name: unknown): string {
  const raw = String(name ?? '').trim()
  const lower = raw.toLowerCase()
  if (/^5(\s*-?\s*(hour|hours|h))?$/.test(lower)) return '5h'
  if (/^(week|weekly|7(\s*-?\s*(day|days|d))?)$/.test(lower)) return '7d'
  if (/^(day|daily|24(\s*-?\s*(hour|hours|h))?)$/.test(lower)) return '1d'
  if (/^(month|monthly|30(\s*-?\s*(day|days|d))?)$/.test(lower)) return '30d'
  return raw.replace(/\s+/g, '_')
}

function cardAccountLabel(card: JsonRecord): string {
  const provider = String(card.provider ?? '')
  const name = String(card.name ?? '')
  if (provider && name.endsWith(` · ${provider}`)) {
    return name.slice(0, -` · ${provider}`.length)
  }
  return name || String(card.id ?? '')
}

/**
 * 从状态栏调用方（Claude Code / Codex CLI 传入的会话 JSON）解析当前模型名。
 * 依次认 model 字符串、model.display_name/name/id、model_id/modelId 与 session.model。
 */
export function resolveStatuslineModel(input: unknown): string | null {
  const root = asRecord(input)
  const candidates: unknown[] = [root.model, root.model_id, root.modelId]
  const session = asRecord(root.session)
  candidates.push(session.model, session.model_id, session.modelId)
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim()
    const rec = asRecord(candidate)
    for (const key of ['display_name', 'displayName', 'name', 'id', 'model']) {
      const value = rec[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
  }
  return null
}

/** 纯构造：`/v1/magpie/statusline` 的文本与结构化结果。 */
export function buildMagpieStatusline(
  cards: JsonRecord[],
  input?: { model?: unknown; session?: unknown } | null,
): {
  text: string
  model: string | null
  accounts: JsonRecord[]
} {
  const model = resolveStatuslineModel(input ?? null)
  const parts: string[] = []
  for (const card of cards) {
    const provider = String(card.provider ?? '').trim()
    const account = cardAccountLabel(card).trim()
    const windows = Array.isArray(card.windows) ? (card.windows as JsonRecord[]) : []
    if (provider && windows.length > 0) {
      const winText = windows
        .map((w) => {
          const used = finiteNumber(w.used)
          return `${shortQuotaWindowName(w.name)} ${used === null ? '?' : Math.round(used)}%`
        })
        .join(' ')
      parts.push(`${provider} ${account} ${winText}`)
      continue
    }
    const note = card.note
    if (provider && typeof note === 'string' && note.trim()) {
      parts.push(`${provider} ${account} ${note.trim()}`)
    }
  }
  return { text: parts.join(' | '), model, accounts: cards }
}

export async function getMagpieStatuslineForCaller(
  caller: MagpieGatewayCaller,
  opts: { only?: string[]; model?: unknown; session?: unknown } = {},
): Promise<{ text: string; model: string | null; accounts: JsonRecord[] }> {
  const cards = await listMagpieQuotasForCaller(caller, 'cards')
  const only = new Set(
    (opts.only ?? []).map((s) => s.trim().toLowerCase()).filter((s) => s.length > 0),
  )
  const filtered =
    only.size > 0
      ? cards.filter((c) =>
          only.has(
            String(c.provider ?? '')
              .trim()
              .toLowerCase(),
          ),
        )
      : cards
  return buildMagpieStatusline(filtered, { model: opts.model, session: opts.session })
}

export function quotaRefreshDecision(
  previousAt: number | undefined,
  now: number,
  cooldownMs: number = QUOTA_REFRESH_COOLDOWN_MS,
): 'refresh' | 'throttled' {
  if (typeof previousAt !== 'number' || !Number.isFinite(previousAt)) return 'refresh'
  if (now - previousAt >= cooldownMs) return 'refresh'
  return 'throttled'
}

const codexResetInFlight = new Set<string>()

/**
 * Codex 账号限流重置（对标 `POST /v1/magpie/quotas/codex-reset?user=<email>`）。
 * 完整权限闸与缺失账号参数先判；同一账号并发的第二次请求返回 409。
 * 当前平台尚未接入 Codex 厂商重置额度接口，因此绝不虚报成功：
 * 找不到匹配的 Codex 账号回答 `nothing_to_reset`，找到但不掌握可消费的重置额度回答 `no_credit`。
 */
export async function resetCodexQuotaForCaller(
  caller: MagpieGatewayCaller,
  userEmail: string,
  creditId?: string,
): Promise<JsonRecord> {
  const email = String(userEmail ?? '').trim()
  if (!email) {
    throw new MagpieGatewayApiError(
      '必须指定 Codex 账号邮箱 user',
      400,
      'codex_reset_user_required',
    )
  }
  await assertMagpieFullAccess(caller)
  const flightKey = `${caller.id}:${email.toLowerCase()}`
  if (codexResetInFlight.has(flightKey)) {
    throw new MagpieGatewayApiError('该账号已有重置请求正在处理', 409, 'codex_reset_in_progress')
  }
  codexResetInFlight.add(flightKey)
  try {
    const providers = await listMagpieProviders()
    const lowered = email.toLowerCase()
    const matched = providers.some(
      (p) =>
        p.id.toLowerCase().includes('codex') &&
        (p.accounts ?? []).some((a) =>
          [a.user, a.name, a.alias].some(
            (v) =>
              String(v ?? '')
                .trim()
                .toLowerCase() === lowered,
          ),
        ),
    )
    if (!matched) return { code: 'nothing_to_reset' }
    void creditId
    return { code: 'no_credit' }
  } finally {
    codexResetInFlight.delete(flightKey)
  }
}

export async function listMagpieAccountsForCaller(
  caller: MagpieGatewayCaller,
  opts: { provider?: string; includeModels?: boolean; requireQuota?: boolean } = {},
): Promise<JsonRecord[]> {
  const row = await getGatewayKeyRow(caller.id)
  if (opts.requireQuota) assertQuotaVisible(row)
  const { allowedModels } = policyOf(row)
  const providers = await listMagpieProviders()
  return buildAccountRows(providers, {
    allowedModels,
    provider: opts.provider?.trim() || undefined,
    includeModels: opts.includeModels,
  })
}

export interface QuotaRoutingGroupLike {
  slug: string
  members?: Array<{ model?: string; enabled?: boolean }>
}

function unrestrictedAllowed(allowed: string[]): boolean {
  return allowed.some((raw) => {
    const p = raw.trim().toLowerCase()
    return p === '*' || p === 'all'
  })
}

function providerServesAllowedModel(
  provider: MagpieProviderView,
  allowed: string[],
  groups: QuotaRoutingGroupLike[],
): boolean {
  const models = publicModelIdsOf(provider, null)
  for (const id of models) {
    if (modelAllowed(id, allowed, provider.id)) return true
  }
  // 路由组授权：Key 名单里点名的组所包含的成员模型，对应的 Provider 也可被看到配额。
  for (const pattern of allowed) {
    const p = pattern.trim()
    if (!p) continue
    const slug = p.includes('group/') ? p.slice(p.indexOf('group/') + 'group/'.length) : ''
    if (!slug) continue
    const group = groups.find((g) => g.slug === slug)
    if (!group) continue
    const members = (group.members ?? []).filter((m) => m.enabled !== false && m.model)
    for (const member of members) {
      const modelId = String(member.model).trim()
      const bare = modelId.startsWith(`${provider.id}/`)
        ? modelId.slice(provider.id.length + 1)
        : modelId
      if (models.includes(modelId) || models.includes(bare)) return true
    }
  }
  return false
}

function accountAllowedForCaller(
  provider: MagpieProviderView,
  account: { allowedModels?: string[] },
  allowed: string[],
): boolean {
  const own = Array.isArray(account.allowedModels)
    ? account.allowedModels.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
    : []
  if (own.length === 0) return true
  return own.some((modelId) => modelAllowed(modelId, allowed, provider.id))
}

/**
 * 受限 Key 的配额可见范围（对标 Magpie 配额卡片权限）：Key 列了允许模型时，只告知
 * 提供这些模型（或 Key 点名路由组成员模型）的 Provider 及其账号/余额 Key 卡片；
 * 未列模型或通配 `*`/`all` 的 Key 不受裁剪。
 */
export function filterProvidersForQuotaScope(
  providers: MagpieProviderView[],
  allowedModels: string[] | null | undefined,
  groups: QuotaRoutingGroupLike[] = [],
): MagpieProviderView[] {
  const allowed = Array.isArray(allowedModels)
    ? allowedModels.map((m) => String(m).trim()).filter(Boolean)
    : []
  if (allowed.length === 0 || unrestrictedAllowed(allowed)) return providers
  return providers
    .filter((p) => providerServesAllowedModel(p, allowed, groups))
    .map((p) => ({
      ...p,
      accounts: (p.accounts ?? []).filter((a) =>
        accountAllowedForCaller(p, a as { allowedModels?: string[] }, allowed),
      ),
    }))
}

export async function listMagpieQuotasForCaller(
  caller: MagpieGatewayCaller,
  shape: 'entries' | 'cards',
): Promise<JsonRecord[]> {
  const row = await getGatewayKeyRow(caller.id)
  assertQuotaVisible(row)
  const { allowedModels } = policyOf(row)
  const providers = await listMagpieProviders()
  let scoped = providers
  const allowed = allowedModels ?? []
  if (allowed.length > 0 && !unrestrictedAllowed(allowed)) {
    let groups: QuotaRoutingGroupLike[] = []
    try {
      groups = await listRoutingGroups()
    } catch {
      groups = []
    }
    scoped = filterProvidersForQuotaScope(providers, allowed, groups)
    if (scoped.length === 0) {
      throw new MagpieGatewayApiError(
        '该网关 Key 未被允许查看任何配额卡片',
        403,
        'gateway_key_held',
      )
    }
  }
  return shape === 'cards' ? buildQuotaCards(scoped) : buildQuotaEntries(scoped)
}

/**
 * 远端可共享的路由组（2026-12-22 第 179 批）：
 * 只输出公开标识、策略与成员模型名，不含提示词/内部配置；受限 Key 只看到至少有一个
 * 允许成员的组，且成员按允许模型裁剪。
 */
export async function listMagpieRoutingGroupsForCaller(
  caller: MagpieGatewayCaller,
): Promise<JsonRecord[]> {
  const row = await getGatewayKeyRow(caller.id)
  const { allowedModels } = policyOf(row)
  const allowed =
    Array.isArray(allowedModels) && allowedModels.length > 0
      ? new Set(allowedModels.map((m) => String(m).trim()))
      : null
  const groups = await listRoutingGroups()
  const out: JsonRecord[] = []
  for (const g of groups) {
    const members = (g.members ?? [])
      .filter((m) => m.enabled !== false)
      .map((m) => {
        const model = String(m.model ?? '').trim()
        return {
          model,
          priority: Number.isFinite(m.priority) ? Math.trunc(m.priority) : 0,
          weight: Number.isFinite(m.weight) ? Math.trunc(m.weight) : 1,
        }
      })
      .filter((m) => m.model && (!allowed || allowed.has('*') || allowed.has(m.model)))
    if (allowed && !allowed.has('*') && members.length === 0) continue
    out.push({
      id: g.slug,
      slug: g.slug,
      displayName: g.displayName ?? null,
      strategy: g.strategy ?? 'order',
      enabled: g.enabled !== false,
      members,
    })
  }
  return out
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
