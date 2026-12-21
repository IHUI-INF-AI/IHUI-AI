// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Management API `signin` 登录会话（2026-12-21，第 172 批）。
 *
 * 把平台已有的「桌面内置浏览器登录 + 账号池导入」接入 Magpie 兼容的 signin 流程：
 *  - 会话只保存在本进程内存（10 分钟过期，随机 id 不可猜），不落盘明文凭据；
 *  - 登录成功后由桌面内置浏览器探针把账号载荷回调到 callback，本服务统一调用
 *    `importAccounts(provider, accounts, null, { preserveMissingRefresh: true })`
 *    写入运营号池（owner_user_id 为空，与 Magpie Management API 其余账号视图一致）；
 *  - 会话视图绝不包含 token / cookie / 密码；只返回状态、导入计数与错误摘要。
 */
import { randomBytes } from 'node:crypto'
import { RELAY_WEB_LOGIN_URLS } from '@ihui/shared'
import { isRelayProviderCode, type RelayProviderCode } from './relay-account-format.js'
import {
  importAccounts,
  type ImportAccountInput,
  type ImportBatchResult,
} from './relay-account-pool-service.js'
import { MagpieAdminError } from './relay-magpie-admin-auth.js'

export const MAGPIE_SIGNIN_TTL_MS = 10 * 60 * 1000
const MAX_SESSIONS = 100
const MAX_IMPORT_ACCOUNTS = 20

export type MagpieSignInStatus = 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'expired'

export interface MagpieSignInSummary {
  providerCode: RelayProviderCode
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
}

export interface MagpieSignInSessionView {
  id: string
  agent: RelayProviderCode
  status: MagpieSignInStatus
  url: string | null
  createdAt: string
  expiresAt: string
  result?: MagpieSignInSummary
  error?: string
  errorCode?: string
}

interface MagpieSignInSession {
  id: string
  agent: RelayProviderCode
  ownerUserId: string | null
  status: MagpieSignInStatus
  createdAtMs: number
  expiresAtMs: number
  result?: MagpieSignInSummary
  error?: string
  errorCode?: string
}

const sessions = new Map<string, MagpieSignInSession>()

function loginUrlOf(agent: RelayProviderCode): string | null {
  if (agent === 'trae') return RELAY_WEB_LOGIN_URLS.trae
  if (agent === 'workbuddy') return RELAY_WEB_LOGIN_URLS.workbuddy
  return null
}

function pruneSessions(now: number): void {
  for (const [id, s] of sessions) {
    if (s.status === 'pending' && s.expiresAtMs <= now) {
      s.status = 'expired'
      s.error = '登录会话已过期'
      s.errorCode = 'signin_expired'
    }
    // 过期或结束的会话保留 5 分钟供状态查询，之后清理。
    if (s.status !== 'pending' && s.expiresAtMs + 5 * 60 * 1000 <= now) {
      sessions.delete(id)
    }
  }
  if (sessions.size >= MAX_SESSIONS) {
    const ended = [...sessions.values()].filter((s) => s.status !== 'pending')
    if (ended.length > 0) {
      sessions.delete(ended[0]!.id)
    }
  }
}

function viewOf(s: MagpieSignInSession): MagpieSignInSessionView {
  return {
    id: s.id,
    agent: s.agent,
    status: s.status,
    url: loginUrlOf(s.agent),
    createdAt: new Date(s.createdAtMs).toISOString(),
    expiresAt: new Date(s.expiresAtMs).toISOString(),
    ...(s.result ? { result: s.result } : {}),
    ...(s.error ? { error: s.error } : {}),
    ...(s.errorCode ? { errorCode: s.errorCode } : {}),
  }
}

function getOwnedSession(id: string, ownerUserId?: string | null): MagpieSignInSession {
  const key = String(id ?? '').trim()
  if (!key) throw new MagpieAdminError('缺少登录会话 id', 400, 'signin_id_required')
  const now = Date.now()
  pruneSessions(now)
  const s = sessions.get(key)
  if (!s) throw new MagpieAdminError(`登录会话不存在：${key}`, 404, 'signin_not_found')
  if (s.ownerUserId && ownerUserId && s.ownerUserId !== ownerUserId) {
    throw new MagpieAdminError(`登录会话不存在：${key}`, 404, 'signin_not_found')
  }
  return s
}

/** 创建登录会话：只接受平台号池已登记 provider，不伪造不支持的智能体。 */
export async function startMagpieSignIn(
  bodyRaw: Record<string, unknown>,
  ownerUserId?: string | null,
): Promise<MagpieSignInSessionView> {
  const agentRaw = String(bodyRaw?.agent ?? '')
    .trim()
    .toLowerCase()
  if (!agentRaw) throw new MagpieAdminError('缺少智能体 id', 400, 'agent_required')
  if (!isRelayProviderCode(agentRaw)) {
    throw new MagpieAdminError(
      `平台号池未登记智能体：${agentRaw}，无法创建登录会话`,
      400,
      'signin_not_supported',
    )
  }
  const now = Date.now()
  pruneSessions(now)
  const id = `signin_${randomBytes(12).toString('hex')}`
  const s: MagpieSignInSession = {
    id,
    agent: agentRaw,
    ownerUserId: ownerUserId ?? null,
    status: 'pending',
    createdAtMs: now,
    expiresAtMs: now + MAGPIE_SIGNIN_TTL_MS,
  }
  sessions.set(id, s)
  return viewOf(s)
}

