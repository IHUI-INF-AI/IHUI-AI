// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型定价管理服务(2026-11-13 立)。
 *
 * 背景:补价只做一次等于没做 —— 新渠道一同步就冒出零价行,运营也看不到"这个模型的价
 * 从哪来、是否兜底猜的、有没有手工改过"。本服务把定价从「一次性脚本」升级为
 * 「可查询、可筛选、可调价、可审计、可巡检」的持续管理面。
 *
 * 职责:
 * 1. listModelPricing  列表 + 筛选(问题模型优先:零价/兜底档/未留痕)
 * 2. getPricingOverview 概览(总量/零价/兜底/已留痕/按档位分布)
 * 3. updateModelPrice  人工调价(写 ai_pricing + config + **审计**)
 * 4. listPriceAudits   调价历史
 * 5. sweepNow          手动触发零价巡检(复用 model-price-resolver 唯一出口)
 * 6. syncPublicCatalog 公示表 zhs_ai_model_info 与实际上架模型同步(消除两套数据脱节)
 *
 * 单源原则:定价计算一律走 model-price-resolver,本服务不重算价格。
 */
import { sql } from 'drizzle-orm'
import {
  modelCostSourceDescription,
  modelCostSourceLabel,
  type ModelCostSource,
} from '@ihui/shared/constants/model-cost-source'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { loadModelCostSourceMap, lookupModelCostSource } from './model-live-analysis.js'
import {
  repricePlaceholderModels,
  usdToCny,
  PROFIT_FACTOR,
  type ApplyPricingArgs,
} from './model-price-resolver.js'
import {
  INTERNAL_TEST_USERNAME_PATTERN,
  LIVE_CONSUMER_ADMIN_FILTER,
  LIVE_COST_RECORD_INTERNAL_TEST_FILTER,
  LIVE_INTERNAL_TEST_FILTER,
  externalLlmCallCondition,
  notInternalUserSql,
} from './external-business-scope.js'

export { INTERNAL_TEST_USERNAME_PATTERN as LIVE_INTERNAL_TEST_USERNAME_PATTERN } from './external-business-scope.js'

function rowsOf<T>(r: unknown): T[] {
  if (Array.isArray(r)) return r as T[]
  const maybe = (r as { rows?: unknown[] }).rows
  return Array.isArray(maybe) ? (maybe as T[]) : []
}

interface ModelPricingListItem {
  id: number
  configId: number
  modelId: string
  displayName: string | null
  providerCode: string
  enabled: boolean
  isRelayPublic: boolean
  inputPricePer1k: number
  outputPricePer1k: number
  /** 元/百万 token(展示口径,= 分/1k × 10) */
  inputPerMillion: number
  outputPerMillion: number
  tier: string | null
  source: string | null
  refModel: string | null
  /** 是否零价(启用且进/出价都为 0 且计费表也无价)—— 这是必须立刻处理的问题行 */
  isZeroPriced: boolean
  /** 是否兜底猜价(provider-fallback / global-fallback),运营应优先复核 */
  isFallback: boolean
  /** 是否有价格来源留痕 */
  hasPriceSource: boolean
  relayPriceMultiplier: string | null
}

interface ListModelPricingQuery {
  q?: string
  providerCode?: string
  tier?: string
  /** true = 只看问题行(零价 或 兜底 或 无留痕) */
  onlyProblems?: boolean
  enabled?: boolean
  limit?: number
  offset?: number
}

const asNum = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** 模型定价列表(问题行优先排序,方便运营一眼看到该处理的) */
export async function listModelPricing(query: ListModelPricingQuery): Promise<{
  items: ModelPricingListItem[]
  total: number
  limit: number
  offset: number
}> {
  const limit = Math.min(500, Math.max(1, query.limit ?? 50))
  const offset = Math.max(0, query.offset ?? 0)

  const conds: ReturnType<typeof sql>[] = []
  if (query.q) {
    const like = `%${String(query.q).toLowerCase()}%`
    conds.push(
      sql`(lower(m.model_id) like ${like} or lower(coalesce(m.display_name, '')) like ${like})`,
    )
  }
  if (query.providerCode) conds.push(sql`c.provider_code = ${query.providerCode}`)
  if (query.enabled !== undefined) conds.push(sql`m.enabled = ${query.enabled}`)
  if (query.tier) conds.push(sql`(m.metadata->'priceSource'->>'tier') = ${query.tier}`)
  if (query.onlyProblems) {
    // 注意:config 价 0 不等于白送 —— 计费优先读 ai_pricing,只有两边都没价才是真零价。
    // 这里必须用"真零价"口径,否则运营会被几百行假问题淹没(实测 511 → 真问题约 90)。
    conds.push(sql`(
      (
        coalesce(m.input_price_per_1k, 0) = 0
        and coalesce(m.output_price_per_1k, 0) = 0
        and not exists (
          select 1 from ai_pricing p
          where p.model_id = lower(m.model_id)
            and (
              p.input_token_price > 0
              or p.output_token_price > 0
              or (p.billing_mode in ('per_image', 'per_video') and coalesce(p.per_unit_price, 0) > 0)
              or (p.billing_mode = 'per_call' and p.tiered_call_prices is not null)
            )
        )
      )
      or (m.metadata->'priceSource'->>'tier') in ('provider-fallback', 'global-fallback')
    )`)
  }
  const where = conds.length > 0 ? sql`where ${sql.join(conds, sql` and `)}` : sql``

  const countRes = await db.execute(sql`
    select count(*)::int as n
    from ai_model_config_models m
    join ai_model_config c on c.id = m.config_id
    ${where}
  `)
  const total = asNum(rowsOf<{ n: number }>(countRes)[0]?.n)

  const listRes = await db.execute(sql`
    select
      m.id, m.config_id, m.model_id, m.display_name, c.provider_code,
      m.enabled, m.is_relay_public, m.relay_price_multiplier,
      coalesce(m.input_price_per_1k, 0) as input_price_per_1k,
      coalesce(m.output_price_per_1k, 0) as output_price_per_1k,
      m.metadata->'priceSource'->>'tier' as tier,
      m.metadata->'priceSource'->>'source' as src,
      m.metadata->'priceSource'->>'refModel' as ref_model,
      (coalesce(m.metadata, '{}'::jsonb) ? 'priceSource') as has_source,
      not exists (
        select 1 from ai_pricing p
        where p.model_id = lower(m.model_id)
          and (p.input_token_price > 0 or p.output_token_price > 0)
      ) as pricing_missing
    from ai_model_config_models m
    join ai_model_config c on c.id = m.config_id
    ${where}
    order by
      (coalesce(m.input_price_per_1k, 0) = 0 or coalesce(m.output_price_per_1k, 0) = 0) desc,
      (m.metadata->'priceSource'->>'tier' = 'global-fallback') desc,
      (m.metadata->'priceSource'->>'tier' = 'provider-fallback') desc,
      c.provider_code, m.model_id
    limit ${limit} offset ${offset}
  `)

  const items = rowsOf<Record<string, unknown>>(listRes).map((r) => {
    const inP = asNum(r['input_price_per_1k'])
    const outP = asNum(r['output_price_per_1k'])
    const tier = (r['tier'] as string | null) ?? null
    const isZeroPriced =
      inP === 0 && outP === 0 && (r['pricing_missing'] === true || r['pricing_missing'] === 't')
    return {
      id: asNum(r['id']),
      configId: asNum(r['config_id']),
      modelId: String(r['model_id'] ?? ''),
      displayName: (r['display_name'] as string | null) ?? null,
      providerCode: String(r['provider_code'] ?? ''),
      enabled: r['enabled'] === true || r['enabled'] === 't',
      isRelayPublic: r['is_relay_public'] === true || r['is_relay_public'] === 't',
      inputPricePer1k: inP,
      outputPricePer1k: outP,
      inputPerMillion: Math.round(inP * 10 * 1e4) / 1e4,
      outputPerMillion: Math.round(outP * 10 * 1e4) / 1e4,
      tier,
      source: (r['src'] as string | null) ?? null,
      refModel: (r['ref_model'] as string | null) ?? null,
      isZeroPriced,
      isFallback: tier === 'provider-fallback' || tier === 'global-fallback',
      hasPriceSource: r['has_source'] === true || r['has_source'] === 't',
      relayPriceMultiplier: (r['relay_price_multiplier'] as string | null) ?? null,
    }
  })

  return { items, total, limit, offset }
}

interface PricingOverview {
  totalModels: number
  enabledModels: number
  zeroPriced: number
  fallbackPriced: number
  untraced: number
  byTier: Record<string, number>
  byProvider: Array<{ providerCode: string; total: number; zero: number; fallback: number }>
}

/** 定价概览(运营首页用:一眼看出还有多少问题行) */
export async function getPricingOverview(): Promise<PricingOverview> {
  const aggRes = await db.execute(sql`
    select
      count(*)::int as total,
      count(*) filter (where m.enabled)::int as enabled,
      count(*) filter (
        where m.enabled
          and coalesce(m.input_price_per_1k, 0) = 0
          and coalesce(m.output_price_per_1k, 0) = 0
          and not exists (
            select 1 from ai_pricing p
            where p.model_id = lower(m.model_id)
              and (p.input_token_price > 0 or p.output_token_price > 0)
          )
      )::int as zero_priced,
      count(*) filter (
        where m.enabled
          and (m.metadata->'priceSource'->>'tier') in ('provider-fallback', 'global-fallback')
      )::int as fallback_priced,
      count(*) filter (where m.enabled and not (coalesce(m.metadata, '{}'::jsonb) ? 'priceSource'))::int as untraced
    from ai_model_config_models m
  `)
  const agg = rowsOf<Record<string, unknown>>(aggRes)[0] ?? {}

  const tierRes = await db.execute(sql`
    select coalesce(m.metadata->'priceSource'->>'tier', 'untraced') as tier, count(*)::int as n
    from ai_model_config_models m
    where m.enabled
    group by 1
    order by 2 desc
  `)
  const byTier: Record<string, number> = {}
  for (const r of rowsOf<Record<string, unknown>>(tierRes)) {
    byTier[String(r['tier'] ?? 'untraced')] = asNum(r['n'])
  }

  const provRes = await db.execute(sql`
    select
      c.provider_code,
      count(*)::int as total,
      count(*) filter (
        where coalesce(m.input_price_per_1k, 0) = 0 and coalesce(m.output_price_per_1k, 0) = 0
      )::int as zero,
      count(*) filter (
        where (m.metadata->'priceSource'->>'tier') in ('provider-fallback', 'global-fallback')
      )::int as fallback
    from ai_model_config_models m
    join ai_model_config c on c.id = m.config_id
    where m.enabled
    group by 1
    order by 2 desc
    limit 50
  `)

  return {
    totalModels: asNum(agg['total']),
    enabledModels: asNum(agg['enabled']),
    zeroPriced: asNum(agg['zero_priced']),
    fallbackPriced: asNum(agg['fallback_priced']),
    untraced: asNum(agg['untraced']),
    byTier,
    byProvider: rowsOf<Record<string, unknown>>(provRes).map((r) => ({
      providerCode: String(r['provider_code'] ?? ''),
      total: asNum(r['total']),
      zero: asNum(r['zero']),
      fallback: asNum(r['fallback']),
    })),
  }
}

/** 写审计(只追加;失败不阻断主流程,但要留日志) */
async function writeAudit(args: {
  modelId: string
  configId: number | null
  oldIn: number | null
  oldOut: number | null
  newIn: number
  newOut: number
  changeSource: string
  tier: string | null
  refModel: string | null
  operatorId: string | null
  note: string | null
}): Promise<void> {
  try {
    await db.execute(sql`
      insert into ai_model_price_audit
        (model_id, config_id, old_input_per_1k, old_output_per_1k, new_input_per_1k, new_output_per_1k,
         change_source, change_tier, ref_model, operator_id, note)
      values
        (${args.modelId}, ${args.configId}, ${args.oldIn}, ${args.oldOut}, ${args.newIn}, ${args.newOut},
         ${args.changeSource}, ${args.tier}, ${args.refModel}, ${args.operatorId}, ${args.note})
    `)
  } catch (e) {
    logger.warn(`[model-pricing-admin] 审计写入失败(不影响调价): ${String(e).slice(0, 160)}`)
  }
}

/**
 * 人工调价。价格单位 **分/千 token**,与 ai_pricing/config 同口径。
 * 同时写 ai_pricing(计费真源)+ config(展示/下发)+ 审计三处,保证不会出现"后台看着改了、实际扣费没变"。
 */
export async function updateModelPrice(args: {
  modelRowId: number
  configId: number
  modelId: string
  inputPer1k: number
  outputPer1k: number
  operatorId: string | null
  note: string | null
  applyPricing: (a: {
    modelId: string
    inputTokenPrice: number
    outputTokenPrice: number
    billingMode: 'token'
  }) => Promise<unknown>
}): Promise<{ ok: true; before: { input: number; output: number } }> {
  const beforeRes = await db.execute(sql`
    select coalesce(input_price_per_1k, 0) as i, coalesce(output_price_per_1k, 0) as o
    from ai_model_config_models
    where id = ${args.modelRowId} and config_id = ${args.configId}
    limit 1
  `)
  const beforeRow = rowsOf<Record<string, unknown>>(beforeRes)[0]
  const oldIn = beforeRow ? asNum(beforeRow['i']) : null
  const oldOut = beforeRow ? asNum(beforeRow['o']) : null

  const inP = Math.round(args.inputPer1k * 1e6) / 1e6
  const outP = Math.round(args.outputPer1k * 1e6) / 1e6
  if (!(inP > 0) || !(outP > 0)) {
    throw new Error(
      '人工调价必须同时给出大于 0 的输入/输出价(分/千 token);免费模型与输出不适用模型请走 per_call 或下架',
    )
  }

  await args.applyPricing({
    modelId: args.modelId.toLowerCase(),
    inputTokenPrice: inP,
    outputTokenPrice: outP,
    billingMode: 'token',
  })
  await db.execute(sql`
    update ai_model_config_models
    set input_price_per_1k = ${String(inP)}, output_price_per_1k = ${String(outP)},
        cost_input_price_per_1k = ${String(Math.round((inP / PROFIT_FACTOR) * 1e6) / 1e6)},
        cost_output_price_per_1k = ${String(Math.round((outP / PROFIT_FACTOR) * 1e6) / 1e6)},
        metadata = coalesce(metadata, '{}'::jsonb) || ${JSON.stringify({
          priceSource: {
            tier: 'manual',
            source: 'manual',
            refModel: null,
            profitFactor: PROFIT_FACTOR,
            resolvedAt: new Date().toISOString(),
          },
        })}::jsonb,
        updated_at = now()
    where id = ${args.modelRowId} and config_id = ${args.configId}
  `)
  await writeAudit({
    modelId: args.modelId,
    configId: args.configId,
    oldIn,
    oldOut,
    newIn: inP,
    newOut: outP,
    changeSource: 'manual',
    tier: 'manual',
    refModel: null,
    operatorId: args.operatorId,
    note: args.note,
  })
  logger.info(`[model-pricing-admin] 人工调价 ${args.modelId} ${oldIn}/${oldOut} → ${inP}/${outP}`)
  return { ok: true, before: { input: oldIn ?? 0, output: oldOut ?? 0 } }
}

