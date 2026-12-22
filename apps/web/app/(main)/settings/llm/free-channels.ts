// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费渠道清单：直接读取后端免费渠道注册表（GET /llm/free-providers），
 * 避免页面里手写几项导致清单不全、注册表更新后界面跟不上。
 */
import { fetchAiServiceJson } from '@ihui/api-client'

export interface FreeChannelItem {
  code: string
  name: string
  category: string
  quota: string
  signupUrl: string
  zeroCost: boolean
  /** 平台默认接口地址（自定义平台一键预填用） */
  baseUrl: string
  /** 接口协议（openai_chat / anthropic_messages / openai_responses） */
  protocol: string
}

type JsonRecord = Record<string, unknown>

function asRecord(value: unknown): JsonRecord {
  return value !== null && typeof value === 'object' ? (value as JsonRecord) : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function categoryRank(item: FreeChannelItem): number {
  if (item.zeroCost) return 0
  if (item.category === 'domestic') return 1
  if (item.category === 'international') return 2
  return 3
}

/** 接口异常时的兜底清单（已按官网核验的常用渠道），正常路径始终以接口为准。 */
export const FALLBACK_FREE_CHANNELS: readonly FreeChannelItem[] = [
  {
    code: 'pollinations',
    name: 'Pollinations',
    category: 'international',
    quota: '无需注册和密钥，免费模型 openai-fast（速率较低，适合兜底）',
    signupUrl: 'https://pollinations.ai',
    zeroCost: true,
    baseUrl: 'https://text.pollinations.ai/openai',
    protocol: 'openai_chat',
  },
  {
    code: 'zhipu',
    name: '智谱 GLM',
    category: 'domestic',
    quota: 'GLM-4.7-Flash 等免费模型；新用户另赠 2000 万 tokens 体验包',
    signupUrl: 'https://open.bigmodel.cn/console',
    zeroCost: false,
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    protocol: 'openai_chat',
  },
  {
    code: 'qwen',
    name: '阿里云百炼（通义千问）',
    category: 'domestic',
    quota: '每模型 100 万 tokens 免费额度，开通后 90 天有效（仅北京地域）',
    signupUrl: 'https://bailian.console.aliyun.com/',
    zeroCost: false,
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    protocol: 'openai_chat',
  },
  {
    code: 'cloudflare_workers_ai',
    name: 'Cloudflare Workers AI',
    category: 'international',
    quota: '每天 10,000 Neurons 免费额度（约合 5 万–14 万输出 tokens）',
    signupUrl: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai',
    zeroCost: false,
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts',
    protocol: 'openai_chat',
  },
  {
    code: 'openrouter',
    name: 'OpenRouter',
    category: 'international',
    quota: ':free 模型免费：20 次/分、50 次/天（累计充值 $10 后提至 1000 次/天）',
    signupUrl: 'https://openrouter.ai/settings/keys',
    zeroCost: false,
    baseUrl: 'https://openrouter.ai/api/v1',
    protocol: 'openai_chat',
  },
]

/**
 * 解析接口返回并筛出真正有免费额度/无需密钥的渠道，按「无需密钥 → 国内 → 海外 → 新用户额度」排序。
 */
export function normalizeFreeChannels(payload: unknown): FreeChannelItem[] {
  const root = asRecord(payload)
  const data = root.data !== undefined ? asRecord(root.data) : root
  const rawList = Array.isArray(data.providers) ? data.providers : []
  const seen = new Set<string>()
  const out: FreeChannelItem[] = []
  for (const raw of rawList) {
    const item = asRecord(raw)
    const code = asString(item.provider_code)
    const name = asString(item.display_name)
    if (!code || !name) continue
    if (item.free_tier !== true && item.zero_cost !== true) continue
    if (seen.has(code)) continue
    seen.add(code)
    out.push({
      code,
      name,
      category: asString(item.category),
      quota: asString(item.free_quota),
      signupUrl: asString(item.signup_url),
      zeroCost: item.zero_cost === true,
      baseUrl: asString(item.default_base_url) || asString(item.base_url),
      protocol: asString(item.protocol) || 'openai_chat',
    })
  }
  return out.sort((a, b) => categoryRank(a) - categoryRank(b))
}

export async function fetchFreeChannels(): Promise<FreeChannelItem[]> {
  const res = await fetchAiServiceJson<unknown>('/llm/free-providers')
  if (!res.success) throw new Error(res.error || 'free providers fetch failed')
  const channels = normalizeFreeChannels(res.data)
  if (channels.length === 0) throw new Error('free providers empty')
  return channels
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
