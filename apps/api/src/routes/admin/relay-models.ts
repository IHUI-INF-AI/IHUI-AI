// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/models 网关模型管理(P0-5b,2026-07-29 立)。
 *
 * 端点清单:
 * 1. GET    /admin/relay/models         — 网关模型列表(分页 + 筛选上架/厂商/搜索)
 * 2. POST   /admin/relay/models         — 添加模型到网关(关联 aiModelConfigModels)
 * 3. PUT    /admin/relay/models/:id     — 更新定价倍率/上下架/可见性/排序
 * 4. DELETE /admin/relay/models/:id     — 下架模型(isRelayPublic=false,不删行)
 * 5. POST   /admin/relay/models/:id/toggle — 快速上下架切换
 * 6. GET    /admin/relay/models/stats   — 统计(总模型数/上架数/厂商分布/近 30 天调用量)
 *
 * 复用 ai_model_config_models 表 + isRelayPublic/relayPriceMultiplier/relaySortOrder/relayDisplayName 字段。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, and, or, gt, ilike, desc, sql, gte, isNull, inArray, lte, type SQL } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { dbRead } from '../../db/index.js'
import { aiModelConfigModels, aiModelConfig, aiPricing, llmCallLogs } from '@ihui/database'
import {
  isRealCostAccountingSource,
  isVerifiedModelCostSource,
  MODEL_COST_SOURCE_VALUES,
  modelCostSourceDescription,
  modelCostSourceLabel,
  type ModelCostSource,
} from '@ihui/shared/constants/model-cost-source'
import {
  describeCostSourceHint,
  effectiveRowCostSource,
  resolveMediaCostSource,
} from '../../services/model-cost-source.js'
import { externalLlmCallCondition } from '../../services/external-business-scope.js'
import { success, error, emptyToUndefined } from '../../utils/response.js'
import { requireAdminWithoutTotp } from '../../plugins/require-permission.js'
import { paginationSchema, idParamSchema } from './_shared.js'
import { isRelayProviderCode } from '../../services/relay-account-format.js'
import { ensureProviderConfigRow } from '../../jobs/relay-models-sync.js'
import {
  invalidatePointsMultiplierOverrides,
  loadPointsMultiplierOverrides,
  loadTokenCostPer1kMap,
  lookupPointsMultiplierForProvider,
  lookupTokenCostPer1k,
} from '../../services/points-multiplier-resolver.js'
import {
  findPointsMultiplierGroupMembers,
  inferPointsMultiplier,
  parsePointsMultiplierOverride,
} from '../../services/points-multiplier.js'
import { getActivePointsPromotions } from '../../services/points-promotion-resolver.js'
import {
  applyPromotionToMultiplier,
  applySplitTokenPromotion,
  selectActivePointsPromotion,
  toPublicPointsPromotion,
} from '../../services/points-promotion.js'
import { getLlmPointsRates, clearLlmPointsRatesCache } from '../../services/llm-points-pricing.js'
import {
  clearMediaModelPricingCache,
  loadMediaModelPricingMap,
  lookupMediaModelPricing,
  type MediaModelPricing,
} from '../../services/media-model-pricing.js'
import { assertPricedForPublish } from '../../services/model-pricing-admin.js'
import { syncProviderCosts } from '../../services/provider-cost-sync.js'
import {
  computeOfficialRate,
  lookupOfficialListPrice,
} from '../../services/pricing/official-list-price.js'
import { resolveOfficialSpecializedPrice } from '../../services/pricing/official-specialized-price.js'
import {
  OFFICIAL_PRICE_STATUSES,
  resolveOfficialPriceStatus,
} from '../../services/pricing/official-price-status.js'
import {
  pricingLookupKey,
  resolveRelayPriceMultiplier,
} from '../../services/relay-pricing-consistency.js'
import { resolvePeakMultiplier } from '../../services/peak-pricing-service.js'

const listQuerySchema = paginationSchema.extend({
  /** 上架状态:all / public / private */
  status: z.transform(emptyToUndefined).pipe(z.enum(['all', 'public', 'private']).optional()),
  /** 厂商筛选(providerCode) */
  provider: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
  /** configId 筛选(关联到指定 ai_model_config) */
  configId: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
  /** 官方价状态筛选(已核实 / 专用能力 / 开源权重 / 私有未公开等) */
  officialPriceStatus: z
    .transform(emptyToUndefined)
    .pipe(z.enum(OFFICIAL_PRICE_STATUSES).optional()),
  /** 成本来源筛选（2026-12-27 分账：官方参考/售价倒推/历史未核验/真实采购等） */
  costSource: z.transform(emptyToUndefined).pipe(z.enum(MODEL_COST_SOURCE_VALUES).optional()),
})

const costRegistrationBodySchema = z.object({
  costInputPricePer1k: z.number().min(0).max(1_000_000).nullable().optional(),
  costOutputPricePer1k: z.number().min(0).max(1_000_000).nullable().optional(),
  costUnitPrice: z.number().min(0).max(10_000_000).nullable().optional(),
  costSource: z.enum([
    'verified_purchase',
    'account_pool_package',
    'sale_derived_estimate',
    'official_reference',
    'unverified',
  ]),
  costEvidenceRef: z.string().trim().max(500).nullable().optional(),
  costNote: z.string().trim().max(1000).nullable().optional(),
  /** 媒体计价行 id（同模型可按张/按秒并存时精确定位） */
  mediaPricingId: z.string().uuid().nullable().optional(),
})

