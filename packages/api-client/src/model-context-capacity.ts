// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型上下文容量映射(跨端共享)
 *
 * 根据模型 id 推断该模型支持的最大上下文 token 数。
 * 数据基于 2025-2026 各厂商官方文档,部分估算值取保守下限。
 *
 * 跨端使用:web / desktop / extension / mobile-rn / miniapp-taro
 * 都通过 `@ihui/api-client` 导入 getModelContextCapacity,避免重复实现。
 */

/** 默认兜底上下文长度(未知模型)。2026 年主流模型 ≥128K,32K 兜底过保守会导致 88% 自动压缩误触发,故提升为 128K */
export const DEFAULT_CONTEXT_CAPACITY = 128_000

/**
 * 历史抓取占位值。数据库列曾经的默认值就是 32000,上游 /v1/models 不返回窗口时
 * 同步腿也会写 32000;它既可能是假值,也可能是豆包等模型的真值,单看数字无法分辨。
 * 目录展示一律把它当"未知",宁可少一行也不把假值当官方上限。
 */
export const PLACEHOLDER_CONTEXT_LENGTH = 32_000

/** 是否历史占位值(只认精确 32000,不做范围猜测)。 */
export function isPlaceholderContextLength(value: number | null | undefined): boolean {
  return value === PLACEHOLDER_CONTEXT_LENGTH
}

/**
 * 把上游/DB 上报的上下文长度收敛成可展示值。
 * - 非正数、非有限数、历史占位 32000 → undefined(=未知,不展示)
 * - 其余真实上报值原样返回
 */
export function normalizeContextLength(value: number | null | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined
  if (isPlaceholderContextLength(value)) return undefined
  return Math.trunc(value)
}

