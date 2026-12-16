// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型广场展示文案单源映射:
 *  - payMode 计费方式(free/paid)转中文标签,未知值原样保留;
 *  - providerId 转厂商显示名,未收录的 id 原样兜底。
 * 新增可确认的 id 再补本表;禁止在组件内另写一份映射。
 */
// i18n-content-exempt-file: 模型广场厂商显示名与计费标签数据映射，属于内容数据而非界面 chrome 文案

/** 计费方式标签:仅收录可确认值,其余原样返回 */
const PAY_MODE_LABELS: Record<string, string> = {
  free: '免费',
  paid: '付费',
}

/** 厂商显示名:仅收录本仓取证可确认的 id,其余原样返回 */
const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  ihui_relay: '智汇AI',
  cloudflare_workers_ai: 'Cloudflare Workers AI',
  // 2026-12-16：模型广场改读统一模型目录后，这些厂商会真实出现在列表里，
  // 原先只配了上面两条，界面就会把 `pollinations`、`openai` 这种原始代码甩给用户。
  // 只补"业界通用写法"，不臆造中文品牌译名（智谱/Gemini 等已在别处有译名的按通用叫法）。
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  gemini: 'Gemini',
  deepseek: 'DeepSeek',
  meta: 'Meta',
  mistral: 'Mistral',
  xai: 'xAI',
  cohere: 'Cohere',
  nvidia: 'NVIDIA',
  qwen: '通义千问',
  moonshot: 'Kimi',
  zhipu: '智谱',
  doubao: '豆包',
  minimax: 'MiniMax',
  baichuan: '百川',
  stepfun: '阶跃星辰',
  hunyuan: '混元',
  openrouter: 'OpenRouter',
  pollinations: 'Pollinations',
  llm7: 'LLM7',
  groq: 'Groq',
  together: 'Together',
  huggingface: 'Hugging Face',
  siliconcloud: '硅基流动',
  volcengine: '火山引擎',
  ollama: 'Ollama',
}

/** 计费方式展示文案:未知值原样返回,不臆造 */
export function payModeLabel(mode: string): string {
  return PAY_MODE_LABELS[mode] ?? mode
}

/** 厂商显示名:未知 providerId 原样返回 */
export function providerDisplayName(providerId: string): string {
  return PROVIDER_DISPLAY_NAMES[providerId] ?? providerId
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