function costLookupKeysOf(modelId: string): string[] {
  const raw = String(modelId ?? '').trim()
  if (!raw) return []
  const keys = new Set<string>()
  keys.add(raw.toLowerCase())
  keys.add(pricingLookupKey(raw))
  const slash = raw.indexOf('/')
  if (slash >= 0) {
    const tail = raw.slice(slash + 1)
    keys.add(tail.toLowerCase())
    keys.add(pricingLookupKey(tail))
  }
  return [...keys].filter(Boolean)
}

async function loadActiveDynamicCostKeys(): Promise<Set<string>> {
  const keys = new Set<string>()
  try {
    const now = new Date()
    const rows = await dbRead
      .select({ modelId: aiPricing.modelId })
      .from(aiPricing)
      .where(
        and(
          eq(aiPricing.billingMode, 'dynamic_cost'),
          lte(aiPricing.effectiveAt, now),
          or(isNull(aiPricing.expiresAt), gt(aiPricing.expiresAt, now)),
        ),
      )
    for (const row of rows) {
      for (const key of costLookupKeysOf(row.modelId)) keys.add(key)
    }
  } catch {
    // 读取动态成本表失败时按无动态模型处理
  }
  return keys
}

interface CostSourceAwareRow {
  modelId: string
  costInputPricePer1k: number | string | null
  costOutputPricePer1k: number | string | null
  costSource: string | null
  costEvidenceRef: string | null
  costVerifiedAt: Date | string | null
}

function effectiveCostSourceForRow(
  row: CostSourceAwareRow,
  mediaHit: MediaModelPricing | undefined,
  dynamicKeys: ReadonlySet<string>,
): ModelCostSource {
  if (mediaHit) return resolveMediaCostSource(mediaHit)
  if (costLookupKeysOf(row.modelId).some((key) => dynamicKeys.has(key))) return 'dynamic_upstream'
  const input = Number(row.costInputPricePer1k ?? NaN)
  const output = Number(row.costOutputPricePer1k ?? NaN)
  const usable = Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0
  if (!usable) return 'missing'
  const source = effectiveRowCostSource({
    costSource: row.costSource,
    costEvidenceRef: row.costEvidenceRef,
    costVerifiedAt: row.costVerifiedAt,
  })
  if (input > 0 || output > 0) return source
  // 明确零成本且已核验（免费额度/订阅覆盖）的行同样有真实来源，不再误判为“未配置成本”
  return isVerifiedModelCostSource(source) ? source : 'missing'
}

const createBodySchema = z.object({
  /** 关联 aiModelConfigModels.id(将现有模型上架到网关) */
  modelRowId: z.number().int().positive(),
  /** 网关定价倍率(1.0=原价,1.2=加价 20%) */
  relayPriceMultiplier: z.string().max(20).optional(),
  /** 网关展示排序(越小越靠前) */
  relaySortOrder: z.number().int().optional(),
  /** 网关展示名(为空用 displayName/modelId) */
  relayDisplayName: z.string().max(256).optional(),
})

const updateBodySchema = z.object({
  isRelayPublic: z.boolean().optional(),
  relayPriceMultiplier: z.string().max(20).optional(),
  pointsMultiplier: z.number().min(0).max(100000).optional(),
  relaySortOrder: z.number().int().optional(),
  relayDisplayName: z.string().max(256).nullable().optional(),
})

/**
 * 上架前置校验(2026-11-23):只有全局配置(owner_uuid IS NULL)下的模型行
 * 才允许 is_relay_public=true。owner 名下的 BYOK/号池行即使被历史数据标成
 * public,也必须在所有公开目录/路由被过滤掉;这里从写入侧堵住复发。
 */
async function isGlobalConfigModelRow(modelRowId: number): Promise<boolean> {
  const [row] = await dbRead
    .select({ ownerUuid: aiModelConfig.ownerUuid })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(eq(aiModelConfigModels.id, modelRowId))
    .limit(1)
  return row?.ownerUuid === null
}

/**
 * 上架前价格闸门(2026-11-26 全收费):
 * 任何把 isRelayPublic 从 false 翻到 true 的入口都必须先过这里。
 * 未定价模型即使被手动点「上架」也拒绝,避免零价/缺价模型进入售卖面。
 */
async function publishPriceError(modelRowId: number): Promise<string | null> {
  const check = await assertPricedForPublish(modelRowId)
  return check.ok ? null : (check.reason ?? '模型未定价,不能上架')
}

const relayModelsRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdminWithoutTotp)

  // ===== 1. GET /admin/relay/models — 网关模型列表 =====
  server.get('/admin/relay/models', async (request, reply) => {
    const q = listQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const {
      page,
      pageSize,
      search,
      status,
      provider,
      configId,
      officialPriceStatus,
      costSource: costSourceFilter,
    } = q.data

    const conds: SQL[] = []
    if (status === 'public') conds.push(eq(aiModelConfigModels.isRelayPublic, true))
    if (status === 'private') conds.push(eq(aiModelConfigModels.isRelayPublic, false))
    if (configId) conds.push(eq(aiModelConfigModels.configId, configId))
    if (provider) conds.push(eq(aiModelConfig.providerCode, provider))
    const where = conds.length > 0 ? and(...conds) : undefined

    const searchCond = search
      ? or(
          ilike(aiModelConfigModels.modelId, `%${search}%`),
          ilike(aiModelConfigModels.displayName, `%${search}%`),
          ilike(aiModelConfigModels.relayDisplayName, `%${search}%`),
        )
      : undefined

    const finalWhere = searchCond && where ? and(where, searchCond) : (where ?? searchCond)
    const fullRowSelect = {
      id: aiModelConfigModels.id,
      configId: aiModelConfigModels.configId,
      modelId: aiModelConfigModels.modelId,
      displayName: aiModelConfigModels.displayName,
      enabled: aiModelConfigModels.enabled,
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
      costInputPricePer1k: aiModelConfigModels.costInputPricePer1k,
      costOutputPricePer1k: aiModelConfigModels.costOutputPricePer1k,
      costSource: aiModelConfigModels.costSource,
      costEvidenceRef: aiModelConfigModels.costEvidenceRef,
      costVerifiedAt: aiModelConfigModels.costVerifiedAt,
      costNote: aiModelConfigModels.costNote,
      contextLength: aiModelConfigModels.contextLength,
      isRelayPublic: aiModelConfigModels.isRelayPublic,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
      relayPriceMultiplier: aiModelConfigModels.relayPriceMultiplier,
      relaySortOrder: aiModelConfigModels.relaySortOrder,
      relayDisplayName: aiModelConfigModels.relayDisplayName,
      updatedAt: aiModelConfigModels.updatedAt,
      providerCode: aiModelConfig.providerCode,
      configName: aiModelConfig.name,
      configEnabled: aiModelConfig.enabled,
      isPlatformConfig: sql<boolean>`${aiModelConfig.ownerUuid} is null`,
    } as const

    try {
      // 2026-12-25:平台运维列表与用户选择器、扣费同源——按「渠道 × 模型」真实分项售价展示，
      // 活动期同时返回日常基准价与实际生效活动价(不再做任何 /30 展示换算)。
      const [overrides, activePromotions, tokenCostPer1k, mediaPricing, dynamicCostKeys] =
        await Promise.all([
          loadPointsMultiplierOverrides(),
          getActivePointsPromotions(),
          loadTokenCostPer1kMap(),
          loadMediaModelPricingMap().catch(() => new Map()),
          loadActiveDynamicCostKeys(),
        ])

      let list: Array<{
        id: number
        configId: number
        modelId: string
        displayName: string | null
        enabled: boolean
        inputPricePer1k: number | string | null
        outputPricePer1k: number | string | null
        costInputPricePer1k: number | string | null
        costOutputPricePer1k: number | string | null
        costSource: string
        costEvidenceRef: string | null
        costVerifiedAt: Date | null
        costNote: string | null
        contextLength: number | null
        isRelayPublic: boolean
        pointsMultiplier: number | string | null
        relayPriceMultiplier: number | string | null
        relaySortOrder: number | null
        relayDisplayName: string | null
        updatedAt: Date
        providerCode: string
        configName: string
        configEnabled: boolean
        isPlatformConfig: boolean
      }> = []
      let total = 0

      if (officialPriceStatus || costSourceFilter) {
        // 官方价状态与成本来源都是派生维度，先在轻量行上筛出命中 id 再分页取整行。
        const candidates = await dbRead
          .select({
            id: aiModelConfigModels.id,
            modelId: aiModelConfigModels.modelId,
            providerCode: aiModelConfig.providerCode,
            costInputPricePer1k: aiModelConfigModels.costInputPricePer1k,
            costOutputPricePer1k: aiModelConfigModels.costOutputPricePer1k,
            costSource: aiModelConfigModels.costSource,
            costEvidenceRef: aiModelConfigModels.costEvidenceRef,
            costVerifiedAt: aiModelConfigModels.costVerifiedAt,
          })
          .from(aiModelConfigModels)
          .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
          .where(finalWhere)
          .orderBy(
            desc(aiModelConfigModels.isRelayPublic),
            aiModelConfigModels.relaySortOrder,
            aiModelConfigModels.modelId,
          )
        const matchedIds = candidates
          .filter((row) => {
            const mediaHit = lookupMediaModelPricing(mediaPricing, row.modelId)
            if (
              officialPriceStatus &&
              resolveOfficialPriceStatus({
                modelId: row.modelId,
                providerCode: row.providerCode,
                billingMode: mediaHit?.billingMode ?? null,
                verified: lookupOfficialListPrice(row.modelId) !== null,
              }) !== officialPriceStatus
            ) {
              return false
            }
            if (costSourceFilter) {
              const source = effectiveCostSourceForRow(row, mediaHit, dynamicCostKeys)
              if (source !== costSourceFilter) return false
            }
            return true
          })
          .map((row) => row.id)
        total = matchedIds.length
        const pageIds = matchedIds.slice((page - 1) * pageSize, page * pageSize)
        if (pageIds.length > 0) {
          const pageRows = await dbRead
            .select(fullRowSelect)
            .from(aiModelConfigModels)
            .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
            .where(inArray(aiModelConfigModels.id, pageIds))
          const byId = new Map(pageRows.map((row) => [row.id, row]))
          list = pageIds
            .map((id) => byId.get(id))
            .filter((row): row is NonNullable<typeof row> => Boolean(row)) as unknown as typeof list
        }
      } else {
        const [pageRows, totalRows] = await Promise.all([
          dbRead
            .select(fullRowSelect)
            .from(aiModelConfigModels)
            .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
            .where(finalWhere)
            .orderBy(
              desc(aiModelConfigModels.isRelayPublic),
              aiModelConfigModels.relaySortOrder,
              aiModelConfigModels.modelId,
            )
            .limit(pageSize)
            .offset((page - 1) * pageSize),
          dbRead
            .select({ c: sql<number>`count(*)::int` })
            .from(aiModelConfigModels)
            .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
            .where(finalWhere),
        ])
        list = pageRows as unknown as typeof list
        total = totalRows[0]?.c ?? 0
      }
      // 预热分项费率缓存（一次载入全部全局配置行），避免本页每行并发重复查库。
      if (list.length > 0) {
        await getLlmPointsRates(list[0]!.modelId, {
          providerCode: list[0]!.providerCode,
        }).catch(() => null)
      }
      const hydrated = await Promise.all(
        list.map(async (row) => {
          const { isPlatformConfig, ...publicRow } = row
          const promo = selectActivePointsPromotion(activePromotions, row.modelId, row.displayName)
          // 2026-12-25：平台启用 token 行优先按「渠道 × 模型」真实分项售价展示，与用户目录、实际扣费同源；
          // 不再让旧 points_multiplier（人工统一档/历史遗留 1x）盖掉真实售价。媒体行、个人 BYOK 行与停用行仍按原倍率/单位价。
          const mediaHit = lookupMediaModelPricing(mediaPricing, row.modelId)
          const splitRates =
            isPlatformConfig && row.enabled && row.configEnabled && !mediaHit
              ? await getLlmPointsRates(row.modelId, { providerCode: row.providerCode }).catch(
                  () => null,
                )
              : null
          let base: number
          let effective: number
          let officialFields: Record<string, number> = {}
          let specializedInputPer1k: number | null = null
          if (splitRates) {
            base = Math.max(splitRates.inputPointsPer1k, splitRates.outputPointsPer1k)
            const promoted = applySplitTokenPromotion(splitRates, promo?.discountMultiplier)
            effective = Math.max(promoted.inputPointsPer1k, promoted.outputPointsPer1k)
            // 官方价倍率按用户最终实付价折算：必须与公开目录/计费一致地乘上
            // 网关加价倍率与当前分时倍率，否则后台会少算渠道加价（如 3.00x vs 3.60x）。
            const gatewayMultiplier = resolveRelayPriceMultiplier(row.relayPriceMultiplier)
            const peakMultiplier = (await resolvePeakMultiplier(row.modelId)).multiplier
            const priceFactor = gatewayMultiplier * peakMultiplier
            specializedInputPer1k = promoted.inputPointsPer1k * priceFactor
            const baseOfficial = computeOfficialRate(row.modelId, {
              inputPer1k: splitRates.inputPointsPer1k * priceFactor,
              outputPer1k: splitRates.outputPointsPer1k * priceFactor,
            })
            const effectiveOfficial = computeOfficialRate(row.modelId, {
              inputPer1k: promoted.inputPointsPer1k * priceFactor,
              outputPer1k: promoted.outputPointsPer1k * priceFactor,
            })
            if (baseOfficial && effectiveOfficial) {
              officialFields = {
                officialInputPricePer1k: baseOfficial.officialInputPer1k,
                officialOutputPricePer1k: baseOfficial.officialOutputPer1k,
                officialBaseInputMultiplier: baseOfficial.inputMultiplier,
                officialBaseOutputMultiplier: baseOfficial.outputMultiplier,
                officialInputMultiplier: effectiveOfficial.inputMultiplier,
                officialOutputMultiplier: effectiveOfficial.outputMultiplier,
              }
            }
          } else {
            const canonical = lookupPointsMultiplierForProvider(
              overrides,
              row.providerCode,
              row.modelId,
              row.displayName,
            )
            base =
              canonical ??
              parsePointsMultiplierOverride(row.pointsMultiplier) ??
              inferPointsMultiplier(row.modelId)
            effective = applyPromotionToMultiplier(
              base,
              promo?.discountMultiplier,
              lookupTokenCostPer1k(tokenCostPer1k, row.modelId, row.displayName, row.providerCode),
            )
          }
          const officialSpecializedPrice = resolveOfficialSpecializedPrice(
            row.modelId,
            splitRates && specializedInputPer1k !== null
              ? { billingMode: 'token', inputPer1k: specializedInputPer1k }
              : mediaHit
                ? {
                    billingMode: mediaHit.billingMode,
                    perUnitPriceCents:
                      mediaHit.perUnitPrice * resolveRelayPriceMultiplier(row.relayPriceMultiplier),
                    videoUnit: mediaHit.videoUnit,
                  }
                : undefined,
          )
          const effectiveSource = effectiveCostSourceForRow(row, mediaHit, dynamicCostKeys)
          const rowCostIn =
            row.costInputPricePer1k === null ? null : Number(row.costInputPricePer1k)
          const rowCostOut =
            row.costOutputPricePer1k === null ? null : Number(row.costOutputPricePer1k)
          const costSourceHint = mediaHit
            ? null
            : describeCostSourceHint({
                source: effectiveSource,
                costInput: rowCostIn,
                costOutput: rowCostOut,
                priceInput: splitRates?.inputPointsPer1k ?? row.inputPricePer1k,
                priceOutput: splitRates?.outputPointsPer1k ?? row.outputPricePer1k,
              })
          const costVerifiedAt = mediaHit?.costVerifiedAt
            ? new Date(mediaHit.costVerifiedAt).toISOString()
            : row.costVerifiedAt
              ? new Date(row.costVerifiedAt).toISOString()
              : null
          return {
            ...publicRow,
            pointsMultiplier: effective.toFixed(4),
            basePointsMultiplier: base.toFixed(4),
            officialPriceStatus: resolveOfficialPriceStatus({
              modelId: row.modelId,
              providerCode: row.providerCode,
              billingMode: mediaHit?.billingMode ?? null,
              verified: lookupOfficialListPrice(row.modelId) !== null,
            }),
            costInputPricePer1k: mediaHit ? null : rowCostIn,
            costOutputPricePer1k: mediaHit ? null : rowCostOut,
            costUnitPrice: mediaHit?.costUnitPrice ?? null,
            costBillingMode: mediaHit?.billingMode ?? null,
            mediaPricingId: mediaHit?.id ?? null,
            costSource: effectiveSource,
            costSourceLabel: modelCostSourceLabel(effectiveSource),
            costSourceDescription: modelCostSourceDescription(effectiveSource),
            costSourceHint,
            realCost: isRealCostAccountingSource(effectiveSource),
            costEvidenceRef: mediaHit
              ? (mediaHit.costEvidenceRef ?? null)
              : (row.costEvidenceRef ?? null),
            costVerifiedAt,
            costNote: mediaHit ? null : (row.costNote ?? null),
            ...(officialSpecializedPrice ? { officialSpecializedPrice } : {}),
            ...officialFields,
            ...(promo && effective !== base ? { promotion: toPublicPointsPromotion(promo) } : {}),
          }
        }),
      )
      return reply.send(success({ list: hydrated, total, page, pageSize }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询网关模型列表失败'))
    }
  })

  // ===== 6. GET /admin/relay/models/stats — 统计(放在 :id 之前避免路由冲突) =====
  server.get('/admin/relay/models/stats', async (_request, reply) => {
    try {
      const [totalRow] = await dbRead
        .select({ total: sql<number>`count(*)::int` })
        .from(aiModelConfigModels)
      const [publicRow] = await dbRead
        .select({ total: sql<number>`count(*)::int` })
        .from(aiModelConfigModels)
        .where(eq(aiModelConfigModels.isRelayPublic, true))

      // 厂商分布
      const providerDist = await dbRead
        .select({
          providerCode: aiModelConfig.providerCode,
          count: sql<number>`count(*)::int`,
        })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(eq(aiModelConfigModels.isRelayPublic, true))
        .groupBy(aiModelConfig.providerCode)
        .orderBy(desc(sql`count(*)::int`))

      // 近 30 天调用量
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const [callRow] = await dbRead
        .select({
          callCount: sql<number>`count(*)::int`,
          totalTokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint::int`,
        })
        .from(llmCallLogs)
        .where(
          and(
            gte(llmCallLogs.createdAt, thirtyDaysAgo),
            externalLlmCallCondition(llmCallLogs.metadata, llmCallLogs.userId),
          ),
        )

      return reply.send(
        success({
          totalModels: totalRow?.total ?? 0,
          publicModels: publicRow?.total ?? 0,
          privateModels: (totalRow?.total ?? 0) - (publicRow?.total ?? 0),
          providerDistribution: providerDist,
          last30dCalls: callRow?.callCount ?? 0,
          last30dTokens: callRow?.totalTokens ?? 0,
        }),
      )
    } catch (e) {
      _request.log.error(e)
      return reply.status(500).send(error(500, '查询网关统计失败'))
    }
  })

  // ===== 6b. POST /admin/relay/models/sync-provider-cost — 从渠道接口核验采购成本来源 =====
  server.post('/admin/relay/models/sync-provider-cost', async (request, reply) => {
    try {
      const result = await syncProviderCosts({ operatorId: request.userId ?? null })
      return reply.send(success(result))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '从渠道接口同步成本来源失败'))
    }
  })

  // ===== 2. POST /admin/relay/models — 添加模型到网关(上架现有 modelRowId) =====
  server.post('/admin/relay/models', async (request, reply) => {
    const parsed = createBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { modelRowId, relayPriceMultiplier, relaySortOrder, relayDisplayName } = parsed.data

    try {
      if (!(await isGlobalConfigModelRow(modelRowId))) {
        return reply
          .status(400)
          .send(error(400, '只有全局配置(owner_uuid 为空)下的模型才能上架到公开运营池'))
      }
      const priceErr = await publishPriceError(modelRowId)
      if (priceErr) return reply.status(400).send(error(400, priceErr))
      const [updated] = await db
        .update(aiModelConfigModels)
        .set({
          isRelayPublic: true,
          relayPriceMultiplier: relayPriceMultiplier ?? '1.0000',
          relaySortOrder: relaySortOrder ?? 0,
          relayDisplayName: relayDisplayName ?? null,
          updatedAt: new Date(),
        })
        .where(eq(aiModelConfigModels.id, modelRowId))
        .returning()
      if (!updated) return reply.status(404).send(error(404, '模型行不存在'))
      return reply.status(201).send(success(updated))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '添加网关模型失败'))
    }
  })

  // ===== 3. PUT /admin/relay/models/:id — 更新定价倍率/上下架/可见性/排序 =====
  server.put('/admin/relay/models/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const parsed = updateBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))

    const setData: Record<string, unknown> = { updatedAt: new Date() }
    const d = parsed.data
    const rowId = Number(p.data.id)
    if (d.isRelayPublic === true && !(await isGlobalConfigModelRow(rowId))) {
      return reply
        .status(400)
        .send(error(400, '只有全局配置(owner_uuid 为空)下的模型才能上架到公开运营池'))
    }
    if (d.isRelayPublic === true) {
      const priceErr = await publishPriceError(rowId)
      if (priceErr) return reply.status(400).send(error(400, priceErr))
    }
    if (d.isRelayPublic !== undefined) setData.isRelayPublic = d.isRelayPublic
    if (d.relayPriceMultiplier !== undefined) setData.relayPriceMultiplier = d.relayPriceMultiplier
    if (d.relaySortOrder !== undefined) setData.relaySortOrder = d.relaySortOrder
    if (d.relayDisplayName !== undefined) setData.relayDisplayName = d.relayDisplayName

    try {
      let updated: typeof aiModelConfigModels.$inferSelect | undefined
      if (d.pointsMultiplier !== undefined) {
        const targetSelect = {
          id: aiModelConfigModels.id,
          modelId: aiModelConfigModels.modelId,
          displayName: aiModelConfigModels.displayName,
          providerCode: aiModelConfig.providerCode,
          pointsMultiplier: aiModelConfigModels.pointsMultiplier,
          isRelayPublic: aiModelConfigModels.isRelayPublic,
          ownerUuid: aiModelConfig.ownerUuid,
        }
        const [target] = await dbRead
          .select(targetSelect)
          .from(aiModelConfigModels)
          .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
          .where(eq(aiModelConfigModels.id, rowId))
          .limit(1)
        if (!target) return reply.status(404).send(error(404, '模型行不存在'))
        // 后台表单编辑的是日常基准倍率(成本×3),活动价由活动折扣自动派生,不写回库。
        setData.pointsMultiplier = d.pointsMultiplier.toFixed(2)

        if (target.ownerUuid === null) {
          // 2026-12-21:一个模型全渠道统一——后台改某个渠道的倍率时，
          // 同逻辑模型的所有启用全局渠道一起更新并锁定，避免出现各渠道价格分裂。
          const globalRows = await dbRead
            .select(targetSelect)
            .from(aiModelConfigModels)
            .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
            .where(
              and(
                isNull(aiModelConfig.ownerUuid),
                eq(aiModelConfig.enabled, true),
                eq(aiModelConfigModels.enabled, true),
              ),
            )
          const members = findPointsMultiplierGroupMembers(globalRows, target)
          const ids = [...new Set([rowId, ...members.map((m) => m.id)])]
          setData.metadata = sql`COALESCE(${aiModelConfigModels.metadata}, '{}'::jsonb) || '{"pointsMultiplierLocked":true}'::jsonb`
          const updatedRows = await db
            .update(aiModelConfigModels)
            .set(setData)
            .where(inArray(aiModelConfigModels.id, ids))
            .returning()
          updated = updatedRows.find((r) => r.id === rowId) ?? updatedRows[0]
        } else {
          const [row] = await db
            .update(aiModelConfigModels)
            .set(setData)
            .where(eq(aiModelConfigModels.id, rowId))
            .returning()
          updated = row
        }
      } else {
        const [row] = await db
          .update(aiModelConfigModels)
          .set(setData)
          .where(eq(aiModelConfigModels.id, rowId))
          .returning()
        updated = row
      }
      if (!updated) return reply.status(404).send(error(404, '模型行不存在'))
      if (d.pointsMultiplier !== undefined) invalidatePointsMultiplierOverrides()
      return reply.send(success(updated))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '更新网关模型失败'))
    }
  })

  // ===== 3.5 PUT /admin/relay/models/:id/cost — 登记/核验采购成本来源（2026-12-27 分账） =====
  server.put('/admin/relay/models/:id/cost', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const parsed = costRegistrationBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rowId = Number(p.data.id)
    const d = parsed.data
    const source = d.costSource as ModelCostSource
    const evidence = (d.costEvidenceRef ?? '').trim()
    const note = (d.costNote ?? '').trim() || null
    // 真实采购/号池套餐必须带凭证，否则 effectiveRowCostSource 会退回未核验，这里提前拦下。
    if (isVerifiedModelCostSource(source) && !evidence) {
      return reply
        .status(400)
        .send(error(400, '登记真实采购成本必须填写采购凭证编号、账单号或合同链接'))
    }
    try {
      const [row] = await dbRead
        .select({
          id: aiModelConfigModels.id,
          configId: aiModelConfigModels.configId,
          modelId: aiModelConfigModels.modelId,
          costInputPricePer1k: aiModelConfigModels.costInputPricePer1k,
          costOutputPricePer1k: aiModelConfigModels.costOutputPricePer1k,
          costSource: aiModelConfigModels.costSource,
          costEvidenceRef: aiModelConfigModels.costEvidenceRef,
          costVerifiedAt: aiModelConfigModels.costVerifiedAt,
          costNote: aiModelConfigModels.costNote,
        })
        .from(aiModelConfigModels)
        .where(eq(aiModelConfigModels.id, rowId))
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '模型行不存在'))

      const mediaMap = await loadMediaModelPricingMap().catch(() => new Map())
      const mediaHit = lookupMediaModelPricing(mediaMap, row.modelId)
      const mediaPricingId = d.mediaPricingId ?? mediaHit?.id ?? null
      const wantsMedia =
        d.mediaPricingId !== undefined ||
        d.costUnitPrice !== undefined ||
        (d.costInputPricePer1k === undefined &&
          d.costOutputPricePer1k === undefined &&
          Boolean(mediaHit))
      const verifiedAt = new Date()
      const operatorId = request.userId ?? null

      if (wantsMedia) {
        if (!mediaPricingId) {
          return reply
            .status(400)
            .send(error(400, '该模型没有生效的媒体计价行，无法登记单位采购成本'))
        }
        const [pricing] = await dbRead
          .select({
            id: aiPricing.id,
            modelId: aiPricing.modelId,
            billingMode: aiPricing.billingMode,
            costUnitPrice: aiPricing.costUnitPrice,
            costSource: aiPricing.costSource,
            costEvidenceRef: aiPricing.costEvidenceRef,
            costVerifiedAt: aiPricing.costVerifiedAt,
            costNote: aiPricing.costNote,
          })
          .from(aiPricing)
          .where(eq(aiPricing.id, mediaPricingId))
          .limit(1)
        if (!pricing) return reply.status(404).send(error(404, '媒体计价行不存在'))
        const unitPrice = Number(d.costUnitPrice ?? NaN)
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          return reply.status(400).send(error(400, '媒体模型必须填写大于 0 的单位采购成本'))
        }
        const oldUnit = pricing.costUnitPrice === null ? null : Number(pricing.costUnitPrice)
        await db
          .update(aiPricing)
          .set({
            costUnitPrice: unitPrice,
            costSource: source,
            costEvidenceRef: evidence || null,
            costVerifiedAt: verifiedAt,
            costNote: note,
            updatedAt: verifiedAt,
          })
          .where(eq(aiPricing.id, pricing.id))
        clearMediaModelPricingCache()
        await db
          .execute(
            sql`
            insert into ai_model_price_audit
              (model_id, config_id, old_input_per_1k, old_output_per_1k, new_input_per_1k,
               new_output_per_1k, change_source, change_tier, ref_model, operator_id, note)
            values
              (${row.modelId}, ${row.configId}, null, null, null, null,
               ${'media_cost_source'}, ${pricing.billingMode}, ${null}, ${operatorId},
               ${`媒体单位成本 ${oldUnit ?? '无'} → ${unitPrice}；来源 ${modelCostSourceLabel(source)}${evidence ? `；凭证 ${evidence}` : ''}${note ? `；备注 ${note}` : ''}`})
          `,
          )
          .catch((e: unknown) => {
            request.log.warn(e, '[relay-models] 媒体成本来源审计写入失败')
          })
        return reply.send(
          success({
            id: rowId,
            mediaPricingId: pricing.id,
            costUnitPrice: unitPrice,
            costSource: source,
            costSourceLabel: modelCostSourceLabel(source),
            costEvidenceRef: evidence || null,
            costVerifiedAt: verifiedAt.toISOString(),
            costNote: note,
          }),
        )
      }

      const input = d.costInputPricePer1k ?? 0
      const output = d.costOutputPricePer1k ?? 0
      const valid =
        Number.isFinite(input) &&
        Number.isFinite(output) &&
        input >= 0 &&
        output >= 0 &&
        (input > 0 || output > 0)
      const verifiedNeedsBoth = isVerifiedModelCostSource(source) && (input <= 0 || output <= 0)
      if (!valid || verifiedNeedsBoth) {
        return reply
          .status(400)
          .send(
            error(
              400,
              isVerifiedModelCostSource(source)
                ? '登记真实采购成本必须同时填写大于 0 的输入/输出采购成本（分/千 token）'
                : '至少填写一项大于 0 的输入/输出成本（分/千 token）',
            ),
          )
      }
      const round6 = (v: number) => Math.round(v * 1e6) / 1e6
      const newIn = round6(input)
      const newOut = round6(output)
      const oldIn = row.costInputPricePer1k === null ? null : Number(row.costInputPricePer1k)
      const oldOut = row.costOutputPricePer1k === null ? null : Number(row.costOutputPricePer1k)
      await db
        .update(aiModelConfigModels)
        .set({
          costInputPricePer1k: newIn,
          costOutputPricePer1k: newOut,
          costSource: source,
          costEvidenceRef: evidence || null,
          costVerifiedAt: verifiedAt,
          costNote: note,
          updatedAt: verifiedAt,
        })
        .where(eq(aiModelConfigModels.id, rowId))
      invalidatePointsMultiplierOverrides()
      clearLlmPointsRatesCache()
      await db
        .execute(
          sql`
          insert into ai_model_price_audit
            (model_id, config_id, old_input_per_1k, old_output_per_1k, new_input_per_1k,
             new_output_per_1k, change_source, change_tier, ref_model, operator_id, note)
          values
            (${row.modelId}, ${row.configId}, ${oldIn}, ${oldOut}, ${newIn}, ${newOut},
             ${'cost_source'}, ${null}, ${null}, ${operatorId},
             ${`成本来源 ${modelCostSourceLabel(source)}${evidence ? `；凭证 ${evidence}` : ''}${note ? `；备注 ${note}` : ''}`})
        `,
        )
        .catch((e: unknown) => {
          request.log.warn(e, '[relay-models] 成本来源审计写入失败')
        })
      return reply.send(
        success({
          id: rowId,
          costInputPricePer1k: newIn,
          costOutputPricePer1k: newOut,
          costSource: source,
          costSourceLabel: modelCostSourceLabel(source),
          costEvidenceRef: evidence || null,
          costVerifiedAt: verifiedAt.toISOString(),
          costNote: note,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '登记采购成本失败'))
    }
  })

  // ===== 4. DELETE /admin/relay/models/:id — 下架模型(isRelayPublic=false,不删行) =====
  server.delete('/admin/relay/models/:id', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const [updated] = await db
        .update(aiModelConfigModels)
        .set({ isRelayPublic: false, updatedAt: new Date() })
        .where(eq(aiModelConfigModels.id, Number(p.data.id)))
        .returning({ id: aiModelConfigModels.id })
      if (!updated) return reply.status(404).send(error(404, '模型行不存在'))
      return reply.send(success({ id: updated.id, unpublished: true }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '下架网关模型失败'))
    }
  })

  // ===== 5. POST /admin/relay/models/:id/toggle — 快速上下架切换 =====
  server.post('/admin/relay/models/:id/toggle', async (request, reply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    try {
      const [existing] = await dbRead
        .select({ isRelayPublic: aiModelConfigModels.isRelayPublic })
        .from(aiModelConfigModels)
        .where(eq(aiModelConfigModels.id, Number(p.data.id)))
        .limit(1)
      if (!existing) return reply.status(404).send(error(404, '模型行不存在'))
      // 2026-11-23:从上架切到下架永远允许;反向(下架→上架)必须是全局配置
      if (!existing.isRelayPublic && !(await isGlobalConfigModelRow(Number(p.data.id)))) {
        return reply
          .status(400)
          .send(error(400, '只有全局配置(owner_uuid 为空)下的模型才能上架到公开运营池'))
      }
      // 下架→上架:必须已有正价(2026-11-26 全收费闸门)
      if (!existing.isRelayPublic) {
        const priceErr = await publishPriceError(Number(p.data.id))
        if (priceErr) return reply.status(400).send(error(400, priceErr))
      }

      const [updated] = await db
        .update(aiModelConfigModels)
        .set({ isRelayPublic: !existing.isRelayPublic, updatedAt: new Date() })
        .where(eq(aiModelConfigModels.id, Number(p.data.id)))
        .returning({
          id: aiModelConfigModels.id,
          isRelayPublic: aiModelConfigModels.isRelayPublic,
        })
      return reply.send(success(updated))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '切换上下架失败'))
    }
  })

  // ===== 9. POST /admin/relay/models/manual — 从零手动登记模型行 =====
  // 立因:codex/doubao 适配器无 listModels(上游无列模型端点),同步 job 拉不到清单 ⇒
  //       永远不会自动建模型行;而端点 2(POST /admin/relay/models)只接受「已存在的 modelRowId」
  //       做 UPDATE 上架 ⇒ 无行可上架,死锁。本端点补齐「从零 INSERT」这条腿,使这两个平台
  //       (及任何无 listModels 平台)也能由 admin 手动登记模型行。
  //      登记后不自动上架:必须先补价,再走 toggle(价格闸门在那里)。
  // 转发安全:缺父表行时复用同步 job 的 ensureProviderConfigRow 建(base_url 仅登记字段,
  //          转发恒走适配器,不影响真实路由);codex/doubao 转发不消费 model 名(见各自适配器头注)。
  // 幂等:按 (config_id, model_id) 唯一约束 onConflictDoNothing,重复登记不报错。
  const manualBodySchema = z.object({
    /** 目标中继平台(如 codex / doubao);必须是已知中继平台码 */
    providerCode: z.string().max(64),
    /** 上游模型标识(转发层原样透传;doubao 忽略 model 名走内部 key,仅作展示) */
    modelId: z.string().min(1).max(200),
    /** 展示名(为空用 modelId) */
    displayName: z.string().max(256).optional(),
  })
  server.post('/admin/relay/models/manual', async (request, reply) => {
    const parsed = manualBodySchema.safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { providerCode, modelId, displayName } = parsed.data
    if (!isRelayProviderCode(providerCode))
      return reply.status(400).send(error(400, `未知中继平台: ${providerCode}`))

    try {
      // 1) 父表行(缺则自动建,复用同步 job 单一真相源)
      const { configId, created } = await ensureProviderConfigRow(providerCode)

      // 2) 子行 upsert(按 config_id+model_id 幂等;不覆盖既有行,避免抹掉 admin 手置字段)
      // 2026-11-26 全收费:手动登记也只登记,不自动上架。缺价模型若直接公开,
      // 用户调用会 503;必须先补成本价/售价,再走 toggle 上架(那里还有价格闸门)。
      const rows = await db
        .insert(aiModelConfigModels)
        .values({
          configId,
          modelId,
          displayName: displayName ?? modelId,
          enabled: false,
          isRelayPublic: false,
          pointsMultiplier: inferPointsMultiplier(modelId).toFixed(2),
        })
        .onConflictDoNothing({
          target: [aiModelConfigModels.configId, aiModelConfigModels.modelId],
        })
        .returning({ id: aiModelConfigModels.id })

      return reply.status(201).send(
        success({
          configId,
          configRowCreated: created,
          modelRowId: rows[0]?.id ?? null,
          inserted: rows.length > 0,
          /** inserted=false = 该 (config_id, model_id) 已存在,未改动既有行 */
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '手动登记模型失败'))
    }
  })
}

export default relayModelsRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
