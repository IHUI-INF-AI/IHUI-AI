// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ByokApiFormat } from '../config/ai-generation-config'

/**
 * Provider → LLM 平台模板代码映射
 *
 * 用途:model-selector / 模型广场页根据 model vendor 字段,
 *       判断该模型所属厂商是否在「LLM 配置中心」里有预置模板可以一键配置。
 *
 * 平台模板定义在 apps/api/src/utils/platform-templates.ts(66 个预置,含 65 个平台/厂商 + 自定义),
 * 名称统一为模型厂商/品牌短名;本映射只负责把模型 vendor 归到对应模板 code。
 *
 * 映射原则:
 *  - 1:1 直接命中(大多数情况):openai ↔ openai, deepseek ↔ deepseek ...
 *  - 厂商别名合并:qwen ↔ alibaba, doubao ↔ bytedance, kimi ↔ moonshot, wenxin ↔ baidu,
 *    glm ↔ zhipu, glm-4 ↔ zhipu
 *  - 云平台型 provider(如 openrouter/bedrock/azure)直接命中同名模板或走 OpenAI 兼容
 *  - 无预置模板的厂商返回 null(UI 引导用户到"自定义"模板自填 baseUrl)
 */
const VENDOR_TO_TEMPLATE: Record<string, string> = {
  // === 国际原厂 ===
  openai: 'openai',
  anthropic: 'anthropic',
  google: 'google',
  gemini: 'google',
  xai: 'xai',
  mistral: 'mistral',
  cohere: 'cohere',
  meta: 'meta',
  perplexity: 'perplexity',
  ai21: 'ai21',
  upstage: 'upstage',
  writer: 'writer',
  // === 国内原厂(别名合并) ===
  deepseek: 'deepseek',
  moonshot: 'moonshot',
  kimi: 'moonshot',
  zhipu: 'zhipu',
  chatglm: 'zhipu',
  glm: 'zhipu',
  zai: 'zai',
  alibaba: 'alibaba',
  qwen: 'alibaba',
  bailian: 'alibaba',
  dashscope: 'alibaba',
  alibaba_intl: 'alibaba_intl',
  baidu: 'baidu',
  wenxin: 'baidu',
  bytedance: 'bytedance',
  doubao: 'bytedance',
  volcengine: 'bytedance',
  stepfun: 'stepfun',
  step: 'stepfun',
  hunyuan: 'hunyuan',
  minimax: 'minimax',
  spark: 'spark',
  baichuan: 'baichuan',
  yi: 'yi',
  lingyiwanwu: 'yi',
  sensenova: 'sensenova',
  skywork: 'skywork',
  internlm: 'internlm',
  siliconcloud: 'siliconcloud',
  siliconflow: 'siliconcloud',
  modelscope: 'modelscope',
  agnes: 'agnes',
  mimo: 'mimo',
  longcat: 'longcat',
  pangu: 'pangu',
  infini: 'infini',
  ai360: 'ai360',
  openbmb: 'openbmb',
  // === 推理平台 / 云聚合 ===
  groq: 'groq',
  together: 'together',
  togetherai: 'together',
  fireworks: 'fireworks',
  fireworksai: 'fireworks',
  cerebras: 'cerebras',
  sambanova: 'sambanova',
  deepinfra: 'deepinfra',
  huggingface: 'huggingface',
  openrouter: 'openrouter',
  vercel: 'vercel',
  vercel_ai_gateway: 'vercel',
  github: 'github',
  github_models: 'github',
  nvidia: 'nvidia',
  nvidia_nim: 'nvidia',
  novita: 'novita',
  nebius: 'nebius',
  hyperbolic: 'hyperbolic',
  lambda: 'lambda',
  baseten: 'baseten',
  featherless: 'featherless',
  parasail: 'parasail',
  friendli: 'friendli',
  scaleway: 'scaleway',
  requesty: 'requesty',
  crusoe: 'crusoe',
  ovhcloud: 'ovhcloud',
  bedrock: 'openai',
  azure: 'openai',
  // === 本地 ===
  ollama: 'ollama',
  openwebui: 'ollama',
  local: 'ollama',
  lmstudio: 'lmstudio',
  llamacpp: 'llamacpp',
  vllm: 'vllm',
  xinference: 'xinference',
}

/**
 * 把模型 vendor / model.id 转换为 LLM 平台模板 code。
 *  - 优先使用入参 vendor(provider 字段)
 *  - 兜底用 model id 推断(从 brand-icon 的 inferVendor 也可复用)
 *
 * 返回 null 表示该厂商在「LLM 配置中心」没有预置模板,
 * UI 应当引导用户到「自定义平台」自填 baseUrl。
 */
export function providerToTemplateCode(vendor: string | null | undefined): string | null {
  if (!vendor) return null
  return VENDOR_TO_TEMPLATE[vendor.toLowerCase()] ?? null
}

/**
 * 判断某个 provider 是否有预置模板(用于 UI 决定显示"一键配置"还是"自定义"按钮)
 */
export function hasPresetTemplate(vendor: string | null | undefined): boolean {
  return providerToTemplateCode(vendor) !== null
}

/** 模板选择所需的最小数据形状(API 模板、RN 视图模型均满足) */
export interface LlmTemplatePickSource {
  code: string
  name: string
  baseUrl: string
  apiFormat?: string | null
}

export interface LlmTemplatePickPatch {
  providerCode: string
  name: string
  baseUrlOverride: string
  apiFormat: ByokApiFormat
}

/**
 * 选中平台模板后自动填入的整组配置(Web 表单与 RN 共享表单唯一算法)。
 * 切换模板即整组重置,不残留上一个模板的名称/地址/协议;找不到模板(如 custom)回落空地址。
 */
export function pickLlmTemplateConfig(
  code: string,
  templates: readonly LlmTemplatePickSource[],
): LlmTemplatePickPatch {
  const tpl = templates.find((t) => t.code === code)
  const apiFormat =
    tpl?.apiFormat === 'anthropic_messages' || tpl?.apiFormat === 'openai_responses'
      ? tpl.apiFormat
      : 'openai_chat'
  return {
    providerCode: code,
    name: tpl?.name ?? '',
    baseUrlOverride: tpl?.baseUrl ?? '',
    apiFormat,
  }
}

export type LlmProtocolI18nKey =
  'protocolOpenaiCompat' | 'protocolOpenaiResponses' | 'protocolAnthropic'

/** 协议格式 → 既有五语文案键(位于 llmSettings.v2 命名空间,两端共用) */
export function llmProtocolI18nKey(format: string | null | undefined): LlmProtocolI18nKey {
  if (format === 'anthropic_messages') return 'protocolAnthropic'
  if (format === 'openai_responses') return 'protocolOpenaiResponses'
  return 'protocolOpenaiCompat'
}

/**
 * 后端内置免费 provider 代码(无需用户配置 API Key 即可使用,视为"已有配额")。
 *
 * 2026-08-27 立:model-selector 的 configuredTemplateCodes 只应包含
 * ① 用户实际启用/isBuiltin 的配置 + ② 本集合——其余平台模板必须用户
 * 真实创建配置后才算有配额,否则模型不得显示。
 *
 * 与 ai-service free_provider_registry 的 zero_cost provider 对齐(当前仅
 * cloudflare_workers_ai 在预置模板体系中;pollinations/llm7/aihorde/opencode_zen
 * 由后端 /llm/models 直接返回,不在此列)。
 */
export const BACKEND_BUILTIN_FREE_CODES: string[] = ['cloudflare_workers_ai', 'doubao_web']
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
