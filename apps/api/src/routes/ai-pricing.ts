// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 模型定价公开查询路由(P0-3a/b 配套,2026-07-28 立)。
 *
 * 数据源:ai_pricing 表(176 条 seed,见 packages/database/seed/ai-pricing-seed.ts)。
 * 单位:分/千 token(整数,避免浮点误差),前端展示时按需折算为元/百万 token。
 *
 * 路由:
 *   - GET /api/ai-pricing              列表,支持 search/vendor/page/pageSize
 *   - GET /api/ai-pricing/stats        厂商分组统计(用于前端按厂商分组展示)
 *   - GET /api/ai-pricing/:modelId     单个模型定价详情
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, ilike, or, sql, type SQL } from 'drizzle-orm'
import { db } from '../db/index.js'
import { aiPricing, chatConversations } from '@ihui/database'
import { success, error, emptyToUndefined, paginatedSuccess } from '../utils/response.js'
import {
  loadPointsMultiplierOverrides,
  loadTokenCostPer1kMap,
  lookupPointsMultiplierOverride,
  lookupTokenCostPer1k,
} from '../services/points-multiplier-resolver.js'
import { resolvePointsMultiplierWithOverride } from '../services/points-multiplier.js'
import { getActivePointsPromotions } from '../services/points-promotion-resolver.js'
import {
  loadMediaModelPricingMap,
  lookupMediaModelPricing,
  type MediaBillingMode,
} from '../services/media-model-pricing.js'
import {
  applyPromotionToMultiplier,
  applyPromotionToUnitPrice,
  selectActivePointsPromotion,
  toPublicPointsPromotion,
} from '../services/points-promotion.js'
import { isSplitTokenBillingModel } from '../services/ai-points-billing.js'
import { getLlmPointsRates } from '../services/llm-points-pricing.js'

/**
 * 2026-12-21:公开模型定价与用户实际扣费同源。
 * 用户侧已恢复 WorkBuddy 倍率计费(每千 token 扣 1 智汇值 × 模型倍率,输入/输出同价),
 * 本接口的 inputPrice/outputPrice 单位是「分/千 token」,而 1 智汇值 = 1 分,
 * 所以 token 计费行直接按模型倍率覆盖价格( currencies 统一 CNY),
 * 图片/视频/按次调用保持各自报价不动。
 */
async function withMultiplierPricing<
  T extends {
    modelId: string
    billingMode?: string | null
    inputPrice: number
    outputPrice: number
    perUnitPrice?: number | null
    currency: string
  },
