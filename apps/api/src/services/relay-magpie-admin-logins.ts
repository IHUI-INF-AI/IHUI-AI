// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠
import { and, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { aiRelayAccountPool, aiRelayAccountUsageLedger } from '@ihui/database'
import { db } from '../db/index.js'
import { MagpieAdminError } from './relay-magpie-admin-auth.js'
import {
  accountExtra,
  reloadProvidersState,
  toJsonRecord,
  type JsonRecord,
} from './relay-magpie-admin-providers.js'

type AccountRow = typeof aiRelayAccountPool.$inferSelect

function agentOf(body: JsonRecord): string {
  return String(body.agent ?? body.provider ?? '').trim()
}

function userRefOf(body: JsonRecord): string {
  return String(body.user ?? body.ref ?? body.account ?? body.id ?? '').trim()
}

async function sweepExpiredAccountOffs(): Promise<void> {
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(isNull(aiRelayAccountPool.ownerUserId))
  for (const row of rows) {
    const meta = accountExtra(row)
    const until = typeof meta.offUntil === 'string' ? Date.parse(meta.offUntil) : NaN
    if (Number.isFinite(until) && until <= Date.now()) {
      const next = { ...meta }
      delete next.offUntil
      await db
        .update(aiRelayAccountPool)
        .set({
          isEnabled: true,
          tempUnschedulable: false,
          extraMetadata: next,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayAccountPool.id, row.id))
    }
  }
}

async function findAccount(agent: string, ref: string): Promise<AccountRow> {
  if (!ref) throw new MagpieAdminError('缺少账号标识', 400, 'account_ref_required')
  const conds = [isNull(aiRelayAccountPool.ownerUserId)]
  if (agent) conds.push(eq(aiRelayAccountPool.providerCode, agent))
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(and(...conds))
  const match = rows.find((row) => {
    const meta = accountExtra(row)
    const alias = typeof meta.alias === 'string' ? meta.alias : ''
    return row.id === ref || row.uid === ref || row.name === ref || (alias && alias === ref)
  })
  if (!match) throw new MagpieAdminError(`找不到账号：${ref}`, 404, 'account_not_found')
  return match
}

async function accountState(agent: string, extras: JsonRecord = {}): Promise<JsonRecord> {
  const state = await reloadProvidersState()
  return {
    ...state,
    provider: agent ? state.providers.find((p) => p.id === agent) : undefined,
    ...extras,
  }
}

export interface LoginUsageRow {
  agent: string
  provider: string
  id: string
  uid: string
  user: string
  name: string
  icon: string
  on: boolean
  enabled: boolean
  weight: number
  priority: number
  healthStatus: string
  tokenExpiresAt?: string
  lastUsedAt?: string
  accessOnly: boolean
  windows: unknown[]
  cap?: number
  windowCaps?: unknown
  usage24h: {
    calls: number
    ok: number
    failed: number
    failRate: number
    promptTokens: number
    completionTokens: number
    totalTokens: number
    latencyMs: number
  }
}

export async function listMagpieLoginUsage(agent: string): Promise<LoginUsageRow[]> {
  await sweepExpiredAccountOffs()
  const conds = [isNull(aiRelayAccountPool.ownerUserId)]
  if (agent) conds.push(eq(aiRelayAccountPool.providerCode, agent))
  const accounts = await db
    .select()
    .from(aiRelayAccountPool)
    .where(and(...conds))
    .orderBy(
      aiRelayAccountPool.providerCode,
      aiRelayAccountPool.priority,
      aiRelayAccountPool.createdAt,
    )
  if (accounts.length === 0) return []
  const ids = accounts.map((a) => a.id)
  const since = new Date(Date.now() - 24 * 3600_000)
  const ledger = await db
    .select({
      accountId: aiRelayAccountUsageLedger.accountId,
      calls: sql<number>`count(*)::int`,
      ok: sql<number>`coalesce(sum(case when ${aiRelayAccountUsageLedger.ok} then 1 else 0 end), 0)::int`,
      promptTokens: sql<number>`coalesce(sum(${aiRelayAccountUsageLedger.promptTokens}), 0)::int`,
      completionTokens: sql<number>`coalesce(sum(${aiRelayAccountUsageLedger.completionTokens}), 0)::int`,
      latencyMs: sql<number>`coalesce(sum(${aiRelayAccountUsageLedger.latencyMs}), 0)::bigint`,
    })
    .from(aiRelayAccountUsageLedger)
    .where(
      and(
        inArray(aiRelayAccountUsageLedger.accountId, ids),
        gte(aiRelayAccountUsageLedger.ts, since),
      ),
    )
    .groupBy(aiRelayAccountUsageLedger.accountId)
  const usage = new Map(ledger.map((row) => [row.accountId, row]))
  return accounts.map((row) => {
    const meta = accountExtra(row)
    const offUntil = typeof meta.offUntil === 'string' ? Date.parse(meta.offUntil) : NaN
    const off =
      !row.isEnabled ||
      row.tempUnschedulable ||
      (Number.isFinite(offUntil) && offUntil > Date.now())
    const stat = usage.get(row.id)
    const calls = Number(stat?.calls ?? 0)
    const ok = Number(stat?.ok ?? 0)
    const alias = typeof meta.alias === 'string' && meta.alias ? meta.alias : row.name
    const promptTokens = Number(stat?.promptTokens ?? 0)
    const completionTokens = Number(stat?.completionTokens ?? 0)
    return {
      agent: row.providerCode,
      provider: row.providerCode,
      id: row.id,
      uid: row.uid,
      user: row.name,
      name: alias,
      icon: '',
      on: !off,
      enabled: row.isEnabled,
      weight: row.weight,
      priority: row.priority,
      healthStatus: row.healthStatus,
      tokenExpiresAt: row.tokenExpiresAt?.toISOString(),
      lastUsedAt: row.lastUsedAt?.toISOString(),
      accessOnly: Boolean(meta.accessOnly),
      windows: Array.isArray(meta.windows) ? meta.windows : [],
      cap: typeof meta.cap === 'number' ? meta.cap : undefined,
      windowCaps: meta.windowCaps,
      usage24h: {
        calls,
        ok,
        failed: calls - ok,
        failRate: calls > 0 ? Number(((calls - ok) / calls).toFixed(4)) : 0,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        latencyMs: Number(stat?.latencyMs ?? 0),
      },
    }
  })
}

/** 网关 Key 限额可跟随的订阅窗口（源自全局账号池 extraMetadata.windows 的真实读数）。 */
export async function listMagpieAccountWindows(): Promise<{ windows: JsonRecord[] }> {
  const rows = await db
    .select()
    .from(aiRelayAccountPool)
    .where(and(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.isEnabled, true)))
  const windows: JsonRecord[] = []
  for (const row of rows) {
    const meta = accountExtra(row)
    const list = Array.isArray(meta.windows) ? meta.windows : []
    const alias = typeof meta.alias === 'string' && meta.alias ? meta.alias : row.name
    for (const item of list) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      windows.push({
        ...(item as JsonRecord),
        agent: row.providerCode,
        accountId: row.id,
        account: alias,
      })
    }
  }
  return { windows }
}