/** 精确模型 id → 上下文 token 数 */
const EXACT_CAPACITY: Record<string, number> = {
  // === OpenAI ===
  'gpt-4o': 128_000,
  'gpt-4o-mini': 128_000,
  'gpt-4.1': 1_047_576,
  'gpt-4.1-mini': 1_047_576,
  'gpt-4.1-nano': 1_047_576,
  o3: 200_000,
  'o3-mini': 200_000,
  'o4-mini': 200_000,
  // === Anthropic ===
  'claude-3-5-sonnet': 200_000,
  'claude-3-5-haiku': 200_000,
  'claude-3-7-sonnet': 200_000,
  'claude-opus-4': 200_000,
  'claude-sonnet-4': 200_000,
  // === Google Gemini ===
  'gemini-2.0-flash': 1_048_576,
  'gemini-2.5-pro': 2_097_152,
  'gemini-2.5-flash': 1_048_576,
  // === Google Gemma 开源 ===
  'gemma-2-27b-it': 8_192,
  'gemma-2-9b-it': 8_192,
  // === DeepSeek ===
  'deepseek-chat': 64_000,
  'deepseek-reasoner': 64_000,
  'deepseek-v3': 64_000,
  // apps/cli 的内置画像(BUILTIN_MODEL_PROFILES)一直按 128K 声明这一枚;登记进精确表是为了
  // 让 getModelContextCapacity 给出与改前逐字相同的值 —— 否则 /deepseek/i 泛化会把它折成 64K,
  // 等于用「清分母」的名义偷改运行容量(门 112 要的是分母走出口,不是让出口改容量)。
  // 2026-12-15:火山方舟 Coding Plan 与 DeepSeek 官方均标 1024K,旧 128K 是保守下限。
  'deepseek-v4.1-flash': 1_048_576,
  'deepseek-v4.1-flash-economy': 1_048_576,
  'deepseek-v4-flash': 1_048_576,
  'deepseek-v4-pro': 1_048_576,
  'deepseek-v4-pro-official': 1_048_576,
  // === Meta Llama ===
  'llama-3.3-70b-versatile': 128_000,
  'llama-3.1-405b-instruct': 128_000,
  // === Mistral ===
  'mistral-large-latest': 128_000,
  'codestral-latest': 256_000,
  'pixtral-large-latest': 128_000,
  // === xAI Grok ===
  'grok-2': 128_000,
  'grok-3': 1_000_000,
  // === Cohere ===
  'command-r-plus': 128_000,
  'command-a': 256_000,
  // === Qwen 通义千问 ===
  'qwen-plus': 131_072,
  'qwen-max': 32_768,
  'qwen-turbo': 1_000_000,
  'qwen2.5-72b-instruct': 131_072,
  // 2026-12-15:阿里云百炼 Qwen3.8-Max 上下文 1,000,000。
  'qwen3.8-max': 1_000_000,
  'qwen4-max': 1_000_000,
  // === Zhipu 智谱 ===
  'glm-4-plus': 128_000,
  'glm-4.5': 128_000,
  'glm-4-air': 128_000,
  // 2026-12-15 补:官方模型概览明确 GLM-5.2/5.3 系列/5.4 为 1M,
  // GLM-5.1 及 GLM-5 为 200K;此前统一落 /glm/ 128K 规则,会把百万窗口标小。
  'glm-5.4': 1_048_576,
  'glm-5.3': 1_048_576,
  'glm-5.3-flash': 1_048_576,
  'glm-5.3-flashx': 1_048_576,
  'glm-5.3-flashx-legal': 1_048_576,
  'glm-5.2': 1_048_576,
  'glm-5.1': 200_000,
  'glm-5.0': 200_000,
  'glm-5': 200_000,
  'glm-5-turbo': 200_000,
  'glm-5v-turbo': 200_000,
  // === Moonshot 月之暗面 ===
  'moonshot-v1-8k': 8_000,
  'moonshot-v1-32k': 32_768,
  'kimi-k2': 262_144,
  // 2026-12-15:Kimi 官方模型表。K2 0905/Thinking/Turbo 256K,K2 0711 为 128K。
  'kimi-k2-0905-preview': 262_144,
  'kimi-k2-0711-preview': 131_072,
  'kimi-k2-thinking': 262_144,
  'kimi-k2-thinking-turbo': 262_144,
  'kimi-k2-turbo-preview': 262_144,
  // 2026-12-15:Kimi Code 模型表。K3.1 Pro 系列/K3/K2.8 为 1M,K2.7 Code 为 256K。
  'kimi-k2.8': 1_048_576,
  'kimi-k2.8-preview': 1_048_576,
  'kimi-k3-1': 1_048_576,
  'kimi-k3.1-pro-highspeed': 1_048_576,
  'kimi-k2.7-code': 262_144,
  'kimi-k2.7-code-highspeed': 262_144,
  // Qoder 里的 Kimi-K2.7-Code 句柄只叫 kmodel,官方窗口同为 256K。
  kmodel: 262_144,
  // === Doubao 豆包 ===
  'doubao-pro-32k': 32_768,
  'doubao-1-6-pro': 32_000,
  // 2026-12-15:火山方舟 Seed 2.1 模型页。Pro/Evolving 为 1024K,Turbo/Code 为 256K。
  'doubao-seed-2.1-pro': 1_048_576,
  'doubao-seed-2.1-turbo': 262_144,
  'doubao-seed-code': 262_144,
  'doubao-seed-evolving': 1_048_576,
  // === StepFun 阶跃星辰 ===
  'stepfun/step-3.7-flash': 256_000,
  'stepfun/step-3.5-flash': 8_000,
  'stepfun/step-router-v1': 8_000,
  // 2026-12-15:StepFun 模型列表与阿里云百炼均标 Step 5 / Step 5 Preview 为 1M。
  'step-5': 1_048_576,
  'step-5-preview': 1_048_576,
  // === Tencent Hunyuan 腾讯混元 ===
  // 2026-12-15:TokenHub 模型表。HY 2.0 Think 192K;Hy3 256K;Hy4 系列 1M。
  'hunyuan-2.0-thinking': 192_000,
  'hunyuan-pro': 32_000,
  'hunyuan-turbo': 32_000,
  hy3: 262_144,
  hy4: 1_048_576,
  'hy4-preview': 1_048_576,
  'hy4-preview-x': 1_048_576,
  hy4flash: 1_048_576,
  'hy4flash-free': 1_048_576,
  hy4std: 1_048_576,
  // === Baidu Wenxin 百度文心 ===
  'ernie-4.0-turbo-8k': 8_000,
  'ernie-speed-128k': 128_000,
  // === MiniMax ===
  'abab6.5s-chat': 245_760,
  'minimax-text-01': 1_000_000,
  // 2026-12-15:MiniMax 官方 M4 1M。
  'minimax-m4': 1_048_576,
  // === Xiaomi MiMo 小米 ===
  // 2026-12-15:小米 MiMo 官方与阿里云百炼均标 V2.5 / V2.5 Pro 为 1M。
  'mimo-v2.5': 1_048_576,
  'mimo-v2.5-pro': 1_048_576,
  // === Cloudflare Workers AI ===
  // 2026-12-15:Cloudflare 官方模型页的 context window。
  'llama-4-scout-17b-16e-instruct': 131_000,
  'qwen2.5-coder-32b-instruct': 32_768,
  'granite-4.0-h-micro': 131_000,
  'gemma-sea-lion-v4-27b-it': 128_000,
  // === Baichuan 百川 ===
  'baichuan-4-turbo': 32_768,
  // === iFlyTek Spark 讯飞星火 ===
  'spark-v4': 8_000,
  // === 零一万物 ===
  'yi-large': 32_768,
  // === 商汤 SenseNova ===
  'sensenova-5': 32_768,
  // === 天工 Skywork ===
  'skywork-4': 32_768,
  // === InternLM 书生 ===
  'internlm2.5-20b': 32_768,
}

