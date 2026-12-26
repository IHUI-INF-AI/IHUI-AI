// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 厂商官方牌价目录(2026-12-26 立)。
 *
 * 机主口径:倍率 = 我方售价 ÷ 厂商官方牌价,官方牌价永远是 1x 基准;
 * 采购成本是另一条线,只用于算成本和毛利,不能拿来当倍率分母。
 *
 * 单位统一为「元 / 百万 token」,与用户看到的官方定价页一致;
 * 换算到库内「分/千 token」时 ÷10(20 元/百万 = 2 分/千)。
 * 美元官方价按项目统一汇率 7.2 折人民币,与成本/账务口径保持一致。
 *
 * 只收录已核对过官方定价页的模型;未收录的模型宁可返回 null 显示「—」,
 * 也不能拿我方售价冒充官方价。
 */

export const OFFICIAL_LIST_USD_TO_CNY = 7.2

export type OfficialListCurrency = 'CNY' | 'USD'

export interface OfficialListPriceEntry {
  /** 归一后的模型名(小写、无渠道前缀) */
  modelIds: readonly string[]
  /** 官方输入价(元 / 百万 token) */
  inputYuanPerMillion: number
  /** 官方输出价(元 / 百万 token) */
  outputYuanPerMillion: number
  /** 官方原币种与原始标价,便于人工复核 */
  currency: OfficialListCurrency
  officialInput: number
  officialOutput: number
  source: string
  verifiedAt: string
  note?: string
}

export interface OfficialListPriceQuote {
  modelId: string
  inputPer1k: number
  outputPer1k: number
  inputYuanPerMillion: number
  outputYuanPerMillion: number
  source: string
  verifiedAt: string
}

export interface OfficialRateQuote {
  modelId: string
  /** 输入售价 ÷ 官方输入价 */
  inputMultiplier: number
  /** 输出售价 ÷ 官方输出价 */
  outputMultiplier: number
  officialInputPer1k: number
  officialOutputPer1k: number
}

const VERIFIED_AT = '2026-12-26'
const USD_CNY = OFFICIAL_LIST_USD_TO_CNY

const dup = (v: number): number => Math.round(v * 1e6) / 1e6
const usdToYuan = (usd: number): number => dup(usd * USD_CNY)

const CLAUDE_PRICING = 'https://platform.claude.com/docs/en/about-claude/pricing'
const OPENAI_PRICING = 'https://openai.com/api/pricing/'
const XAI_PRICING = 'https://docs.x.ai/docs/models'
const KIMI_PRICING = 'https://platform.kimi.com/docs/pricing/chat'
const GLM_PRICING = 'https://docs.bigmodel.cn/cn/guide/start/pricing'
const QWEN_PRICING = 'https://help.aliyun.com/en/model-studio/model-pricing'
const DEEPSEEK_PRICING = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/'
const HY_PRICING = 'https://cloud.tencent.com/document/product/1823/130055'

const usdEntry = (
  modelIds: readonly string[],
  officialInput: number,
  officialOutput: number,
  source: string,
  note?: string,
): OfficialListPriceEntry => ({
  modelIds,
  inputYuanPerMillion: usdToYuan(officialInput),
  outputYuanPerMillion: usdToYuan(officialOutput),
  currency: 'USD',
  officialInput,
  officialOutput,
  source,
  verifiedAt: VERIFIED_AT,
  ...(note ? { note } : {}),
})

const cnyEntry = (
  modelIds: readonly string[],
  officialInput: number,
  officialOutput: number,
  source: string,
  note?: string,
): OfficialListPriceEntry => ({
  modelIds,
  inputYuanPerMillion: officialInput,
  outputYuanPerMillion: officialOutput,
  currency: 'CNY',
  officialInput,
  officialOutput,
  source,
  verifiedAt: VERIFIED_AT,
  ...(note ? { note } : {}),
})

