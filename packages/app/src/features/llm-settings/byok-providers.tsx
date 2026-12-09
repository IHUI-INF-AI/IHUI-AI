// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌​​‌‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍‌‌​‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌​‍‍​​‌‌‌​​‍‍​‌​​​​​‌‍‍​​‌​​‌‌‌​‍‍​​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BYOK 厂商清单 —— 全仓唯一真相源。
 *
 * 立因:此前同一份清单在三个地方各抄一份且已漂移 ——
 *  - `apps/web/.../byok-wizard.tsx` 的 `PROVIDERS`(11 家,带 signupUrl)
 *  - `apps/mobile-rn/src/screens/LlmSettingsScreen.tsx` 的 `WIZARD_PROVIDERS`(10 家,缺 xAI)
 *  - 注释里还写着"改清单须两端同笔"的口头约定(约定不是判据)
 * 新增厂商只改本文件;Web 向导、RN 向导、共享屏三处消费同一份。
 *
 * `signupUrl` 是 Web 向导"去申请 Key"里用的外链,RN 不用但也一并持有,
 * 免得将来移动端要加外链时又抄出第四份。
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
// ⁠​‌​​‌​​‌​‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍‌‌​‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​​​​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌​‍‍​​‌‌‌​​‍‍​‌​​​​​‌‍‍​​‌​​‌‌‌​‍‍​​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
