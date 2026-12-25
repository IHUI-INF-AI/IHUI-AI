// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { pathToFileURL } from 'node:url'
import { sql } from 'drizzle-orm'
import { createDb } from '../src/client.js'

const db = createDb(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/ihui')

/**
 * 平台渠道模型智汇值倍率基线 seed（2026-12-21 立）。
 *
 * 背景：2026-12-21 恢复 WorkBuddy 倍率口径后，平台运维渠道（OpenRouter / Gemini /
 * Pollinations / HuggingFace / Cloudflare / LLM7 / SwiftAPI）的目标倍率在生产库
 * 逐行校准过，但只存在于数据库。本文件把这批最终值固化进仓库，便于新环境复现与
 * 后续核对：
 * 平台所有公开渠道模型 → 统一按真实采购成本/零售价校准（2026-12-21 二次补全）：
 * - 面向选择器/模型广场的全部 `is_relay_public=true` 启用模型，凡配置了成本或零售价，
 *   一律补到 `max(0.10, 成本×3, 零售价)`（与 LLM_COST_MARKUP / 用户扣费口径同源），
 *   不再只校准 Gemini 与少数可见档；
 * - 没有成本/零售价但属于免费/向量/重排/守卫/轻量档的，按下方显式条目给低倍率；
 * - GPT Image 等按张计费的媒体模型真实价格在 ai_pricing.per_unit_price，
 *   points_multiplier 固定 1.00x 作为标准显示，不参与成本自动上浮。
 *
 * 只更新全局配置（owner_uuid IS NULL）且 provider_code + model_id 精确匹配的行，
 * 可重复执行（幂等 UPDATE）。
 */

interface PlatformMultiplierEntry {
  providerCode: string
  modelId: string
  multiplier: number
  note: string
}

const ENTRIES: PlatformMultiplierEntry[] = [
  // ── 输出重：TTS / 批处理（分项计费，倍率取输出侧） ────────────────────
  {
    providerCode: 'gemini',
    modelId: 'gemini-3.8-flash-tts',
    multiplier: 19.44,
    note: '成本 0.36/6.48，分项 1.08/19.44 智汇值/千',
  },
  {
    providerCode: 'gemini',
    modelId: 'gemini-3.8-flash-lite-tts',
    multiplier: 12.96,
    note: '成本 0.36/4.32，分项 1.08/12.96 智汇值/千',
  },
  {
    providerCode: 'openrouter',
    modelId: 'thinkingmachines/inkling-small:batch',
    multiplier: 2.08,
    note: '成本 0.2592/0.6912，分项 0.7776/2.0736 智汇值/千，倍率展示取输出侧',
  },

  // ── 平台免费/低价档（按真实成本定倍率） ──────────────────────────────
  {
    providerCode: 'pollinations',
    modelId: 'openai-fast',
    multiplier: 0.1,
    note: '免费渠道，成本极低，0.10x 保底收费',
  },
  {
    providerCode: 'openrouter',
    modelId: '~recursive/flint-latest:free',
    multiplier: 0.2,
    note: '免费档，0.20x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'recursive/flint-v1.1:free',
    multiplier: 0.2,
    note: '免费档，0.20x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'liquid/lfm-3-1.7b:free',
    multiplier: 0.05,
    note: '极小参数免费模型，0.05x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'nvidia/nemotron-3.5-super-vl:free',
    multiplier: 0.5,
    note: '免费档多模态，0.50x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'nvidia/nemotron-3.5-lightning:free',
    multiplier: 0.15,
    note: '免费档轻量模型，0.15x',
  },
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/aisingapore/gemma-sea-lion-v4-27b-it',
    multiplier: 1.2,
    note: 'CF 27B 模型，按输出成本 0.40×3 定 1.20x',
  },
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/ibm-granite/granite-4.0-h-micro',
    multiplier: 0.25,
    note: 'CF 小模型，按输出成本 0.08×3 定 0.25x',
  },
  {
    providerCode: 'huggingface',
    modelId: 'thinkingmachines/inkling-2-small',
    multiplier: 2.16,
    note: '同模型跨渠道统一 2.16x（按最高输出成本 0.72×3，覆盖 CF 档）',
  },
  {
    providerCode: 'openrouter',
    modelId: 'thinkingmachines/inkling-2-small',
    multiplier: 2.16,
    note: '同模型跨渠道统一 2.16x（按最高输出成本 0.72×3，覆盖 CF 档）',
  },
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/thinkingmachines/inkling-2-small',
    multiplier: 2.16,
    note: '同模型跨渠道统一 2.16x（本渠道输出成本 0.72×3）',
  },
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/black-forest-labs/flux-1-schnell',
    multiplier: 0.3,
    note: 'CF 免费额度图片，0.30x',
  },
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/openai/whisper-large-v3-turbo',
    multiplier: 0.05,
    note: 'CF 免费额度转写，0.05x',
  },
  {
    providerCode: 'llm7',
    modelId: 'flux-kontext-max',
    multiplier: 0.5,
    note: '免费渠道图片编辑，0.50x',
  },
  {
    providerCode: 'llm7',
    modelId: 'seedance-2.0-mini',
    multiplier: 8.75,
    note: '视频生成按最高输出成本 2.916×3 定 8.75x，不再按 1x 亏本卖',
  },

  // ── 按张计费媒体（真实单价在 ai_pricing，倍率固定标准档） ──────────────
  { providerCode: 'swiftapi', modelId: 'gpt-image-2', multiplier: 1, note: '按张 43.2 智汇值/张' },
  {
    providerCode: 'swiftapi',
    modelId: 'gpt-image-2.5',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },
  {
    providerCode: 'swiftapi_image',
    modelId: 'gpt-image-2',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },
  {
    providerCode: 'swiftapi_image',
    modelId: 'gpt-image-2.5',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },
  {
    providerCode: 'swiftapi_image',
    modelId: 'gpt-image-2.5-flare',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },
  {
    providerCode: 'swiftapi_image',
    modelId: 'gpt-image-2.5-sunburst',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },
  {
    providerCode: 'swiftapi_image',
    modelId: 'gpt-image-2.6-flare',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },
  {
    providerCode: 'swiftapi_image',
    modelId: 'gpt-image-2.6-sunburst',
    multiplier: 1,
    note: '按张 43.2 智汇值/张',
  },

  // ── 无成本/零售价但公开的轻量档：免费/向量/重排/守卫与免审模型（2026-12-21 补全） ──
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/baai/bge-m3',
    multiplier: 0.05,
    note: 'CF 免费额度向量模型，0.05x 保底',
  },
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/qwen/qwen3-embedding-0.6b',
    multiplier: 0.05,
    note: 'CF 免费额度向量模型，0.05x 保底',
  },
  {
    providerCode: 'groq',
    modelId: 'meta-llama/llama-prompt-guard-2-22m',
    multiplier: 0.05,
    note: '守卫小模型，0.05x 保底',
  },
  {
    providerCode: 'groq',
    modelId: 'meta-llama/llama-prompt-guard-2-86m',
    multiplier: 0.05,
    note: '守卫小模型，0.05x 保底',
  },
  {
    providerCode: 'siliconflow',
    modelId: 'Pro/BAAI/bge-reranker-v2-m3',
    multiplier: 0.05,
    note: '免费重排模型，0.05x 保底',
  },
  {
    providerCode: 'siliconflow',
    modelId: 'Qwen/qwen3-embedding-8b',
    multiplier: 0.05,
    note: '免费向量模型，0.05x 保底',
  },
  {
    providerCode: 'openrouter',
    modelId: 'mistralai/mistral-nemo',
    multiplier: 0.2,
    note: '低价开源模型，0.20x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    multiplier: 0.2,
    note: 'OpenRouter 免费档，0.20x 保底',
  },
  {
    providerCode: 'openrouter',
    modelId: 'openrouter/free',
    multiplier: 0.2,
    note: 'OpenRouter Free 自动优选，0.20x 保底',
  },
  {
    providerCode: 'openrouter',
    modelId: 'scaledown/extract',
    multiplier: 0.2,
    note: '轻量文本抽取工具，0.20x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'scaledown/summarize',
    multiplier: 0.2,
    note: '轻量摘要工具，0.20x',
  },
  {
    providerCode: 'zhipu',
    modelId: 'glm-4-flash-250414',
    multiplier: 0.1,
    note: '智谱免费 Flash，0.10x 保底',
  },
  {
    providerCode: 'zhipu',
    modelId: 'glm-4.1v-thinking-flash',
    multiplier: 0.1,
    note: '智谱免费视觉 Flash，0.10x 保底',
  },
  {
    providerCode: 'zhipu',
    modelId: 'glm-4.5-flash',
    multiplier: 0.1,
    note: '智谱免费 Flash，0.10x 保底',
  },
  {
    providerCode: 'zhipu',
    modelId: 'glm-4v-flash',
    multiplier: 0.1,
    note: '智谱免费视觉 Flash，0.10x 保底',
  },
  {
    providerCode: 'zhipu',
    modelId: 'glm-z1-flash',
    multiplier: 0.1,
    note: '智谱免费推理 Flash，0.10x 保底',
  },
  {
    providerCode: 'swiftapi',
    modelId: 'hy3',
    multiplier: 3,
    note: '缺采购价的高阶模型先按标准档 3.00x，避免 1x 亏本',
  },
  {
    providerCode: 'swiftapi',
    modelId: 'hy4-preview',
    multiplier: 3,
    note: '缺采购价的高阶模型先按标准档 3.00x，避免 1x 亏本',
  },
  {
    providerCode: 'swiftapi',
    modelId: 'mimo-v2.5-pro',
    multiplier: 3,
    note: '缺采购价的高阶模型先按标准档 3.00x，避免 1x 亏本',
  },

  // ── 个人号池 1x 基准档按成本/用途拉开梯度（2026-12-21 补全） ──────────
  // 2026-12-22:WorkBuddy 文本模型一律按上游官方 credits 同步(0.00x~2.20x),
  // 不再写任何人工倍率或锁;下方成本校准 SQL 同步排除 workbuddy。
  {
    providerCode: 'doubao',
    modelId: '0',
    multiplier: 0.5,
    note: '快速档与 WorkBuddy 快速档统一 0.50x',
  },
  {
    providerCode: 'doubao',
    modelId: '3',
    multiplier: 3,
    note: '专家档标准 3.00x',
  },
  {
    providerCode: 'doubao',
    modelId: 'person-kimi-k3-1-pro-highspeed-261111',
    multiplier: 1.91,
    note: '与公开 Kimi K3.1 Pro 高速统一 1.91x',
  },
  {
    providerCode: 'trae',
    modelId: 'kimi-k3.1-pro-highspeed',
    multiplier: 1.91,
    note: 'Kimi K3.1 Pro 高速锁 1.91x，跨渠道统一',
  },
  {
    providerCode: 'doubao',
    modelId: 'person-mimo-v2-6-flash',
    multiplier: 0.61,
    note: 'MiMo V2.6 Flash 成本 0.1008/0.2016，按输出成本×3 定 0.61x',
  },
  {
    providerCode: 'llm7',
    modelId: 'mimo-v2.6-flash',
    multiplier: 0.61,
    note: 'MiMo V2.6 Flash 全渠道统一 0.61x',
  },
  {
    providerCode: 'mimo',
    modelId: 'mimo-v2.6-flash',
    multiplier: 0.61,
    note: 'MiMo V2.6 Flash 全渠道统一 0.61x',
  },
  {
    providerCode: 'swiftapi',
    modelId: 'mimo-v2.6-flash',
    multiplier: 0.61,
    note: 'MiMo V2.6 Flash 全渠道统一 0.61x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'xiaomi/mimo-v2.6-flash',
    multiplier: 0.61,
    note: 'MiMo V2.6 Flash 全渠道统一 0.61x',
  },
  {
    providerCode: 'workbuddy',
    modelId: 'hunyuan-image-alpha',
    multiplier: 10,
    note: '图像生成 10.00x',
  },
  {
    providerCode: 'workbuddy',
    modelId: 'hunyuan-image-alpha-edit',
    multiplier: 10,
    note: '图像编辑 10.00x',
  },
  {
    providerCode: 'workbuddy',
    modelId: 'kling-video-v3',
    multiplier: 15,
    note: '视频生成 15.00x',
  },
  {
    providerCode: 'workbuddy',
    modelId: 'minimax-video-h3',
    multiplier: 15,
    note: '视频生成 15.00x',
  },
  {
    providerCode: 'loomy',
    modelId: 'seedance-2-0-fast',
    multiplier: 5,
    note: '视频快速档 5.00x',
  },
  {
    providerCode: 'loomy',
    modelId: 'seedance-2-0',
    multiplier: 12,
    note: '视频标准档 12.00x',
  },
  {
    providerCode: 'loomy',
    modelId: 'seedance-2-5',
    multiplier: 20,
    note: '视频高阶档 20.00x',
  },

  // ── DeepSeek V4.1 Flash：同款模型含 1017 快照后缀，全渠道统一 4.76x ──
  // 成本 0.431957/1.583957，按输出成本×3 与零售价 4.752 定 4.76x（Cursor 公开行已为该档）。
  // 注：:batch 分项计费行与 opencode -free 免费档不是普通按量模型，不并入本组。
  {
    providerCode: 'cloudflare_workers_ai',
    modelId: '@cf/deepseek-ai/deepseek-v4.1-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'codearts',
    modelId: 'deepseek-v4.1-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'cursor',
    modelId: 'deepseek-v41-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 成本基准档 4.76x，全渠道统一',
  },
  {
    providerCode: 'doubao',
    modelId: 'person-deepseek-v4-1-flash-261017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'huggingface',
    modelId: 'deepseek-ai/deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'huggingface',
    modelId: 'deepseek-ai/deepseek-v4.1-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'opencode',
    modelId: 'deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'openrouter',
    modelId: 'deepseek-v4.1-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'qwen',
    modelId: 'deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'qwen',
    modelId: 'vanchin/deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'raccoon',
    modelId: 'sn-deepseek-v4-1-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'siliconflow',
    modelId: 'deepseek-ai/deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'swiftapi',
    modelId: 'deepseek-v4.1-flash',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
  {
    providerCode: 'swiftapi',
    modelId: 'deepseek-v4.1-flash-1017',
    multiplier: 4.76,
    note: 'DeepSeek V4.1 Flash 全渠道统一 4.76x',
  },
]

function resultRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[]
  const rows = (result as { rows?: T[] } | null)?.rows
  return Array.isArray(rows) ? rows : []
}

/**
 * 2026-12-25：以下渠道的售价由各自真实采购成本/官方折扣独立决定（分项价列为真源），
 * 不再参与平台统一成本校准，也不接受旧跨渠道统一 ENTRY 回写：
 * - workbuddy/trae/qoder：个人号池按积分采购价；
 * - swiftapi*：SwiftAPI 各折扣分组（0.05x/0.1x/0.3x）按分组真实成本。
 */
const PROVIDER_INDEPENDENT_PRICING = [
  'workbuddy',
  'trae',
  'qoder',
  'swiftapi',
  'swiftapi_claude',
  'swiftapi_foreign',
  'swiftapi_gpt',
  'swiftapi_image',
]

export async function seedPlatformPointsMultiplier(): Promise<void> {
  let updated = 0
  const missing: string[] = []

  // 平台公开档全量成本校准（2026-12-21 二次补全）：
  // 此前只有 Gemini 57 条做过自动校准，库里仍有 434 个公开平台模型（OpenRouter 185、
  // Qwen 70、HuggingFace 44、NVIDIA NIM 9、SwiftAPI 44 等）停在 1.00x，其中不少
  // 输出成本远高于 1 分/千 token；按 1x 卖等于每百万输出倒贴。与 LLM_COST_MARKUP=3
  // 同口径：仅上浮低于目标价的公开启用行（不降价、不动显式免费 0x、不动按张计费
  // 的 swiftapi_image），目标 = ceil(max(0.10, 成本×3, 零售价) × 100) / 100。
  // 先跑自动校准，再由下方人工核定 ENTRIES 收口：免费额度/低价档以人工值为准，
  // 避免被上游参考成本价反推回 1x 以上。
  // 2026-12-22：只升不降会保留旧口径脏值（如 sao10k 8B 30x、gpt-5-nano 30x），
  // 一次性下调已由迁移 20261222210000_pricing_integrity_fixes.sql 清理；后续如再发现
  // 未锁定行倍率 > 成本×3 目标 2 倍，应走同口径迁移修正，不在种子同步里自动降价。
  const costCalibrationResult = await db.execute(sql`
    UPDATE ai_model_config_models m
       SET points_multiplier = CEIL(
             GREATEST(
               0.10::numeric,
               COALESCE(m.cost_input_price_per_1k, 0) * 3,
               COALESCE(m.cost_output_price_per_1k, 0) * 3,
               COALESCE(m.input_price_per_1k, 0),
               COALESCE(m.output_price_per_1k, 0)
             ) * 100
           ) / 100,
           updated_at = now()
      FROM ai_model_config c
     WHERE c.id = m.config_id
       AND c.owner_uuid IS NULL
       AND c.enabled = true
       AND c.provider_code NOT IN ('workbuddy', 'trae', 'qoder', 'swiftapi', 'swiftapi_claude', 'swiftapi_foreign', 'swiftapi_gpt', 'swiftapi_image')
       AND m.enabled = true
       AND m.is_relay_public = true
       AND COALESCE(m.points_multiplier, 0) > 0
       AND m.points_multiplier < CEIL(
             GREATEST(
               0.10::numeric,
               COALESCE(m.cost_input_price_per_1k, 0) * 3,
               COALESCE(m.cost_output_price_per_1k, 0) * 3,
               COALESCE(m.input_price_per_1k, 0),
               COALESCE(m.output_price_per_1k, 0)
             ) * 100
           ) / 100
     RETURNING m.id
  `)
  const calibrated = resultRows<{ id: number }>(costCalibrationResult).length

  for (const entry of ENTRIES) {
    // 折扣渠道与个人号池的售价由各自分项价真源管理，旧「全渠道统一」条目一律跳过，
    // 防止定时种子把 SwiftAPI/Trae 已按真实成本校准的价格又写回 4.76x/1.91x 并上锁。
    if (PROVIDER_INDEPENDENT_PRICING.includes(entry.providerCode)) continue
    const result = await db.execute(sql`
      UPDATE ai_model_config_models m
         SET points_multiplier = ${entry.multiplier.toFixed(2)}::numeric,
             metadata = COALESCE(m.metadata, '{}'::jsonb)
               || '{"pointsMultiplierLocked":true}'::jsonb,
             updated_at = now()
        FROM ai_model_config c
       WHERE c.id = m.config_id
         AND c.owner_uuid IS NULL
         AND c.provider_code = ${entry.providerCode}
         AND m.model_id = ${entry.modelId}
       RETURNING m.id
    `)
    const rows = resultRows<{ id: number }>(result)
    if (rows.length === 0) {
      missing.push(`${entry.providerCode}/${entry.modelId}`)
    } else {
      updated += rows.length
    }
  }

  console.info(
    `[platform-multiplier] 已固化 ${updated} 条平台模型倍率（目标 ${ENTRIES.length} 条），公开平台成本校准上浮 ${calibrated} 条`,
  )
  if (missing.length > 0) {
    console.warn(`[platform-multiplier] 未匹配到配置行：${missing.join(', ')}`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  seedPlatformPointsMultiplier()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('[platform-multiplier] seed 失败', error)
      process.exit(1)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
