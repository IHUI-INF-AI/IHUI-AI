/**
 * 官方牌价状态分型(2026-12-27 立)。
 *
 * 背景:公开目录与后台模型管理页有大量模型不显示官方价倍率。
 * 不能再用含糊的「—」让人误以为漏匹配;要明确告诉运营和用户:
 * 是已经核实到官方价、按张/按量计费没有文本 token 牌价、开源权重没有
 * 厂商第一方牌价,还是私有/聚合模型官方未公开。
 *
 * 单一真相源:公开模型接口与后台模型管理接口都从这里取状态码,前端只负责
 * 把状态码映射成业务中文文案;计费公式不在这里改动。
 */

import {
  OFFICIAL_PRICE_STATUSES,
  type OfficialPriceStatus,
} from '@ihui/shared/constants/official-price-status'

export { OFFICIAL_PRICE_STATUSES, type OfficialPriceStatus }

export interface OfficialPriceStatusInput {
  modelId: string
  providerCode?: string | null
  /** 计费模式:token / per_image / per_call / per_video / dynamic_cost */
  billingMode?: string | null
  /** 是否已命中厂商官方牌价(第一优先,命中即 verified) */
  verified: boolean
}

/** 计费模式本身决定没有「文本 token 输入/输出每百万」官方牌价。 */
const NON_TOKEN_BILLING_MODES = new Set(['per_image', 'per_call', 'per_video'])

/** 运营已核实为动态计费/免费计费的模型(计费表 billingMode=dynamic_cost 的兜底)。 */
const DYNAMIC_OR_FREE_KEYS = new Set([
  'nvidia_nim/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  'nvidia_nim/nvidia/nemotron-3.5-lightning-30b-a3b',
  'nvidia_nim/nvidia/nemotron-3.5-super-vl-120b-a12b',
  'openrouter/openrouter/free',
  'openrouter/~recursive/flint-latest:free',
  'openrouter/recursive/flint-v1.1:free',
  'openrouter/nvidia/nemotron-3.5-super-vl:free',
  'openrouter/nvidia/nemotron-3.5-lightning:free',
  'openrouter/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
])

/** 历史旧快照、已下线或当前官方价格页不再列出的型号。 */
const RETIRED_OR_UNLISTED_KEYS = new Set([
  'openrouter/sonar-deep-research',
  'openrouter/sonar-pro',
  'openrouter/sonar-pro-search',
  'openrouter/sonar-reasoning-pro',
  'qwen/qwen-max-0107',
  'qwen/qwen-max-1201',
  'qwen/qwen-max-longcontext',
  'qwen/qwen-plus-2025-11-05',
  'qwen/qwen-turbo-0919',
  'qwen/qwen-turbo-2024-11-01',
  'qwen/qwen-14b-chat',
  'qwen/qwen-72b-chat',
  'workbuddy/glm-4.6',
  'workbuddy/hunyuan-2.0-thinking',
])