export async function getMagpieSignInStatus(
  id: string,
  ownerUserId?: string | null,
): Promise<MagpieSignInSessionView> {
  const s = getOwnedSession(id, ownerUserId)
  if (s.status === 'pending' && s.expiresAtMs <= Date.now()) {
    s.status = 'expired'
    s.error = '登录会话已过期'
    s.errorCode = 'signin_expired'
  }
  return viewOf(s)
}

/** 列出当前调用者最近的登录会话（管理面板展示用）。 */
export function listMagpieSignInSessions(
  ownerUserId?: string | null,
  limit = 10,
): MagpieSignInSessionView[] {
  pruneSessions(Date.now())
  return [...sessions.values()]
    .filter((s) => !s.ownerUserId || !ownerUserId || s.ownerUserId === ownerUserId)
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, Math.max(1, Math.min(50, limit)))
    .map(viewOf)
}

/** 取消会话（幂等）：不存在或不属于调用者时静默忽略，保持 Magpie 204 语义。 */
export function cancelMagpieSignIn(id: string, ownerUserId?: string | null): void {
  const key = String(id ?? '').trim()
  if (!key) return
  pruneSessions(Date.now())
  const s = sessions.get(key)
  if (!s) return
  if (s.ownerUserId && ownerUserId && s.ownerUserId !== ownerUserId) return
  if (s.status === 'pending') {
    s.status = 'cancelled'
    s.error = '登录会话已取消'
    s.errorCode = 'signin_cancelled'
  }
}

function extractAccounts(bodyRaw: Record<string, unknown>): ImportAccountInput[] {
  const body = bodyRaw ?? {}
  const list: unknown[] = Array.isArray(body.accounts)
    ? body.accounts
    : body.account && typeof body.account === 'object'
      ? [body.account]
      : []
  if (list.length === 0) {
    throw new MagpieAdminError(
      '登录回调缺少账号载荷（account 或 accounts）',
      400,
      'signin_account_required',
    )
  }
  if (list.length > MAX_IMPORT_ACCOUNTS) {
    throw new MagpieAdminError(
      `单次登录回调最多导入 ${MAX_IMPORT_ACCOUNTS} 个账号`,
      400,
      'signin_accounts_limit',
    )
  }
  return list.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new MagpieAdminError(
        `第 ${index + 1} 个账号载荷不是对象`,
        400,
        'signin_account_invalid',
      )
    }
    return item as ImportAccountInput
  })
}

/** 登录回调：把内置浏览器探针捕获到的账号写入运营号池。 */
export async function submitMagpieSignInCallback(
  id: string,
  bodyRaw: Record<string, unknown>,
  ownerUserId?: string | null,
): Promise<MagpieSignInSessionView> {
  const s = getOwnedSession(id, ownerUserId)
  if (s.status === 'pending' && s.expiresAtMs <= Date.now()) {
    s.status = 'expired'
    s.error = '登录会话已过期'
    s.errorCode = 'signin_expired'
  }
  if (s.status !== 'pending') {
    const code = s.status === 'expired' ? 'signin_expired' : 'signin_not_pending'
    throw new MagpieAdminError(
      code === 'signin_expired' ? '登录会话已过期' : `登录会话当前状态为 ${s.status}，不能提交回调`,
      code === 'signin_expired' ? 410 : 409,
      code,
    )
  }
  const accounts = extractAccounts(bodyRaw)
  let batch: ImportBatchResult
  try {
    batch = await importAccounts(s.agent, accounts, null, { preserveMissingRefresh: true })
  } catch (err) {
    s.status = 'failed'
    s.error = '写入账号池失败'
    s.errorCode = 'signin_import_failed'
    throw new MagpieAdminError(
      `写入账号池失败：${err instanceof Error ? err.message : String(err)}`,
      500,
      'signin_import_failed',
    )
  }
  const summary: MagpieSignInSummary = {
    providerCode: s.agent,
    total: batch.total,
    imported: batch.imported,
    updated: batch.updated,
    skipped: batch.skipped,
    failed: batch.failed,
  }
  s.result = summary
  if (summary.imported + summary.updated === 0) {
    const firstReason =
      batch.items.find((item) => item.status === 'failed' && item.reason)?.reason ??
      '账号未通过号池校验'
    s.status = 'failed'
    s.error = firstReason
    s.errorCode = 'signin_account_rejected'
    throw new MagpieAdminError(firstReason, 400, 'signin_account_rejected')
  }
  s.status = 'succeeded'
  delete s.error
  delete s.errorCode
  return viewOf(s)
}

/** 仅测试用：清空进程内登录会话。 */
export function resetMagpieSignInSessionsForTests(): void {
  sessions.clear()
}

/** 仅测试用：直接写入过期时间模拟会话到期。 */
export function expireMagpieSignInSessionForTests(id: string): void {
  const s = sessions.get(id)
  if (s) s.expiresAtMs = Date.now() - 1
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