/** 调价历史(按模型或全量) */
export async function listPriceAudits(query: {
  modelId?: string
  limit?: number
  offset?: number
}): Promise<{ items: Array<Record<string, unknown>>; total: number }> {
  const limit = Math.min(500, Math.max(1, query.limit ?? 50))
  const offset = Math.max(0, query.offset ?? 0)
  const where = query.modelId ? sql`where model_id = ${query.modelId}` : sql``
  const countRes = await db.execute(
    sql`select count(*)::int as n from ai_model_price_audit ${where}`,
  )
  const total = asNum(rowsOf<{ n: number }>(countRes)[0]?.n)
  const listRes = await db.execute(sql`
    select *
    from ai_model_price_audit
    ${where}
    order by created_at desc
    limit ${limit} offset ${offset}
  `)
  return { items: rowsOf<Record<string, unknown>>(listRes), total }
}

/**
 * 手动触发零价/占位价巡检(与定时任务同一个出口)。
 * 2026-11-14 起只走 repricePlaceholderModels:三源 exact/alias 权威命中才定价,
 * 拿不到权威价的一律下架 —— 不再使用家族插值/中位数猜测。
 */
export async function sweepNow(args: {
  dryRun: boolean
  applyPricing: (a: ApplyPricingArgs) => Promise<unknown>
}): Promise<Awaited<ReturnType<typeof repricePlaceholderModels>>> {
  return repricePlaceholderModels(
    db as unknown as { execute: (q: unknown) => Promise<unknown> },
    args.applyPricing,
    {
      dryRun: args.dryRun,
    },
  )
}

/**
 * 公示表同步(2026-11-13 立):把「实际启用且对外公示」的模型写进 zhs_ai_model_info。
 *
 * 背景:前端 /llm/models 读的是 zhs_ai_model_info,而计费/路由读 ai_model_config_models,
 * 两套数据长期脱节(公示 102 行 vs 实际 1400+)。本函数只做**增量补齐**:
 * - 已有同名行 → 不动(保留运营手工编辑的图标/描述/排序)
 * - 缺失 → 插入最小行(name + type=0 + status=1)
 * 不做删除:运营手工下线某模型只改 status,不能被同步逻辑复活。
 */
export async function syncPublicCatalog(): Promise<{
  scanned: number
  inserted: number
  existing: number
}> {
  const srcRes = await db.execute(sql`
    select distinct m.model_id, m.display_name
    from ai_model_config_models m
    where m.enabled = true and m.is_relay_public = true
  `)
  const src = rowsOf<Record<string, unknown>>(srcRes)
  const exRes = await db.execute(sql`select lower(name) as n from zhs_ai_model_info`)
  const existing = new Set(rowsOf<Record<string, unknown>>(exRes).map((r) => String(r['n'] ?? '')))

  let inserted = 0
  let skipped = 0
  for (const r of src) {
    const name = String(r['display_name'] || r['model_id'] || '').trim()
    if (!name) continue
    if (existing.has(name.toLowerCase())) {
      skipped++
      continue
    }
    await db.execute(sql`
      insert into zhs_ai_model_info (name, status, type, sort)
      values (${name}, 1, 0, 0)
    `)
    existing.add(name.toLowerCase())
    inserted++
  }
  logger.info(
    `[model-pricing-admin] 公示表同步 scanned=${src.length} inserted=${inserted} existing=${skipped}`,
  )
  return { scanned: src.length, inserted, existing: skipped }
}

// =============================================================================
// 7. getProfitReport 利润看板(2026-11-14 立)
// =============================================================================
// 口径(唯一数据源 = llm_call_logs,不在本服务重算单价):
// - 只统计 Node 中转计费行:ai-service.llm_gateway 行的 cost_cents 是上游成本(美元折分),
//   不是对用户实收,混入会把成本当收入;该部分成本由实时经营接口单列为平台成本。
// - 收入 revenueCents = cost_cents,即对用户实收;
// - 成本 costCents = metadata->>'providerCostCents',仅成本已知的调用计入;
// - 毛利 profitCents = 成本已知行的收入 − 成本;成本未知行只计入收入、不计利润,
//   绝不把"成本未知"当"零成本"虚增毛利;
// - costCoverage = 成本已知调用数 / 总调用数,低于 100% 说明部分模型缺定价留痕。

export type ProfitGroupBy = 'day' | 'model' | 'provider'

interface ProfitBucket {
  bucket: string
  calls: number
  /** 成本已知的调用数 */
  costedCalls: number
  /** 对用户实收总额(分,含全部调用) */
  revenueCents: number
  /** 成本已知行对应的收入(分) */
  costedRevenueCents: number
  /** 采购成本(分,仅成本已知行) */
  costCents: number
  /** 毛利(分)= 成本已知行收入 − 成本 */
  profitCents: number
  /** 毛利率(0~1,分母为成本已知行收入) */
  margin: number
}

interface ProfitReport {
  from: string
  to: string
  groupBy: ProfitGroupBy
  totals: Omit<ProfitBucket, 'bucket'> & { costCoverage: number }
  rows: ProfitBucket[]
}

function toProfitBucket(r: Record<string, unknown>): ProfitBucket {
  const costedRevenueCents = asNum(r['costed_revenue_cents'])
  const costCents = asNum(r['cost_cents'])
  const profitCents = costedRevenueCents - costCents
  return {
    bucket: String(r['bucket'] ?? ''),
    calls: asNum(r['calls']),
    costedCalls: asNum(r['costed_calls']),
    revenueCents: asNum(r['revenue_cents']),
    costedRevenueCents,
    costCents,
    profitCents,
    margin: costedRevenueCents > 0 ? profitCents / costedRevenueCents : 0,
  }
}

export async function getProfitReport(args: {
  from: string
  to: string
  groupBy?: ProfitGroupBy
  limit?: number
}): Promise<ProfitReport> {
  const groupBy: ProfitGroupBy = args.groupBy ?? 'day'
  const rawLimit = Number(args.limit ?? 30)
  const limit = Math.min(Math.max(Number.isFinite(rawLimit) ? Math.trunc(rawLimit) : 30, 1), 200)
  const bucketExpr =
    groupBy === 'model'
      ? sql`coalesce(model, 'unknown')`
      : groupBy === 'provider'
        ? sql`coalesce(provider_code, 'unknown')`
        : sql`to_char(created_at at time zone 'Asia/Shanghai', 'YYYY-MM-DD')`

  const whereExpr = sql`
    created_at >= ${args.from}::date
    and created_at < (${args.to}::date + interval '1 day')
    and status in ('success', 'partial')
    and coalesce(metadata->>'writer', '') <> 'ai-service.llm_gateway'
    ${LIVE_INTERNAL_TEST_FILTER}
  `

  const totalRes = await db.execute(sql`
    select
      count(*)::int as calls,
      count(*) filter (where metadata ? 'providerCostCents')::int as costed_calls,
      coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
      coalesce(sum(case when metadata ? 'providerCostCents' then cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
      coalesce(sum(case when metadata ? 'providerCostCents' then (metadata->>'providerCostCents')::numeric else 0 end), 0)::numeric as cost_cents
    from llm_call_logs
    where ${whereExpr}
  `)

  const rowsRes = await db.execute(sql`
    select
      ${bucketExpr} as bucket,
      count(*)::int as calls,
      count(*) filter (where metadata ? 'providerCostCents')::int as costed_calls,
      coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
      coalesce(sum(case when metadata ? 'providerCostCents' then cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
      coalesce(sum(case when metadata ? 'providerCostCents' then (metadata->>'providerCostCents')::numeric else 0 end), 0)::numeric as cost_cents
    from llm_call_logs
    where ${whereExpr}
    group by 1
    order by revenue_cents desc
    limit ${limit}
  `)

  const totals = toProfitBucket(rowsOf<Record<string, unknown>>(totalRes)[0] ?? {})
  return {
    from: args.from,
    to: args.to,
    groupBy,
    totals: {
      calls: totals.calls,
      costedCalls: totals.costedCalls,
      revenueCents: totals.revenueCents,
      costedRevenueCents: totals.costedRevenueCents,
      costCents: totals.costCents,
      profitCents: totals.profitCents,
      margin: totals.margin,
      costCoverage: totals.calls > 0 ? totals.costedCalls / totals.calls : 0,
    },
    rows: rowsOf<Record<string, unknown>>(rowsRes).map(toProfitBucket),
  }
}

// =============================================================================
// 7b. getLiveProfitReport 模型经营实时大屏(2026-12-22 立)
// =============================================================================
// 三个口径分开算,绝不混账:
// - relay:Node 中转计费行,实收 = cost_cents,成本 = metadata.providerCostCents
//   (成本未知行只计收入、不计毛利,用 costCoverage 与 gapRevenueCents 明示缺口);
// - gateway:ai-service.llm_gateway 行,cost_cents 单位是上游成本“美元分”,
//   汇总/明细都必须先按统一汇率折成“人民币分”再单列为平台自用成本(不能直接相加);
// - media:ai_cost_records 的 media_* 行,实收 = metadata.userPricePoints(智汇值),
//   成本 = cost,成本未定(unknown/null)行同样只计收入不算毛利;
// - consumer:消费端 AI 的智汇值支出(zhihui_value_transactions,排除已计媒体口径的 ai_media)
//   与 ai_cost_records 非媒体成本,按引用去重后单列积分口径,不混入中转/媒体对外毛利合计。
// 对外经营毛利 = relay 已留痕毛利 + media 已留痕毛利;gateway 是成本中心不参与毛利。

export type LiveProfitWindow = '1h' | 'today' | '24h' | '7d' | '30d'
type LiveProfitSource = 'relay' | 'gateway' | 'media'

interface LiveProfitModelRow {
  source: LiveProfitSource
  model: string
  calls: number
  costedCalls: number
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  /** gateway 为纯成本中心,不参与毛利,返回 null 防止误读 */
  profitCents: number | null
  margin: number | null
  costCoverage: number
  /** 按收入加权的成本覆盖率;避免零收入内部调用拉低经营口径 */
  revenueCostCoverage: number
  /** 成本来源（2026-12-27 分账）：只有真实采购/号池套餐/动态实传计入真实毛利 */
  costSource: ModelCostSource
  costSourceLabel: string
  costSourceDescription: string
  realCost: boolean
  /** 本期该模型按调用日志来源确认的真实成本调用数与金额 */
  realCostCalls: number
  realCostCents: number
  realCostedRevenueCents: number
  /** 窗口内成功调用日志记录的实际计费倍率均值(仅中转有值) */
  observedMultiplier: number | null
  /** 带计费倍率留痕的调用数 */
  multiplierCalls: number
}

interface LiveProfitTrendPoint {
  bucket: string
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  profitCents: number
  gatewayCostCents: number
}

export interface LiveProfitComparison {
  previousSince: string
  previousUntil: string
  revenueCents: number
  costCents: number
  profitCents: number
  revenueCalls: number
  margin: number
  revenueDeltaCents: number
  revenueDeltaPct: number | null
  costDeltaCents: number
  costDeltaPct: number | null
  profitDeltaCents: number
  profitDeltaPct: number | null
  callsDelta: number
}

export interface LiveProfitRange {
  window: LiveProfitWindow
  since: Date
  until: Date
  sinceIso: string
  untilIso: string
  previousSince: Date
  previousUntil: Date
  previousSinceIso: string
  previousUntilIso: string
  bucketTrunc: 'day' | 'hour' | 'minute'
  bucketFmt: string
  bucketLabels: string[]
}

export interface LiveProfitReport {
  generatedAt: string
  window: LiveProfitWindow
  since: string
  until: string
  summary: {
    calls: number
    costedCalls: number
    /** 有实收的调用数(避免零收入自用/免费调用拉低经营成本覆盖率观感) */
    revenueCalls: number
    /** 有实收且已留成本的调用数 */
    revenueCostedCalls: number
    revenueCents: number
    costedRevenueCents: number
    costCents: number
    profitCents: number
    margin: number
    costCoverage: number
    revenueCostCoverage: number
    gapRevenueCents: number
    gatewayCalls: number
    gatewayCostedCalls: number
    gatewayUnknownCostCalls: number
    /** 平台自用上游成本(已按 USD→CNY 折算为人民币分) */
    gatewayCostCents: number
    mediaCalls: number
    mediaRevenueCents: number
    mediaCostCents: number
    mediaProfitCents: number
    consumerCalls: number
    consumerRevenueCents: number
    consumerCostCents: number
    consumerProfitCents: number
    consumerUnknownCostCalls: number
    negativeModels: number
    /** 成功调用中完全缺少成本留痕的次数（全量口径成本敞口） */
    unknownCostCalls: number
    /** 窗口内已退款异步任务：不计入实收/成本/毛利，单独透明列示 */
    refundedCalls: number
    refundedRevenueCents: number
    refundedCostCents: number
    /** 真实成本口径（2026-12-27）：仅带凭证的真实采购/号池套餐 + 上游动态实传 */
    realCostCalls: number
    realCostCents: number
    realCostedRevenueCents: number
    realProfitCents: number
    realMargin: number
    realCostCoverage: number
    realRevenueCostCoverage: number
    /** 留痕参考口径 = 全部留痕 - 真实口径（官方参考/售价倒推/历史未核验） */
    referenceCostCalls: number
    referenceCostCents: number
    referenceCostedRevenueCents: number
    referenceProfitCents: number
  }
  comparison: LiveProfitComparison
  /** 内部自用/开发算力单独成账：管理员账号、E2E/探针与开发测试调用，不混入对外经营口径 */
  internalCompute: LiveInternalComputeSummary
  rows: LiveProfitModelRow[]
  /** 成本利润明细总行数（rows 在未指定 limit 时返回全量） */
  rowsTotal: number
  /** 近 30 分钟逐分钟利润序列（用于实时利润曲线） */
  realtimeTrend: LiveProfitMinutePoint[]
  trend: LiveProfitTrendPoint[]
}

