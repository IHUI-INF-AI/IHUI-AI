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

const VERIFIED_AT = '2026-12-27'
const USD_CNY = OFFICIAL_LIST_USD_TO_CNY

const dup = (v: number): number => Math.round(v * 1e6) / 1e6
const usdToYuan = (usd: number): number => dup(usd * USD_CNY)

const CLAUDE_PRICING = 'https://platform.claude.com/docs/en/about-claude/pricing'
const OPENAI_PRICING = 'https://openai.com/api/pricing/'
const XAI_PRICING = 'https://docs.x.ai/docs/models'
const KIMI_PRICING = 'https://platform.kimi.com/docs/pricing/chat'
const GLM_PRICING = 'https://docs.bigmodel.cn/cn/guide/start/pricing'
const QWEN_PRICING = 'https://help.aliyun.com/zh/model-studio/model-pricing'
const QWEN_CONFIDENTIAL_PRICING =
  'https://help.aliyun.com/zh/model-studio/confidential-inference-billing'
const QWEN_PRIME_PRICING = 'https://help.aliyun.com/zh/model-studio/prime-mode'
const GEMINI_PRICING = 'https://ai.google.dev/gemini-api/docs/pricing'
const DEEPSEEK_PRICING = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/'
const MINIMAX_PRICING = 'https://platform.minimaxi.com/docs/guides/pricing-paygo'
const MINIMAX_M31_FLASH_PRICING = 'https://news.iresearch.cn/content/202610/570066.shtml'
const DOUBAO_PRICING = 'https://ark.volcengine.com/docs/82379/1099320'
const MIMO_PRICING = 'https://mimo.mi.com/docs/zh-CN/pricing'
const STEPFUN_PRICING = 'https://platform.stepfun.com/docs/zh/guides/pricing/details'
const HY_PRICING = 'https://cloud.tencent.com/document/product/1823/130055'
const PERPLEXITY_PRICING = 'https://docs.perplexity.ai/getting-started/pricing'
const META_MUSE_PRICING = 'https://dev.meta.ai/docs/pricing-rate-limits'
const BEDROCK_PRICING = 'https://aws.amazon.com/bedrock/pricing/'
const COHERE_PRICING = 'https://cohere.com/pricing'
const UPSTAGE_PRICING = 'https://upstage.ai/pricing'
const LIQUID_PRICING = 'https://www.liquid.ai/pricing?view=api'
const THINKING_MACHINES_PRICING = 'https://www.thinkingmachines.ai/tinker/pricing/'
const MORPH_PRICING = 'https://www.morphllm.com/pricing'
const REKA_PRICING = 'https://developer.reka.ai/reka-pass'
const AGNES_PRICING = 'https://wiki.agnes-ai.com/en/docs/pricing'
const BAIDU_QIANFAN_PRICING = 'https://cloud.baidu.com/doc/qianfan/s/wmh4sv6ya'
const MISTRAL_PRICING = 'https://docs.mistral.ai/inference/pricing'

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
  usdEntry(
    ['claude-sonnet-5-5', 'claude-sonnet-5.5', 'claude-sonnet-latest'],
    2,
    10,
    CLAUDE_PRICING,
  ),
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
  usdEntry(
    ['gpt-6.3-astra', 'gpt-astra-latest'],
    8,
    40,
    OPENAI_PRICING,
    '短上下文标准价;长上下文 $16/$60',
  ),
  usdEntry(
    ['gpt-6.2-astra', 'gpt-6.2-astra-pro'],
    8,
    40,
    OPENAI_PRICING,
    '短上下文标准价;长上下文 $16/$60;Pro 档同价',
  ),
  usdEntry(
    ['gpt-6.2-sol', 'gpt-sol-latest', 'gpt-6.2-sol-pro'],
    2,
    10,
    OPENAI_PRICING,
    '短上下文标准价;长上下文 $4/$15;Pro 档同价',
  ),
  usdEntry(['gpt-6.1-sol', 'gpt-6.1-sol-pro'], 2, 10, OPENAI_PRICING, 'Pro 档同价'),
  usdEntry(
    ['gpt-6.1-terra', 'gpt-terra-latest', 'gpt-6.1-terra-pro'],
    1,
    5,
    OPENAI_PRICING,
    '短上下文标准价;长上下文 $2/$7.50;Pro 档同价',
  ),
  usdEntry(
    ['gpt-6-luna', 'gpt-luna-latest'],
    0.1,
    0.5,
    OPENAI_PRICING,
    '短上下文标准价;长上下文 $0.20/$0.75',
  ),
  usdEntry(
    ['gpt-6-astra'],
    10,
    50,
    OPENAI_PRICING,
    '历史官方牌价;短上下文 $10/$50,长上下文 $20/$75',
  ),
  usdEntry(['gpt-5.6-sol'], 4, 20, OPENAI_PRICING, '短上下文标准价;Fast 为 $8/$40,长上下文 $8/$30'),
  usdEntry(['gpt-5.6-terra'], 2, 12, OPENAI_PRICING, '短上下文标准价;长上下文 $4/$18'),
  usdEntry(['gpt-5.6-luna'], 0.2, 1.2, OPENAI_PRICING, '短上下文标准价;长上下文 $0.40/$4.00'),
  usdEntry(
    ['gpt-chat-latest', 'chat-latest', 'gpt-5-chat-latest'],
    5,
    30,
    OPENAI_PRICING,
    'ChatGPT chat-latest 标准价',
  ),
  usdEntry(['gpt-4o'], 2.5, 10, OPENAI_PRICING, '历史型号官方标准价'),
  usdEntry(['gpt-4o-mini'], 0.15, 0.6, OPENAI_PRICING, '历史型号官方标准价'),
  usdEntry(['gpt-5-nano'], 0.05, 0.4, OPENAI_PRICING, '历史型号官方标准价'),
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
  usdEntry(['gemini-3.6-flash'], 1.5, 7.5, GEMINI_PRICING, '标准价;2026-12-31 前限时 $0.75/$3.75'),
  usdEntry(['gemini-3.5-flash-lite'], 0.3, 2.5, GEMINI_PRICING),
  usdEntry(
    ['gemini-3.1-flash-lite'],
    0.25,
    1.5,
    GEMINI_PRICING,
    '文本/图片/视频输入价;音频输入 $0.50',
  ),
  usdEntry(['gemini-3-flash-preview'], 0.5, 3, GEMINI_PRICING),
  usdEntry(
    ['gemini-robotics-er-2-preview', 'gemini-robotics-er-2-streaming-preview'],
    2,
    10,
    GEMINI_PRICING,
    '标准价;2026-12-31 前限时 $1/$5',
  ),
  usdEntry(
    ['gemini-pro-latest'],
    4,
    20,
    GEMINI_PRICING,
    'latest 动态别名,按当前 Gemini 4 Pro 系列(Argon/Carbon)$4/$20;官方换代后需复核',
  ),
  usdEntry(
    ['gemini-flash-lite-latest'],
    0.3,
    2.5,
    GEMINI_PRICING,
    'latest 动态别名,按当前 Gemini 3.5 Flash-Lite $0.30/$2.50;官方换代后需复核',
  ),
  // xAI
  usdEntry(['grok-4.7', 'grok-latest'], 2, 6, XAI_PRICING, '<200k 上下文价,长上下文翻倍'),
  usdEntry(['grok-4.6'], 2, 6, XAI_PRICING, '<200k 上下文价,长上下文翻倍'),
  // 国内厂商:人民币官方牌价
  cnyEntry(['kimi-k3'], 20, 100, KIMI_PRICING, 'Batch API 官方 6 折'),
  cnyEntry(
    ['kimi-k3.2-flash', 'kimi-k3-2-flash'],
    2,
    8,
    KIMI_PRICING,
    '尚未上线 API 开放平台,采购需联系销售;不支持 Batch',
  ),
  cnyEntry(
    ['kimi-k3.1-pro', 'kimi-k3-1-pro', 'kimi-k3-1'],
    13,
    68,
    KIMI_PRICING,
    'Batch API 官方 6 折;WorkBuddy 的 kimi-k3-1 为同款别名',
  ),
  cnyEntry(
    ['kimi-k3.1-pro-highspeed', 'kimi-k3-1-pro-highspeed'],
    26,
    136,
    KIMI_PRICING,
    '不支持 Batch',
  ),
  cnyEntry(['kimi-k2.7-code'], 6.5, 27, KIMI_PRICING),
  cnyEntry(['kimi-k2.7-code-highspeed'], 13, 54, KIMI_PRICING),
  cnyEntry(
    ['kimi-k2-thinking'],
    4,
    16,
    KIMI_PRICING,
    '官方历史牌价;K2 Thinking 已于 2026-05-25 停用',
  ),
  cnyEntry(['kimi-k2.6'], 6.5, 27, KIMI_PRICING, 'K2 系列计划 2026 年 12 月底下线'),
  cnyEntry(['glm-5.4'], 8, 28, GLM_PRICING),
  cnyEntry(['glm-5.3', 'glm-5p3'], 8, 28, GLM_PRICING),
  cnyEntry(
    ['glm-5.3-prime'],
    16,
    56,
    QWEN_PRIME_PRICING,
    '阿里云百炼 Prime 高吞吐档官方价;标准 GLM-5.3 的 2 倍',
  ),
  cnyEntry(['glm-5.3-flash', 'glm-5p3-flash'], 0.8, 2.8, GLM_PRICING),
  cnyEntry(['glm-5.3-flashx', 'glm-5.3-flashx-legal'], 2, 7, GLM_PRICING),
  cnyEntry(['glm-5.2'], 8, 28, GLM_PRICING),
  cnyEntry(['glm-5.1'], 6, 24, GLM_PRICING, '<32K 输入价;≥32K 为 8/28'),
  cnyEntry(['glm-5', 'glm-5.0'], 4, 18, GLM_PRICING, '<32K 输入价;≥32K 为 6/22'),
  cnyEntry(
    ['glm-4.7'],
    2,
    8,
    GLM_PRICING,
    '<32K 输入/<0.2K 输出价;同档长输出 3/14,32K-200K 输入 4/16',
  ),
  cnyEntry(['glm-4.7-flashx'], 0.5, 3, GLM_PRICING),
  cnyEntry(['glm-4.5-air'], 0.8, 2, GLM_PRICING, '输出≥0.2K 时输出 6 元'),
  cnyEntry(['glm-4-plus', 'glm-4-assistant'], 5, 5, GLM_PRICING),
  cnyEntry(['glm-4-long'], 1, 1, GLM_PRICING),
  cnyEntry(['qwen4-max', 'qwen3.7-max', 'qwen3.7-max-2026-05-20'], 10, 30, QWEN_PRICING),
  cnyEntry(['qwen3.8-max', 'qwen3.8-max-0902', 'qwen3.8-2.4t-a95b'], 12, 36, QWEN_PRICING),
  cnyEntry(
    ['qwen3.8-max-prime'],
    24,
    72,
    QWEN_PRIME_PRICING,
    '阿里云百炼 Prime 高吞吐档;标准 Qwen3.8 Max 的 2 倍;国际 $4/$12',
  ),
  cnyEntry(['qwen3.8-flash'], 0.8, 2.7, QWEN_PRICING),
  cnyEntry(['cmaas-qwen3.8-flash'], 3.2, 10, QWEN_CONFIDENTIAL_PRICING, '机密推理按量目录价'),
  cnyEntry(['qwen3.8-27b'], 3, 12, QWEN_PRICING),
  cnyEntry(
    ['qwen3.8-omni-flash'],
    0.8,
    2.7,
    QWEN_PRICING,
    '文本/图片/视频输入与文本输出价;音频输入另计',
  ),
  cnyEntry(
    ['qwen-plus', 'qwen-plus-latest', 'qwen-plus-2025-12-01'],
    0.8,
    2,
    QWEN_PRICING,
    '0-128K 非思考输出价;思考输出 8;128K-256K 2.4/20/24;256K-1M 4.8/48/64',
  ),
  cnyEntry(
    ['qwen-plus-2025-07-14', 'qwen-plus-2025-04-28'],
    0.8,
    2,
    QWEN_PRICING,
    '无阶梯;思考输出 8',
  ),
  cnyEntry(['qwen-plus-2025-01-25'], 0.8, 2, QWEN_PRICING, '无阶梯;不支持批量推理'),
  cnyEntry(['qwen-max'], 2.4, 9.6, QWEN_PRICING, '仅非思考模式'),
  cnyEntry(
    ['qwen-flash', 'qwen-flash-2025-07-28'],
    0.15,
    1.5,
    QWEN_PRICING,
    '0-128K 档;128K-256K 为 0.6/6',
  ),
  cnyEntry(['qwen3.5-flash', 'qwen3.5-flash-2026-02-23'], 0.2, 2, QWEN_PRICING),
  cnyEntry(
    ['qwen3.5-plus', 'qwen3.5-plus-2026-02-15', 'qwen3.5-plus-2026-04-20'],
    0.8,
    4.8,
    QWEN_PRICING,
  ),
  cnyEntry(['qwen3.5-397b-a17b'], 1.2, 7.2, QWEN_PRICING),
  cnyEntry(['qwen3.5-122b-a10b'], 0.8, 6.4, QWEN_PRICING),
  cnyEntry(['qwen3.5-27b'], 0.6, 4.8, QWEN_PRICING),
  cnyEntry(['qwen3.5-35b-a3b'], 0.4, 3.2, QWEN_PRICING),
  cnyEntry(['qwen-long'], 0.5, 2, QWEN_PRICING),
  cnyEntry(['qwen-mt-plus'], 1.8, 5.4, QWEN_PRICING),
  cnyEntry(['qwen-mt-flash'], 0.7, 1.95, QWEN_PRICING),
  cnyEntry(['qwen-mt-lite'], 0.6, 1.6, QWEN_PRICING),
  cnyEntry(
    ['qwen3-coder-flash'],
    1,
    4,
    QWEN_PRICING,
    '0-32K 档;32K-128K 1.5/6;128K-256K 2.5/10;256K-1M 5/25',
  ),
  cnyEntry(['qwen-flash-character'], 0.25, 1.5, QWEN_PRICING),
  cnyEntry(['qwen-flash-character-2026-02-26'], 0.18, 1.5, QWEN_PRICING),
  cnyEntry(['qwen-plus-character'], 0.8, 2, QWEN_PRICING),
  cnyEntry(['qwen-deep-research', 'qwen-deep-research-2025-12-15'], 54, 163, QWEN_PRICING),
  cnyEntry(['tongyi-xiaomi-analysis-flash'], 0.2, 0.4, QWEN_PRICING),
  cnyEntry(['tongyi-xiaomi-analysis-pro'], 1, 2.7, QWEN_PRICING),
  cnyEntry(
    ['deepseek-chat'],
    2,
    3,
    DEEPSEEK_PRICING,
    'DeepSeek-V3.2 旧别名下线前最后官方价(2026-07-24 停用);缓存命中 0.2 元',
  ),
  cnyEntry(['deepseek-chat-v3-0324'], 2, 8, DEEPSEEK_PRICING, '官方历史牌价(DeepSeek-V3-0324)'),
  cnyEntry(
    ['deepseek-chat-v3.1', 'deepseek-v3.1'],
    4,
    12,
    DEEPSEEK_PRICING,
    '官方历史牌价(DeepSeek-V3.1);缓存命中 0.5 元',
  ),
  cnyEntry(
    ['deepseek-r1', 'deepseek-r1-0528'],
    4,
    16,
    DEEPSEEK_PRICING,
    '官方历史牌价(DeepSeek-R1/R1-0528);缓存命中 1 元',
  ),
  cnyEntry(
    ['deepseek-v4-flash-0731'],
    3,
    9,
    DEEPSEEK_PRICING,
    '2026-08-17 起官方高峰价;空闲 1.5/4.5 元;旧快照已由 V4.1 Flash 承接',
  ),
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
      'deepseek-v4-flash-free',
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
  cnyEntry(
    ['minimax-m4'],
    5,
    20,
    MINIMAX_PRICING,
    '国内 API 标准价;缓存命中 0.3 元;国际站 $0.80/$3.10',
  ),
  cnyEntry(['doubao-seed-evolving'], 6, 30, DOUBAO_PRICING),
  cnyEntry(['doubao-seed-2.1-pro'], 6, 30, DOUBAO_PRICING),
  cnyEntry(['doubao-seed-2.1-turbo', 'seed-2-1-turbo'], 3, 15, DOUBAO_PRICING, '[0,256K] 输入价'),
  cnyEntry(['doubao-seed-2.0-lite', 'seed-2.0-lite'], 0.6, 3.6, DOUBAO_PRICING, '[0,32K] 输入价'),
  cnyEntry(['doubao-seed-2.0-mini', 'seed-2.0-mini'], 0.2, 2, DOUBAO_PRICING, '[0,32K] 输入价'),
  cnyEntry(['mimo-v2.6-pro'], 3, 6, MIMO_PRICING),
  cnyEntry(['mimo-v2.6-flash'], 1, 2, MIMO_PRICING),
  cnyEntry(['mimo-v2.6-pro-ultraspeed'], 30, 60, MIMO_PRICING),
  cnyEntry(['mimo-v2.5'], 1, 2, MIMO_PRICING),
  cnyEntry(['mimo-v2.5-pro'], 3, 6, MIMO_PRICING, '2026-05-27 调价后永久标准价;海外 $0.435/$0.87'),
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
  cnyEntry(
    ['hy4', 'hy4-preview', 'hy4std'],
    6,
    18,
    HY_PRICING,
    'Hy4 preview 海外价 $0.834/$2.501 折合人民币约 6/18;hy4std 为 WorkBuddy 的 Hy4 标准档别名',
  ),
  cnyEntry(['hy3'], 1, 4, HY_PRICING),
  cnyEntry(
    ['ernie-light-dt-1.0-intl', 'ernie-light-dt-1.0'],
    8.14,
    28.37,
    BAIDU_QIANFAN_PRICING,
    '百度千帆国际站约 $1.13/$3.94;国内按上下文分档 ¥8/18、¥6/22、¥8/28',
  ),
  cnyEntry(
    ['ernie-5.5-flash-preview'],
    2,
    8,
    BAIDU_QIANFAN_PRICING,
    '按高峰时段价;空闲时段 1/4 元每百万',
  ),
  // Cohere:旧版 Command 系列对现有客户仍公布的按量价;Command A/A+ 不再公开按 token 牌价
  usdEntry(['command-r-03-2024'], 0.5, 1.5, COHERE_PRICING, '旧版 Command 现有客户按量价'),
  usdEntry(
    ['command-r-08-2024', 'c4ai-command-r-08-2024'],
    0.15,
    0.6,
    COHERE_PRICING,
    '旧版 Command 按量价',
  ),
  usdEntry(
    ['command-r7b-12-2024', 'c4ai-command-r7b-12-2024'],
    0.0375,
    0.15,
    COHERE_PRICING,
    '旧版 Command 按量价',
  ),
  usdEntry(['command-r-plus-04-2024'], 3, 15, COHERE_PRICING, '旧版 Command R+ 按量价'),
  usdEntry(['command-r-plus-08-2024'], 2.5, 10, COHERE_PRICING, '旧版 Command R+ 按量价'),
  // Mistral:当前官方页牌价 + 仍在下线过渡期的历史型号官方牌价
  usdEntry(['mistral-5-nano'], 0.105, 0.3, MISTRAL_PRICING),
  usdEntry(['mistral-5-flash'], 0.21, 0.6, MISTRAL_PRICING),
  usdEntry(['mistral-large-4-0'], 0.7, 2.1, MISTRAL_PRICING),
  usdEntry(
    ['mistral-large-2512'],
    0.5,
    1.5,
    MISTRAL_PRICING,
    'Mistral Large 3 官方价;计划 2027-04-30 下线',
  ),
  usdEntry(['mistral-medium-3-5'], 1.5, 7.5, MISTRAL_PRICING, '官方历史牌价;计划 2027-04-30 下线'),
  usdEntry(['mistral-small-4-0-26-03', 'mistral-small-2603'], 0.15, 0.6, MISTRAL_PRICING),
  usdEntry(['ministral-3-14b-25-12', 'ministral-14b-2512'], 0.2, 0.2, MISTRAL_PRICING),
  usdEntry(['ministral-3-8b-25-12', 'ministral-8b-2512'], 0.15, 0.15, MISTRAL_PRICING),
  usdEntry(['ministral-3-3b-25-12'], 0.1, 0.1, MISTRAL_PRICING),
  usdEntry(['codestral-2508'], 0.3, 0.9, MISTRAL_PRICING, '官方历史牌价'),
  usdEntry(['pixtral-large-2502'], 2, 6, MISTRAL_PRICING, '官方历史牌价'),
  usdEntry(
    ['mistral-small-3.2-24b-instruct', 'mistral-small-3.2'],
    0.1,
    0.3,
    MISTRAL_PRICING,
    '官方历史牌价',
  ),
  usdEntry(
    ['mistral-small-3.1-24b-instruct', 'mistral-small-3.1'],
    0.1,
    0.3,
    MISTRAL_PRICING,
    '官方历史牌价',
  ),
  usdEntry(['magistral-small'], 0.5, 1.5, MISTRAL_PRICING),
  usdEntry(['magistral-medium'], 2, 5, MISTRAL_PRICING),
  // Perplexity:官方 Agent API 当前仅 Sonar 按 token 公布牌价;旧 Sonar Pro/Reasoning/Deep Research 已于 2026-09-27 停用
  usdEntry(['sonar'], 0.25, 2.5, PERPLEXITY_PRICING, '官方 Agent API 价;缓存输入 $0.0625'),
  // Meta Muse 官方 Model API
  usdEntry(['muse-wonder-1.0', 'muse-wonder'], 4, 20, META_MUSE_PRICING, '缓存输入 $0.20'),
  usdEntry(
    ['muse-spark-1.3', 'muse-spark-1.2', 'muse-spark-1.1', 'muse-spark'],
    1.25,
    4.25,
    META_MUSE_PRICING,
    '缓存输入 $0.15',
  ),
  usdEntry(['muse-ember-1.1', 'muse-ember'], 0.07, 0.35, META_MUSE_PRICING, '缓存输入 $0.002'),
  usdEntry(
    ['muse-ember-1.0'],
    0.1,
    0.5,
    META_MUSE_PRICING,
    '≤200K 上下文价;>200K 全量 $0.30/$1.50',
  ),
  // Upstage:列官方标准牌价;当前 50% 限时活动为 $0.15/$0.60
  usdEntry(
    ['solar-pro4', 'solar-pro4-260806'],
    0.3,
    1.2,
    UPSTAGE_PRICING,
    '标准牌价;缓存输入 $0.06;当前限时 5 折',
  ),
  // Amazon Bedrock:Amazon Nova 第一方模型按需标准价;Batch 官方 5 折
  usdEntry(['nova-pro-v1'], 0.8, 3.2, BEDROCK_PRICING),
  usdEntry(['nova-lite-v1'], 0.06, 0.24, BEDROCK_PRICING),
  usdEntry(['nova-micro-v1'], 0.035, 0.14, BEDROCK_PRICING),
  usdEntry(['nova-2-lite-v1'], 0.3, 2.5, BEDROCK_PRICING),
  // Liquid AI 官方 API 文本档
  usdEntry(['lfm3-1.7b', 'lfm-3-1.7b'], 0.08, 0.2, LIQUID_PRICING),
  usdEntry(['lfm2.5-24b-a2b', 'lfm-2.5-24b-a2b'], 0.05, 0.7, LIQUID_PRICING),
  usdEntry(['lfm3-vl-2b'], 0.1, 0.5, LIQUID_PRICING, '按文本 token 档'),
  usdEntry(['lfm3-audio-2b'], 0.1, 1, LIQUID_PRICING, '文本输入/输出档;音频输入另计'),
  usdEntry(['lfm3-omni-2b'], 0.1, 1, LIQUID_PRICING, '官方输入输出档'),
  // Thinking Machines Tinker
  usdEntry(['inkling-2-small'], 0.3, 1, THINKING_MACHINES_PRICING),
  usdEntry(['inkling-small'], 0.58, 1.44, THINKING_MACHINES_PRICING),
  // Morph 官方 Fast Apply
  usdEntry(['morph-v3-fast'], 0.8, 1.2, MORPH_PRICING, '官方未公布 Batch 折扣'),
  usdEntry(['morph-v3-large'], 0.9, 1.9, MORPH_PRICING, '官方未公布 Batch 折扣'),
  // Reka 官方 API
  usdEntry(['reka-edge-2603', 'reka-edge'], 0.1, 0.1, REKA_PRICING),
  usdEntry(['reka-flash-3'], 0.1, 0.2, REKA_PRICING),
  // Agnes 官方标价;当前限免 0 元
  usdEntry(['agnes-3.0-flash'], 0.05, 0.15, AGNES_PRICING, '官方标价;当前限时免费'),
]

