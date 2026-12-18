// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * model-providers.ts — 模型市场厂商分组的唯一真源（2026-12-16 从 Web 迁到共享类型包）
 *
 * 背景（李总要求"分好国内外模型、有分类"）：
 *   分组表原先只住在 `apps/web/app/(main)/models/helpers/providers.ts`，
 *   手机端（RN 模型广场）拿不到，只能把厂商 id 原样当名字排一长串，
 *   于是 Web 有"国内厂商 / 国际原厂 / 推理加速 / 云平台 / 聚合平台 / 本地"，
 *   手机端没有 —— 同一件事出现两套呈现。
 *
 * 迁移原则：
 *   - 这里只放"数据与纯函数"，不引任何 UI 依赖，三端都能用；
 *   - Web 侧原文件改为 re-export（旧调用点零改动），不再保留第二份字面量；
 *   - 新增厂商只改这一处，Web 与 RN 同时生效。
 */

/** 厂商归属分组。`other` 只用于兜底（目录里出现但未登记的厂商），不进静态表。 */
export type ModelProviderGroup =
  | 'international'
  | 'domestic'
  | 'inference'
  | 'cloud'
  | 'aggregator'
  | 'local'

/** 分组展示名（中文，用户能直接读懂的归属） */
export const MODEL_PROVIDER_GROUP_LABEL: Record<ModelProviderGroup, string> = {
  international: '国际原厂',
  domestic: '国内厂商',
  inference: '推理加速',
  cloud: '云平台',
  aggregator: '聚合平台',
  local: '本地',
}

/** 分组展示顺序（与 Web 模型市场导航一致：先国际原厂，再国内厂商） */
export const MODEL_PROVIDER_GROUP_ORDER: readonly ModelProviderGroup[] = [
  'international',
  'domestic',
  'inference',
  'cloud',
  'aggregator',
  'local',
]

/** 各分组下的厂商 id（顺序即组内展示顺序） */
export const MODEL_PROVIDER_GROUPS: readonly {
  key: ModelProviderGroup
  providers: readonly string[]
}[] = [
  {
    key: 'international',
    providers: [
      'openai',
      'anthropic',
      'google',
      'gemini',
      'meta',
      'mistral',
      'xai',
      'cohere',
      'nvidia',
      'ai21',
      'microsoft',
      'perplexity',
    ],
  },
  {
    key: 'domestic',
    providers: [
      'qwen',
      'zhipu',
      'moonshot',
      'deepseek',
      'doubao',
      'stepfun',
      'hunyuan',
      'wenxin',
      'minimax',
      'baichuan',
      'spark',
      'yi',
      'sensenova',
      'skywork',
      'internlm',
      // 2026-07 新增国内新势力厂商
      'ornith',
      'codebrain',
      'mai',
    ],
  },
  {
    key: 'inference',
    providers: [
      'groq',
      'together',
      'fireworks',
      'novita',
      'lambda',
      'baseten',
      'crusoe',
      'targon',
      'centml',
      'nebius',
      'upstage',
      'leptonai',
      'hyperbolic',
      'featherless',
      'parasail',
      'friendli',
      'anyscale',
      'infermatic',
      'replit',
    ],
  },
  {
    key: 'cloud',
    providers: [
      'aws',
      'bedrock',
      'azure',
      'vertexai',
      'huggingface',
      'replicate',
      'stability',
      'inflection',
      'ibm',
      'cerebras',
      'sambanova',
      'snowflake',
      'deepinfra',
      'alephalpha',
      'nous',
      'gemma',
      'copilot',
      'bing',
      'siliconcloud',
      'modelscope',
      'ppio',
      'volcengine',
      'bailian',
      'baai',
      'tii',
      'liquid',
      'ai2',
      // 2026-07-22 新增免费 / 试用 credits provider
      'cloudflare_workers_ai',
      'nvidia_nim',
      'github_models',
      'vercel_ai_gateway',
      'opencode_zen',
      'modal',
      'inferencenet',
      'nlpcloud',
      'scaleway',
      'alibaba_intl',
    ],
  },
  {
    key: 'aggregator',
    providers: ['openrouter', 'llm7', 'pollinations', 'swiftapi_image'],
  },
  {
    key: 'local',
    providers: ['ollama', 'openwebui', 'lmstudio', 'local'],
  },
]

/** 全量已登记厂商（按分组顺序拍平） */
export const MODEL_PROVIDERS: readonly string[] = MODEL_PROVIDER_GROUPS.flatMap(
  (g) => g.providers,
)

const GROUP_OF: ReadonlyMap<string, ModelProviderGroup> = new Map(
  MODEL_PROVIDER_GROUPS.flatMap((g) => g.providers.map((p) => [p, g.key] as const)),
)

const ORDER_OF: ReadonlyMap<string, number> = new Map(
  MODEL_PROVIDERS.map((p, i) => [p, i] as const),
)

/** 厂商 → 分组；未登记的返回 'other'（调用方自行决定是否显示"其他"） */
export function modelProviderGroupOf(provider: string | undefined | null): ModelProviderGroup | 'other' {
  const raw = (provider ?? '').trim().toLowerCase()
  if (!raw) return 'other'
  return GROUP_OF.get(raw) ?? 'other'
}

/** 厂商 → 分组中文名；未登记返回「其他」，不返回空串（避免界面出现空白标签） */
export function modelProviderGroupLabelOf(provider: string | undefined | null): string {
  const group = modelProviderGroupOf(provider)
  return group === 'other' ? '其他' : MODEL_PROVIDER_GROUP_LABEL[group]
}

/**
 * 按「分组顺序 + 组内顺序」稳定排序厂商 id 列表。
 * 未登记厂商排在最后，保持它们之间的原有相对顺序（稳定排序，不抖）。
 */
export function sortModelProviders<T extends string>(providers: readonly T[]): T[] {
  const rank = (p: T) => ORDER_OF.get(p.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
  return providers
    .map((p, i) => ({ p, i, r: rank(p) }))
    .sort((a, b) => (a.r === b.r ? a.i - b.i : a.r - b.r))
    .map((x) => x.p)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