export async function handleMagpieLoginAction(
  action: string,
  bodyRaw: Record<string, unknown>,
): Promise<JsonRecord> {
  const body = toJsonRecord(bodyRaw)
  await sweepExpiredAccountOffs()
  const agent = agentOf(body)
  switch (action) {
    case 'forget-many': {
      const raw = Array.isArray(body.refs)
        ? body.refs
        : Array.isArray(body.users)
          ? body.users
          : Array.isArray(body.ids)
            ? body.ids
            : []
      const refs = raw.map((v) => String(v ?? '').trim()).filter(Boolean)
      let removed = 0
      for (const ref of refs) {
        try {
          const row = await findAccount(agent, ref)
          await db.delete(aiRelayAccountPool).where(eq(aiRelayAccountPool.id, row.id))
          removed += 1
        } catch (err) {
          if (err instanceof MagpieAdminError && err.code === 'account_not_found') continue
          throw err
        }
      }
      return accountState(agent, { removed })
    }
    case 'switch': {
      const ref = userRefOf(body)
      const row = await findAccount(agent, ref)
      const conds = [isNull(aiRelayAccountPool.ownerUserId)]
      if (row.providerCode) conds.push(eq(aiRelayAccountPool.providerCode, row.providerCode))
      const peers = await db
        .select({ priority: aiRelayAccountPool.priority })
        .from(aiRelayAccountPool)
        .where(and(...conds))
      const min = peers.reduce((acc, p) => Math.min(acc, p.priority), Infinity)
      const nextPriority = Number.isFinite(min) ? min - 1 : 0
      await db
        .update(aiRelayAccountPool)
        .set({ priority: nextPriority, updatedAt: new Date() })
        .where(eq(aiRelayAccountPool.id, row.id))
      return accountState(row.providerCode, {
        switched: row.id,
        agyPick: null,
      })
    }
    case 'forget': {
      const ref = userRefOf(body)
      const row = await findAccount(agent, ref)
      await db.delete(aiRelayAccountPool).where(eq(aiRelayAccountPool.id, row.id))
      return accountState(row.providerCode)
    }
    case 'on':
    case 'off': {
      const ref = userRefOf(body)
      const row = await findAccount(agent, ref)
      const meta = { ...accountExtra(row) }
      let isEnabled = action === 'on'
      let tempUnschedulable = false
      if (action === 'on') {
        delete meta.offUntil
      } else {
        const hours = Number(body.hours ?? 0)
        if (Number.isFinite(hours) && hours > 0) {
          meta.offUntil = new Date(Date.now() + hours * 3600_000).toISOString()
        } else {
          delete meta.offUntil
        }
        isEnabled = false
        tempUnschedulable = true
      }
      await db
        .update(aiRelayAccountPool)
        .set({
          isEnabled,
          tempUnschedulable,
          extraMetadata: meta,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      return accountState(row.providerCode)
    }
    case 'access-only':
    case 'renewed': {
      const ref = userRefOf(body)
      const row = await findAccount(agent, ref)
      const meta = { ...accountExtra(row) }
      const accessOnly = action === 'access-only'
      if (accessOnly) meta.accessOnly = true
      else delete meta.accessOnly
      await db
        .update(aiRelayAccountPool)
        .set({ extraMetadata: meta, updatedAt: new Date() })
        .where(eq(aiRelayAccountPool.id, row.id))
      return accountState(row.providerCode)
    }
    case 'pi':
    case 'pi-off': {
      if (agent !== 'codex') {
        throw new MagpieAdminError(
          '只有 ChatGPT 账号可设置 pi 登录',
          400,
          'pi_login_requires_codex',
        )
      }
      const ref = userRefOf(body)
      const row = await findAccount(agent, ref)
      const meta = { ...accountExtra(row) }
      if (action === 'pi') meta.piLogin = true
      else delete meta.piLogin
      await db
        .update(aiRelayAccountPool)
        .set({ extraMetadata: meta, updatedAt: new Date() })
        .where(eq(aiRelayAccountPool.id, row.id))
      return accountState(row.providerCode)
    }
    default:
      throw new MagpieAdminError(`未知的登录操作：${action}`, 404, 'not_found')
  }
}

export async function startMagpieSignIn(bodyRaw: Record<string, unknown>): Promise<never> {
  const body = toJsonRecord(bodyRaw)
  const agent = String(body.agent ?? '').trim()
  if (!agent) throw new MagpieAdminError('缺少智能体 id', 400, 'agent_required')
  throw new MagpieAdminError(
    '当前平台未接入该智能体的浏览器 OAuth 登录流程，请使用账号池导入或 API Key',
    400,
    'signin_not_supported',
  )
}

export async function getMagpieSignInStatus(id: string): Promise<never> {
  throw new MagpieAdminError(`登录会话不存在：${id}`, 404, 'signin_not_found')
}

export function cancelMagpieSignIn(_id: string): void {
  // 当前没有可取消的 OAuth 登录会话；与 Magpie 行为一致，返回 204。
}

export async function submitMagpieSignInCallback(
  id: string,
  _body: Record<string, unknown>,
): Promise<never> {
  throw new MagpieAdminError(`登录会话不存在：${id}`, 404, 'signin_not_found')
}
