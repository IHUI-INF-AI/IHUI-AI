// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Trae 上游目录自动同步(每 15 分钟)。
 *
 * 数据源(2026-12-20 改直连):直接调用 Trae IDE 云端接口 batch_get_detail_param,
 * 从号池启用账号采样(默认最多取 3 个成功账号合并),获取最新真实模型目录/倍率/
 * 错峰折扣/上下文/工具能力/多模态;不读取本机 state.vscdb 客户端缓存。
 *
 * 落库纪律:
 *   - 已有行:仅在数值变化时更新倍率/上下文/工具能力(不碰 enabled / is_relay_public / 定价)
 *   - 缺失行:只登记不启用(enabled=false,isRelayPublic=false),沿用全收费闸门
 * 上游取不到 ⇒ 明确返回 ok=false,绝不拿推断值或本机旧缓存覆盖 DB。
 */
import { stopScheduledTask } from './scheduled-task-control.js'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import cron, { type ScheduledTask } from 'node-cron'
import { and, asc, eq } from 'drizzle-orm'

import { db } from '../db/index.js'
import { aiModelConfig, aiModelConfigModels, aiRelayAccountPool } from '@ihui/database'
import { logger } from '../utils/logger.js'
import { decryptAccountCredentials } from '../services/relay-account-pool-service.js'
import {
  fetchTraeUpstreamCatalog,
  mergeTraeCatalogEntries,
  type TraeUpstreamModelEntry,
} from '../services/upstream-adapters/trae-upstream-catalog.js'
import { inferPointsMultiplier } from '../services/points-multiplier.js'
import { isPointsMultiplierLocked } from './relay-models-sync.js'
import { classifyModelKind, shouldDisableOnMissingCost } from '../services/model-kind-classifier.js'

export interface TraeUpstreamCatalogSyncStats {
  ok: boolean
  catalogCount: number
  configId: number | null
  accountsTried: number
  accountsOk: number
  updated: number
  inserted: number
  unchanged: number
  failed: number
  errors: string[]
}

export interface TraeUpstreamCatalogSyncOptions {
  /** 测试注入:直接给目录,不访问上游/本机 */
  catalog?: TraeUpstreamModelEntry[] | null
  configId?: number
  readCatalog?: () => Promise<TraeUpstreamModelEntry[] | null>
}

function toDbPoints(rate: number): number {
  return Math.max(0, Math.min(999.99, Math.round(rate * 100) / 100))
}

function sameNumber(a: unknown, b: number | null): boolean {
  if (b === null) return a === null || a === undefined
  return Number(a) === b
}

/**
 * 从号池取启用 Trae 账号 → 直连云端目录 → 合并多账号视角。
 * 返回 null 表示本轮一个账号都没成功(如实失败,不回落本机缓存)。
 */