/** 归一模型名:去渠道前缀、去常见计费后缀,只用于牌价目录匹配。 */
export function officialListLookupKey(modelId: string): string {
  const trimmed = modelId.trim().toLowerCase()
  if (!trimmed) return ''
  // Azure ML 注册表路径形如 .../models/gpt-4o/versions/2,最后一段是版本号,需取 models 与 versions 之间的型号名
  const azureModel = trimmed.match(/\/models\/([^/]+)\/versions\/[^/]+$/)
  const slash = trimmed.lastIndexOf('/')
  let key = (azureModel?.[1] ?? (slash >= 0 ? trimmed.slice(slash + 1) : trimmed)) || trimmed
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
]

/**
 * 按精确型号核定的官方批量折扣(优先于前缀规则)。
 * 只收录厂商文档明确列出支持 Batch 的型号;不支持的型号(如 MiMo ultraspeed、Qwen 0902/27b 快照、
 * Kimi HighSpeed、DeepSeek/Morph/Inkling 等未公布 Batch 折扣者)不在此表,返回未收录。
 */
const BATCH_DISCOUNT_EXACT: Readonly<Record<string, number>> = {
  // 智谱 Batch API 官方统一 5 折
  'glm-5.3': 0.5,
  'glm-5p3': 0.5,
  'glm-5.3-flash': 0.5,
  'glm-5p3-flash': 0.5,
  // Kimi Batch API 官方 6 折,仅 K3/K3.1 Pro;HighSpeed/K3.2 Flash 不支持
  'kimi-k3.1-pro': 0.6,
  'kimi-k3-1-pro': 0.6,
  'kimi-k3-1': 0.6,
  'kimi-k3': 0.6,
  // Mistral Batch 官方 5 折
  'mistral-large-4-0': 0.5,
  'mistral-large-2512': 0.5,
  'mistral-medium-3-5': 0.5,
  'mistral-small-4-0-26-03': 0.5,
  'mistral-small-2603': 0.5,
  'ministral-3-14b-25-12': 0.5,
  'ministral-14b-2512': 0.5,
  'ministral-3-8b-25-12': 0.5,
  'ministral-8b-2512': 0.5,
  'ministral-3-3b-25-12': 0.5,
  // 阿里云百炼 Batch 官方 5 折(仅文档列明的实时模型别名;快照不支持)
  'qwen4-max': 0.5,
  'qwen3.8-max': 0.5,
  'qwen3.7-max': 0.5,
  'qwen3.8-flash': 0.5,
  'qwen3.5-flash': 0.5,
  'qwen-flash': 0.5,
  'qwen3.5-plus': 0.5,
  'qwen-plus': 0.5,
  'qwen-plus-latest': 0.5,
  'qwen-long': 0.5,
  // 小米 MiMo 批量推理官方价目表列明 5 折(ultraspeed 不支持)
  'mimo-v2.6-pro': 0.5,
  'mimo-v2.6-flash': 0.5,
  // Amazon Bedrock Batch 官方 5 折
  'nova-pro-v1': 0.5,
  'nova-lite-v1': 0.5,
  'nova-micro-v1': 0.5,
  'nova-2-lite-v1': 0.5,
}

function batchDiscountFor(baseKey: string): number | null {
  if (Object.prototype.hasOwnProperty.call(BATCH_DISCOUNT_EXACT, baseKey)) {
    return BATCH_DISCOUNT_EXACT[baseKey] ?? null
  }
  for (const rule of BATCH_DISCOUNT_RULES) {
    if (baseKey.startsWith(rule.prefix)) return rule.discount
  }
  return null
}

/** 导出官方牌价目录收录的全部型号别名（仅用于匹配巡检候选提示，不参与定价计算）。 */
export function listOfficialListPriceModelIds(): string[] {
  return [...new Set(OFFICIAL_LIST_PRICES.flatMap((entry) => entry.modelIds))]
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
