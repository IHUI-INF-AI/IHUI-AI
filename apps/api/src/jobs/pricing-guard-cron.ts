// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 零价模型巡检调度(2026-11-14 立)。
 *
 * 背景:workbuddy 23 个模型 10-23 上架、11-13 才定价,期间 4198 次调用按 0 记账。
 * 上架接口已加"零价不可上架"护栏,本 job 负责兜住历史遗留与绕过接口直接改库的情况:
 * 每天 09:00(Asia/Shanghai)扫一次「已上架但零价」「近 7 天有调用但零价」,
 * 命中即 warn 日志(带漏计费金额与前 10 名),零命中只记 info。
 *
 * 形态照抄 jobs/hr-jobs-cron.ts:node-cron + start/stop 成对导出。
 * ENABLE_PRICING_GUARD=false 禁用。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import cron, { type ScheduledTask } from 'node-cron'
import { logger } from '../utils/logger.js'
import {
  getUnpricedAlerts,
  syncConfigPricesFromPricing,
  backfillCostPrices,
} from '../services/model-pricing-admin.js'
import { repricePlaceholderModels } from '../services/model-price-resolver.js'
import { upsertPricing } from '../services/pricing-service.js'
import { syncProviderCosts } from '../services/provider-cost-sync.js'
import { COST_EVIDENCE_TTL_DAYS } from '../services/model-cost-source.js'
import { sql } from 'drizzle-orm'
import { cleanupPointHolds } from '../services/points-service.js'
import { db } from '../db/index.js'
import { stopScheduledTaskWithLog } from './scheduled-task-control'

let task: ScheduledTask | null = null
let holdSweepTask: ScheduledTask | null = null
let costRevalidateTask: ScheduledTask | null = null

