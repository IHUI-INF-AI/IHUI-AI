// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Codex 账号限流重置（对标 Magpie `POST /v1/magpie/quotas/codex-reset`）。
 *
 * 仅消费该账号在 OpenAI 已经发放的 reset credit，不购买、不新增额度：
 * 1. GET  {backend}/wham/rate-limit-reset-credits 列出该账号可用 credit；
 * 2. 指定 credit 必须存在且可用，否则不消费；未指定时按最早到期优先；
 * 3. POST {backend}/wham/rate-limit-reset-credits/consume 带 UUID 幂等键；
 * 4. consume 响应未给出窗口数时，GET {backend}/wham/usage 统计当前窗口。
 * 所有网络失败/未知结果都显式报错，绝不把“结果不明”说成重置成功。
 */
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { aiRelayAccountPool } from '@ihui/database'
import { db } from '../db/index.js'
import { decryptAccountCredentials } from './relay-account-pool-service.js'

type JsonRecord = Record<string, unknown>

export class MagpieCodexResetError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public code: string,
  ) {
    super(message)
    this.name = 'MagpieCodexResetError'
  }
}

export interface CodexResetCredit {
  id: string
  status: string
  expiresAt: number | null
  title?: string
}

export interface CodexCreditList {
  credits: CodexResetCredit[]
  availableCount: number
}

export interface CodexAccountCredentials {
  rowId?: string
  label: string
  accessToken: string
  accountId?: string
}

export interface CodexVendorDeps {
  fetchImpl?: typeof fetch
  backendBase?: string
  now?: number
  uuid?: () => string
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {}
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function parseExpiry(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value
  }
  const raw = text(value)
  if (!raw) return null
  if (/^\d+$/.test(raw)) {
    const n = Number(raw)
    return Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : null
  }
  const ts = Date.parse(raw)
  return Number.isFinite(ts) ? ts : null
}

/** 从厂商返回体容错读取 credit 列表与可用数量（兼容顶层/ data 包裹与多种命名）。 */
export function extractCodexCredits(payload: unknown): CodexCreditList {
  const root = asRecord(payload)
  const data = asRecord(root['data'])
  const rawList =
    root['credits'] ??
    data['credits'] ??
    root['reset_credits'] ??
    data['reset_credits'] ??
    root['items']
  const credits: CodexResetCredit[] = []
  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      const rec = asRecord(item)
      if (!rec || Object.keys(rec).length === 0) continue
      const id = text(
        rec['id'] ?? rec['credit_id'] ?? rec['creditId'] ?? rec['reset_credit_id'] ?? rec['uuid'],
      )
      if (!id) continue
      const statusRaw = text(rec['status'] ?? rec['state']).toLowerCase()
      const expiresAt = parseExpiry(
        rec['expires_at'] ?? rec['expiresAt'] ?? rec['expire_at'] ?? rec['expires_at_ms'],
      )
      const title = text(rec['title'] ?? rec['name'] ?? rec['scope'])
      credits.push({
        id,
        status: statusRaw || 'available',
        expiresAt,
        ...(title ? { title } : {}),
      })
    }
  }
  const countRaw = root['available_count'] ?? data['available_count'] ?? root['availableCount']
  const availableCount =
    typeof countRaw === 'number' && Number.isFinite(countRaw)
      ? Math.max(0, Math.floor(countRaw))
      : credits.filter((c) => c.status === 'available').length
  return { credits, availableCount }
}

function creditUsable(credit: CodexResetCredit, now: number): boolean {
  if (credit.status !== 'available') return false
  return credit.expiresAt === null || credit.expiresAt > now
}

/**
 * 选出要消费的 credit：
 * - 指定 creditId：必须精确命中且可用，否则返回 null（不消费）；
 * - 未指定：可用 credit 中最早到期优先（无到期时间排最后）；
 * - 列表为空但 available_count > 0：返回 undefined，表示允许不带 credit_id 消费。
 */
export function pickCodexResetCredit(
  list: CodexCreditList,
  requestedId: string | undefined,
  now: number,
): { selected: boolean; creditId?: string } {
  const wanted = text(requestedId)
  if (wanted) {
    const hit = list.credits.find((c) => c.id === wanted)
    if (!hit || !creditUsable(hit, now)) return { selected: false }
    return { selected: true, creditId: hit.id }
  }
  const usable = list.credits.filter((c) => creditUsable(c, now))
  usable.sort((a, b) => {
    const ax = a.expiresAt ?? Number.POSITIVE_INFINITY
    const bx = b.expiresAt ?? Number.POSITIVE_INFINITY
    return ax - bx
  })
  if (usable.length > 0) return { selected: true, creditId: usable[0]!.id }
  if (list.credits.length === 0 && list.availableCount > 0) return { selected: true }
  return { selected: false }
}