export interface LiveInternalComputeSummary {
  calls: number
  costedCalls: number
  unknownCostCalls: number
  /** 无 Token 用量、按 0 成本核价的调用数（多为 direct/byok/fallback 路由尝试） */
  zeroUsageCalls: number
  /** 内部算力总成本（已按人民币分统一口径，含网关 USD→CNY 折算） */
  costCents: number
  llmCalls: number
  llmCostCents: number
  gatewayCalls: number
  gatewayCostCents: number
  mediaCalls: number
  mediaCostCents: number
}

export interface LiveProfitMinutePoint {
  bucket: string
  calls: number
  revenueCents: number
  costCents: number
  profitCents: number
}

const LIVE_GATEWAY_WRITER = 'ai-service.llm_gateway'
// 经营口径排除内部测试与系统管理员自用：管理员账号一律视为内部调用（含后续新产生的调用），
// 不只依赖历史 metadata 标记，避免李总自用/回归测试被算成对外收入与毛利。
// 测试/自动化账号（E2E、探针、截图与压测）也属于内部测试，不能计入对外经营口径；
// 统一按用户名前缀识别，覆盖未来新产生的 E2E 调用；过滤判据单源见 external-business-scope.ts。
const SHANGHAI_OFFSET_MS = 8 * 3600_000

function shanghaiDayStart(d: Date): Date {
  const local = new Date(d.getTime() + SHANGHAI_OFFSET_MS)
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - SHANGHAI_OFFSET_MS,
  )
}

