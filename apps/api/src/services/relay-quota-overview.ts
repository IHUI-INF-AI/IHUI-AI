// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 配额总览服务（2026-12-20 立，对标 Magpie `magpie quota`）。
 *
 * 把两张池表折成一份「还剩多少」的只读视图：
 * - 账号池（ai_relay_account_pool）：按 provider 的账号总数 / 启用数 / 可调度数
 *   （复用 foldRelayAccountCapacity 唯一口径）、extraMetadata 里的积分（creditOfRow 唯一口径），
 *   以及 24 小时内到期的票数（tokenExpiresAt）。
 * - API key 池（ai_relay_key_pool）：按 provider 的 key 总数 / 启用数 / 可调度数 + 余额
 *   （balanceCents；< 0 记为不限额度）。
 *
 * 查询失败直接上抛（路由层 500）——不把「没查到」折成「空池」。
 */
import { aiRelayAccountPool, aiRelayKeyPool } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { creditOfRow } from './relay-pool-policy.js'
import { foldRelayAccountCapacity, foldRelayPoolCapacity } from './relay-pool-stats-service.js'

export interface QuotaOverviewAccountProvider {
  providerCode: string
  accounts: { total: number; enabled: number; schedulable: number }
  credit: {
    known: number
    unknown: number
    remainingTotal: number | null
    minRemaining: number | null
  }
  expiringIn24h: number
}

export interface QuotaOverviewKeyProvider {
  providerCode: string
  keys: { total: number; enabled: number; schedulable: number }
}

export interface RelayQuotaOverview {
  generatedAt: string
  accounts: QuotaOverviewAccountProvider[]
  keyPool: {
    providers: QuotaOverviewKeyProvider[]
    balance: { known: number; unlimited: number; totalCents: number | null }
  }
}

const DAY_MS = 24 * 3600 * 1000

export async function getRelayQuotaOverview(): Promise<RelayQuotaOverview> {
  const [accountRows, keyRows] = await Promise.all([
    dbRead
      .select({
        id: aiRelayAccountPool.id,
        providerCode: aiRelayAccountPool.providerCode,
        priority: aiRelayAccountPool.priority,
        weight: aiRelayAccountPool.weight,
        lastUsedAt: aiRelayAccountPool.lastUsedAt,
        tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
        isEnabled: aiRelayAccountPool.isEnabled,
        tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
        healthStatus: aiRelayAccountPool.healthStatus,
        extraMetadata: aiRelayAccountPool.extraMetadata,
      })
      .from(aiRelayAccountPool),
    dbRead
      .select({
        providerCode: aiRelayKeyPool.providerCode,
        isEnabled: aiRelayKeyPool.isEnabled,
        tempUnschedulable: aiRelayKeyPool.tempUnschedulable,
        balanceCents: aiRelayKeyPool.balanceCents,
      })
      .from(aiRelayKeyPool),
  ])

  const now = Date.now()
  const capacity = foldRelayAccountCapacity(accountRows)

  const creditByProvider = new Map<
    string,
    { known: number; unknown: number; sum: number; min: number | null; expiring: number }
  >()
  for (const row of accountRows) {
    const bucket = creditByProvider.get(row.providerCode) ?? {
      known: 0,
      unknown: 0,
      sum: 0,
      min: null,
      expiring: 0,
    }
    const credit = creditOfRow(row)
    if (credit === null) bucket.unknown++
    else {
      bucket.known++
      bucket.sum += credit
      bucket.min = bucket.min === null ? credit : Math.min(bucket.min, credit)
    }
    const expiresAt = row.tokenExpiresAt?.getTime()
    if (expiresAt && expiresAt > now && expiresAt - now <= DAY_MS) bucket.expiring++
    creditByProvider.set(row.providerCode, bucket)
  }

  const accounts: QuotaOverviewAccountProvider[] = capacity.map((c) => {
    const b = creditByProvider.get(c.providerCode) ?? {
      known: 0,
      unknown: 0,
      sum: 0,
      min: null,
      expiring: 0,
    }
    return {
      providerCode: c.providerCode,
      accounts: { total: c.totalRows, enabled: c.enabledRows, schedulable: c.schedulableRows },
      credit: {
        known: b.known,
        unknown: b.unknown,
        remainingTotal: b.known > 0 ? b.sum : null,
        minRemaining: b.min,
      },
      expiringIn24h: b.expiring,
    }
  })

  const keyCapacity = foldRelayPoolCapacity(keyRows)
  let known = 0
  let unlimited = 0
  let totalCents = 0
  for (const row of keyRows) {
    const v = row.balanceCents
    if (v === null || v === undefined) continue
    if (v < 0) {
      unlimited++
      continue
    }
    known++
    totalCents += v
  }

  return {
    generatedAt: new Date().toISOString(),
    accounts,
    keyPool: {
      providers: keyCapacity.map((c) => ({
        providerCode: c.providerCode,
        keys: { total: c.totalRows, enabled: c.enabledRows, schedulable: c.schedulableRows },
      })),
      balance: { known, unlimited, totalCents: known > 0 ? totalCents : null },
    },
  }
}