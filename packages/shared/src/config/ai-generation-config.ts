// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AI 生成与模型配置的跨端共享配置（BYOK 厂商、图片尺寸、风格、视频比例、模型配置比例）。
 *
 * 供 Web 原生页、RN 共享屏与小程序同源读取，禁止各端再抄本地数组；
 * 重新导出包（如 packages/app 的 byok-providers）只做转出口以保留旧导入路径。
 */

export type ByokApiFormat = 'openai_chat' | 'anthropic_messages' | 'openai_responses'

export interface ByokProviderEntry {
  code: string
  name: string
  /** 是否提供免费额度(Web 向导上打"免费"徽章) */
  free: boolean
  apiFormat: ByokApiFormat
  baseUrl: string
  defaultModelId: string
  /** 申请 API Key 的官方页面 */
  signupUrl: string
}

export const BYOK_PROVIDERS: readonly ByokProviderEntry[] = [
  {
    code: 'openai',
    name: 'OpenAI',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.openai.com/v1',
    defaultModelId: 'gpt-4o-mini',
    signupUrl: 'https://platform.openai.com/api-keys',
  },
  {
    code: 'anthropic',
    name: 'Anthropic',
    free: false,
    apiFormat: 'anthropic_messages',
    baseUrl: 'https://api.anthropic.com',
    defaultModelId: 'claude-3-5-sonnet-20241022',
    signupUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    code: 'deepseek',
    name: 'DeepSeek',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModelId: 'deepseek-chat',
    signupUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    code: 'zhipu',
    name: 'Zhipu AI',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModelId: 'glm-4-flash',
    signupUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
  },
  {
    code: 'stepfun',
    name: 'StepFun',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.stepfun.com/v1',
    defaultModelId: 'step-1-flash',
    signupUrl: 'https://platform.stepfun.com/interface-key',
  },
  {
    code: 'groq',
    name: 'Groq',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModelId: 'llama-3.1-8b-instant',
    signupUrl: 'https://console.groq.com/keys',
  },
  {
    code: 'xai',
    name: 'xAI Grok',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.x.ai/v1',
    defaultModelId: 'grok-4.7',
    signupUrl: 'https://console.x.ai',
  },
  {
    code: 'siliconflow',
    name: 'SiliconFlow',
    free: false,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModelId: 'Qwen/Qwen2.5-7B-Instruct',
    signupUrl: 'https://cloud.siliconflow.cn/account/ak',
  },
  {
    code: 'agnes',
    name: 'Agnes',
    free: false,
    apiFormat: 'openai_chat',
    // 2026-10-10:境外域名不可达,改国内网关(/v1/models 实测模型 agnes-2.5-flash 等)
    baseUrl: 'https://api.agnes-ai.cn/v1',
    defaultModelId: 'agnes-2.5-flash',
    signupUrl: 'https://agnes-ai.com',
  },
  {
    code: 'cloudflare',
    name: 'Cloudflare Workers AI',
    free: true,
    apiFormat: 'openai_chat',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts',
    defaultModelId: '@cf/meta/llama-3.1-8b-instruct',
    signupUrl: 'https://dash.cloudflare.com',
  },
  {
    code: 'github',
    name: 'GitHub Models',
    free: true,
    apiFormat: 'openai_chat',
    baseUrl: 'https://models.inference.ai.azure.com',
    defaultModelId: 'gpt-4o-mini',
    signupUrl: 'https://github.com/settings/tokens',
  },
]

/** 文本/图像生成模型配置弹窗的图像宽高比（小程序与 RN 同序）。 */
export const MODEL_CONFIG_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '16:9', '9:16'] as const

/** 图片生成三档基准尺寸（x 分隔写法，豆包/智谱等接口）。 */
export const AI_IMAGE_DIMENSIONS = [
  { width: 1024, height: 1024 },
  { width: 1280, height: 720 },
  { width: 720, height: 1280 },
] as const
export const AI_IMAGE_SIZES = AI_IMAGE_DIMENSIONS.map(
  ({ width, height }) => `${width}x${height}`,
) as unknown as readonly ['1024x1024', '1280x720', '720x1280']
/** 同三档尺寸的星号分隔写法（Gemini/通义等接口）。 */
export const AI_IMAGE_SIZES_STAR = AI_IMAGE_DIMENSIONS.map(
  ({ width, height }) => `${width}*${height}`,
) as unknown as readonly ['1024*1024', '1280*720', '720*1280']

/** 图片/视频生成风格选项（文案键位于 aiGeneration 命名空间）。 */
export const AI_GENERATION_STYLE_OPTIONS = [
  { value: 'photo', labelKey: 'stylePhoto' as const },
  { value: 'anime', labelKey: 'styleAnime' as const },
  { value: 'oil', labelKey: 'styleOil' as const },
  { value: 'watercolor', labelKey: 'styleWatercolor' as const },
] as const

/** 视频生成宽高比（PixVerse / Vidu 等共用三档）。 */
export const AI_VIDEO_ASPECT_RATIOS = ['16:9', '9:16', '1:1'] as const