>(items: T[]): Promise<T[]> {
  if (items.length === 0) return items
  const [overrides, promotions, mediaPricing, tokenCostPer1k] = await Promise.all([
    loadPointsMultiplierOverrides(),
    getActivePointsPromotions(),
    loadMediaModelPricingMap(),
    loadTokenCostPer1kMap(),
  ])
  return Promise.all(
    items.map(async (item) => {
      const promo = selectActivePointsPromotion(promotions, item.modelId)
      // 非 token 的媒体模型按单位价展示活动价,与 media-billing 实际扣费同源。
      if (item.billingMode && item.billingMode !== 'token') {
        if (typeof item.perUnitPrice !== 'number' || !promo) return item
        const mediaCost =
          lookupMediaModelPricing(mediaPricing, item.modelId, item.billingMode as MediaBillingMode)?.costUnitPrice ??
          null
        const discounted = applyPromotionToUnitPrice(
          item.perUnitPrice,
          promo.discountMultiplier,
          mediaCost,
        )
        if (discounted === item.perUnitPrice) return item
        return {
          ...item,
          perUnitPrice: discounted,
          basePerUnitPrice: item.perUnitPrice,
          promotion: toPublicPointsPromotion(promo),
        }
      }
      // 2026-12-22:TTS/:batch 按输入/输出分项费率扣费,价目接口必须展示真实分项费率
      // (含成本×1.8 活动保底),不能用单一 points_multiplier 覆盖成同价。
      if (
        (!item.billingMode || item.billingMode === 'token') &&
        isSplitTokenBillingModel(item.modelId)
      ) {
        const splitRates = await getLlmPointsRates(item.modelId)
        if (splitRates) {
          const effectiveInput = applyPromotionToUnitPrice(
            splitRates.inputPointsPer1k,
            promo?.discountMultiplier,
            splitRates.costBasis === 'config' ? splitRates.inputCostPer1k : null,
          )
          const effectiveOutput = applyPromotionToUnitPrice(
            splitRates.outputPointsPer1k,
            promo?.discountMultiplier,
            splitRates.costBasis === 'config' ? splitRates.outputCostPer1k : null,
          )
          const splitChanged =
            effectiveInput !== splitRates.inputPointsPer1k ||
            effectiveOutput !== splitRates.outputPointsPer1k
          return {
            ...item,
            inputPrice: effectiveInput,
            outputPrice: effectiveOutput,
            currency: 'CNY',
            ...(promo && splitChanged
              ? {
                  baseInputPrice: splitRates.inputPointsPer1k,
                  baseOutputPrice: splitRates.outputPointsPer1k,
                  promotion: toPublicPointsPromotion(promo),
                }
              : {}),
          }
        }
      }
      const base = resolvePointsMultiplierWithOverride(
        item.modelId,
        lookupPointsMultiplierOverride(overrides, item.modelId),
      )
      const multiplier = applyPromotionToMultiplier(
        base,
        promo?.discountMultiplier,
        lookupTokenCostPer1k(tokenCostPer1k, item.modelId),
      )
      return {
        ...item,
        inputPrice: multiplier,
        outputPrice: multiplier,
        currency: 'CNY',
        ...(promo && multiplier !== base
          ? {
              baseInputPrice: base,
              baseOutputPrice: base,
              promotion: toPublicPointsPromotion(promo),
            }
          : {}),
      }
    }),
  )
}

// =============================================================================
// Zod schemas
// =============================================================================

const listQuerySchema = z.object({
  search: z.transform(emptyToUndefined).pipe(z.string().max(128).optional()),
  vendor: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
})

const modelIdParamSchema = z.object({
  modelId: z.string().min(1).max(128),
})

const resolveQuerySchema = z.object({
  model: z.string().min(1).max(128),
})

// =============================================================================
// 现行价目挑选(2026-12-04 立)
// =============================================================================

interface PricingCandidateRow {
  modelId: string
  effectiveAt?: unknown
  expiresAt?: unknown
}

const timeMs = (value: unknown): number => {
  if (value === null || value === undefined) return Number.NEGATIVE_INFINITY
  const t = value instanceof Date ? value.getTime() : Date.parse(String(value))
  return Number.isFinite(t) ? t : Number.NEGATIVE_INFINITY
}

const isPricingActive = (row: PricingCandidateRow): boolean => {
  if (row.expiresAt === null || row.expiresAt === undefined) return true
  return timeMs(row.expiresAt) > Date.now()
}

/**
 * 现行的「近期在用模型」列表(60 秒缓存)。
 * 2026-12-04 立:价目表 1.8 万行,公开列表 pageSize 上限 200,老客户端按 pageSize=200
 * 拉一次就做精确匹配;把最近有会话的模型现行价行排到首屏,才能命中裸模型名行
 * (否则 glm-5.3 只能反向命中 @cf/zai-org/glm-5.3,费用虚高约 20 倍)。
 */
const RECENT_MODEL_TTL_MS = 60_000
let recentModelCache: { at: number; ids: string[] } = { at: 0, ids: [] }

async function recentChatModelIds(): Promise<string[]> {
  if (Date.now() - recentModelCache.at < RECENT_MODEL_TTL_MS) return recentModelCache.ids
  try {
    const rows = await db
      .select({ model: chatConversations.model })
      .from(chatConversations)
      .where(
        sql`${chatConversations.model} is not null and ${chatConversations.model} <> '' and ${chatConversations.model} <> 'auto'`,
      )
      .groupBy(chatConversations.model)
      .orderBy(sql`max(${chatConversations.lastMessageAt}) desc nulls last`)
      .limit(80)
    const ids = rows
      .map((r) => (typeof r.model === 'string' ? r.model.trim() : ''))
      .filter((m) => m.length > 0 && m !== 'auto')
    recentModelCache = { at: Date.now(), ids }
    return ids
  } catch {
    // 目录/库异常不能把价目列表整条打挂:退化为纯分页列表
    recentModelCache = { at: Date.now(), ids: [] }
    return []
  }
}