/**
 * 按关键词模糊匹配的规则(当精确匹配失败时按顺序匹配)。
 */
const PATTERN_CAPACITY: Array<{ pattern: RegExp; capacity: number }> = [
  // 长上下文关键词优先
  { pattern: /1m|1[_-]?m(illion)?|1_000_000|1048576/i, capacity: 1_048_576 },
  { pattern: /2m|2[_-]?m(illion)?|2097152/i, capacity: 2_097_152 },
  { pattern: /128k|131072/i, capacity: 131_072 },
  { pattern: /200k|200000/i, capacity: 200_000 },
  { pattern: /256k|256000/i, capacity: 256_000 },
  { pattern: /64k|64000/i, capacity: 64_000 },
  { pattern: /32k|32000/i, capacity: 32_000 },
  // 厂商默认值
  { pattern: /^gpt-?4/, capacity: 128_000 },
  { pattern: /^gpt-?5/, capacity: 256_000 },
  { pattern: /claude/i, capacity: 200_000 },
  { pattern: /gemini/i, capacity: 1_048_576 },
  { pattern: /deepseek/i, capacity: 64_000 },
  { pattern: /llama/i, capacity: 128_000 },
  { pattern: /mistral|codestral|pixtral/i, capacity: 128_000 },
  { pattern: /grok/i, capacity: 128_000 },
  { pattern: /command-(r|a)/i, capacity: 128_000 },
  { pattern: /qwen/i, capacity: 131_072 },
  { pattern: /glm/i, capacity: 128_000 },
  { pattern: /moonshot|kimi/i, capacity: 200_000 },
  { pattern: /doubao/i, capacity: 32_000 },
  { pattern: /stepfun|step-/i, capacity: 8_000 },
  { pattern: /hunyuan/i, capacity: 32_000 },
  { pattern: /ernie|wenxin/i, capacity: 8_000 },
  { pattern: /minimax|abab/i, capacity: 245_760 },
  { pattern: /baichuan/i, capacity: 32_000 },
  { pattern: /spark/i, capacity: 8_000 },
  { pattern: /yi-large/i, capacity: 32_000 },
  { pattern: /sensenova/i, capacity: 32_000 },
  { pattern: /skywork/i, capacity: 32_000 },
  { pattern: /internlm/i, capacity: 32_000 },
  // 显式含 8k/8000 词边界的模型名才是真 8K 上下文;放最后,避免版本号(如 -0802)误匹配与抢占厂商默认值
  { pattern: /\b8k\b|\b8000\b/i, capacity: 8_000 },
]

/**
 * 只按精确模型 id 取容量:命中返回官方/登记值,未命中返回 undefined。
 * 供服务端目录覆盖数据库 32000 占位值用 —— 不能走模糊匹配,
 * 否则未知模型会被厂商默认值(如 /glm/ 128K)偷偷改写。
 */
export function getExactModelContextCapacity(modelId: string): number | undefined {
  if (!modelId) return undefined
  const normalized = modelId.trim().toLowerCase()
  const bare = normalized.includes('/')
    ? normalized.slice(normalized.lastIndexOf('/') + 1)
    : normalized
  return EXACT_CAPACITY[normalized] ?? EXACT_CAPACITY[bare]
}

/**
 * 获取模型的最大上下文 token 数。
 * 命中顺序:精确 id → 模糊关键词 → 兜底默认值。
 */
export function getModelContextCapacity(modelId: string): number {
  if (!modelId) return DEFAULT_CONTEXT_CAPACITY
  const exact = getExactModelContextCapacity(modelId)
  if (exact) return exact
  for (const { pattern, capacity } of PATTERN_CAPACITY) {
    if (pattern.test(modelId)) return capacity
  }
  return DEFAULT_CONTEXT_CAPACITY
}

/** 格式化 token 数为人类可读字符串(如 32K / 128K / 1M / 2M) */
export function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) {
    const m = tokens / 1_000_000
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`
  }
  if (tokens >= 1_000) {
    const k = tokens / 1_000
    return `${Number.isInteger(k) ? k : k.toFixed(0)}K`
  }
  return String(tokens)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