export interface CodexConsumeOutcome {
  code: 'reset' | 'no_credit' | 'nothing_to_reset' | 'unknown'
  windows?: number
}

/** 解析 consume 响应：识别成功/无额度/无可重置；未知结果保持 unknown 由调用方报错。 */
export function extractCodexConsumeOutcome(payload: unknown): CodexConsumeOutcome {
  const root = asRecord(payload)
  const data = asRecord(root['data'])
  const raw = text(
    root['code'] ??
      root['result'] ??
      root['status'] ??
      data['code'] ??
      data['result'] ??
      data['status'],
  ).toLowerCase()
  const windowsRaw =
    root['windows_reset'] ??
    root['windowsReset'] ??
    root['reset_windows'] ??
    root['windows'] ??
    data['windows_reset'] ??
    data['windows']
  let windows: number | undefined
  if (typeof windowsRaw === 'number' && Number.isFinite(windowsRaw)) {
    windows = Math.max(0, Math.floor(windowsRaw))
  } else if (Array.isArray(windowsRaw)) {
    windows = windowsRaw.length
  }
  if (raw === 'reset' || raw === 'success' || raw === 'reset_success' || raw === 'ok') {
    return { code: 'reset', ...(windows !== undefined ? { windows } : {}) }
  }
  if (raw === 'no_credit' || raw === 'no_reset_credits' || raw === 'no_credits') {
    return { code: 'no_credit' }
  }
  if (
    raw === 'nothing_to_reset' ||
    raw === 'already_redeemed' ||
    raw === 'no_windows' ||
    raw === 'nothing'
  ) {
    return { code: 'nothing_to_reset' }
  }
  if (root['ok'] === true) return { code: 'reset', ...(windows !== undefined ? { windows } : {}) }
  return { code: 'unknown', ...(windows !== undefined ? { windows } : {}) }
}

/** 从 `/wham/usage` 响应统计当前实际存在的限流窗口数量。 */
export function countCodexUsageWindows(payload: unknown): number {
  const root = asRecord(payload)
  const data = asRecord(root['data'])
  const rate = asRecord(
    root['rate_limit'] ?? root['rateLimit'] ?? data['rate_limit'] ?? data['rateLimit'],
  )
  const candidates = [
    rate['primary_window'],
    rate['secondary_window'],
    rate['primary'],
    rate['secondary'],
    root['primary_window'],
    root['secondary_window'],
    data['primary_window'],
    data['secondary_window'],
  ]
  let count = 0
  for (const item of candidates) {
    if (item !== null && item !== undefined && typeof item === 'object') count += 1
  }
  const windows = rate['windows'] ?? root['windows'] ?? data['windows']
  if (Array.isArray(windows)) {
    for (const item of windows) {
      if (item !== null && item !== undefined && typeof item === 'object') count += 1
    }
  } else if (windows && typeof windows === 'object') {
    for (const value of Object.values(windows as JsonRecord)) {
      if (value !== null && value !== undefined && typeof value === 'object') count += 1
    }
  }
  return count
}

export function codexResetHeaders(accessToken: string, accountId?: string): Record<string, string> {
  const headers: Record<string, string> = {
    authorization: `Bearer ${accessToken}`,
    accept: 'application/json',
    originator: 'codex_cli_rs',
  }
  if (accountId) headers['chatgpt-account-id'] = accountId
  return headers
}

