// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 模型定价查询端点封装(W4 成本真网计价,2026-09-12 立)。
 *
 * 后端:apps/api/src/routes/ai-pricing.ts(数据源 ai_pricing 表,单位「分/千 token」整数,CNY)。
 * web 经同源代理 `/api/ai-pricing` 落 8802 网关(无显式白名单,走 `/api/:path*` 兜底)。
 * 徽章按当前模型查表计费;未收录、币种非 CNY 或接口不可用时返回 null,由调用方降级为「不显示 ¥」。
 * 注意:响应字段用后端别名 inputPrice/outputPrice,规避 response-sanitizer 对含 "token" 字段名的脱敏。
 */
import { fetchApi } from '../client.js'

/** 单条模型定价(单位:分/千 token) */
export interface AiPricingItem {
  modelId: string
  /** 输入单价(分/千 token) */
  inputPrice: number
  /** 输出单价(分/千 token) */
  outputPrice: number
  /** 币种(seed 统一为 CNY) */
  currency: string
  /** 生效时间(ISO;服务端现行行挑选用) */
  effectiveAt?: string | null
  /** 失效时间(ISO;null 表示长期有效) */
  expiresAt?: string | null
}

/** 归一化后的模型单价(元/千 token,仅 CNY) */
export interface ModelPriceCny {
  /** 命中的价目表模型 ID(便于排查归一化结果) */
  modelId: string
  /** 输入单价(元/千 token) */
  inputPricePer1kCny: number
  /** 输出单价(元/千 token) */
  outputPricePer1kCny: number
}

/** 拉取模型定价列表(GET /api/ai-pricing;pageSize 上限 200,足以覆盖全量 seed) */
export async function getAiPricingList(pageSize = 200): Promise<AiPricingItem[]> {
  const res = await fetchApi<{ items?: AiPricingItem[]; list?: AiPricingItem[] }>(
    `/api/ai-pricing?pageSize=${pageSize}`,
  )
  if (!res.success) return []
  // 2026-12-04 立:后端实际返回 `data.list`,历史契约写的是 `data.items`。
  // 两形状都接,避免价目表整体查空后退化成固定均价(实时费用会虚高数倍)。
  const rows = res.data?.items ?? res.data?.list ?? []
  return rows.filter((it) => typeof it?.modelId === 'string')
}

/**
 * 按模型 ID 匹配价目:
 *  1. 精确匹配(如 stepfun/step-3.7-flash、azure/gpt-4o);
 *  2. 查询名带 `vendor/` 时,剥离前缀按裸模型名匹配(如 openai/gpt-4o → gpt-4o);
 *  3. 查询名不带 `vendor/` 时,反向匹配目录里带厂商路径的同名模型
 *     (如 glm-5.3-flash → @cf/zai-org/glm-5.3-flash),这是号池模型的实际形态。
 * 均未命中返回 null(调用方降级为不显示 ¥)。
 */
const bareModelName = (id: string): string => id.slice(id.lastIndexOf('/') + 1)

export function matchAiPricing(model: string, items: AiPricingItem[]): AiPricingItem | null {
  if (!model) return null
  const exact = items.find((it) => it.modelId === model)
  if (exact) return exact
  const queryBare = bareModelName(model)
  if (!queryBare) return null
  const bareMatches = items.filter((it) => bareModelName(it.modelId) === queryBare)
  // 裸名查询时优先无厂商前缀的行:`glm-5.3` 不能被 `@cf/zai-org/glm-5.3`(另一厂商独立行)顶掉。
  const noPrefix = bareMatches.filter((it) => !it.modelId.includes('/'))
  return noPrefix[0] ?? bareMatches[0] ?? null
}

/**
 * 服务端解析唯一现行价目(2026-12-04 立)。
 * 价目表已涨到 1.8 万行,而列表接口 pageSize 上限 200,客户端翻不到裸模型名行;
 * 由 `/api/ai-pricing/resolve` 按「精确名 > 裸名、未过期 > 已过期、effectiveAt 最新」返回唯一行。
 */
async function resolveAiPricing(model: string): Promise<AiPricingItem | null> {
  const res = await fetchApi<AiPricingItem>(
    `/api/ai-pricing/resolve?model=${encodeURIComponent(model)}`,
  )
  if (!res.success || !res.data || typeof res.data.modelId !== 'string') return null
  return res.data
}

/** 查当前模型单价(元/千 token);未收录 / 非 CNY / 接口不可用 → null */
export async function getModelPriceCny(model: string): Promise<ModelPriceCny | null> {
  if (!model || model === 'auto') return null
  let hit = await resolveAiPricing(model).catch(() => null)
  if (!hit) {
    // 老网关无 resolve 路由时的兜底:列表匹配(只做同名匹配,不跨厂商)
    const items = await getAiPricingList()
    hit = matchAiPricing(model, items)
  }
  if (!hit || hit.currency !== 'CNY') return null
  return {
    modelId: hit.modelId,
    inputPricePer1kCny: hit.inputPrice / 100,
    outputPricePer1kCny: hit.outputPrice / 100,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