/** 嵌入、重排、语音、图像/视频、实时音视频、翻译、深度研究与专用工具模型。 */
const SPECIALIZED_CAPABILITY_KEYS = new Set([
  'cloudflare_workers_ai/@cf/baai/bge-m3',
  'cloudflare_workers_ai/@cf/black-forest-labs/flux-1-schnell',
  'cloudflare_workers_ai/@cf/openai/whisper-large-v3-turbo',
  'cloudflare_workers_ai/@cf/qwen/qwen3-embedding-0.6b',
  'gemini/deep-research-max-preview-04-2026',
  'gemini/deep-research-preview-04-2026',
  'gemini/gemini-3.8-flash-lite-tts',
  'gemini/gemini-3.8-flash-tts',
  'gemini/gemini-3.8-live',
  'gemini/gemini-3.8-live-extended-thinking',
  'gemini/gemini-embedding-001',
  'gemini/gemini-embedding-2',
  'gemini/gemini-embedding-2-preview',
  'gemini/gemini-nano-banana-2.1',
  'gemini/gemini-omni-1.1-flash',
  'gemini/gemini-omni-1.2-flash',
  'gemini/gemini-omni-flash-preview',
  'gemini/genie-4',
  'gemini/nano-banana-pro-preview',
  'openrouter/bytedance/ui-tars-1.5-7b',
  'openrouter/gpt-audio',
  'openrouter/gpt-audio-mini',
  'openrouter/mistralai/voxtral-small-24b-2507',
  'openrouter/relace/relace-apply-3',
  'openrouter/relace/relace-search',
  'openrouter/scaledown/extract',
  'openrouter/scaledown/summarize',
  'openrouter/tencent/hy-mt2-1.8b',
  'openrouter/tencent/hy-mt2-30b-a3b',
  'openrouter/tencent/hy-mt2-7b',
  'qwen/MiniMax/speech-02-hd',
  'qwen/MiniMax/speech-02-turbo',
  'qwen/MiniMax/speech-2.8-hd',
  'qwen/MiniMax/speech-2.8-turbo',
  'qwen/qwen-audio-3.0-realtime-flash',
  'qwen/qwen-audio-3.0-realtime-plus',
  'qwen/qwen-audio-3.1-realtime-plus',
  'qwen/qwen-deep-search-planning',
  'qwen/qwen-mt-uni',
  'qwen/qwen3.7-text-embedding',
  'qwen/qwen3.7-text-embedding-flash',
  'qwen/qwen3.7-text-rerank',
  'qwen/qwen3.8-livetranslate-flash-realtime',
  'qwen/qwen3.8-omni-flash-realtime',
  'qwen/gui-plus',
  'qwen/unisound/unisound-u2',
  'siliconflow/MiniMaxAI/minimax-h3',
  'siliconflow/Pro/BAAI/bge-reranker-v2-m3',
  'siliconflow/Qwen/qwen3-embedding-8b',
  'siliconflow/Qwen/qwen3-reranker-4b',
  'siliconflow/Qwen/qwen3-vl-embedding-8b',
  'siliconflow/Qwen/qwen3-vl-reranker-8b',
  'siliconflow/qwen/qwen3-vl-reranker-8b',
])

/** 私有代理、内部代号、聚合动态别名或厂商未公开 token 牌价的模型。 */
const PROPRIETARY_UNPUBLISHED_KEYS = new Set([
  'agnes/agnes-2.5-flash',
  'cloudflare_workers_ai/@cf/cloudflare/clairic-flash',
  'codearts/openpangu-2.1-pro',
  'cursor/composer-2.5',
  'doubao/seed-lite-7b',
  'gemini/gemini-decision-1',
  'huggingface/CohereLabs/command-a-plus-05-2026-bf16',
  'loomy/spark-x2.6',
  'nvidia_nim/nvidia/ising-calibration-1.5-31b',
  'nvidia_nim/poolside/laguna-xs-2.1',
  'openrouter/aion-labs/aion-3.0',
  'openrouter/aion-labs/aion-3.0-mini',
  'openrouter/aion-labs/aion-3.5',
  'openrouter/aion-labs/aion-3.5-mini',
  'openrouter/aion-labs/aion-rp-llama-3.1-8b',
  'openrouter/command-a',
  'openrouter/command-a-plus',
  'openrouter/elorian/glimpse',
  'openrouter/fireworks/ember-1',
  'openrouter/inference-net/schematron-v2-small',
  'openrouter/inference-net/schematron-v2-turbo',
  'openrouter/kt/midm-k-3.0-pro',
  'openrouter/motif-technologies/motif-3',
  'openrouter/particle-ai/particle-1',
  'openrouter/perceptron/perceptron-mk1',
  'openrouter/perceptron/perceptron-mk1.5',
  'openrouter/radixark/daisyrose-27b',
  'openrouter/reflection/beam-1.0-501b-a23b',
  'openrouter/ricursiveai/ripple-65b-preview',
  'openrouter/sakana/fugu-max',
  'openrouter/sakana/fugu-ultra',
  'openrouter/sakana/fugu-ultra-v2',
  'openrouter/writer/palmyra-x5',
  'openrouter/~deepseek/deepseek-pro-latest',
  'openrouter/~moonshotai/kimi-latest',
  'openrouter/~openai/gpt-mini-latest',
  'openrouter/~z-ai/glm-latest',
  'qoder/mmodel_latest',
  'qoder/qoder/auto',
  'qoder/qoder/kmodel',
  'qoder/qoder/qmodel_38max',
  'swiftapi/kimi-k2.8',
  'trae/Doubao-Seed-Code',
  'trae/Kuka-T',
  'workbuddy/space-bunny',
])

