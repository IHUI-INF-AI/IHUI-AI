// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FALLBACK_MODELS } from './fallback-models'

export const HIGHLIGHT_MODEL_IDS = new Set<string>([
  'stepfun/step-3.7-flash',
  'stepfun/step-3.5-flash',
  'stepfun/step-router-v1',
  'gpt-4o',
  'gpt-4o-mini',
  'o3',
  'claude-3-7-sonnet',
  'claude-opus-4',
  'claude-sonnet-4',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'deepseek-chat',
  'deepseek-reasoner',
  'qwen-max',
  'qwen-plus',
  'glm-4.5',
  'kimi-k2',
  'grok-3',
  'grok-4.7',
  'llama-3.3-70b-versatile',
  // === 2026-07 新模型(旗舰 + 新势力置顶推荐) ===
  'gpt-5.6-sol',
  'gpt-5.6-terra',
  'claude-sonnet-5',
  'claude-opus-4.8',
  'gemini-3.5-pro',
  'grok-4.5',
  'deepseek-v4-pro',
  'glm-5.2',
  'qwen3.7-max',
  'hunyuan-hy3',
  'kimi-k3',
  'ornith-1.0',
  'codebrain-1',
  'mai-thinking-1',
])

export const MODEL_DESCRIPTIONS: Record<string, { description: string; features: string[] }> = {
  // 2026-10-26 stepfun 永久退役 ⇒ 原先三档 stepfun 描述已摘除(不留"能选到死路"的档位)。
  'agnes/gpt-4o': {
    description: 'model.agnes-gpt-4o.description',
    features: ['Plan', 'Multimodal'],
  },
  'groq/llama-3.3-70b-versatile': {
    description: 'model.groq-llama-3-3-70b.description',
    features: ['Free', 'Fast', 'Open Source'],
  },
  'gemini/gemini-1.5-flash': {
    description: 'model.gemini-1-5-flash.description',
    features: ['Free', 'Long Context', 'Multimodal'],
  },
  'openrouter/auto': {
    description: 'model.openrouter-auto.description',
    features: ['Free', 'Auto-Route', 'Multi-Provider'],
  },
  'gpt-4o': {
    description: 'model.gpt-4o.description',
    features: ['Vision', 'Function Calling', 'Multimodal'],
  },
  'gpt-4o-mini': { description: 'model.gpt-4o-mini.description', features: ['Fast', 'Affordable'] },
  'claude-3-5-sonnet': {
    description: 'model.claude-3-5-sonnet.description',
    features: ['Reasoning', 'Writing', 'Vision'],
  },
  'gemini-2-flash': {
    description: 'model.gemini-2-flash.description',
    features: ['Long Context', 'Multimodal'],
  },
}

export const LIVE_2026_MODELS: Array<{
  id: string
  name: string
  description: string
  releasedAt?: string
  provider: string
}> = FALLBACK_MODELS.slice(0, 6).map((m) => ({
  id: m.id,
  name: m.name,
  description: m.description ?? '',
  releasedAt: (m as { releasedAt?: string }).releasedAt,
  provider: m.provider,
}))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