export async function readTraeUpstreamCatalogFromPool(
  options: {
    maxAccounts?: number
    maxAttempts?: number
    now?: number
    fetchImpl?: typeof fetch
    endpoint?: string
  } = {},
): Promise<{
  entries: TraeUpstreamModelEntry[]
  accountsTried: number
  accountsOk: number
} | null> {
  const maxAccounts = Math.max(
    1,
    Math.min(5, options.maxAccounts ?? (Number(process.env.TRAE_CATALOG_SAMPLE_ACCOUNTS) || 3)),
  )
  const maxAttempts = Math.max(
    maxAccounts,
    Math.min(12, options.maxAttempts ?? (Number(process.env.TRAE_CATALOG_SAMPLE_ATTEMPTS) || 8)),
  )
  const accounts = await db
    .select({
      id: aiRelayAccountPool.id,
      uid: aiRelayAccountPool.uid,
      tokenEnc: aiRelayAccountPool.tokenEnc,
      refreshTokenEnc: aiRelayAccountPool.refreshTokenEnc,
      cookiesEnc: aiRelayAccountPool.cookiesEnc,
      secretsEnc: aiRelayAccountPool.secretsEnc,
      deviceId: aiRelayAccountPool.deviceId,
      machineId: aiRelayAccountPool.machineId,
    })
    .from(aiRelayAccountPool)
    .where(and(eq(aiRelayAccountPool.providerCode, 'trae'), eq(aiRelayAccountPool.isEnabled, true)))
    .orderBy(asc(aiRelayAccountPool.priority), asc(aiRelayAccountPool.id))
    .limit(maxAttempts)

  if (accounts.length === 0) return null

  const lists: TraeUpstreamModelEntry[][] = []
  let tried = 0
  let ok = 0
  for (const row of accounts) {
    if (ok >= maxAccounts) break
    tried += 1
    try {
      const credentials = decryptAccountCredentials(row as never)
      if (!credentials.token) throw new Error('缺少 access token')
      const result = await fetchTraeUpstreamCatalog(
        {
          uid: row.uid,
          token: credentials.token,
          deviceId: row.deviceId,
          machineId: row.machineId,
        },
        { fetchImpl: options.fetchImpl, endpoint: options.endpoint, now: options.now },
      )
      lists.push(result.entries)
      ok += 1
    } catch (err) {
      const reason = errorMessage(err)
      logger.debug(
        `[trae-upstream-catalog-sync] account ${row.uid} fetch failed: ${reason.slice(0, 160)}`,
      )
    }
  }
  if (lists.length === 0) return null
  return {
    entries: mergeTraeCatalogEntries(lists),
    accountsTried: tried,
    accountsOk: ok,
  }
}

export async function syncTraeUpstreamCatalog(
  options: TraeUpstreamCatalogSyncOptions = {},
): Promise<TraeUpstreamCatalogSyncStats> {
  const stats: TraeUpstreamCatalogSyncStats = {
    ok: false,
    catalogCount: 0,
    configId: options.configId ?? null,
    accountsTried: 0,
    accountsOk: 0,
    updated: 0,
    inserted: 0,
    unchanged: 0,
    failed: 0,
    errors: [],
  }
  let entries: TraeUpstreamModelEntry[] | null
  try {
    if (options.catalog !== undefined) {
      entries = options.catalog
    } else if (options.readCatalog) {
      entries = await options.readCatalog()
    } else {
      const pooled = await readTraeUpstreamCatalogFromPool()
      if (pooled) {
        entries = pooled.entries
        stats.accountsTried = pooled.accountsTried
        stats.accountsOk = pooled.accountsOk
      } else {
        entries = null
      }
    }
  } catch (err) {
    stats.errors.push(errorMessage(err))
    return stats
  }
  if (!entries || entries.length === 0) {
    stats.errors.push('Trae 云端模型目录为空或号池账号均取不到(取不到 ≠ 没模型,本轮跳过)')
    return stats
  }
  stats.catalogCount = entries.length

  let configId = options.configId ?? null
  if (configId === null) {
    const [config] = await db
      .select({ id: aiModelConfig.id })
      .from(aiModelConfig)
      .where(eq(aiModelConfig.providerCode, 'trae'))
      .orderBy(aiModelConfig.id)
      .limit(1)
    if (!config) {
      stats.errors.push('no ai_model_config row for provider_code=trae')
      return stats
    }
    configId = config.id
    stats.configId = config.id
  }

  const rows = await db
    .select({
      id: aiModelConfigModels.id,
      modelId: aiModelConfigModels.modelId,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
      metadata: aiModelConfigModels.metadata,
      contextLength: aiModelConfigModels.contextLength,
      maxOutputTokens: aiModelConfigModels.maxOutputTokens,
      supportsToolCall: aiModelConfigModels.supportsToolCall,
    })
    .from(aiModelConfigModels)
    .where(eq(aiModelConfigModels.configId, configId))
  const byModel = new Map(rows.map((r) => [r.modelId.toLowerCase(), r]))
  const now = new Date()

  for (const entry of entries) {
    if (shouldDisableOnMissingCost(classifyModelKind(entry.name))) continue
    const observed = entry.consumptionRate
    const rawRate = observed !== null ? observed : inferPointsMultiplier(entry.name)
    const points = toDbPoints(rawRate)
    const contextLength = entry.contextWindow !== null ? Math.round(entry.contextWindow) : null
    const maxOutputTokens =
      entry.maxOutputTokens !== null ? Math.round(entry.maxOutputTokens) : null
    try {
      const existing = byModel.get(entry.name.toLowerCase())
      if (existing) {
        // 人工核定并上锁的倍率不被上游消费倍率覆盖（2026-12-21），仅继续同步上下文/工具能力。
        const multiplierLocked = isPointsMultiplierLocked(existing.metadata)
        const changed =
          (!multiplierLocked && !sameNumber(existing.pointsMultiplier, points)) ||
          !sameNumber(existing.contextLength, contextLength) ||
          !sameNumber(existing.maxOutputTokens, maxOutputTokens) ||
          existing.supportsToolCall !== entry.supportsToolCall
        if (!changed) {
          stats.unchanged++
          continue
        }
        await db
          .update(aiModelConfigModels)
          .set({
            ...(observed !== null && !multiplierLocked
              ? { pointsMultiplier: points.toFixed(2) }
              : {}),
            ...(contextLength !== null ? { contextLength } : {}),
            ...(maxOutputTokens !== null ? { maxOutputTokens } : {}),
            supportsToolCall: entry.supportsToolCall,
            lastSyncedAt: now,
            updatedAt: now,
          })
          .where(eq(aiModelConfigModels.id, existing.id))
        stats.updated++
      } else {
        const inserted = await db
          .insert(aiModelConfigModels)
          .values({
            configId,
            modelId: entry.name,
            displayName: entry.displayName || entry.name,
            enabled: false,
            isRelayPublic: false,
            pointsMultiplier: points.toFixed(2),
            contextLength,
            maxOutputTokens,
            supportsToolCall: entry.supportsToolCall,
            lastSyncedAt: now,
          })
          .onConflictDoNothing({
            target: [aiModelConfigModels.configId, aiModelConfigModels.modelId],
          })
          .returning({ id: aiModelConfigModels.id })
        if (inserted.length > 0) stats.inserted++
        else stats.unchanged++
      }
    } catch (err) {
      stats.failed++
      const reason = errorMessage(err)
      stats.errors.push(`${entry.name}: ${reason.slice(0, 160)}`)
      logger.warn(`[trae-upstream-catalog-sync] ${entry.name} failed: ${reason}`)
    }
  }
  stats.ok = stats.failed === 0
  return stats
}

