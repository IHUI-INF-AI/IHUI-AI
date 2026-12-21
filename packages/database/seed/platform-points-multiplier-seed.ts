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
 * - 免费/低价档按上游真实成本折算，不再一律 1.00x；
 * - TTS 与 :batch 输出重模型已经走输入/输出分项计费，这里的 points_multiplier
 *   只作选择器展示倍率（取分项费率较高侧）；
 * - GPT Image 等按张计费的媒体模型真实价格在 ai_pricing.per_unit_price，
 *   points_multiplier 固定 1.00x 作为标准显示。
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
  { providerCode: 'swiftapi', modelId: 'gpt-image-2.5', multiplier: 1, note: '按张 43.2 智汇值/张' },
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
]

function resultRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[]
  const rows = (result as { rows?: T[] } | null)?.rows
  return Array.isArray(rows) ? rows : []
}

export async function seedPlatformPointsMultiplier(): Promise<void> {
  let updated = 0
  const missing: string[] = []

  for (const entry of ENTRIES) {
    const result = await db.execute(sql`
      UPDATE ai_model_config_models m
         SET points_multiplier = ${entry.multiplier.toFixed(2)}::numeric,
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

  // Gemini 平台档按采购成本 3 倍自动校准（2026-12-21 补）：
  // 此前 30+ 个 Gemini 模型全部残留 1.00x，输出成本最高 43.2 分/千 token，
  // 按 1x 卖每百万输出亏 3 倍以上。与 LLM_COST_MARKUP/零售价下限同源，
  // 取输入/输出成本×3、配置零售价、0.1 地板的最大值并向上取 2 位小数。
  const geminiResult = await db.execute(sql`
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
       AND c.provider_code = 'gemini'
       AND m.enabled = true
       AND GREATEST(
             COALESCE(m.cost_input_price_per_1k, 0),
             COALESCE(m.cost_output_price_per_1k, 0)
           ) > 0
     RETURNING m.id
  `)
  const geminiUpdated = resultRows<{ id: number }>(geminiResult).length

  console.info(
    `[platform-multiplier] 已固化 ${updated} 条平台模型倍率（目标 ${ENTRIES.length} 条），Gemini 成本校准 ${geminiUpdated} 条`,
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