function liveBucketLabel(window: LiveProfitWindow, hourStartMs: number): string {
  const local = new Date(hourStartMs + SHANGHAI_OFFSET_MS)
  const mm = String(local.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(local.getUTCDate()).padStart(2, '0')
  const hh = String(local.getUTCHours()).padStart(2, '0')
  const mi = String(local.getUTCMinutes()).padStart(2, '0')
  if (window === '1h') return `${hh}:${mi}`
  if (window === '7d' || window === '30d') return `${mm}-${dd}`
  if (window === '24h') return `${mm}-${dd} ${hh}:00`
  return `${hh}:00`
}

function normalizeLiveProfitWindow(input?: LiveProfitWindow): LiveProfitWindow {
  return input === '1h' || input === '24h' || input === '7d' || input === '30d' || input === 'today'
    ? input
    : 'today'
}

/**
 * 解析实时监控窗口(当前区间 + 紧邻同等长度上一周期 + 连续时间桶标签)。
 * 利润、倍率、连通性共用同一份区间,避免各算各的时间导致口径漂移。
 */
export function resolveLiveProfitRange(
  windowInput?: LiveProfitWindow,
  untilInput?: Date,
): LiveProfitRange {
  const window = normalizeLiveProfitWindow(windowInput)
  const until =
    untilInput instanceof Date && Number.isFinite(untilInput.getTime()) ? untilInput : new Date()
  const since =
    window === '1h'
      ? new Date(until.getTime() - 3600_000)
      : window === '24h'
        ? new Date(until.getTime() - 24 * 3600_000)
        : window === '7d'
          ? new Date(shanghaiDayStart(until).getTime() - 6 * 24 * 3600_000)
          : window === '30d'
            ? new Date(shanghaiDayStart(until).getTime() - 29 * 24 * 3600_000)
            : shanghaiDayStart(until)
  const durationMs = Math.max(1, until.getTime() - since.getTime())
  const previousSince = new Date(since.getTime() - durationMs)
  const previousUntil = new Date(since.getTime() - 1)
  const bucketTrunc: 'day' | 'hour' | 'minute' =
    window === '1h' ? 'minute' : window === '7d' || window === '30d' ? 'day' : 'hour'
  const bucketFmt =
    window === '1h'
      ? 'HH24:MI'
      : window === '7d' || window === '30d'
        ? 'MM-DD'
        : window === '24h'
          ? 'MM-DD HH24:00'
          : 'HH24:00'
  const bucketLabels: string[] = []
  if (window === '7d' || window === '30d') {
    const dayCount = window === '30d' ? 30 : 7
    const start = shanghaiDayStart(since).getTime()
    for (let i = 0; i < dayCount; i++) {
      bucketLabels.push(liveBucketLabel(window, start + i * 24 * 3600_000))
    }
  } else if (window === '1h') {
    const endMinute = Math.floor(until.getTime() / 60_000) * 60_000
    for (let i = 59; i >= 0; i--) {
      bucketLabels.push(liveBucketLabel(window, endMinute - i * 60_000))
    }
  } else {
    const startHour = Math.floor(since.getTime() / 3600_000) * 3600_000
    const endHour = Math.floor(until.getTime() / 3600_000) * 3600_000
    for (let ms = startHour; ms <= endHour; ms += 3600_000) {
      bucketLabels.push(liveBucketLabel(window, ms))
    }
  }
  return {
    window,
    since,
    until,
    sinceIso: since.toISOString(),
    untilIso: until.toISOString(),
    previousSince,
    previousUntil,
    previousSinceIso: previousSince.toISOString(),
    previousUntilIso: previousUntil.toISOString(),
    bucketTrunc,
    bucketFmt,
    bucketLabels,
  }
}

function buildLiveProfitTotalsSql(range: { sinceIso: string; untilIso: string }) {
  const { sinceIso, untilIso } = range
  const relayWhere = sql`
    created_at >= ${sinceIso}::timestamptz
    and created_at <= ${untilIso}::timestamptz
    and status in ('success', 'partial')
    and refunded = false
    and coalesce(metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER}
    ${LIVE_INTERNAL_TEST_FILTER}
  `
  const gatewayWhere = sql`
    created_at >= ${sinceIso}::timestamptz
    and created_at <= ${untilIso}::timestamptz
    and status in ('success', 'partial')
    and refunded = false
    and metadata->>'writer' = ${LIVE_GATEWAY_WRITER}
    ${LIVE_INTERNAL_TEST_FILTER}
  `
  const mediaWhere = sql`
    created_at >= ${sinceIso}::timestamptz
    and created_at <= ${untilIso}::timestamptz
    and request_type like 'media_%'
    and ${LIVE_COST_RECORD_INTERNAL_TEST_FILTER}
  `
  const mediaCostedCond = sql`
    cost is not null and coalesce(cost_status, '') <> 'unknown'
  `
  const mediaRevenueExpr = sql`
    coalesce(nullif(metadata::jsonb->>'userPricePoints', '')::numeric, 0)
  `
  const relayRealCostCond = sql`
    metadata ? 'providerCostCents'
    and coalesce(metadata->>'costBasis', '') = 'actual'
    and coalesce(metadata->>'providerCostSource', '') in
      ('verified_purchase', 'account_pool_package', 'dynamic_upstream')
  `
  const mediaRealCostCond = sql`
    ${mediaCostedCond}
    and coalesce(metadata::jsonb->>'costSource', '') in
      ('verified_purchase', 'account_pool_package')
  `
  return sql`
    with relay as (
      select
        count(*)::int as calls,
        count(*) filter (where metadata ? 'providerCostCents')::int as costed_calls,
        count(*) filter (where cost_cents > 0)::int as revenue_calls,
        count(*) filter (where cost_cents > 0 and metadata ? 'providerCostCents')::int as revenue_costed_calls,
        coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
        coalesce(sum(case when metadata ? 'providerCostCents' then cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
        coalesce(sum(case when metadata ? 'providerCostCents' then coalesce((metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as cost_cents,
        count(*) filter (where ${relayRealCostCond})::int as real_costed_calls,
        coalesce(sum(case when ${relayRealCostCond} then cost_cents else 0 end), 0)::numeric as real_costed_revenue_cents,
        coalesce(sum(case when ${relayRealCostCond} then coalesce((metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as real_cost_cents
      from llm_call_logs
      where ${relayWhere}
    ),
    gateway as (
      select
        count(*)::int as calls,
        count(cost_cents)::int as costed_calls,
        coalesce(sum(cost_cents), 0)::numeric as cost_cents
      from llm_call_logs
      where ${gatewayWhere}
    ),
    refunded as (
      select
        count(*)::int as calls,
        coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
        coalesce(
          sum(
            case
              when metadata ? 'providerCostCents'
                then coalesce((metadata->>'providerCostCents')::numeric, 0)
              else 0
            end
          ),
          0
        )::numeric as cost_cents
      from llm_call_logs
      where created_at >= ${sinceIso}::timestamptz
        and created_at <= ${untilIso}::timestamptz
        and status in ('success', 'partial')
        and refunded = true
        and coalesce(metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER}
        ${LIVE_INTERNAL_TEST_FILTER}
    ),
    media as (
      select
        count(*)::int as calls,
        count(*) filter (where ${mediaCostedCond})::int as costed_calls,
        count(*) filter (where ${mediaRevenueExpr} > 0)::int as revenue_calls,
        count(*) filter (where ${mediaRevenueExpr} > 0 and ${mediaCostedCond})::int as revenue_costed_calls,
        coalesce(sum(${mediaRevenueExpr}), 0)::numeric as revenue_cents,
        coalesce(sum(case when ${mediaCostedCond} then ${mediaRevenueExpr} else 0 end), 0)::numeric as costed_revenue_cents,
        coalesce(sum(case when ${mediaCostedCond} then coalesce(cost, 0) else 0 end), 0)::numeric as cost_cents,
        count(*) filter (where ${mediaRealCostCond})::int as real_costed_calls,
        coalesce(sum(case when ${mediaRealCostCond} then ${mediaRevenueExpr} else 0 end), 0)::numeric as real_costed_revenue_cents,
        coalesce(sum(case when ${mediaRealCostCond} then coalesce(cost, 0) else 0 end), 0)::numeric as real_cost_cents
      from ai_cost_records
      where ${mediaWhere}
    ),
    consumer_rev as (
      select count(*)::int as calls, coalesce(sum(abs(amount_cents)), 0)::numeric as revenue_cents
      from zhihui_value_transactions
      where created_at >= ${sinceIso}::timestamptz
        and created_at <= ${untilIso}::timestamptz
        and type = 'spend'
        and coalesce(source, '') <> 'ai_media'
        and coalesce(source, '') not like '%revoke%'
        ${LIVE_CONSUMER_ADMIN_FILTER}
    ),
    consumer_cost_rows as (
      select distinct on (ref_key) id, cost, cost_status, created_at
      from (
        select
          coalesce(
            nullif(metadata::jsonb->>'billingReferenceId', ''),
            nullif(metadata::jsonb->>'referenceId', ''),
            nullif(regexp_replace(coalesce(metadata::jsonb->>'idempotencyKey', ''), '^llm_cost:', ''), ''),
            id::text
          ) as ref_key,
          id, cost, cost_status, created_at
        from ai_cost_records
        where created_at >= ${sinceIso}::timestamptz
          and created_at <= ${untilIso}::timestamptz
          and request_type not like 'media_%'
          and ${LIVE_COST_RECORD_INTERNAL_TEST_FILTER}
      ) x
      order by ref_key, created_at desc
    ),
    consumer_cost as (
      select
        count(*)::int as calls,
        count(*) filter (where cost is not null and coalesce(cost_status, '') <> 'unknown')::int as costed_calls,
        coalesce(sum(case when cost is not null and coalesce(cost_status, '') <> 'unknown' then coalesce(cost, 0) else 0 end), 0)::numeric as cost_cents
      from consumer_cost_rows
    )
    select
      relay.calls as relay_calls,
      relay.costed_calls as relay_costed_calls,
      relay.revenue_calls as relay_revenue_calls,
      relay.revenue_costed_calls as relay_revenue_costed_calls,
      relay.revenue_cents as relay_revenue_cents,
      relay.costed_revenue_cents as relay_costed_revenue_cents,
      relay.cost_cents as relay_cost_cents,
      relay.real_costed_calls as relay_real_costed_calls,
      relay.real_costed_revenue_cents as relay_real_costed_revenue_cents,
      relay.real_cost_cents as relay_real_cost_cents,
      gateway.calls as gateway_calls,
      gateway.costed_calls as gateway_costed_calls,
      gateway.cost_cents as gateway_cost_cents,
      refunded.calls as refunded_calls,
      refunded.revenue_cents as refunded_revenue_cents,
      refunded.cost_cents as refunded_cost_cents,
      media.calls as media_calls,
      media.costed_calls as media_costed_calls,
      media.revenue_calls as media_revenue_calls,
      media.revenue_costed_calls as media_revenue_costed_calls,
      media.revenue_cents as media_revenue_cents,
      media.costed_revenue_cents as media_costed_revenue_cents,
      media.cost_cents as media_cost_cents,
      media.real_costed_calls as media_real_costed_calls,
      media.real_costed_revenue_cents as media_real_costed_revenue_cents,
      media.real_cost_cents as media_real_cost_cents,
      consumer_rev.calls as consumer_rev_calls,
      consumer_rev.revenue_cents as consumer_revenue_cents,
      consumer_cost.calls as consumer_cost_calls,
      consumer_cost.costed_calls as consumer_costed_calls,
      consumer_cost.cost_cents as consumer_cost_cents
    from relay, gateway, refunded, media, consumer_rev, consumer_cost
  `
}

/**
 * 内部自用/开发算力单独汇总：只统计管理员账号、E2E/探针与开发测试账号的调用成本，
 * 与对外经营口径完全隔离；调用方仍按同一窗口、同一成功口径（success/partial 且未退款）统计。
 */
export function buildLiveInternalComputeSql(range: Pick<LiveProfitRange, 'sinceIso' | 'untilIso'>) {
  const { sinceIso, untilIso } = range
  return sql`
    with internal_llm as (
      select
        count(*) filter (where coalesce(l.metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER})::int as llm_calls,
        count(*) filter (where coalesce(l.metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER} and (l.metadata ? 'providerCostCents' or (coalesce(l.total_tokens, 0) = 0 and coalesce(l.prompt_tokens, 0) = 0 and coalesce(l.completion_tokens, 0) = 0)))::int as llm_costed_calls,
        count(*) filter (where coalesce(l.metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER} and not (l.metadata ? 'providerCostCents') and coalesce(l.total_tokens, 0) = 0 and coalesce(l.prompt_tokens, 0) = 0 and coalesce(l.completion_tokens, 0) = 0)::int as llm_zero_usage_calls,
        coalesce(sum(case when coalesce(l.metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER} and l.metadata ? 'providerCostCents' then coalesce((l.metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as llm_cost_cents,
        count(*) filter (where l.metadata->>'writer' = ${LIVE_GATEWAY_WRITER})::int as gateway_calls,
        count(*) filter (where l.metadata->>'writer' = ${LIVE_GATEWAY_WRITER} and (l.cost_cents is not null or (coalesce(l.total_tokens, 0) = 0 and coalesce(l.prompt_tokens, 0) = 0 and coalesce(l.completion_tokens, 0) = 0)))::int as gateway_costed_calls,
        count(*) filter (where l.metadata->>'writer' = ${LIVE_GATEWAY_WRITER} and l.cost_cents is null and coalesce(l.total_tokens, 0) = 0 and coalesce(l.prompt_tokens, 0) = 0 and coalesce(l.completion_tokens, 0) = 0)::int as gateway_zero_usage_calls,
        coalesce(sum(case when l.metadata->>'writer' = ${LIVE_GATEWAY_WRITER} and l.cost_cents is not null then l.cost_cents else 0 end), 0)::numeric as gateway_cost_cents
      from llm_call_logs l
      left join users u on u.id = l.user_id
      where l.created_at >= ${sinceIso}::timestamptz
        and l.created_at <= ${untilIso}::timestamptz
        and l.status in ('success', 'partial')
        and l.refunded = false
        and (
          coalesce(l.metadata->>'internalTest', '') = 'true'
          or coalesce(l.metadata->>'isTestCall', '') = 'true'
          or coalesce(u.is_system_admin, false) = true
          or coalesce(u.role_id, 0) >= 1
          or lower(coalesce(u.username, '')) ~ ${INTERNAL_TEST_USERNAME_PATTERN}
        )
    ),
    internal_media as (
      select
        count(*)::int as media_calls,
        count(*) filter (where r.cost is not null and coalesce(r.cost_status, '') <> 'unknown')::int as media_costed_calls,
        coalesce(sum(case when r.cost is not null and coalesce(r.cost_status, '') <> 'unknown' then r.cost else 0 end), 0)::numeric as media_cost_cents
      from ai_cost_records r
      left join users u on u.id = r.user_id
      where r.created_at >= ${sinceIso}::timestamptz
        and r.created_at <= ${untilIso}::timestamptz
        and r.request_type like 'media_%'
        and (
          coalesce(r.metadata::jsonb->>'internalTest', '') = 'true'
          or coalesce(r.metadata::jsonb->>'isTestCall', '') = 'true'
          or coalesce(u.is_system_admin, false) = true
          or coalesce(u.role_id, 0) >= 1
          or lower(coalesce(u.username, '')) ~ ${INTERNAL_TEST_USERNAME_PATTERN}
        )
    )
    select
      internal_llm.llm_calls,
      internal_llm.llm_costed_calls,
      internal_llm.llm_zero_usage_calls,
      internal_llm.llm_cost_cents,
      internal_llm.gateway_calls,
      internal_llm.gateway_costed_calls,
      internal_llm.gateway_zero_usage_calls,
      internal_llm.gateway_cost_cents,
      internal_media.media_calls,
      internal_media.media_costed_calls,
      internal_media.media_cost_cents
    from internal_llm, internal_media
  `
}

export async function getLiveProfitReport(
  args: { window?: LiveProfitWindow; limit?: number; until?: Date } = {},
): Promise<LiveProfitReport> {
  const range = resolveLiveProfitRange(args.window, args.until)
  const { window, sinceIso, untilIso, bucketTrunc, bucketFmt, bucketLabels } = range
  const rawLimit = args.limit === undefined ? null : Number(args.limit)
  const limit =
    rawLimit === null || !Number.isFinite(rawLimit)
      ? null
      : Math.min(Math.max(Math.trunc(rawLimit), 1), 500)
  const until = range.until
  const realtimeEndMinute = Math.floor(until.getTime() / 60_000) * 60_000
  const realtimeStartIso = new Date(realtimeEndMinute - 29 * 60_000).toISOString()
  const limitClause = limit === null ? sql`` : sql`limit ${limit}`

  const relayWhere = sql`
    created_at >= ${sinceIso}::timestamptz
    and created_at <= ${untilIso}::timestamptz
    and status in ('success', 'partial')
    and refunded = false
    and coalesce(metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER}
    ${LIVE_INTERNAL_TEST_FILTER}
  `
  const gatewayWhere = sql`
    created_at >= ${sinceIso}::timestamptz
    and created_at <= ${untilIso}::timestamptz
    and status in ('success', 'partial')
    and refunded = false
    and metadata->>'writer' = ${LIVE_GATEWAY_WRITER}
    ${LIVE_INTERNAL_TEST_FILTER}
  `
  const mediaWhere = sql`
    created_at >= ${sinceIso}::timestamptz
    and created_at <= ${untilIso}::timestamptz
    and request_type like 'media_%'
    and ${LIVE_COST_RECORD_INTERNAL_TEST_FILTER}
  `
  const mediaCostedCond = sql`
    cost is not null and coalesce(cost_status, '') <> 'unknown'
  `
  const mediaRevenueExpr = sql`
    coalesce(nullif(metadata::jsonb->>'userPricePoints', '')::numeric, 0)
  `
  const relayRealCostCond = sql`
    metadata ? 'providerCostCents'
    and coalesce(metadata->>'costBasis', '') = 'actual'
    and coalesce(metadata->>'providerCostSource', '') in
      ('verified_purchase', 'account_pool_package', 'dynamic_upstream')
  `
  const mediaRealCostCond = sql`
    ${mediaCostedCond}
    and coalesce(metadata::jsonb->>'costSource', '') in
      ('verified_purchase', 'account_pool_package')
  `

  const [totalsRes, modelRes, trendRes, realtimeRes, previousTotalsRes, internalRes] =
    await Promise.all([
      db.execute(buildLiveProfitTotalsSql(range)),
      db.execute(sql`
      select * from (
        select
          'relay' as source,
          coalesce(model, 'unknown') as model,
          count(*)::int as calls,
          count(*) filter (where metadata ? 'providerCostCents')::int as costed_calls,
          coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
          coalesce(sum(case when metadata ? 'providerCostCents' then cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
          coalesce(sum(case when metadata ? 'providerCostCents' then coalesce((metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as cost_cents,
          count(*) filter (where ${relayRealCostCond})::int as real_costed_calls,
          coalesce(sum(case when ${relayRealCostCond} then cost_cents else 0 end), 0)::numeric as real_costed_revenue_cents,
          coalesce(sum(case when ${relayRealCostCond} then coalesce((metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as real_cost_cents,
          avg(nullif(metadata->>'multiplier', '')::numeric) filter (where metadata ? 'multiplier') as avg_multiplier,
          count(*) filter (where metadata ? 'multiplier')::int as multiplier_calls
        from llm_call_logs
        where ${relayWhere}
        group by 2
        union all
        select
          'gateway' as source,
          coalesce(model, 'unknown') as model,
          count(*)::int as calls,
          count(cost_cents)::int as costed_calls,
          0::numeric as revenue_cents,
          0::numeric as costed_revenue_cents,
          coalesce(sum(cost_cents), 0)::numeric as cost_cents,
          0::int as real_costed_calls,
          0::numeric as real_costed_revenue_cents,
          0::numeric as real_cost_cents,
          null::numeric as avg_multiplier,
          0::int as multiplier_calls
        from llm_call_logs
        where ${gatewayWhere}
        group by 2
        union all
        select
          'media' as source,
          coalesce(model, 'unknown') as model,
          count(*)::int as calls,
          count(*) filter (where ${mediaCostedCond})::int as costed_calls,
          coalesce(sum(${mediaRevenueExpr}), 0)::numeric as revenue_cents,
          coalesce(sum(case when ${mediaCostedCond} then ${mediaRevenueExpr} else 0 end), 0)::numeric as costed_revenue_cents,
          coalesce(sum(case when ${mediaCostedCond} then coalesce(cost, 0) else 0 end), 0)::numeric as cost_cents,
          count(*) filter (where ${mediaRealCostCond})::int as real_costed_calls,
          coalesce(sum(case when ${mediaRealCostCond} then ${mediaRevenueExpr} else 0 end), 0)::numeric as real_costed_revenue_cents,
          coalesce(sum(case when ${mediaRealCostCond} then coalesce(cost, 0) else 0 end), 0)::numeric as real_cost_cents,
          null::numeric as avg_multiplier,
          0::int as multiplier_calls
        from ai_cost_records
        where ${mediaWhere}
        group by 2
      ) u
      order by (source = 'gateway'), revenue_cents desc, cost_cents desc
      ${limitClause}
    `),
      db.execute(sql`
      select source, bucket, first_at, revenue_cents, costed_revenue_cents, cost_cents
      from (
        select
          'relay' as source,
          to_char(date_trunc(${bucketTrunc}, created_at at time zone 'Asia/Shanghai'), ${bucketFmt}) as bucket,
          min(created_at) as first_at,
          coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
          coalesce(sum(case when metadata ? 'providerCostCents' then cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
          coalesce(sum(case when metadata ? 'providerCostCents' then coalesce((metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as cost_cents
        from llm_call_logs
        where ${relayWhere}
        group by 2
        union all
        select
          'gateway' as source,
          to_char(date_trunc(${bucketTrunc}, created_at at time zone 'Asia/Shanghai'), ${bucketFmt}) as bucket,
          min(created_at) as first_at,
          0::numeric as revenue_cents,
          0::numeric as costed_revenue_cents,
          coalesce(sum(cost_cents), 0)::numeric as cost_cents
        from llm_call_logs
        where ${gatewayWhere}
        group by 2
        union all
        select
          'media' as source,
          to_char(date_trunc(${bucketTrunc}, created_at at time zone 'Asia/Shanghai'), ${bucketFmt}) as bucket,
          min(created_at) as first_at,
          coalesce(sum(${mediaRevenueExpr}), 0)::numeric as revenue_cents,
          coalesce(sum(case when ${mediaCostedCond} then ${mediaRevenueExpr} else 0 end), 0)::numeric as costed_revenue_cents,
          coalesce(sum(case when ${mediaCostedCond} then coalesce(cost, 0) else 0 end), 0)::numeric as cost_cents
        from ai_cost_records
        where ${mediaWhere}
        group by 2
      ) t
      order by first_at asc
    `),
      db.execute(sql`
      select
        to_char(date_trunc('minute', created_at at time zone 'Asia/Shanghai'), 'HH24:MI') as bucket,
        count(*)::int as calls,
        coalesce(sum(cost_cents), 0)::numeric as revenue_cents,
        coalesce(sum(case when metadata ? 'providerCostCents' then cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
        coalesce(sum(case when metadata ? 'providerCostCents' then coalesce((metadata->>'providerCostCents')::numeric, 0) else 0 end), 0)::numeric as cost_cents
      from llm_call_logs
      where created_at >= ${realtimeStartIso}::timestamptz
        and created_at <= ${untilIso}::timestamptz
        and status in ('success', 'partial')
        and refunded = false
        and coalesce(metadata->>'writer', '') <> ${LIVE_GATEWAY_WRITER}
        ${LIVE_INTERNAL_TEST_FILTER}
      group by 1
    `),
      db.execute(
        buildLiveProfitTotalsSql({
          sinceIso: range.previousSinceIso,
          untilIso: range.previousUntilIso,
        }),
      ),
      db.execute(buildLiveInternalComputeSql(range)),
    ])

  const t = rowsOf<Record<string, unknown>>(totalsRes)[0] ?? {}
  const relayCalls = asNum(t.relay_calls)
  const relayCostedCalls = asNum(t.relay_costed_calls)
  const relayRevenueCalls = asNum(t.relay_revenue_calls)
  const relayRevenueCostedCalls = asNum(t.relay_revenue_costed_calls)
  const relayRevenue = asNum(t.relay_revenue_cents)
  const relayCostedRevenue = asNum(t.relay_costed_revenue_cents)
  const relayCost = asNum(t.relay_cost_cents)
  const refundedCalls = asNum(t.refunded_calls)
  const refundedRevenueCents = asNum(t.refunded_revenue_cents)
  const refundedCostCents = asNum(t.refunded_cost_cents)
  const gatewayCalls = asNum(t.gateway_calls)
  const gatewayCostedCalls = asNum(t.gateway_costed_calls)
  // ai-service 网关日志的 cost_cents 单位是“美元分”，这里统一按价格解析同源汇率折成
  // “人民币分”，与 relay/media 的 costCents 同单位；未知(NULL)不参与成本合计。
  const gatewayFx = usdToCny()
  const gatewayToCnyCents = (usdCents: number) => Math.round(usdCents * gatewayFx * 1e6) / 1e6
  const gatewayCost = gatewayToCnyCents(asNum(t.gateway_cost_cents))
  const gatewayUnknownCostCalls = Math.max(0, gatewayCalls - gatewayCostedCalls)
  const mediaCalls = asNum(t.media_calls)
  const mediaCostedCalls = asNum(t.media_costed_calls)
  const mediaRevenueCalls = asNum(t.media_revenue_calls)
  const mediaRevenueCostedCalls = asNum(t.media_revenue_costed_calls)
  const mediaRevenue = asNum(t.media_revenue_cents)
  const mediaCostedRevenue = asNum(t.media_costed_revenue_cents)
  const mediaCost = asNum(t.media_cost_cents)
  const consumerRevCalls = asNum(t.consumer_rev_calls)
  const consumerRevenue = asNum(t.consumer_revenue_cents)
  const consumerCostCalls = asNum(t.consumer_cost_calls)
  const consumerCostedCalls = asNum(t.consumer_costed_calls)
  const consumerCost = asNum(t.consumer_cost_cents)
  const realCostCalls = asNum(t.relay_real_costed_calls) + asNum(t.media_real_costed_calls)
  const realCostCents = asNum(t.relay_real_cost_cents) + asNum(t.media_real_cost_cents)
  const realCostedRevenueCents =
    asNum(t.relay_real_costed_revenue_cents) + asNum(t.media_real_costed_revenue_cents)

  const internalRaw = rowsOf<Record<string, unknown>>(internalRes)[0] ?? {}
  const internalLlmCalls = asNum(internalRaw.llm_calls)
  const internalLlmCostedCalls = asNum(internalRaw.llm_costed_calls)
  const internalLlmZeroUsageCalls = asNum(internalRaw.llm_zero_usage_calls)
  const internalLlmCost = asNum(internalRaw.llm_cost_cents)
  const internalGatewayCalls = asNum(internalRaw.gateway_calls)
  const internalGatewayCostedCalls = asNum(internalRaw.gateway_costed_calls)
  const internalGatewayZeroUsageCalls = asNum(internalRaw.gateway_zero_usage_calls)
  const internalGatewayCost = gatewayToCnyCents(asNum(internalRaw.gateway_cost_cents))
  const internalMediaCalls = asNum(internalRaw.media_calls)
  const internalMediaCostedCalls = asNum(internalRaw.media_costed_calls)
  const internalMediaCost = asNum(internalRaw.media_cost_cents)
  const internalCalls = internalLlmCalls + internalGatewayCalls + internalMediaCalls
  const internalCostedCalls =
    internalLlmCostedCalls + internalGatewayCostedCalls + internalMediaCostedCalls
  const internalCompute: LiveInternalComputeSummary = {
    calls: internalCalls,
    costedCalls: internalCostedCalls,
    unknownCostCalls: Math.max(0, internalCalls - internalCostedCalls),
    zeroUsageCalls: internalLlmZeroUsageCalls + internalGatewayZeroUsageCalls,
    costCents: internalLlmCost + internalGatewayCost + internalMediaCost,
    llmCalls: internalLlmCalls,
    llmCostCents: internalLlmCost,
    gatewayCalls: internalGatewayCalls,
    gatewayCostCents: internalGatewayCost,
    mediaCalls: internalMediaCalls,
    mediaCostCents: internalMediaCost,
  }

  const calls = relayCalls + mediaCalls
  const costedCalls = relayCostedCalls + mediaCostedCalls
  const revenueCalls = relayRevenueCalls + mediaRevenueCalls
  const revenueCostedCalls = relayRevenueCostedCalls + mediaRevenueCostedCalls
  const revenueCents = relayRevenue + mediaRevenue
  const costedRevenueCents = relayCostedRevenue + mediaCostedRevenue
  const costCents = relayCost + mediaCost
  const profitCents = costedRevenueCents - costCents
  const consumerCalls = Math.max(consumerRevCalls, consumerCostCalls)
  const consumerUnknownCostCalls = Math.max(0, consumerCostCalls - consumerCostedCalls)

  const costSourceMap = await loadModelCostSourceMap().catch(() => new Map())
  const rows: LiveProfitModelRow[] = rowsOf<Record<string, unknown>>(modelRes).map((r) => {
    const source = String(r.source) as LiveProfitSource
    const rowCalls = asNum(r.calls)
    const costed = asNum(r.costed_calls)
    const revenue = asNum(r.revenue_cents)
    const costedRevenue = asNum(r.costed_revenue_cents)
    const cost = asNum(r.cost_cents)
    const modelName = String(r.model ?? 'unknown')
    const rowRealCostedCalls = asNum(r.real_costed_calls)
    const rowRealCost = asNum(r.real_cost_cents)
    const rowRealCostedRevenue = asNum(r.real_costed_revenue_cents)
    if (source === 'gateway') {
      return {
        source,
        model: modelName,
        calls: rowCalls,
        costedCalls: costed,
        revenueCents: 0,
        costedRevenueCents: 0,
        costCents: gatewayToCnyCents(cost),
        profitCents: null,
        margin: null,
        costCoverage: rowCalls > 0 ? costed / rowCalls : 0,
        revenueCostCoverage: 1,
        costSource: 'missing',
        costSourceLabel: modelCostSourceLabel('missing'),
        costSourceDescription: modelCostSourceDescription('missing'),
        realCost: false,
        realCostCalls: 0,
        realCostCents: 0,
        realCostedRevenueCents: 0,
        observedMultiplier: null,
        multiplierCalls: 0,
      }
    }
    const observedRaw = r.avg_multiplier
    const observedMultiplier =
      observedRaw === null || observedRaw === undefined ? null : asNum(observedRaw)
    const rowProfit = costedRevenue - cost
    const costSource = lookupModelCostSource(costSourceMap, modelName, source) ?? 'missing'
    return {
      source,
      model: modelName,
      calls: rowCalls,
      costedCalls: costed,
      revenueCents: revenue,
      costedRevenueCents: costedRevenue,
      costCents: cost,
      profitCents: rowProfit,
      margin: costedRevenue > 0 ? rowProfit / costedRevenue : 0,
      costCoverage: rowCalls > 0 ? costed / rowCalls : 0,
      revenueCostCoverage: revenue > 0 ? costedRevenue / revenue : 0,
      costSource,
      costSourceLabel: modelCostSourceLabel(costSource),
      costSourceDescription: modelCostSourceDescription(costSource),
      realCost: costed > 0 && rowRealCostedCalls === costed,
      realCostCalls: rowRealCostedCalls,
      realCostCents: rowRealCost,
      realCostedRevenueCents: rowRealCostedRevenue,
      observedMultiplier,
      multiplierCalls: asNum(r.multiplier_calls),
    }
  })

  type TrendAcc = {
    label: string
    revenueCents: number
    costedRevenueCents: number
    costCents: number
    gatewayCostCents: number
  }
  const trendMap = new Map<string, TrendAcc>()
  for (const r of rowsOf<Record<string, unknown>>(trendRes)) {
    const label = String(r.bucket ?? '')
    if (!label) continue
    const source = String(r.source)
    const current =
      trendMap.get(label) ??
      ({
        label,
        revenueCents: 0,
        costedRevenueCents: 0,
        costCents: 0,
        gatewayCostCents: 0,
      } satisfies TrendAcc)
    if (source === 'gateway') {
      current.gatewayCostCents += asNum(r.cost_cents)
    } else {
      current.revenueCents += asNum(r.revenue_cents)
      current.costedRevenueCents += asNum(r.costed_revenue_cents)
      current.costCents += asNum(r.cost_cents)
    }
    trendMap.set(label, current)
  }

  // 补齐空白时间桶,保证曲线连续且横轴稳定
  const trend: LiveProfitTrendPoint[] = bucketLabels.map((label) => {
    const acc = trendMap.get(label)
    const costedRevenue = acc?.costedRevenueCents ?? 0
    const cost = acc?.costCents ?? 0
    return {
      bucket: label,
      revenueCents: acc?.revenueCents ?? 0,
      costedRevenueCents: costedRevenue,
      costCents: cost,
      profitCents: costedRevenue - cost,
      gatewayCostCents: gatewayToCnyCents(acc?.gatewayCostCents ?? 0),
    }
  })

  // 近 30 分钟逐分钟利润序列：即使 7 天/30 天窗口按天聚合，也能看到当下实时经营脉冲
  const rtProfitMap = new Map<
    string,
    { calls: number; revenueCents: number; costedRevenueCents: number; costCents: number }
  >()
  for (const r of rowsOf<Record<string, unknown>>(realtimeRes)) {
    const label = String(r.bucket ?? '')
    if (!label) continue
    rtProfitMap.set(label, {
      calls: asNum(r.calls),
      revenueCents: asNum(r.revenue_cents),
      costedRevenueCents: asNum(r.costed_revenue_cents),
      costCents: asNum(r.cost_cents),
    })
  }
  const realtimeTrend: LiveProfitMinutePoint[] = Array.from({ length: 30 }, (_, i) => {
    const bucket = liveBucketLabel('1h', realtimeEndMinute - (29 - i) * 60_000)
    const acc = rtProfitMap.get(bucket)
    const costedRevenue = acc?.costedRevenueCents ?? 0
    const cost = acc?.costCents ?? 0
    return {
      bucket,
      calls: acc?.calls ?? 0,
      revenueCents: acc?.revenueCents ?? 0,
      costCents: cost,
      profitCents: costedRevenue - cost,
    }
  })

  const prev = rowsOf<Record<string, unknown>>(previousTotalsRes)[0] ?? {}
  const previousRevenueCents = asNum(prev.relay_revenue_cents) + asNum(prev.media_revenue_cents)
  const previousCostedRevenueCents =
    asNum(prev.relay_costed_revenue_cents) + asNum(prev.media_costed_revenue_cents)
  const previousCostCents = asNum(prev.relay_cost_cents) + asNum(prev.media_cost_cents)
  const previousProfitCents = previousCostedRevenueCents - previousCostCents
  const previousRevenueCalls = asNum(prev.relay_revenue_calls) + asNum(prev.media_revenue_calls)
  const previousCalls = asNum(prev.relay_calls) + asNum(prev.media_calls)
  const pctDelta = (current: number, previous: number): number | null =>
    previous > 0 ? (current - previous) / previous : null
  const comparison: LiveProfitComparison = {
    previousSince: range.previousSinceIso,
    previousUntil: range.previousUntilIso,
    revenueCents: previousRevenueCents,
    costCents: previousCostCents,
    profitCents: previousProfitCents,
    revenueCalls: previousRevenueCalls,
    margin: previousCostedRevenueCents > 0 ? previousProfitCents / previousCostedRevenueCents : 0,
    revenueDeltaCents: revenueCents - previousRevenueCents,
    revenueDeltaPct: pctDelta(revenueCents, previousRevenueCents),
    costDeltaCents: costCents - previousCostCents,
    costDeltaPct: pctDelta(costCents, previousCostCents),
    profitDeltaCents: profitCents - previousProfitCents,
    profitDeltaPct: pctDelta(profitCents, previousProfitCents),
    callsDelta: calls - previousCalls,
  }

  const realProfitCents = realCostedRevenueCents - realCostCents
  const realMargin = realCostedRevenueCents > 0 ? realProfitCents / realCostedRevenueCents : 0
  const realCostCoverage = calls > 0 ? Math.min(1, realCostCalls / calls) : 0
  const realRevenueCostCoverage =
    revenueCents > 0 ? Math.min(1, realCostedRevenueCents / revenueCents) : 0
  const referenceCostCalls = Math.max(0, costedCalls - realCostCalls)
  const referenceCostCents = Math.max(0, costCents - realCostCents)
  const referenceCostedRevenueCents = Math.max(0, costedRevenueCents - realCostedRevenueCents)
  const referenceProfitCents = referenceCostedRevenueCents - referenceCostCents
  const negativeModels = rows.filter(
    (r) =>
      r.source !== 'gateway' &&
      r.realCostCalls > 0 &&
      r.revenueCents > 0 &&
      r.realCostedRevenueCents - r.realCostCents < 0,
  ).length

  return {
    generatedAt: until.toISOString(),
    window,
    since: sinceIso,
    until: untilIso,
    summary: {
      calls,
      costedCalls,
      revenueCalls,
      revenueCostedCalls,
      revenueCents,
      costedRevenueCents,
      costCents,
      profitCents,
      margin: costedRevenueCents > 0 ? profitCents / costedRevenueCents : 0,
      costCoverage: calls > 0 ? costedCalls / calls : 0,
      revenueCostCoverage: revenueCents > 0 ? costedRevenueCents / revenueCents : 0,
      gapRevenueCents: Math.max(0, revenueCents - costedRevenueCents),
      gatewayCalls,
      gatewayCostedCalls,
      gatewayUnknownCostCalls,
      gatewayCostCents: gatewayCost,
      mediaCalls,
      mediaRevenueCents: mediaRevenue,
      mediaCostCents: mediaCost,
      mediaProfitCents: mediaCostedRevenue - mediaCost,
      consumerCalls,
      consumerRevenueCents: consumerRevenue,
      consumerCostCents: consumerCost,
      consumerProfitCents: consumerRevenue - consumerCost,
      consumerUnknownCostCalls,
      negativeModels,
      unknownCostCalls: Math.max(0, calls - costedCalls),
      refundedCalls,
      refundedRevenueCents,
      refundedCostCents,
      realCostCalls,
      realCostCents,
      realCostedRevenueCents,
      realProfitCents,
      realMargin,
      realCostCoverage,
      realRevenueCostCoverage,
      referenceCostCalls,
      referenceCostCents,
      referenceCostedRevenueCents,
      referenceProfitCents,
    },
    internalCompute,
    comparison,
    rows,
    rowsTotal: rows.length,
    realtimeTrend,
    trend,
  }
}

// =============================================================================
// 8. backfillCostPrices 成本列回填(2026-11-14 立)
// =============================================================================
// 迁移 400 之后,历史模型行的 cost_* 仍为 null(售价有值但成本未知)。
// 这里按 metadata.priceSource.profitFactor 一次性反推回填,幂等:
// 只处理 cost_* 为空且 profitFactor>=1 的行,重复调用不会覆盖已有值。
// 人工调价/sweep 之后的成本列由写入路径直接维护,不依赖本函数。

interface CostBackfillResult {
  /** 待处理候选(成本为空的模型行) */
  scanned: number
  /** 本次回填行数 */
  updated: number
  /** 候选里既无 profitFactor 也无公示价、无法反推的行数 */
  skipped: number
  /** 按来源拆分,便于判断回填可信度 */
  bySource: { metadata: number; catalog: number }
}

/**
 * 成本列回填(2026-11-14 立,2026-11-26 扩展公示价兜底)。
 *
 * 两段幂等更新,只碰 cost_* 仍为空的行:
 * 1. 有 `metadata.priceSource.profitFactor` 的,按历史售价反推;
 * 2. 没有留痕但 `ai_pricing` 有同模型 token 公示价的,按 `公示价 / PROFIT_FACTOR` 反推。
 *
 * 第 2 段只用于把"有售价、没成本"的模型从 fail-closed 里救回来:成本由平台自己设定的
 * 公示价倒推,毛利率恒等于 PROFIT_FACTOR,不会比公示价更亏;仍然没有公示价的模型继续
 * 返回 null,由 LLM 预检 fail-closed 503,不白送。
 */
export async function backfillCostPrices(): Promise<CostBackfillResult> {
  const scanRes = await db.execute(sql`
    select count(*)::int as n
    from ai_model_config_models
    where cost_input_price_per_1k is null or cost_output_price_per_1k is null
  `)
  const scanned = asNum(rowsOf<{ n: number }>(scanRes)[0]?.n)

  const metadataRes = await db.execute(sql`
    with src as (
      select id,
             input_price_per_1k,
             output_price_per_1k,
             nullif(metadata->'priceSource'->>'profitFactor', '')::numeric as pf
      from ai_model_config_models
      where (cost_input_price_per_1k is null or cost_output_price_per_1k is null)
        and metadata ? 'priceSource'
    )
    update ai_model_config_models m
    set cost_input_price_per_1k = round(s.input_price_per_1k / s.pf, 6),
        cost_output_price_per_1k = round(s.output_price_per_1k / s.pf, 6),
        updated_at = now()
    from src s
    where m.id = s.id
      and s.pf is not null
      and s.pf >= 1
    returning m.id
  `)
  const metadataUpdated = rowsOf<Record<string, unknown>>(metadataRes).length

  const catalogRes = await db.execute(sql`
    with src as (
      select distinct on (lower(model_id))
             lower(model_id) as mid,
             input_token_price as ip,
             output_token_price as op
      from ai_pricing
      where coalesce(billing_mode, 'token') = 'token'
        and input_token_price > 0
        and output_token_price > 0
        and (expires_at is null or expires_at > now())
      order by lower(model_id), effective_at desc
    )
    update ai_model_config_models m
    set cost_input_price_per_1k = round(s.ip / ${PROFIT_FACTOR}, 6),
        cost_output_price_per_1k = round(s.op / ${PROFIT_FACTOR}, 6),
        updated_at = now()
    from src s
    where lower(m.model_id) = s.mid
      and (m.cost_input_price_per_1k is null or m.cost_output_price_per_1k is null)
    returning m.id
  `)
  const catalogUpdated = rowsOf<Record<string, unknown>>(catalogRes).length

  const updated = metadataUpdated + catalogUpdated
  return {
    scanned,
    updated,
    skipped: Math.max(0, scanned - updated),
    bySource: { metadata: metadataUpdated, catalog: catalogUpdated },
  }
}

// =============================================================================
// 9. backfillCallCosts 历史调用成本补数(2026-11-14 立)
// =============================================================================
// 背景:成本/毛利从 2026-11-14 起才在 recordCall 里落账(metadata.providerCostCents),
// 存量 llm_call_logs 全部缺这两个键 ⇒ 利润看板的历史区间成本覆盖率恒为 0。
//
// 口径(与在线计费同源,不另造一套):
// - token 模式:成本 = prompt_tokens/1000 × 模型采购入价 + completion_tokens/1000 × 采购出价;
// - per_call/per_image/per_video/per_credit:按「采购成本 / 售价」的模型级比率 × 实收,
//   比率取 cost_* / price_*,缺失时退回 1/profitFactor;
// - 毛利 = 实收(cost_cents) − 采购成本,允许为负(亏损调用必须如实暴露);
// - BYOK:上游成本由用户自付 ⇒ 成本 0;2026-12-21 起平台手续费恒 0,历史行毛利按旧 platformFeeCents;
// - 缓存命中:未调用上游 ⇒ 成本 0、毛利 0。
//
// 幂等:只处理 metadata 尚无 providerCostCents 的行,重复调用不会覆盖已有值。

interface CallCostBackfillResult {
  /** 待补候选数(成功/部分成功且尚无成本留痕) */
  scanned: number
  /** 本次实际写入行数 */
  updated: number
  /** 按成本口径拆分 */
  byBasis: {
    actual: number
    derived: number
    byok: number
    cacheHit: number
    personalPool: number
    subscription: number
  }
  /** 模型无采购成本、无法反推的行数 */
  skipped: number
  dryRun: boolean
}

/** 模型 → 真实采购成本 的单一来源 CTE。
 *  历史补数只接纳带凭证、已核验的真实采购/号池套餐成本；官方参考、售价倒推与历史未核验
 *  一律不参与回填，更不能再用售价÷profitFactor 反推成本。 */
function modelCostCte() {
  return sql`
    model_cost as (
      select distinct on (lower(m.model_id))
        lower(m.model_id) as mid,
        m.cost_source as cost_source,
        m.cost_input_price_per_1k as cost_in,
        m.cost_output_price_per_1k as cost_out,
        case
          when coalesce(m.input_price_per_1k, 0) > 0 and m.cost_input_price_per_1k is not null
            then m.cost_input_price_per_1k / m.input_price_per_1k
          when coalesce(m.output_price_per_1k, 0) > 0 and m.cost_output_price_per_1k is not null
            then m.cost_output_price_per_1k / m.output_price_per_1k
          else null
        end as cost_ratio,
        'actual'::text as basis
      from ai_model_config_models m
      where m.cost_source in ('verified_purchase', 'account_pool_package', 'free_quota')
        and nullif(btrim(coalesce(m.cost_evidence_ref, '')), '') is not null
        and m.cost_verified_at is not null
        and m.cost_input_price_per_1k is not null
        and m.cost_output_price_per_1k is not null
      order by lower(m.model_id),
               (m.cost_input_price_per_1k is null) asc,
               m.config_id desc
    )
  `
}

/**
 * 历史日志里的模型名可能带路由前缀(如 /v1/models 对外暴露的 openrouter/xxx、
 * 或 LiteLLM 的 agnes/、stepfun/),而配置表存的是不带前缀的厂商模型名。
 * 先按原名匹配；原名无配置时再剥一层前缀，避免历史补数把已可定价的调用误判为缺成本。
 */
function callModelLookupKey(modelExpr: ReturnType<typeof sql>) {
  return sql`case
    when exists (
      select 1 from ai_model_config_models ex
      where lower(ex.model_id) = lower(${modelExpr})
    ) then lower(${modelExpr})
    when lower(${modelExpr}) like 'openrouter/%' then substring(lower(${modelExpr}) from 12)
    when lower(${modelExpr}) like 'agnes/%' then substring(lower(${modelExpr}) from 7)
    when lower(${modelExpr}) like 'stepfun/%' then substring(lower(${modelExpr}) from 9)
    when position('/' in lower(${modelExpr})) > 0
      then substring(lower(${modelExpr}) from position('/' in lower(${modelExpr})) + 1)
    else lower(${modelExpr})
  end`
}

/** 有效平台：个人号池优先看模型前缀（公开模型也带 workbuddy/ 等前缀），其余回退日志 provider_code。 */
function callProviderKey(modelExpr: ReturnType<typeof sql>, providerExpr: ReturnType<typeof sql>) {
  return sql`case
    when lower(${modelExpr}) like 'workbuddy/%' then 'workbuddy'
    when lower(${modelExpr}) like 'trae/%' then 'trae'
    when lower(${modelExpr}) like 'qoder/%' then 'qoder'
    else lower(coalesce(${providerExpr}, ''))
  end`
}

/** 个人号池历史日志模型名可能带任意前缀（workbuddy/、trae/、zhipu/ 等），统一取首段后的裸模型名。 */
function personalModelLookupKey(modelExpr: ReturnType<typeof sql>) {
  return sql`case
    when position('/' in lower(${modelExpr})) > 0 then split_part(lower(${modelExpr}), '/', 2)
    else lower(${modelExpr})
  end`
}

export async function backfillCallCosts(args?: {
  from?: string
  to?: string
  dryRun?: boolean
}): Promise<CallCostBackfillResult> {
  const dryRun = args?.dryRun === true
  const rangeConds: ReturnType<typeof sql>[] = []
  if (args?.from) rangeConds.push(sql`l.created_at >= ${args.from}::date`)
  if (args?.to) rangeConds.push(sql`l.created_at < (${args.to}::date + interval '1 day')`)
  const range = rangeConds.length > 0 ? sql`and ${sql.join(rangeConds, sql` and `)}` : sql``

  const scanRes = await db.execute(sql`
    with ${modelCostCte()},
    personal_rates as (
      select distinct on (c.provider_code, lower(m.model_id))
        c.provider_code as provider,
        lower(m.model_id) as mid
      from ai_model_config_models m
      join ai_model_config c on c.id = m.config_id
      where c.provider_code in ('workbuddy', 'trae', 'qoder')
      order by c.provider_code, lower(m.model_id), m.enabled desc, m.config_id desc
    )
    select
      count(*)::int as scanned,
      count(*) filter (
        where (l.metadata->>'byokMode') = 'true'
      )::int as byok,
      count(*) filter (
        where (l.metadata->>'cacheHit') = 'true' and (l.metadata->>'byokMode') is distinct from 'true'
      )::int as cache_hit,
      count(*) filter (
        where (l.metadata->>'byokMode') is distinct from 'true'
          and (l.metadata->>'cacheHit') is distinct from 'true'
          and (mc.mid is not null or pr.provider is not null)
      )::int as costed,
      count(*) filter (
        where (l.metadata->>'byokMode') is distinct from 'true'
          and (l.metadata->>'cacheHit') is distinct from 'true'
          and mc.mid is null and pr.provider is null
      )::int as uncosted
    from llm_call_logs l
    left join model_cost mc on ${callModelLookupKey(sql`l.model`)} = mc.mid
    left join personal_rates pr
      on pr.mid = ${personalModelLookupKey(sql`l.model`)}
     and pr.provider = ${callProviderKey(sql`l.model`, sql`l.provider_code`)}
    where l.status in ('success', 'partial')
      and l.cost_cents is not null
      and not (coalesce(l.metadata, '{}'::jsonb) ? 'providerCostCents')
      and coalesce(l.metadata->>'writer', '') <> 'ai-service.llm_gateway'
      ${range}
  `)
  const scan = rowsOf<Record<string, unknown>>(scanRes)[0] ?? {}
  const scanned = asNum(scan['scanned'])
  const skipped = asNum(scan['uncosted'])

  if (dryRun) {
    return {
      scanned,
      updated: 0,
      byBasis: { actual: 0, derived: 0, byok: 0, cacheHit: 0, personalPool: 0, subscription: 0 },
      skipped,
      dryRun: true,
    }
  }

  // ⓪ 个人号池：Qoder 订阅覆盖 0 成本；WorkBuddy 0.25 分/积分、Trae 2.5 分/积分。
  // 优先 credits × 平台积分采购价，其次配置分项成本列；不再拿已是售价的 points_multiplier 当积分倍率。
  const personalPoolRes = await db.execute(sql`
    with personal_rates as (
      select distinct on (c.provider_code, lower(m.model_id))
        c.provider_code as provider,
        lower(m.model_id) as mid,
        m.cost_input_price_per_1k as cost_in,
        m.cost_output_price_per_1k as cost_out,
        m.cost_source as cost_source,
        (
          m.cost_source in ('verified_purchase', 'account_pool_package', 'free_quota')
          and nullif(btrim(coalesce(m.cost_evidence_ref, '')), '') is not null
          and m.cost_verified_at is not null
          and m.cost_input_price_per_1k is not null
          and m.cost_output_price_per_1k is not null
        ) as cost_verified
      from ai_model_config_models m
      join ai_model_config c on c.id = m.config_id
      where c.provider_code in ('workbuddy', 'trae', 'qoder')
      order by c.provider_code, lower(m.model_id), m.enabled desc,
               (
                 m.cost_source in ('verified_purchase', 'account_pool_package', 'free_quota')
                 and nullif(btrim(coalesce(m.cost_evidence_ref, '')), '') is not null
                 and m.cost_verified_at is not null
               ) desc,
               m.config_id desc
    ),
    pending as (
      select
        l.id,
        l.cost_cents,
        case
          when pr.provider = 'qoder' then 0::numeric
          when coalesce(nullif(l.metadata->>'creditsApplied', '')::numeric, 0) > 0
            then round(
              (l.metadata->>'creditsApplied')::numeric
                * case when pr.provider = 'trae' then 2.5 else 0.25 end,
              6
            )
          when pr.cost_verified then
            round(
              coalesce(l.prompt_tokens, 0) / 1000.0 * coalesce(pr.cost_in, 0)
                + coalesce(l.completion_tokens, 0) / 1000.0 * coalesce(pr.cost_out, 0),
              6
            )
          else null
        end as provider_cost,
        case
          when pr.provider = 'qoder'
            or coalesce(nullif(l.metadata->>'creditsApplied', '')::numeric, 0) > 0
            then 'account_pool_package'
          when pr.cost_verified then pr.cost_source
          else null
        end as provider_cost_source,
        case when pr.provider = 'qoder' then 'subscription' else 'personal_pool' end as basis
      from llm_call_logs l
      join personal_rates pr
        on pr.mid = ${personalModelLookupKey(sql`l.model`)}
       and pr.provider = ${callProviderKey(sql`l.model`, sql`l.provider_code`)}
      where l.status in ('success', 'partial')
        and l.cost_cents is not null
        and not (coalesce(l.metadata, '{}'::jsonb) ? 'providerCostCents')
        and coalesce(l.metadata->>'writer', '') <> 'ai-service.llm_gateway'
        and (l.metadata->>'byokMode') is distinct from 'true'
        and (l.metadata->>'cacheHit') is distinct from 'true'
        ${range}
    )
    update llm_call_logs l
    set metadata = coalesce(l.metadata, '{}'::jsonb) || jsonb_build_object(
      'providerCostCents', p.provider_cost,
      'profitCents', round(coalesce(l.cost_cents, 0) - p.provider_cost, 6),
      'costBasis', 'actual',
      'providerCostSource', p.provider_cost_source,
      'costedRevenueCents', coalesce(l.cost_cents, 0),
      'costBackfilledAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
    from pending p
    where l.id = p.id
      and p.provider_cost is not null
      and p.provider_cost_source is not null
    returning p.basis
  `)
  const personalPoolUpdated = rowsOf<{ basis: string }>(personalPoolRes)

  // ① token/dynamic_cost 降级/按次/按图/按视频/按积分:按模型采购成本计算/反推
  const costedRes = await db.execute(sql`
    with ${modelCostCte()},
    pending as (
      select
        l.id,
        l.cost_cents,
        mc.cost_source,
        case
          when coalesce(l.metadata->>'billingMode', 'token') in ('token', 'dynamic_cost')
            and (mc.cost_in is not null or mc.cost_out is not null)
            then round(
              coalesce(l.prompt_tokens, 0) / 1000.0 * coalesce(mc.cost_in, 0)
                + coalesce(l.completion_tokens, 0) / 1000.0 * coalesce(mc.cost_out, 0),
              6
            )
          when mc.cost_ratio is not null then round(coalesce(l.cost_cents, 0) * mc.cost_ratio, 6)
          else null
        end as provider_cost
      from llm_call_logs l
      join model_cost mc on ${callModelLookupKey(sql`l.model`)} = mc.mid
      where l.status in ('success', 'partial')
        and l.cost_cents is not null
        and not (coalesce(l.metadata, '{}'::jsonb) ? 'providerCostCents')
        and coalesce(l.metadata->>'writer', '') <> 'ai-service.llm_gateway'
        and (l.metadata->>'byokMode') is distinct from 'true'
        and (l.metadata->>'cacheHit') is distinct from 'true'
        and ${callProviderKey(sql`l.model`, sql`l.provider_code`)} not in ('workbuddy', 'trae', 'qoder')
        ${range}
    )
    update llm_call_logs l
    set metadata = coalesce(l.metadata, '{}'::jsonb) || jsonb_build_object(
      'providerCostCents', p.provider_cost,
      'profitCents', round(coalesce(l.cost_cents, 0) - p.provider_cost, 6),
      'costBasis', 'actual',
      'providerCostSource', p.cost_source,
      'costedRevenueCents', coalesce(l.cost_cents, 0),
      'costBackfilledAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
    from pending p
    where l.id = p.id
      and p.provider_cost is not null
      and p.cost_source is not null
    returning p.cost_source
  `)
  const updatedRows = rowsOf<{ cost_source: string }>(costedRes)
  const actual = updatedRows.length
  const derived = 0

  // ② BYOK:上游成本由用户自付;历史行毛利按旧 platformFeeCents,新行 platformFeeCents 恒 0
  const byokRes = await db.execute(sql`
    update llm_call_logs l
    set metadata = coalesce(l.metadata, '{}'::jsonb) || jsonb_build_object(
      'providerCostCents', 0,
      'profitCents', coalesce((l.metadata->>'platformFeeCents')::numeric, coalesce(l.cost_cents, 0)),
      'costBasis', 'byok',
      'costedRevenueCents', coalesce(l.cost_cents, 0),
      'costBackfilledAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
    where l.status in ('success', 'partial')
      and l.cost_cents is not null
      and not (coalesce(l.metadata, '{}'::jsonb) ? 'providerCostCents')
      and coalesce(l.metadata->>'writer', '') <> 'ai-service.llm_gateway'
      and (l.metadata->>'byokMode') = 'true'
      ${range}
    returning l.id
  `)
  const byokUpdated = rowsOf<Record<string, unknown>>(byokRes).length

  // ③ 缓存命中:未调用上游,成本与毛利同为 0
  const cacheRes = await db.execute(sql`
    update llm_call_logs l
    set metadata = coalesce(l.metadata, '{}'::jsonb) || jsonb_build_object(
      'providerCostCents', 0,
      'profitCents', 0,
      'costBasis', 'derived',
      'costedRevenueCents', 0,
      'costBackfilledAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
    where l.status in ('success', 'partial')
      and l.cost_cents is not null
      and not (coalesce(l.metadata, '{}'::jsonb) ? 'providerCostCents')
      and coalesce(l.metadata->>'writer', '') <> 'ai-service.llm_gateway'
      and (l.metadata->>'cacheHit') = 'true'
      and (l.metadata->>'byokMode') is distinct from 'true'
      ${range}
    returning l.id
  `)
  const cacheUpdated = rowsOf<Record<string, unknown>>(cacheRes).length

  const personalPoolCount = personalPoolUpdated.filter((r) => r.basis === 'personal_pool').length
  const subscriptionCount = personalPoolUpdated.filter((r) => r.basis === 'subscription').length
  const updated = updatedRows.length + byokUpdated + cacheUpdated + personalPoolUpdated.length
  logger.info(
    `[model-pricing-admin] 历史调用成本补数 scanned=${scanned} updated=${updated} actual=${actual} derived=${derived} byok=${byokUpdated} cache=${cacheUpdated} personalPool=${personalPoolCount} subscription=${subscriptionCount} skipped=${skipped}`,
  )
  return {
    scanned,
    updated,
    byBasis: {
      actual,
      derived,
      byok: byokUpdated,
      cacheHit: cacheUpdated,
      personalPool: personalPoolCount,
      subscription: subscriptionCount,
    },
    skipped: Math.max(0, skipped),
    dryRun: false,
  }
}

// =============================================================================
// 10. getChannelCostReport 渠道成本报表 + 扣费对账(2026-11-14 立)
// =============================================================================
// 目的:把「上游渠道/上游账号花了多少、卖了多少、赚了多少」和「API Key 扣费台账」
// 放到同一张表里,避免只看到收入却不知道钱从哪条渠道出去。
//
// 口径与利润看板一致(成本只算已留痕行),额外给出:
// - errorCalls:该渠道的失败调用数(失败不计费,但能暴露上游稳定性);
// - reconciliation:llm_call_logs 累计实收 vs developer_api_keys 累计已用金额(生命周期),
//   差值非零说明存在未落流水/补数/人工调整,需人工核对。

export type ChannelGroupBy = 'provider' | 'keypool'

interface ChannelCostRow {
  bucket: string
  calls: number
  errorCalls: number
  costedCalls: number
  /** 实收为 0 的成功调用数(定价生效前/漏计费),负毛利的主要来源 */
  zeroRevenueCalls: number
  /** 这些零实收调用对应的采购成本(分) */
  zeroRevenueCostCents: number
  /** 按当前模型售价重算的「应计未计」收入(分),用于量化漏计费金额 */
  missedRevenueCents: number
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  profitCents: number
  margin: number
  costCoverage: number
}

interface ChannelCostReport {
  from: string
  to: string
  groupBy: ChannelGroupBy
  totals: Omit<ChannelCostRow, 'bucket'>
  rows: ChannelCostRow[]
  reconciliation: {
    scope: 'lifetime'
    logsRevenueCents: number
    keysUsedTotalCents: number
    diffCents: number
  }
}

function toChannelRow(r: Record<string, unknown>): ChannelCostRow {
  const costedRevenueCents = asNum(r['costed_revenue_cents'])
  const costCents = asNum(r['cost_cents'])
  const profitCents = costedRevenueCents - costCents
  const calls = asNum(r['calls'])
  const costedCalls = asNum(r['costed_calls'])
  return {
    bucket: String(r['bucket'] ?? ''),
    calls,
    errorCalls: asNum(r['error_calls']),
    costedCalls,
    zeroRevenueCalls: asNum(r['zero_revenue_calls']),
    zeroRevenueCostCents: asNum(r['zero_revenue_cost_cents']),
    missedRevenueCents: asNum(r['missed_revenue_cents']),
    revenueCents: asNum(r['revenue_cents']),
    costedRevenueCents,
    costCents,
    profitCents,
    margin: costedRevenueCents > 0 ? profitCents / costedRevenueCents : 0,
    costCoverage: calls > 0 ? costedCalls / calls : 0,
  }
}

export async function getChannelCostReport(args: {
  from: string
  to: string
  groupBy?: ChannelGroupBy
  limit?: number
}): Promise<ChannelCostReport> {
  const groupBy: ChannelGroupBy = args.groupBy ?? 'provider'
  const rawLimit = Number(args.limit ?? 50)
  const limit = Math.min(Math.max(Number.isFinite(rawLimit) ? Math.trunc(rawLimit) : 50, 1), 200)
  const bucketExpr =
    groupBy === 'keypool'
      ? sql`coalesce(l.key_pool_id::text, 'unassigned')`
      : sql`coalesce(l.provider_code, 'unknown')`
  const whereExpr = sql`
    l.created_at >= ${args.from}::date
    and l.created_at < (${args.to}::date + interval '1 day')
    and ${externalLlmCallCondition(sql`l.metadata`, sql`l.user_id`)}
  `
  // 当前售价(用于给「零实收」行重算应计未计收入):历史上模型未定价时系统按 0 记账,
  // 不是免费调用 —— 用当前价 × 当时 token 量化漏计费金额,单独一列暴露。
  const modelPriceCte = sql`
    model_price as (
      select distinct on (lower(model_id))
        lower(model_id) as mid,
        coalesce(input_price_per_1k, 0) as pin,
        coalesce(output_price_per_1k, 0) as pout
      from ai_model_config_models
      order by lower(model_id),
               (coalesce(input_price_per_1k, 0) = 0 and coalesce(output_price_per_1k, 0) = 0) asc,
               config_id desc
    )
  `
  const aggSelect = sql`
    count(*) filter (where l.status in ('success', 'partial'))::int as calls,
    count(*) filter (where l.status = 'error')::int as error_calls,
    count(*) filter (
      where l.status in ('success', 'partial') and l.metadata ? 'providerCostCents'
    )::int as costed_calls,
    count(*) filter (
      where l.status in ('success', 'partial') and coalesce(l.cost_cents, 0) = 0
    )::int as zero_revenue_calls,
    coalesce(sum(case when l.status in ('success', 'partial') and coalesce(l.cost_cents, 0) = 0
      and l.metadata ? 'providerCostCents' then (l.metadata->>'providerCostCents')::numeric else 0 end), 0)::numeric as zero_revenue_cost_cents,
    coalesce(sum(case when l.status in ('success', 'partial') and coalesce(l.cost_cents, 0) = 0
      and mp.mid is not null
      then coalesce(l.prompt_tokens, 0) / 1000.0 * mp.pin
         + coalesce(l.completion_tokens, 0) / 1000.0 * mp.pout
      else 0 end), 0)::numeric as missed_revenue_cents,
    coalesce(sum(case when l.status in ('success', 'partial') then l.cost_cents else 0 end), 0)::numeric as revenue_cents,
    coalesce(sum(case when l.status in ('success', 'partial') and l.metadata ? 'providerCostCents' then l.cost_cents else 0 end), 0)::numeric as costed_revenue_cents,
    coalesce(sum(case when l.status in ('success', 'partial') and l.metadata ? 'providerCostCents' then (l.metadata->>'providerCostCents')::numeric else 0 end), 0)::numeric as cost_cents
  `

  const totalRes = await db.execute(sql`
    with ${modelPriceCte}
    select ${aggSelect}
    from llm_call_logs l
    left join model_price mp on lower(l.model) = mp.mid
    where ${whereExpr}
  `)
  const rowsRes = await db.execute(sql`
    with ${modelPriceCte}
    select ${bucketExpr} as bucket, ${aggSelect}
    from llm_call_logs l
    left join model_price mp on lower(l.model) = mp.mid
    where ${whereExpr}
    group by 1
    order by revenue_cents desc
    limit ${limit}
  `)
  const reconRes = await db.execute(sql`
    select
      (select coalesce(sum(cost_cents), 0)::numeric
         from llm_call_logs where status in ('success', 'partial')
         ${LIVE_INTERNAL_TEST_FILTER}) as logs_revenue_cents,
      (select coalesce(sum(k.cost_used_total_cents), 0)::numeric
         from developer_api_keys k
         where ${notInternalUserSql(sql`k.user_id`)}) as keys_used_total_cents
  `)
  const recon = rowsOf<Record<string, unknown>>(reconRes)[0] ?? {}
  const logsRevenueCents = asNum(recon['logs_revenue_cents'])
  const keysUsedTotalCents = asNum(recon['keys_used_total_cents'])

  const totals = toChannelRow(rowsOf<Record<string, unknown>>(totalRes)[0] ?? {})
  return {
    from: args.from,
    to: args.to,
    groupBy,
    totals: {
      calls: totals.calls,
      errorCalls: totals.errorCalls,
      costedCalls: totals.costedCalls,
      zeroRevenueCalls: totals.zeroRevenueCalls,
      zeroRevenueCostCents: totals.zeroRevenueCostCents,
      missedRevenueCents: totals.missedRevenueCents,
      revenueCents: totals.revenueCents,
      costedRevenueCents: totals.costedRevenueCents,
      costCents: totals.costCents,
      profitCents: totals.profitCents,
      margin: totals.margin,
      costCoverage: totals.costCoverage,
    },
    rows: rowsOf<Record<string, unknown>>(rowsRes).map(toChannelRow),
    reconciliation: {
      scope: 'lifetime',
      logsRevenueCents,
      keysUsedTotalCents,
      diffCents: logsRevenueCents - keysUsedTotalCents,
    },
  }
}

// =============================================================================
// 11. 上架定价护栏 + 零价巡检(2026-11-14 立)
// =============================================================================
// 事故背景:workbuddy 23 个模型 10-23 上架、11-13 才定价,期间 4198 次调用按 0 记账。
// 两道护栏:
//   ① 写时拦截 —— 上架(isRelayPublic=true)前必须已有非零售价,零价直接 400;
//   ② 跑时巡检 —— 每天扫一次「已上架但零价」「有调用但零价」,命中即 warn 日志。
// 只拦上架、不拦创建:模型必须先建行才能定价,创建时零价是正常中间态。

interface PublishPricingCheck {
  ok: boolean
  modelId: string
  inputPricePer1k: number
  outputPricePer1k: number
  reason?: string
}

/**
 * 上架前定价校验(2026-11-14 立;同日扩展占位价拦截)。
 * 拒绝:任一方向售价 <= 0、或无权威来源留痕的 1分/2分 占位价、或 -100000 哨兵价。
 */
export async function assertPricedForPublish(modelRowId: number): Promise<PublishPricingCheck> {
  const res = await db.execute(sql`
    select
      m.model_id,
      coalesce(m.input_price_per_1k, 0) as pin,
      coalesce(m.output_price_per_1k, 0) as pout,
      m.metadata->'priceSource'->>'tier' as tier,
      m.metadata->'priceSource'->>'outputNotApplicable' as out_na,
      p.billing_mode as bmode,
      coalesce(p.input_token_price, 0) as p_in,
      coalesce(p.output_token_price, 0) as p_out,
      coalesce(p.per_unit_price, 0) as p_unit,
      p.tiered_call_prices as p_tiers
    from ai_model_config_models m
    left join lateral (
      select * from ai_pricing
      where model_id = lower(m.model_id)
      order by effective_at desc nulls last
      limit 1
    ) p on true
    where m.id = ${modelRowId}
  `)
  const row = rowsOf<Record<string, unknown>>(res)[0]
  if (!row) {
    return {
      ok: false,
      modelId: '',
      inputPricePer1k: 0,
      outputPricePer1k: 0,
      reason: '模型行不存在',
    }
  }
  const modelId = String(row['model_id'] ?? '')
  const pin = asNum(row['pin'])
  const pout = asNum(row['pout'])
  const tier = row['tier'] ? String(row['tier']) : ''
  const outNotApplicable = row['out_na'] === true || row['out_na'] === 'true'
  // 2026-11-26 全收费:不再给 ":free" / official-free 零价豁免。
  // 免费变体只登记、不上架;任何要公开售卖的模型都必须是正价。
  // 非 token 计费(按张/按秒/按次):ai_pricing 里有正的单位价即可上架,
  // 配置行的 token 价保持 0 不代表白送。
  const bmode = row['bmode'] ? String(row['bmode']) : 'token'
  // 动态成本模型(2026-11-14):无固定单价,按每次调用上游实际成本 ×3 记账。
  // 存在 dynamic_cost 定价行即视为"已有价",零 token 价是合法状态。
  if (bmode === 'dynamic_cost') {
    return { ok: true, modelId, inputPricePer1k: pin, outputPricePer1k: pout }
  }
  if (bmode === 'per_image' || bmode === 'per_video') {
    if (asNum(row['p_unit']) > 0) {
      return { ok: true, modelId, inputPricePer1k: pin, outputPricePer1k: pout }
    }
  }
  if (bmode === 'per_call') {
    const tiers = row['p_tiers'] as Record<string, unknown> | null
    if (asNum(tiers?.['le256k']) > 0 || asNum(tiers?.['mid']) > 0 || asNum(tiers?.['gt512k']) > 0) {
      return { ok: true, modelId, inputPricePer1k: pin, outputPricePer1k: pout }
    }
  }
  // token 模式:优先看 ai_pricing(真实计费依据),再退回配置行
  const effIn = asNum(row['p_in']) > 0 ? asNum(row['p_in']) : pin
  const effOut = asNum(row['p_out']) > 0 ? asNum(row['p_out']) : pout
  // 任一方向 <=0 都是缺口(此前只拦"两个都为 0",漏掉半个价为 0 的行)
  if (effIn <= 0 || (effOut <= 0 && !outNotApplicable)) {
    return {
      ok: false,
      modelId,
      inputPricePer1k: pin,
      outputPricePer1k: pout,
      reason:
        `模型 ${modelId} 售价存在非正数(输入 ${effIn} 分/千 token,输出 ${effOut} 分/千 token),` +
        '请先定价再上架 —— 零价上架会让所有调用按 0 记账,造成漏计费',
    }
  }
  // 1分/2分 是 2026-07-30 批量写入的占位默认价(跨厂商全同价),不是真实单价。
  // 除非该行带有权威命中留痕,否则禁止上架。
  if (effectivePlaceholderCheck(effIn, effOut, tier)) {
    return { ok: true, modelId, inputPricePer1k: pin, outputPricePer1k: pout }
  }
  return {
    ok: false,
    modelId,
    inputPricePer1k: pin,
    outputPricePer1k: pout,
    reason:
      `模型 ${modelId} 仍是 1分/2分 占位价(无权威价来源留痕),` +
      '请先执行「修复占位价」或人工按上游真实价调价再上架',
  }
}

/** 占位价检查:非 1分/2分 直接通过;是 1分/2分 则要求有权威来源留痕 */
function effectivePlaceholderCheck(inP: number, outP: number, tier: string): boolean {
  if (!(inP === 1 && outP === 2)) return true
  return tier === 'exact' || tier === 'alias' || tier === 'official'
}

interface UnpricedAlertRow {
  modelId: string
  configId: number
  isRelayPublic: boolean
  calls: number
  /** 这些零价调用估算烧掉的上游采购成本(分);售价为 0 时是唯一可量化的损失 */
  estimatedCostCents: number
}

interface MissingCostModelRow {
  modelId: string
  providerCode: string
  configId: number
  inputCostPer1k: number | null
  outputCostPer1k: number | null
  inputPricePer1k: number
  outputPricePer1k: number
  calls: number
}

interface MissingCostReport {
  days: number
  /** 启用中但成本列缺失的 distinct model_id 数 */
  total: number
  /** 近 N 天有调用、却因缺成本被 fail-closed 的 distinct model_id 数 */
  calling: number
  rows: MissingCostModelRow[]
}

/**
 * 缺成本模型清单(2026-11-26 立)。
 *
 * `getLlmPointsRates` 只认 `cost_input/output_price_per_1k`,两者任一为 null 即返回 null,
 * 调用侧按 fail-closed 返回 503。后台需要一张按调用量排序的补价清单,否则 500+ 个
 * 模型会静默不可用。这里只读不写;补价走人工调价或 backfillCostPrices。
 */
export async function getMissingCostModels(args?: {
  days?: number
  limit?: number
}): Promise<MissingCostReport> {
  const span = Math.min(Math.max(Math.trunc(args?.days ?? 30), 1), 365)
  const limit = Math.min(Math.max(Math.trunc(args?.limit ?? 500), 1), 2000)
  const summaryRes = await db.execute(sql`
    select
      count(distinct lower(m.model_id))::int as total,
      count(distinct case when coalesce(u.calls, 0) > 0 then lower(m.model_id) end)::int as calling
    from ai_model_config_models m
    left join (
      select lower(model) as mid, count(*)::int as calls
      from llm_call_logs
      where created_at >= now() - (${span}::int * interval '1 day')
        and status in ('success', 'partial')
        ${LIVE_INTERNAL_TEST_FILTER}
      group by 1
    ) u on u.mid = lower(m.model_id)
    where m.enabled = true
      and (coalesce(m.cost_input_price_per_1k, 0) <= 0 or coalesce(m.cost_output_price_per_1k, 0) <= 0)
  `)
  const summary = rowsOf<Record<string, unknown>>(summaryRes)[0] ?? {}

  const res = await db.execute(sql`
    select distinct on (lower(m.model_id), c.provider_code)
      m.model_id,
      c.provider_code,
      m.config_id,
      m.cost_input_price_per_1k,
      m.cost_output_price_per_1k,
      coalesce(m.input_price_per_1k, 0) as input_price_per_1k,
      coalesce(m.output_price_per_1k, 0) as output_price_per_1k,
      coalesce(u.calls, 0)::int as calls
    from ai_model_config_models m
    join ai_model_config c on c.id = m.config_id
    left join (
      select lower(model) as mid, count(*)::int as calls
      from llm_call_logs
      where created_at >= now() - (${span}::int * interval '1 day')
        and status in ('success', 'partial')
        ${LIVE_INTERNAL_TEST_FILTER}
      group by 1
    ) u on u.mid = lower(m.model_id)
    where m.enabled = true
      and (coalesce(m.cost_input_price_per_1k, 0) <= 0 or coalesce(m.cost_output_price_per_1k, 0) <= 0)
    order by lower(m.model_id), c.provider_code, m.config_id desc, calls desc
    limit ${limit}
  `)
  const rows = rowsOf<Record<string, unknown>>(res).map((r) => ({
    modelId: String(r['model_id'] ?? ''),
    providerCode: String(r['provider_code'] ?? ''),
    configId: asNum(r['config_id']),
    inputCostPer1k:
      r['cost_input_price_per_1k'] === null ? null : asNum(r['cost_input_price_per_1k']),
    outputCostPer1k:
      r['cost_output_price_per_1k'] === null ? null : asNum(r['cost_output_price_per_1k']),
    inputPricePer1k: asNum(r['input_price_per_1k']),
    outputPricePer1k: asNum(r['output_price_per_1k']),
    calls: asNum(r['calls']),
  }))
  return {
    days: span,
    total: asNum(summary['total']),
    calling: asNum(summary['calling']),
    rows,
  }
}

interface UnpricedAlertReport {
  days: number
  /** 已上架且当前零价的模型数 */
  publishedUnpriced: number
  /** 近 N 天有调用且当前零价的模型数 */
  callingUnpriced: number
  /** 近 N 天零价调用估算烧掉的上游采购成本合计(分) */
  estimatedCostCents: number
  rows: UnpricedAlertRow[]
}

/**
 * 零价巡检:列出「已上架但零价」与「近 N 天有调用但零价」的模型。
 * 「近 N 天有调用」但当前已有价的模型不进榜 —— 那是历史漏计费,由渠道成本报表的
 * missedRevenueCents 反映,这里只盯还要继续漏的。
 */
export async function getUnpricedAlerts(days = 30): Promise<UnpricedAlertReport> {
  const rawDays = Number(days)
  const span = Math.min(Math.max(Number.isFinite(rawDays) ? Math.trunc(rawDays) : 30, 1), 365)
  const res = await db.execute(sql`
    with price as (
      select distinct on (lower(model_id))
        lower(model_id) as mid,
        config_id,
        is_relay_public,
        coalesce(input_price_per_1k, 0) as pin,
        coalesce(output_price_per_1k, 0) as pout,
        coalesce(metadata->'priceSource'->>'tier', '') as tier,
        coalesce((metadata->'priceSource'->>'perUnitPrice')::numeric, 0) as unit_price,
        coalesce(
          cost_input_price_per_1k,
          coalesce(input_price_per_1k, 0)
            / nullif(nullif(metadata->'priceSource'->>'profitFactor', '')::numeric, 0),
          0
        ) as cin,
        coalesce(
          cost_output_price_per_1k,
          coalesce(output_price_per_1k, 0)
            / nullif(nullif(metadata->'priceSource'->>'profitFactor', '')::numeric, 0),
          0
        ) as cout
      from ai_model_config_models
      order by lower(model_id), config_id desc
    ),
    usage as (
      select
        lower(model) as mid,
        count(*)::int as calls,
        coalesce(sum(coalesce(prompt_tokens, 0)), 0)::numeric as pt,
        coalesce(sum(coalesce(completion_tokens, 0)), 0)::numeric as ct
      from llm_call_logs
      where created_at >= now() - (${span}::int * interval '1 day')
        and status in ('success', 'partial')
        ${LIVE_INTERNAL_TEST_FILTER}
      group by 1
    )
    select
      p.mid as model_id,
      p.config_id,
      p.is_relay_public,
      coalesce(u.calls, 0)::int as calls,
      round(
        coalesce(u.pt, 0) / 1000.0 * p.cin + coalesce(u.ct, 0) / 1000.0 * p.cout,
        6
      ) as estimated_cost_cents
    from price p
    left join usage u on u.mid = p.mid
    where (
        coalesce(p.pin, 0) <= 0
        or coalesce(p.pout, 0) <= 0
        -- 1分/2分 是 2026-07-30 批量写入的占位价(跨厂商全同价),同样算定价缺口
        or (coalesce(p.pin, 0) = 1 and coalesce(p.pout, 0) = 2)
      )
      and p.mid not like '%:free'
      -- 厂商官方明确免费的模型(priceSource.tier=official-free)零价是合法状态
      and p.tier <> 'official-free'
      -- 动态成本模型零 token 价是合法状态(按上游实际成本×3,无回传时最低 1 分/次)
      and p.tier <> 'official-dynamic'
      and not exists (
        select 1 from ai_pricing dp
        where dp.model_id = p.mid and dp.billing_mode = 'dynamic_cost'
      )
      -- 非 token 计费(按张/按秒/按次)的单位价才是真实售价,配置行 token 价 0 不算缺口
      and not (p.tier = 'official' and p.unit_price > 0)
      and (p.is_relay_public = true or coalesce(u.calls, 0) > 0)
    order by estimated_cost_cents desc, calls desc
  `)
  const all = rowsOf<Record<string, unknown>>(res).map((r) => ({
    modelId: String(r['model_id'] ?? ''),
    configId: asNum(r['config_id']),
    isRelayPublic: r['is_relay_public'] === true,
    calls: asNum(r['calls']),
    estimatedCostCents: asNum(r['estimated_cost_cents']),
  }))
  return {
    days: span,
    publishedUnpriced: all.filter((r) => r.isRelayPublic).length,
    callingUnpriced: all.filter((r) => r.calls > 0).length,
    estimatedCostCents: all.reduce((sum, r) => sum + r.estimatedCostCents, 0),
    rows: all.slice(0, 50),
  }
}

// =============================================================================
// 12. 配置价回填:以 ai_pricing 为权威价(2026-11-14 立)
// =============================================================================
// 事故背景:实际计费走 ai_pricing(pricingSource=ai_pricing),但 ai_model_config_models
// 的 input/output_price_per_1k 长期为 0 ⇒ 价目/看板/巡检看到「零价模型」,与真实计费不符。
// 本函数把 ai_pricing 的权威价同步回配置行,**只填零价行,不覆盖手工价**。
// ai_pricing 存的是对客公示售价(与人工调价、backfillCostPrices 同口径),
// 因此配置售价直接取公示价,采购成本按 公示价 ÷ PROFIT_FACTOR 反推;
// 若配置行已有更高采购成本,则按 成本 × PROFIT_FACTOR 保底售价,避免倒挂。
//
// 不瞎定的三条硬规则:
//   1) 只认 ai_pricing 里的非零价(平台真实计费依据),不做任何插值/中位数/猜测;
//   2) 上游真免费模型(model_id 含 ":free")永不回填,零价是合法状态;
//   3) 仍解析不出价的模型由 sweep 下架,不上架、不白送。

interface ConfigPriceSyncResult {
  /** 零价配置行(排除 :free) */
  scanned: number
  /** 本次从 ai_pricing 同步成功的行数 */
  updated: number
  /** ai_pricing 也无价的剩余行(需 sweep 或下架) */
  skipped: number
}

export async function syncConfigPricesFromPricing(): Promise<ConfigPriceSyncResult> {
  const scanRes = await db.execute(sql`
    select count(*)::int as n
    from ai_model_config_models m
    where coalesce(m.input_price_per_1k, 0) <= 0
      and coalesce(m.output_price_per_1k, 0) <= 0
      -- 2026-11-26 全收费:不再按 points_multiplier 跳过 0x 档,
      -- 所有模型都必须有正价;免费档由迁移清零/下架,而不是在回填时豁免。
      and lower(m.model_id) not like '%:free'
      -- 动态成本模型零单价是合法状态,不计入"待回填"缺口
      and not exists (
        select 1 from ai_pricing dp
        where dp.model_id = lower(m.model_id) and dp.billing_mode = 'dynamic_cost'
      )
      -- 2026-12-25：独立折扣/个人号池渠道由各自真实成本维护，不接受官方价回填覆盖
      and not exists (
        select 1 from ai_model_config c
        where c.id = m.config_id
          and c.provider_code in ('workbuddy','trae','qoder','swiftapi','swiftapi_claude','swiftapi_foreign','swiftapi_gpt','swiftapi_image')
      )
  `)
  const scanned = asNum(rowsOf<{ n: number }>(scanRes)[0]?.n)

  const updRes = await db.execute(sql`
    with src as (
      select distinct on (lower(model_id))
        lower(model_id) as mid,
        input_token_price as pin,
        output_token_price as pout
      from ai_pricing
      where input_token_price > 0
        and output_token_price > 0
        and (billing_mode is null or billing_mode = 'token')
        and not (input_token_price = 1 and output_token_price = 2)
        and lower(model_id) not like '%:free'
      order by lower(model_id), effective_at desc nulls last
    )
    update ai_model_config_models m
    set cost_input_price_per_1k = greatest(
          coalesce(m.cost_input_price_per_1k, 0),
          round(s.pin::numeric / ${PROFIT_FACTOR}, 6)
        ),
        cost_output_price_per_1k = greatest(
          coalesce(m.cost_output_price_per_1k, 0),
          round(s.pout::numeric / ${PROFIT_FACTOR}, 6)
        ),
        input_price_per_1k = greatest(
          s.pin,
          round(greatest(
            coalesce(m.cost_input_price_per_1k, 0),
            round(s.pin::numeric / ${PROFIT_FACTOR}, 6)
          ) * ${PROFIT_FACTOR}, 6)
        ),
        output_price_per_1k = greatest(
          s.pout,
          round(greatest(
            coalesce(m.cost_output_price_per_1k, 0),
            round(s.pout::numeric / ${PROFIT_FACTOR}, 6)
          ) * ${PROFIT_FACTOR}, 6)
        ),
        updated_at = now()
    from src s
    where lower(m.model_id) = s.mid
      and coalesce(m.input_price_per_1k, 0) <= 0
      and coalesce(m.output_price_per_1k, 0) <= 0
      -- 2026-12-25：独立折扣/个人号池渠道不被官方 ai_pricing 零售价回填
      and not exists (
        select 1 from ai_model_config c
        where c.id = m.config_id
          and c.provider_code in ('workbuddy','trae','qoder','swiftapi','swiftapi_claude','swiftapi_foreign','swiftapi_gpt','swiftapi_image')
      )
      -- 同扫描面:全收费后 0x 档也要回填正价,不再豁免。
    returning m.id
  `)
  const updated = rowsOf<Record<string, unknown>>(updRes).length
  logger.info(
    `[model-pricing-admin] 配置价回填 scanned=${scanned} updated=${updated} skipped=${Math.max(0, scanned - updated)}`,
  )
  return { scanned, updated, skipped: Math.max(0, scanned - updated) }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