let scheduledTask: ScheduledTask | null = null

export function startTraeUpstreamCatalogSyncScheduler(): void {
  if (scheduledTask) return
  if (process.env.ENABLE_TRAE_UPSTREAM_CATALOG_SYNC === 'false') {
    logger.info('[trae-upstream-catalog-sync] disabled by ENABLE_TRAE_UPSTREAM_CATALOG_SYNC=false')
    return
  }
  // 错开整点/15 分,避免与 relay-models-sync 同时抢 DB
  scheduledTask = cron.schedule(
    '7-59/15 * * * *',
    async () => {
      try {
        const r = await syncTraeUpstreamCatalog()
        logger.info(
          `[trae-upstream-catalog-sync] done: ok=${r.ok} catalog=${r.catalogCount} accounts=${r.accountsOk}/${r.accountsTried} updated=${r.updated} inserted=${r.inserted} unchanged=${r.unchanged} failed=${r.failed}`,
        )
        if (r.errors.length > 0)
          logger.warn('[trae-upstream-catalog-sync] errors:', { errors: r.errors.slice(0, 5) })
      } catch (err) {
        logger.error('[trae-upstream-catalog-sync] fatal:', { error: err })
      }
    },
    { timezone: 'Asia/Shanghai' },
  )
  logger.info(
    '[trae-upstream-catalog-sync] scheduler started (cron: "7-59/15 * * * *" Asia/Shanghai)',
  )
}

export function stopTraeUpstreamCatalogSyncScheduler(): void {
  scheduledTask = stopScheduledTask(scheduledTask)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