/**
 * 从同名候选中挑唯一现行行:
 *  1. 精确模型名优先(glm-5.3 不跨到 @cf/zai-org/glm-5.3);
 *  2. 未过期优先,其次 effectiveAt 最新;
 *  3. 仅当没有精确行时才退到裸名同款,且优先无厂商前缀的行。
 */
function pickCurrentPricingRow<T extends PricingCandidateRow>(
  rows: T[],
  model: string,
  bare: string,
): T | null {
  const sameName = rows.filter(
    (r) => r.modelId === model || r.modelId.slice(r.modelId.lastIndexOf('/') + 1) === bare,
  )
  if (sameName.length === 0) return null
  const compare = (a: T, b: T): number =>
    Number(isPricingActive(b)) - Number(isPricingActive(a)) ||
    timeMs(b.effectiveAt) - timeMs(a.effectiveAt)
  const exact = sameName.filter((r) => r.modelId === model)
  if (exact.length > 0) return [...exact].sort(compare)[0] ?? null
  const noPrefix = sameName.filter((r) => !r.modelId.includes('/'))
  return [...(noPrefix.length > 0 ? noPrefix : sameName)].sort(compare)[0] ?? null
}

interface PricingRowLike {
  id: string
  modelId: string
  inputTokenPrice: unknown
  outputTokenPrice: unknown
  billingMode: string | null
  perUnitPrice: unknown
  tieredCallPrices: unknown
  videoUnit: string | null
  regionPricing: unknown
  discount: unknown
  currency: string
  effectiveAt: unknown
  expiresAt: unknown
}

/**
 * 行 → 公开响应项。
 * 注意:字段用别名 inputPrice/outputPrice(去掉 "Token" 子串),
 * 否则 response-sanitizer 会因字段名包含 "token" 把值脱敏为 "***"。
 */
function toPricingItem(r: PricingRowLike) {
  const { vendor, label } = detectVendor(r.modelId)
  return {
    id: r.id,
    modelId: r.modelId,
    inputPrice: Number(r.inputTokenPrice),
    outputPrice: Number(r.outputTokenPrice),
    billingMode: r.billingMode,
    perUnitPrice: r.perUnitPrice === null ? null : Number(r.perUnitPrice),
    tieredCallPrices: r.tieredCallPrices,
    videoUnit: r.videoUnit,
    regionPricing: r.regionPricing,
    discount: r.discount,
    currency: r.currency,
    effectiveAt: r.effectiveAt,
    expiresAt: r.expiresAt,
    vendor,
    vendorLabel: label,
  }
}

// =============================================================================
// 厂商识别(基于 modelId 前缀,与 seed 数据命名规范对齐)
// =============================================================================

interface VendorRule {
  vendor: string
  label: string
  prefixes: string[]
}

