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
const QWEN_PRICING = 'https://help.aliyun.com/zh/model-studio/model-pricing'
const GEMINI_PRICING = 'https://ai.google.dev/gemini-api/docs/pricing'
const DEEPSEEK_PRICING = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/'
const MINIMAX_PRICING = 'https://platform.minimaxi.com/docs/guides/pricing-paygo'
const MINIMAX_M31_FLASH_PRICING = 'https://news.iresearch.cn/content/202610/570066.shtml'
const DOUBAO_PRICING = 'https://ark.volcengine.com/docs/82379/1099320'
const MIMO_PRICING = 'https://mimo.mi.com/docs/zh-CN/pricing'
const STEPFUN_PRICING = 'https://platform.stepfun.com/docs/zh/guides/pricing/details'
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
  usdEntry(['claude-opus-5-5', 'claude-opus-5.5', 'claude-opus-latest'], 4, 20, CLAUDE_PRICING),
  usdEntry(['claude-opus-5-6', 'claude-opus-5.6'], 4, 20, CLAUDE_PRICING),
  usdEntry(['claude-sonnet-5'], 2, 10, CLAUDE_PRICING),
  usdEntry(['claude-sonnet-5-5', 'claude-sonnet-5.5', 'claude-sonnet-latest'], 2, 10, CLAUDE_PRICING),
  usdEntry(['claude-sonnet-5-6', 'claude-sonnet-5.6'], 2, 10, CLAUDE_PRICING),
  usdEntry(['claude-fable-5-2', 'claude-fable-5.2', 'claude-fable-latest'], 8, 40, CLAUDE_PRICING),
  usdEntry(['claude-fable-5-1', 'claude-fable-5.1', 'claude-fable-5'], 10, 50, CLAUDE_PRICING),
  usdEntry(
    ['claude-haiku-5-5', 'claude-haiku-5.5', 'claude-haiku-latest'],
    0.1,
    0.5,
    CLAUDE_PRICING,
    '≤100K 提示词标准价;>100K 为 $0.50/$2.50',
  ),
  usdEntry(['claude-haiku-4-5', 'claude-haiku-4.5'], 1, 5, CLAUDE_PRICING),
  // OpenAI:标准短上下文档,长上下文/快速/批处理档单列
  usdEntry(['gpt-6.3-astra', 'gpt-astra-latest'], 8, 40, OPENAI_PRICING, '短上下文标准价;长上下文 $16/$60'),
  usdEntry(['gpt-6.2-astra'], 8, 40, OPENAI_PRICING, '短上下文标准价;长上下文 $16/$60'),
  usdEntry(['gpt-6.2-sol', 'gpt-sol-latest'], 2, 10, OPENAI_PRICING, '短上下文标准价;长上下文 $4/$15'),
  usdEntry(['gpt-6.1-sol'], 2, 10, OPENAI_PRICING),
  usdEntry(['gpt-6.1-terra', 'gpt-terra-latest'], 1, 5, OPENAI_PRICING, '短上下文标准价;长上下文 $2/$7.50'),
  usdEntry(['gpt-6-luna', 'gpt-luna-latest'], 0.1, 0.5, OPENAI_PRICING, '短上下文标准价;长上下文 $0.20/$0.75'),
  // Google Gemini:标准付费档
  usdEntry(['gemini-4-carbon'], 4, 20, GEMINI_PRICING, '2026-12-01 起标准价'),
  usdEntry(['gemini-4-argon'], 4, 20, GEMINI_PRICING, '2026-12-01 起标准价;已弃用并路由至 Carbon'),
  usdEntry(['gemini-4-neon'], 3, 15, GEMINI_PRICING),
  usdEntry(['gemini-4-hydrogen'], 1.5, 7.5, GEMINI_PRICING),
  usdEntry(
    ['gemini-3.8-flash', 'gemini-flash-latest'],
    1.5,
    7.5,
    GEMINI_PRICING,
    '标准价;2026-12-31 前限时 $0.75/$3.75',
  ),
  // xAI
  usdEntry(['grok-4.7', 'grok-latest'], 2, 6, XAI_PRICING, '<200k 上下文价,长上下文翻倍'),
  usdEntry(['grok-4.6'], 2, 6, XAI_PRICING, '<200k 上下文价,长上下文翻倍'),
  // 国内厂商:人民币官方牌价
  cnyEntry(['kimi-k3'], 20, 100, KIMI_PRICING),
  cnyEntry(['kimi-k3.1-pro', 'kimi-k3-1-pro'], 13, 68, KIMI_PRICING),
  cnyEntry(['kimi-k3.1-pro-highspeed', 'kimi-k3-1-pro-highspeed'], 26, 136, KIMI_PRICING),
  cnyEntry(['kimi-k2.7-code'], 6.5, 27, KIMI_PRICING),
  cnyEntry(['kimi-k2.7-code-highspeed'], 13, 54, KIMI_PRICING),
  cnyEntry(['glm-5.4'], 8, 28, GLM_PRICING),
  cnyEntry(['glm-5.3', 'glm-5p3'], 8, 28, GLM_PRICING),
  cnyEntry(['glm-5.3-flash', 'glm-5p3-flash'], 0.8, 2.8, GLM_PRICING),
  cnyEntry(['glm-5.3-flashx', 'glm-5.3-flashx-legal'], 2, 7, GLM_PRICING),
  cnyEntry(['glm-5.2'], 8, 28, GLM_PRICING),
  cnyEntry(['glm-5.1'], 6, 24, GLM_PRICING, '<32K 输入价;≥32K 为 8/28'),
  cnyEntry(['glm-5', 'glm-5.0'], 4, 18, GLM_PRICING, '<32K 输入价;≥32K 为 6/22'),
  cnyEntry(['qwen4-max'], 10, 30, QWEN_PRICING),
  cnyEntry(['qwen3.8-max', 'qwen3.8-max-0902', 'qwen3.8-2.4t-a95b'], 12, 36, QWEN_PRICING),
  cnyEntry(['qwen3.8-flash'], 0.8, 2.7, QWEN_PRICING),
  cnyEntry(['qwen3.8-27b'], 3, 12, QWEN_PRICING),
  cnyEntry(
    ['deepseek-v4-pro', 'deepseek-v4-pro-0813', 'deepseek-v4-pro-official'],
    9,
    27,
    DEEPSEEK_PRICING,
    '按高峰时段官方牌价;空闲时段 4.5/13.5 元每百万',
  ),
  cnyEntry(
    [
      'deepseek-v4.1-flash',
      'deepseek-v4-1-flash',
      'deepseek-v41-flash',
      'deepseek-v41-flash-1017',
      'deepseek-flash',
      'deepseek-flash-latest',
      'deepseek-v4-flash',
      'deepseek-v4-flash-latest',
      'deepseek-v4-flash-vision-exp',
      'deepseek-v4.1-flash-1017',
      'deepseek-v4.1-flash-1214',
    ],
    2,
    8,
    DEEPSEEK_PRICING,
    '按高峰时段官方牌价;空闲时段 1/4 元每百万;V4.1 Flash 1017/1214 同价',
  ),
  cnyEntry(
    ['minimax-m3'],
    4.2,
    16.8,
    MINIMAX_PRICING,
    '≤512K 标准价;永久五折 2.1/8.4;>512K 为 8.4/33.6',
  ),
  usdEntry(
    ['minimax-m3.1-flash'],
    0.15,
    0.6,
    MINIMAX_M31_FLASH_PRICING,
    '官方发布统一价 $0.15/$0.60',
  ),
  cnyEntry(['minimax-m2.7'], 2.1, 8.4, MINIMAX_PRICING),
  cnyEntry(['minimax-m2.7-highspeed'], 4.2, 16.8, MINIMAX_PRICING),
  cnyEntry(['doubao-seed-evolving'], 6, 30, DOUBAO_PRICING),
  cnyEntry(['doubao-seed-2.1-pro'], 6, 30, DOUBAO_PRICING),
  cnyEntry(['doubao-seed-2.1-turbo', 'seed-2-1-turbo'], 3, 15, DOUBAO_PRICING, '[0,256K] 输入价'),
  cnyEntry(['doubao-seed-2.0-lite', 'seed-2.0-lite'], 0.6, 3.6, DOUBAO_PRICING, '[0,32K] 输入价'),
  cnyEntry(['doubao-seed-2.0-mini', 'seed-2.0-mini'], 0.2, 2, DOUBAO_PRICING, '[0,32K] 输入价'),
  cnyEntry(['mimo-v2.6-pro'], 3, 6, MIMO_PRICING),
  cnyEntry(['mimo-v2.6-flash'], 1, 2, MIMO_PRICING),
  cnyEntry(['mimo-v2.6-pro-ultraspeed'], 30, 60, MIMO_PRICING),
  cnyEntry(['mimo-v2.5'], 1, 2, MIMO_PRICING),
  cnyEntry(['step-5'], 7, 20, STEPFUN_PRICING),
  cnyEntry(['step-5-preview'], 7, 20, STEPFUN_PRICING),
  cnyEntry(['step-3.7-flash'], 1.35, 8.1, STEPFUN_PRICING),
  cnyEntry(
    ['hy4.1-flash', 'hy4.1-flash-paid', 'hy4-flash', 'hy4flash'],
    0.5,
    2,
    HY_PRICING,
    'Hy4.1 flash 与 Hy4 flash 官方同价;腾讯云 API 参数均为 hy4-flash',
  ),
  cnyEntry(['hy4', 'hy4-preview'], 6, 18, HY_PRICING, 'Hy4 preview 海外价 $0.834/$2.501 折合人民币约 6/18'),
  cnyEntry(['hy3'], 1, 4, HY_PRICING),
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