const OFFICIAL_LIST_PRICES: readonly OfficialListPriceEntry[] = [
  // Anthropic:标准模式价,不带 fast mode 加价
  usdEntry(['claude-opus-5'], 5, 25, CLAUDE_PRICING, 'Opus 5 标准价;Fast mode($10/$50)单列'),
  usdEntry(['claude-opus-5-fast'], 10, 50, CLAUDE_PRICING, 'Opus 5 Fast mode'),
  usdEntry(['claude-sonnet-5'], 2, 10, CLAUDE_PRICING),
  usdEntry(['claude-fable-5-2', 'claude-fable-5.2', 'claude-fable-5'], 8, 40, CLAUDE_PRICING),
  // OpenAI
  usdEntry(['gpt-6.2-astra'], 8, 40, OPENAI_PRICING),
  usdEntry(['gpt-6.1-sol'], 2, 10, OPENAI_PRICING),
  // xAI
  usdEntry(['grok-4.7'], 2, 6, XAI_PRICING, '<200k 上下文价,长上下文翻倍'),
  // 国内厂商:人民币官方牌价
  cnyEntry(['kimi-k3'], 20, 100, KIMI_PRICING),
  cnyEntry(['kimi-k3.1-pro', 'kimi-k3-1-pro'], 13, 68, KIMI_PRICING),
  cnyEntry(['glm-5.4'], 8, 28, GLM_PRICING),
  cnyEntry(['qwen3.8-flash'], 0.8, 2.7, QWEN_PRICING),
  cnyEntry(['qwen3.8-max'], 12, 36, QWEN_PRICING),
  cnyEntry(
    ['deepseek-v4.1-flash'],
    2,
    8,
    DEEPSEEK_PRICING,
    '按高峰时段官方牌价;空闲时段 1/4 元每百万',
  ),
  cnyEntry(['hy4.1-flash', 'hy4.1-flash-paid'], 0.5, 2, HY_PRICING),
]

/** 归一模型名:去渠道前缀、去常见计费后缀,只用于牌价目录匹配。 */
export function officialListLookupKey(modelId: string): string {
  const trimmed = modelId.trim().toLowerCase()
  if (!trimmed) return ''
  const slash = trimmed.lastIndexOf('/')
  let key = slash >= 0 ? trimmed.slice(slash + 1) : trimmed
  key = key.replace(/:(free|beta|extended|thinking)$/i, '')
  return key
}

const LIST_INDEX = new Map<string, OfficialListPriceEntry>()
for (const entry of OFFICIAL_LIST_PRICES) {
  for (const id of entry.modelIds) {
    LIST_INDEX.set(officialListLookupKey(id), entry)
  }
}

/** 查询模型对应的厂商官方牌价;未收录返回 null。 */
export function lookupOfficialListPrice(modelId: string): OfficialListPriceQuote | null {
  if (!modelId) return null
  const key = officialListLookupKey(modelId)
  const entry = LIST_INDEX.get(key)
  if (!entry) return null
  return {
    modelId,
    inputPer1k: dup(entry.inputYuanPerMillion / 10),
    outputPer1k: dup(entry.outputYuanPerMillion / 10),
    inputYuanPerMillion: entry.inputYuanPerMillion,
    outputYuanPerMillion: entry.outputYuanPerMillion,
    source: entry.source,
    verifiedAt: entry.verifiedAt,
  }
}

/**
 * 用我方分项售价(分/千 token)除以官方牌价(分/千 token),得到官方价基准倍率。
 * 例:Kimi K3 官方 20 元/百万(2 分/千),我方售价 0.6 分/千 ⇒ 0.30x。
 */
export function computeOfficialRate(
  modelId: string,
  sale: { inputPer1k: number; outputPer1k: number },
): OfficialRateQuote | null {
  const quote = lookupOfficialListPrice(modelId)
  if (!quote) return null
  const input = Number(sale.inputPer1k)
  const output = Number(sale.outputPer1k)
  if (!Number.isFinite(input) || !Number.isFinite(output)) return null
  if (!(quote.inputPer1k > 0) || !(quote.outputPer1k > 0)) return null
  return {
    modelId,
    inputMultiplier: dup(input / quote.inputPer1k),
    outputMultiplier: dup(output / quote.outputPer1k),
    officialInputPer1k: quote.inputPer1k,
    officialOutputPer1k: quote.outputPer1k,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