async function readUpstream(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<{ data: unknown; status: number }> {
  let res: Response
  try {
    res = await fetchImpl(url, init)
  } catch (err) {
    throw new MagpieCodexResetError(
      `Codex 厂商接口不可达：${err instanceof Error ? err.message : String(err)}`,
      502,
      'codex_reset_upstream_unreachable',
    )
  }
  const raw = await res.text().catch(() => '')
  let data: unknown = null
  if (raw) {
    try {
      data = JSON.parse(raw)
    } catch {
      data = null
    }
  }
  if (res.status === 401 || res.status === 403) {
    throw new MagpieCodexResetError(
      'Codex 账号凭证失效或无权调用重置接口，请重新登录该账号',
      502,
      'codex_reset_upstream_unauthorized',
    )
  }
  if (res.status === 429) {
    throw new MagpieCodexResetError(
      'Codex 厂商限流，请稍后再试',
      429,
      'codex_reset_upstream_rate_limited',
    )
  }
  if (!res.ok) {
    throw new MagpieCodexResetError(
      `Codex 厂商接口返回 HTTP ${res.status}`,
      502,
      'codex_reset_upstream_error',
    )
  }
  return { data, status: res.status }
}

/** 使用已解析的账号凭据调用厂商接口完成一次真实重置（仅在确实选中可用 credit 时消费）。 */
export async function resetCodexAccountViaVendor(
  account: CodexAccountCredentials,
  requestedCreditId?: string,
  deps: CodexVendorDeps = {},
): Promise<JsonRecord> {
  const token = text(account.accessToken)
  if (!token) {
    return { code: 'nothing_to_reset' }
  }
  const fetchImpl = deps.fetchImpl ?? fetch
  const base = (deps.backendBase ?? 'https://chatgpt.com/backend-api').replace(/\/+$/, '')
  const now = deps.now ?? Date.now()
  const headers = codexResetHeaders(token, account.accountId)
  const listed = await readUpstream(fetchImpl, `${base}/wham/rate-limit-reset-credits`, {
    method: 'GET',
    headers,
  })
  const credits = extractCodexCredits(listed.data)
  const picked = pickCodexResetCredit(credits, requestedCreditId, now)
  if (!picked.selected) return { code: 'no_credit' }

  const body: JsonRecord = { redeem_request_id: (deps.uuid ?? randomUUID)() }
  if (picked.creditId) body['credit_id'] = picked.creditId
  const consumed = await readUpstream(fetchImpl, `${base}/wham/rate-limit-reset-credits/consume`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const outcome = extractCodexConsumeOutcome(consumed.data)
  if (outcome.code === 'no_credit') return { code: 'no_credit' }
  if (outcome.code === 'nothing_to_reset') return { code: 'nothing_to_reset' }
  if (outcome.code === 'unknown') {
    throw new MagpieCodexResetError(
      'Codex 厂商返回了无法识别的重置结果，可能已消费额度，请先核对账号额度再决定是否重试',
      502,
      'codex_reset_unconfirmed',
    )
  }
  let windows = outcome.windows
  if (windows === undefined) {
    try {
      const usage = await readUpstream(fetchImpl, `${base}/wham/usage`, { method: 'GET', headers })
      windows = countCodexUsageWindows(usage.data)
    } catch {
      windows = 0
    }
  }
  return { code: 'reset', windows }
}

function metadataEmail(row: {
  name: string
  uid: string
  extraMetadata: unknown
  secrets?: JsonRecord
}): string[] {
  const extra = asRecord(row.extraMetadata)
  const candidates = [
    row.name,
    row.uid,
    extra['email'],
    extra['accountEmail'],
    extra['account_email'],
    extra['user'],
    extra['alias'],
    row.secrets?.['email'],
  ]
  return candidates.map((v) => text(v).toLowerCase()).filter(Boolean)
}

/** 按邮箱在平台 Codex 账号池中查找可用的 OAuth 账号并解密凭据（仅服务内部使用，不回传令牌）。 */
export async function findCodexAccountPoolForEmail(
  email: string,
): Promise<CodexAccountCredentials | null> {
  const wanted = text(email).toLowerCase()
  if (!wanted) return null
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(eq(aiRelayAccountPool.providerCode, 'codex'))
  for (const row of rows) {
    let creds: ReturnType<typeof decryptAccountCredentials>
    try {
      creds = decryptAccountCredentials(row)
    } catch {
      continue
    }
    const emails = metadataEmail({ ...row, secrets: creds.secrets })
    if (!emails.includes(wanted)) continue
    const accountIdRaw = text(creds.secrets['accountId'] ?? creds.secrets['account_id'])
    const accountId = accountIdRaw || (row.uid.startsWith('auto:') ? '' : row.uid)
    return {
      rowId: row.id,
      label: row.name,
      accessToken: creds.token,
      ...(accountId ? { accountId } : {}),
    }
  }
  return null
}

export const __test__ = {
  extractCodexCredits,
  pickCodexResetCredit,
  extractCodexConsumeOutcome,
  countCodexUsageWindows,
  codexResetHeaders,
  metadataEmail,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