const VENDOR_RULES: VendorRule[] = [
  // 国际原厂(优先匹配,避免被推理平台前缀抢匹配)
  { vendor: 'openai', label: 'OpenAI', prefixes: ['gpt-', 'o3', 'o4', 'text-embedding-'] },
  { vendor: 'anthropic', label: 'Anthropic', prefixes: ['claude-'] },
  { vendor: 'google', label: 'Google Gemini', prefixes: ['gemini-', 'gemma-', 'vertex/gemini-'] },
  { vendor: 'vertex', label: 'Google Vertex AI', prefixes: ['vertex/'] },
  { vendor: 'deepseek', label: 'DeepSeek', prefixes: ['deepseek-', 'siliconcloud/deepseek-ai/'] },
  {
    vendor: 'qwen',
    label: '通义千问',
    prefixes: [
      'qwen-',
      'qwen2.',
      'qwen3.',
      'bailian/qwen-',
      'featherless/qwen/',
      'modelscope/Qwen/',
      'ppio/qwen/',
      'siliconcloud/Qwen/',
    ],
  },
  { vendor: 'zhipu', label: '智谱', prefixes: ['glm-'] },
  { vendor: 'moonshot', label: '月之暗面', prefixes: ['moonshot-', 'kimi-'] },
  { vendor: 'doubao', label: '字节豆包', prefixes: ['doubao-', 'volcengine/doubao-', 'dreamina-'] },
  { vendor: 'minimax', label: 'MiniMax', prefixes: ['minimax-', 'abab'] },
  { vendor: 'baichuan', label: '百川', prefixes: ['baichuan-'] },
  { vendor: 'yi', label: '零一万物', prefixes: ['yi-'] },
  { vendor: 'stepfun', label: '阶跃星辰', prefixes: ['step-', 'stepfun/'] },
  { vendor: 'baidu', label: '百度文心', prefixes: ['ernie-'] },
  { vendor: 'tencent', label: '腾讯混元', prefixes: ['hunyuan-'] },
  { vendor: 'sensetime', label: '商汤日日新', prefixes: ['sensenova-'] },
  { vendor: 'internlm', label: '上海AI实验室', prefixes: ['internlm'] },
  { vendor: 'kunlun', label: '昆仑万维天工', prefixes: ['skywork-'] },
  { vendor: 'iflytek', label: '科大讯飞星火', prefixes: ['spark-'] },
  // 2026-09-21 补:zai 的 glm- 前缀已被上方 zhipu 规则覆盖,此处仅接 zlm- 专有前缀
  { vendor: 'zai', label: 'Z.ai 智谱国际', prefixes: ['zlm-'] },
  { vendor: 'pangu', label: '华为盘古', prefixes: ['pangu-'] },
  { vendor: 'mureka', label: 'Mureka 天工音乐', prefixes: ['mureka-'] },
  {
    vendor: 'mistral',
    label: 'Mistral',
    prefixes: ['mistral-', 'codestral-', 'pixtral-', 'open-mixtral-'],
  },
  { vendor: 'meta', label: 'Meta Llama', prefixes: ['llama-', 'meta-llama'] },
  { vendor: 'xai', label: 'xAI Grok', prefixes: ['grok-'] },
  { vendor: 'cohere', label: 'Cohere', prefixes: ['command-', 'cohere-embed-'] },
  { vendor: 'microsoft', label: 'Microsoft', prefixes: ['phi-', 'mai-', 'muse-'] },
  { vendor: 'perplexity', label: 'Perplexity', prefixes: ['sonar-'] },
  { vendor: 'nvidia', label: 'Nvidia', prefixes: ['nemotron-'] },
  { vendor: 'ai21', label: 'AI21 Labs', prefixes: ['jamba-'] },
  { vendor: 'alephalpha', label: 'Aleph Alpha', prefixes: ['luminous-'] },
  { vendor: 'snowflake', label: 'Snowflake', prefixes: ['snowflake-'] },
  { vendor: 'voyage', label: 'Voyage AI', prefixes: ['voyage-'] },
  { vendor: 'replit', label: 'Replit', prefixes: ['replit/'] },
  { vendor: 'upstage', label: 'Upstage', prefixes: ['upstage/'] },
  { vendor: 'ai2', label: 'AI2 OLMo', prefixes: ['ai2/'] },
  { vendor: 'baai', label: 'BAAI 智源', prefixes: ['baai/'] },
  { vendor: 'tii', label: 'TII Falcon', prefixes: ['tii/'] },
  { vendor: 'liquid', label: 'Liquid AI', prefixes: ['liquid/'] },
  { vendor: 'nous', label: 'Nous Research', prefixes: ['nous-'] },
  // 云厂商
  { vendor: 'aws', label: 'AWS Nova', prefixes: ['amazon-nova-'] },
  // 2026-09-21 补:Bedrock 点号域格式(anthropic.claude-*/openai.gpt-*/meta.llama-*),
  // 不会被上方 anthropic/openai/meta 的裸前缀抢匹配(前缀均不带 'anthropic.'/'openai.'/'meta.' 点号形态)
  {
    vendor: 'bedrock',
    label: 'AWS Bedrock',
    prefixes: ['bedrock/', 'anthropic.', 'openai.', 'meta.'],
  },
  { vendor: 'azure', label: 'Azure OpenAI', prefixes: ['azure/'] },
  // 推理平台(放最后,前缀匹配优先级低)
  { vendor: 'openrouter', label: 'OpenRouter', prefixes: ['openrouter/'] },
  { vendor: 'huggingface', label: 'HuggingFace', prefixes: ['huggingface/'] },
  { vendor: 'replicate', label: 'Replicate', prefixes: ['replicate/'] },
  { vendor: 'together', label: 'Together AI', prefixes: ['together/'] },
  { vendor: 'fireworks', label: 'Fireworks AI', prefixes: ['fireworks/'] },
  { vendor: 'groq', label: 'Groq', prefixes: ['groq/'] },
  { vendor: 'cerebras', label: 'Cerebras', prefixes: ['cerebras/'] },
  { vendor: 'sambanova', label: 'SambaNova', prefixes: ['sambanova/'] },
  { vendor: 'anyscale', label: 'Anyscale', prefixes: ['anyscale/'] },
  { vendor: 'deepinfra', label: 'DeepInfra', prefixes: ['deepinfra/'] },
  { vendor: 'baseten', label: 'Baseten', prefixes: ['baseten/'] },
  { vendor: 'centml', label: 'CentML', prefixes: ['centml/'] },
  { vendor: 'crusoe', label: 'Crusoe', prefixes: ['crusoe/'] },
  { vendor: 'friendli', label: 'FriendliAI', prefixes: ['friendli/'] },
  { vendor: 'hyperbolic', label: 'Hyperbolic', prefixes: ['hyperbolic/'] },
  { vendor: 'leptonai', label: 'Lepton AI', prefixes: ['leptonai/'] },
  { vendor: 'nebius', label: 'Nebius', prefixes: ['nebius/'] },
  { vendor: 'novita', label: 'Novita AI', prefixes: ['novita/'] },
  { vendor: 'parasail', label: 'Parasail', prefixes: ['parasail/'] },
  { vendor: 'lambda', label: 'Lambda Labs', prefixes: ['lambda/'] },
  { vendor: 'targon', label: 'Targon', prefixes: ['targon/'] },
  { vendor: 'siliconcloud', label: 'SiliconCloud', prefixes: ['siliconcloud/'] },
  { vendor: 'lmstudio', label: 'LM Studio', prefixes: ['lmstudio/'] },
  { vendor: 'ollama', label: 'Ollama', prefixes: ['ollama/'] },
  { vendor: 'openwebui', label: 'OpenWebUI', prefixes: ['openwebui/'] },
  { vendor: 'featherless', label: 'Featherless', prefixes: ['featherless/'] },
  // 2026-09-21 补:Vercel Gateway 转发模型 id 形如 openai/gpt-5.1、anthropic/claude-*、google/gemini-*
  { vendor: 'vercel', label: 'Vercel Gateway', prefixes: ['openai/', 'anthropic/', 'google/'] },
  { vendor: 'nscale', label: 'Nscale', prefixes: ['nscale/'] },
  { vendor: 'vllm', label: 'vLLM', prefixes: ['vllm/'] },
  { vendor: 'xinference', label: 'Xinference', prefixes: ['xinference/'] },
  { vendor: 'fal', label: 'Fal.ai', prefixes: ['fal-ai/'] },
  { vendor: 'inferencenet', label: 'Inference.net', prefixes: ['inferencenet/'] },
  { vendor: 'modelscope', label: '魔搭', prefixes: ['modelscope/', 'qwen/'] },
  // 注:modelscope 的 deepseek-ai/ 前缀会被上方 deepseek 规则('deepseek-')抢匹配,不重复加
  { vendor: 'ppio', label: 'PPIO', prefixes: ['ppio/'] },
  { vendor: 'stability', label: 'Stability AI', prefixes: ['stablelm-'] },
  { vendor: 'inflection', label: 'Inflection AI', prefixes: ['inflection-'] },
  { vendor: 'ibm', label: 'IBM watsonx', prefixes: ['watsonx/'] },
  // 2026-09-21 补:语音/媒体厂商
  { vendor: 'gladia', label: 'Gladia', prefixes: ['gladia/'] },
  { vendor: 'soniox', label: 'Soniox', prefixes: ['soniox/'] },
  { vendor: 'hume', label: 'Hume', prefixes: ['hume/'] },
  { vendor: 'inworld', label: 'Inworld', prefixes: ['inworld/'] },
  { vendor: 'getimg', label: 'GetIMG', prefixes: ['getimg/'] },
  { vendor: 'bria', label: 'Bria', prefixes: ['bria/'] },
  { vendor: 'freepik', label: 'Freepik', prefixes: ['freepik/'] },
  { vendor: 'playai', label: 'Play.ai', prefixes: ['playai/'] },
]