export function startPricingGuardScheduler(): void {
  if (task) return
  if (process.env.ENABLE_PRICING_GUARD === 'false') {
    logger.info('[pricing-guard] ENABLE_PRICING_GUARD=false,跳过调度')
    return
  }
  task = cron.schedule(
    '0 9 * * *',
    async () => {
      try {
        // 1) 先把占位价(1分/2分)与负价哨兵修正为权威价,拿不到权威价的下架。
        //    这一步必须排在配置价同步之前,否则占位价会被下一段当成"已有价"而放过。
        const repriced = await repricePlaceholderModels(
          db as unknown as { execute: (q: unknown) => Promise<unknown> },
          upsertPricing,
        )
        logger.info('[pricing-guard] 占位价重定价', {
          scanned: repriced.scanned,
          repriced: repriced.repriced,
          delisted: repriced.delisted.length,
          byTier: repriced.byTier,
        })
        // 2) 再以 ai_pricing 权威价回填配置零价行,否则会把"实际有价、配置为 0"
        //    的模型重复报成缺口(2026-11-14 实测 565 行属此类)。
        const synced = await syncConfigPricesFromPricing()
        logger.info('[pricing-guard] 配置价预同步', {
          scanned: synced.scanned,
          updated: synced.updated,
          skipped: synced.skipped,
        })
        // 2.1) 补齐配置成本列(仅填仍为空的行):有 priceSource 利润系数按售价反推,
        //      无留痕但 ai_pricing 有同模型 token 公示价的按公示价/3 反推,幂等。
        //      避免模型同步/新上架后成本列长期为空,利润大屏覆盖率随时间衰减。
        const costBackfilled = await backfillCostPrices()
        logger.info('[pricing-guard] 成本列回填', costBackfilled)
        // 2.2) 自动重验缺失/过期的成本证据；证据过期自动降级为未核验，绝不用旧证据冒充真实成本。
        try {
          const costSync = await syncProviderCosts()
          logger.info('[pricing-guard] 成本自动重验', {
            verified: costSync.verified,
            alreadyVerified: costSync.alreadyVerified,
            skipped: costSync.skipped,
            errors: costSync.errors.slice(0, 5),
          })
          if (costSync.errors.length > 0) {
            logger.warn('[pricing-guard] 成本自动重验存在未核验项', {
              errorCount: costSync.errors.length,
              sample: costSync.errors.slice(0, 5),
            })
          }
        } catch (e) {
          logger.warn('[pricing-guard] 成本自动重验异常(不阻断本轮)', { err: errorMessage(e) })
        }
        try {
          const auditRes = await db.execute(sql`
            select count(*)::int as n
            from ai_model_config_models m
            join ai_model_config c on c.id = m.config_id
            where c.owner_uuid is null and c.enabled = true and m.enabled = true
              and (
                m.cost_source in ('unverified', 'missing')
                or (
                  m.cost_source in ('verified_purchase', 'account_pool_package', 'free_quota')
                  and (
                    coalesce(btrim(m.cost_evidence_ref), '') = ''
                    or m.cost_verified_at is null
                    or m.cost_verified_at < now() - (${COST_EVIDENCE_TTL_DAYS} * interval '1 day')
                  )
                )
              )
          `)
          const auditRows = (Array.isArray(auditRes)
            ? auditRes
            : ((auditRes as { rows?: unknown[] }).rows ?? [])) as Array<{ n?: number }>
          const invalidCostModels = Number(auditRows[0]?.n ?? 0)
          if (invalidCostModels > 0) {
            logger.warn('[pricing-guard] 成本核验告警:存在未核验/缺成本/证据过期的启用模型', {
              invalidCostModels,
              ttlDays: COST_EVIDENCE_TTL_DAYS,
            })
          } else {
            logger.info('[pricing-guard] 成本证据巡检通过(无未核验/缺成本/过期证据)')
          }
        } catch (e) {
          logger.warn('[pricing-guard] 成本证据巡检异常(不阻断本轮)', { err: errorMessage(e) })
        }
        // 3) 回收过期冻结并清理 90 天前历史行,防止 reserved_points 被不活跃用户长期占住。
        const holds = await cleanupPointHolds({ retentionDays: 90 })
        logger.info('[pricing-guard] 冻结回收', holds)
        // 4) 最后巡检
        const r = await getUnpricedAlerts(7)
        if (r.publishedUnpriced > 0 || r.callingUnpriced > 0) {
          logger.warn('[pricing-guard] 零价模型告警', {
            publishedUnpriced: r.publishedUnpriced,
            callingUnpriced: r.callingUnpriced,
            estimatedCostCents: r.estimatedCostCents,
            top: r.rows
              .slice(0, 10)
              .map((x) => `${x.modelId}: calls=${x.calls}, cost=${x.estimatedCostCents}`),
          })
        } else {
          logger.info('[pricing-guard] 零价巡检通过(无在架零价、无零价调用)')
        }
      } catch (e) {
        logger.error('[pricing-guard] tick 异常', {
          err: errorMessage(e),
        })
      }
    },
    { timezone: 'Asia/Shanghai' },
  )
  // 过期冻结只靠每日 09:00 回收会让 stale held 最长挂 24 小时;
  // 改为每 10 分钟扫一次,冻结 TTL(15 分钟)最多多占用一个周期。
  holdSweepTask = cron.schedule(
    '*/10 * * * *',
    async () => {
      try {
        const holds = await cleanupPointHolds({ retentionDays: 90 })
        if (holds.expired > 0 || holds.deleted > 0) {
          logger.info('[point-holds] 周期回收', holds)
        }
      } catch (e) {
        logger.error('[point-holds] 周期回收异常', {
          err: errorMessage(e),
        })
      }
    },
    { timezone: 'Asia/Shanghai' },
  )
  // 有实时公开价格接口凭证的模型每小时重拉一次，及时感知上游改价；人工合同/账单凭证绝不覆盖。
  costRevalidateTask = cron.schedule(
    '15 * * * *',
    async () => {
      try {
        const costSync = await syncProviderCosts({ revalidateFresh: true })
        logger.info('[pricing-guard] 实时价格接口周期重验', {
          verified: costSync.verified,
          alreadyVerified: costSync.alreadyVerified,
          skipped: costSync.skipped,
          errors: costSync.errors.slice(0, 5),
        })
      } catch (e) {
        logger.warn('[pricing-guard] 实时价格接口周期重验异常', { err: errorMessage(e) })
      }
    },
    { timezone: 'Asia/Shanghai' },
  )
  logger.info('[pricing-guard] cron started ("0 9 * * *" Asia/Shanghai)')
  logger.info('[pricing-guard] live-price revalidate cron started ("15 * * * *" Asia/Shanghai)')
  logger.info('[point-holds] sweep cron started ("*/10 * * * *" Asia/Shanghai)')
}

export function stopPricingGuardScheduler(): void {
  task = stopScheduledTaskWithLog(task, () => logger.info('[pricing-guard] cron scheduler stopped'))
  costRevalidateTask = stopScheduledTaskWithLog(costRevalidateTask, () =>
    logger.info('[pricing-guard] live-price revalidate cron stopped'),
  )
  holdSweepTask = stopScheduledTaskWithLog(holdSweepTask, () =>
    logger.info('[point-holds] sweep cron stopped'),
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