const BATCH_DISCOUNT_RULES: ReadonlyArray<{ prefix: string; discount: number }> = [
  // Anthropic Message Batches / OpenAI Batch / Gemini Batch:官方 5 折
  { prefix: 'claude-', discount: 0.5 },
  { prefix: 'gpt-', discount: 0.5 },
  { prefix: 'gemini-', discount: 0.5 },
  // xAI Grok Batch:官方 8 折
  { prefix: 'grok-', discount: 0.8 },
  // MiMo 批量推理:官方价目表列明 5 折
  { prefix: 'mimo-v2.6-pro', discount: 0.5 },
  { prefix: 'mimo-v2.6-flash', discount: 0.5 },
]

function batchDiscountFor(baseKey: string): number | null {
  for (const rule of BATCH_DISCOUNT_RULES) {
    if (baseKey.startsWith(rule.prefix)) return rule.discount
  }
  return null
}

/**
 * 查询模型对应的厂商官方牌价;未收录返回 null。
 * `:batch` 批处理价按已核对的厂商官方批量折扣换算,未核实的厂商仍返回 null。
 */
export function lookupOfficialListPrice(modelId: string): OfficialListPriceQuote | null {
  if (!modelId) return null
  const key = officialListLookupKey(modelId)
  const isBatch = key.endsWith(':batch')
  const baseKey = isBatch ? key.slice(0, -':batch'.length) : key
  const entry = LIST_INDEX.get(baseKey)
  if (!entry) return null
  const batchDiscount = isBatch ? batchDiscountFor(baseKey) : 1
  if (batchDiscount === null) return null
  const inputYuanPerMillion = dup(entry.inputYuanPerMillion * batchDiscount)
  const outputYuanPerMillion = dup(entry.outputYuanPerMillion * batchDiscount)
  return {
    modelId,
    inputPer1k: dup(inputYuanPerMillion / 10),
    outputPer1k: dup(outputYuanPerMillion / 10),
    inputYuanPerMillion,
    outputYuanPerMillion,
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