/** 开源权重或第三方托管模型,没有模型厂商第一方 token 官方牌价。 */
const OPEN_WEIGHT_RE =
  /gemma|llama|gpt-oss|phi-4|nemotron|granite|mistral-nemo|mistral-small-24b|dolphin-mistral|l3-lunaris|l3-8b|mythomax|cydonia|skyfall|unslopnemo|ling-flash-2\.0|ling-3\.1-flash|longcat|deepseek-r1-distill|deepseek-r1-0528-qwen3-8b|aisingapore|apertus|moondream|qwen2\.5-coder-32b|ternary-bonsai|muse-glimmer|muse-spark-open|mimo-v2\.6|starcoder2|thedrummer|sao10k/i

function lookupKeyOf(providerCode: string | null | undefined, modelId: string): string {
  const provider = (providerCode ?? '').trim()
  const id = (modelId ?? '').trim()
  return provider ? `${provider}/${id}` : id
}

/**
 * 型号能力本身不随渠道改变:同一模型在另一个渠道配置下也要给出相同分型,
 * 否则后台会出现公开页已归类、其它渠道却仍标「待核实」的假待核实。
 * 先精确匹配「渠道/型号」,再按型号尾段兜底。
 */
function matchesKnownModelKey(
  keys: ReadonlySet<string>,
  providerCode: string | null | undefined,
  modelId: string,
): boolean {
  if (keys.has(lookupKeyOf(providerCode, modelId))) return true
  if (!modelId) return false
  for (const known of keys) {
    if (known === modelId || known.endsWith(`/${modelId}`)) return true
  }
  return false
}

/**
 * 解析未核实官方牌的准确原因。
 *
 * 优先级:已核实 > 非 token 计费 > 动态/免费 > 无官方批量折扣的 batch
 * > 历史旧型号 > 专用能力 > 私有/聚合未公开 > 开源权重 > 待核实。
 * 最后兜底「待核实」而不是硬归到私有模型:以后新同步的未知模型不会
 * 被误标成「官方未公开」,而是提示运营继续核价。
 */
export function resolveOfficialPriceStatus(input: OfficialPriceStatusInput): OfficialPriceStatus {
  if (input.verified) return 'verified'

  const modelId = (input.modelId ?? '').trim()
  const key = lookupKeyOf(input.providerCode, modelId)
  const billingMode = (input.billingMode ?? '').trim()

  if (NON_TOKEN_BILLING_MODES.has(billingMode)) return 'non_token_billing'
  if (DYNAMIC_OR_FREE_KEYS.has(key) || billingMode === 'dynamic_cost') return 'dynamic_or_free'
  if (modelId.endsWith(':batch')) return 'batch_no_official_price'
  if (matchesKnownModelKey(RETIRED_OR_UNLISTED_KEYS, input.providerCode, modelId)) {
    return 'retired_or_unlisted'
  }
  if (matchesKnownModelKey(SPECIALIZED_CAPABILITY_KEYS, input.providerCode, modelId)) {
    return 'specialized_capability'
  }
  if (
    matchesKnownModelKey(PROPRIETARY_UNPUBLISHED_KEYS, input.providerCode, modelId) ||
    modelId.includes('~')
  ) {
    return 'proprietary_unpublished'
  }
  if (OPEN_WEIGHT_RE.test(modelId) && !modelId.includes('command-a')) return 'open_weight'
  return 'pending_verification'
}