function detectVendor(modelId: string): { vendor: string; label: string } {
  const lower = modelId.toLowerCase()
  for (const rule of VENDOR_RULES) {
    if (rule.prefixes.some((p) => lower.startsWith(p))) {
      return { vendor: rule.vendor, label: rule.label }
    }
  }
  return { vendor: 'other', label: '其他' }
}

// =============================================================================
// 路由
// =============================================================================

const aiPricingRoutes: FastifyPluginAsync = async (server) => {
  // GET /api/ai-pricing — 列表(支持 search/vendor 过滤 + 分页)
  server.get('/ai-pricing', async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { search, vendor, page, pageSize } = parsed.data
    const offset = (page - 1) * pageSize

    const whereClauses: SQL[] = []
    if (search) {
      whereClauses.push(ilike(aiPricing.modelId, `%${search}%`))
    }
    if (vendor && vendor !== 'all') {
      // 厂商过滤:基于前缀匹配(用 LIKE 模拟 startsWith)
      const rule = VENDOR_RULES.find((r) => r.vendor === vendor)
      if (rule) {
        const orClauses = rule.prefixes.map((p) => ilike(aiPricing.modelId, `${p}%`))
        const vendorWhere = orClauses.length === 1 ? orClauses[0] : or(...orClauses)
        if (vendorWhere) whereClauses.push(vendorWhere)
      }
    }

    const where =
      whereClauses.length === 0
        ? undefined
        : whereClauses.length === 1
          ? whereClauses[0]
          : sql.join(whereClauses, sql` AND `)

    // 2026-12-14 李总定案(价目表对外口径):一个模型只出一行、只出"现行未过期价"。
    // 背景:表内 19,375 行里 86 个 model_id 重复(同模型多版本),10 条已过期;
    // 旧实现 DB 层直接 limit/offset + count(*),首屏会翻出历史版本与过期价,
    // 前端虽有去重兜底,但 total(19,375)与实际模型数对不上,分页会跳。
    // 修法:DISTINCT ON (model_id) 取每个模型的"现行行"(未过期优先、生效时间最新),
    // 外层过滤过期后再分页;total 改数去重后模型数。model_id 上有索引,走 index scan。
    const distinctCurrent = sql`
      select distinct on (model_id)
        id, model_id, input_token_price, output_token_price, billing_mode,
        per_unit_price, tiered_call_prices, video_unit, region_pricing,
        discount, currency, effective_at, expires_at
      from ai_pricing
      ${where ? sql`where ${where}` : sql``}
      order by model_id, (expires_at is null) desc, effective_at desc
    `

    const rows = (await db.execute(sql`
      select * from (${distinctCurrent}) t
      where t.expires_at is null or t.expires_at > now()
      order by t.model_id
      limit ${pageSize} offset ${offset}
    `)) as Record<string, unknown>[]

    const countRows = (await db.execute(sql`
      select count(*)::int as c from (${distinctCurrent}) t
      where t.expires_at is null or t.expires_at > now()
    `)) as { c: number }[]
    const total = countRows[0]?.c ?? 0

    // 附加 vendor 字段(前端分组用)
    // 注意:响应字段用别名 inputPrice/outputPrice(去掉 "Token" 子串),
    // 否则 response-sanitizer 会因字段名包含 "token" 把值脱敏为 "***"
    const items = rows.map((r) =>
      toPricingItem({
        id: String(r.id),
        modelId: String(r.model_id),
        inputTokenPrice: r.input_token_price,
        outputTokenPrice: r.output_token_price,
        billingMode: (r.billing_mode as string | null) ?? 'token',
        perUnitPrice: r.per_unit_price,
        tieredCallPrices: r.tiered_call_prices,
        videoUnit: (r.video_unit as string | null) ?? null,
        regionPricing: r.region_pricing,
        discount: r.discount,
        currency: (r.currency as string | null) ?? 'CNY',
        effectiveAt: r.effective_at,
        expiresAt: r.expires_at,
      }),
    )

    // 2026-12-04:公开列表首屏优先挂「近期在用模型」的现行价行。
    // 价目表 1.8 万行而 pageSize 上限 200,老客户端只拉一页就按精确名匹配;
    // 不前置的话 glm-5.3 会反向命中 @cf/zai-org/glm-5.3(费用虚高约 20 倍)。
    // 管理端价目页走 /api/admin/ai-pricing/list,不受这里影响。
    if (!search && (!vendor || vendor === 'all') && page === 1) {
      const recentIds = await recentChatModelIds()
      if (recentIds.length > 0) {
        const bareIds = [...new Set(recentIds.map((id) => id.slice(id.lastIndexOf('/') + 1)))]
        const candidates = await db
          .select({
            id: aiPricing.id,
            modelId: aiPricing.modelId,
            inputTokenPrice: aiPricing.inputTokenPrice,
            outputTokenPrice: aiPricing.outputTokenPrice,
            billingMode: aiPricing.billingMode,
            perUnitPrice: aiPricing.perUnitPrice,
            tieredCallPrices: aiPricing.tieredCallPrices,
            videoUnit: aiPricing.videoUnit,
            regionPricing: aiPricing.regionPricing,
            discount: aiPricing.discount,
            currency: aiPricing.currency,
            effectiveAt: aiPricing.effectiveAt,
            expiresAt: aiPricing.expiresAt,
          })
          .from(aiPricing)
          .where(
            or(
              ...recentIds.map((id) => eq(aiPricing.modelId, id)),
              ...bareIds.map((b) => eq(aiPricing.modelId, b)),
              ...bareIds.map((b) => ilike(aiPricing.modelId, `%/${b}`)),
            ),
          )
          .limit(1000)
        const priority: ReturnType<typeof toPricingItem>[] = []
        for (const id of recentIds) {
          const bare = id.slice(id.lastIndexOf('/') + 1)
          const row = pickCurrentPricingRow(candidates, id, bare)
          if (row) priority.push(toPricingItem(row))
        }
        const seen = new Set(priority.map((it) => it.modelId))
        const merged = [...priority, ...items.filter((it) => !seen.has(it.modelId))]
        const priced = await withMultiplierPricing(merged.slice(0, pageSize))
        return reply.send(paginatedSuccess(priced, total, { page, pageSize }))
      }
    }

    return reply.send(
      paginatedSuccess(await withMultiplierPricing(items), total, { page, pageSize }),
    )
  })

  // GET /api/ai-pricing/stats — 厂商分组统计(用于前端分组 Tab)
  server.get('/ai-pricing/stats', async (_request, reply) => {
    // 2026-12-14:与列表同一口径(一个模型一行、只数现行未过期价),
    // 否则分组 Tab 的数字里混着历史版本与过期行,与列表实际条数对不上。
    const rows = (await db.execute(sql`
      select t.model_id from (
        select distinct on (model_id) model_id, expires_at, effective_at
        from ai_pricing
        order by model_id, (expires_at is null) desc, effective_at desc
      ) t
      where t.expires_at is null or t.expires_at > now()
    `)) as { model_id: string }[]
    const vendorCount = new Map<string, { vendor: string; label: string; count: number }>()
    for (const r of rows) {
      const { vendor, label } = detectVendor(r.model_id)
      const existing = vendorCount.get(vendor)
      if (existing) {
        existing.count++
      } else {
        vendorCount.set(vendor, { vendor, label, count: 1 })
      }
    }
    const vendors = [...vendorCount.values()].sort((a, b) => b.count - a.count)
    return reply.send(success({ total: rows.length, vendors }))
  })

  // GET /api/ai-pricing/resolve — 按模型名解析唯一现行价目
  // 2026-12-04 立:价目表已涨到 1.8 万行(LiteLLM 同步),前端 pageSize 上限 200
  // 根本拿不到 `glm-5.3` 这类裸模型名行,只能反向命中 `@cf/zai-org/glm-5.3`(20 倍虚高)。
  // 这里由服务端按「精确名 > 裸名同款、未过期 > 已过期、effectiveAt 最新」挑选唯一行。
  server.get('/ai-pricing/resolve', async (request, reply) => {
    const parsed = resolveQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const model = parsed.data.model.trim()
    if (!model) return reply.status(400).send(error(400, '模型名不能为空'))
    const bare = model.slice(model.lastIndexOf('/') + 1)
    const rows = await db
      .select({
        id: aiPricing.id,
        modelId: aiPricing.modelId,
        inputTokenPrice: aiPricing.inputTokenPrice,
        outputTokenPrice: aiPricing.outputTokenPrice,
        billingMode: aiPricing.billingMode,
        perUnitPrice: aiPricing.perUnitPrice,
        currency: aiPricing.currency,
        effectiveAt: aiPricing.effectiveAt,
        expiresAt: aiPricing.expiresAt,
      })
      .from(aiPricing)
      .where(or(eq(aiPricing.modelId, model), ilike(aiPricing.modelId, `%/${bare}`)))
      .limit(500)
    const row = pickCurrentPricingRow(rows, model, bare)
    if (!row) {
      // 2026-12-10:未收录不再回 404。
      // 按模型名探价目是常态,本地模型(qwen3.5:4b 这类 ollama 命名)与新上线模型本来就
      // 没有价目行;回 404 会让浏览器控制台留一条红、也会把「没价目」读成「接口挂了」。
      // 语义上「未收录」不是「资源不存在」,如实回 200 + data:null,调用方按 null 处理。
      return reply.send(success(null))
    }
    const { vendor, label } = detectVendor(row.modelId)
    const [priced] = await withMultiplierPricing([
      {
        id: row.id,
        modelId: row.modelId,
        inputPrice: Number(row.inputTokenPrice),
        outputPrice: Number(row.outputTokenPrice),
        billingMode: row.billingMode,
        perUnitPrice: row.perUnitPrice === null ? null : Number(row.perUnitPrice),
        currency: row.currency,
        effectiveAt: row.effectiveAt,
        expiresAt: row.expiresAt,
        vendor,
        vendorLabel: label,
      },
    ])
    return reply.send(success(priced))
  })

  // GET /api/ai-pricing/:modelId — 单个模型定价详情
  server.get('/ai-pricing/:modelId', async (request, reply) => {
    const parsed = modelIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db
      .select()
      .from(aiPricing)
      .where(eq(aiPricing.modelId, parsed.data.modelId))
      .limit(500)
    const row = pickCurrentPricingRow(rows, parsed.data.modelId, parsed.data.modelId)
    if (!row) return reply.status(404).send(error(404, '模型定价不存在'))
    const { vendor, label } = detectVendor(row.modelId)
    const [priced] = await withMultiplierPricing([
      {
        id: row.id,
        modelId: row.modelId,
        inputPrice: Number(row.inputTokenPrice),
        outputPrice: Number(row.outputTokenPrice),
        billingMode: row.billingMode,
        perUnitPrice: row.perUnitPrice === null ? null : Number(row.perUnitPrice),
        tieredCallPrices: row.tieredCallPrices,
        videoUnit: row.videoUnit,
        regionPricing: row.regionPricing,
        discount: row.discount,
        currency: row.currency,
        effectiveAt: row.effectiveAt,
        expiresAt: row.expiresAt,
        vendor,
        vendorLabel: label,
      },
    ])
    return reply.send(success(priced))
  })
}

export default aiPricingRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
