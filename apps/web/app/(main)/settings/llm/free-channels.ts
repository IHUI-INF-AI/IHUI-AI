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

/** 接口异常时的兜底清单（常用 5 个），正常路径始终以接口为准。 */
export const FALLBACK_FREE_CHANNELS: readonly FreeChannelItem[] = [
  {
    code: 'cloudflare_workers_ai',
    name: 'Cloudflare Workers AI',
    category: 'international',
    quota: '10000 neurons/天（约 10M tokens）',
    signupUrl: 'https://dash.cloudflare.com',
    zeroCost: false,
  },
  {
    code: 'github_models',
    name: 'GitHub Models',
    category: 'international',
    quota: '免费层 150 次/天',
    signupUrl: 'https://github.com/settings/tokens',
    zeroCost: false,
  },
  {
    code: 'huggingface',
    name: 'Hugging Face Inference API',
    category: 'international',
    quota: '免费层 1000 次/天',
    signupUrl: 'https://huggingface.co/register',
    zeroCost: false,
  },
  {
    code: 'pollinations',
    name: 'Pollinations',
    category: 'international',
    quota: '永久免费，无需注册',
    signupUrl: 'https://pollinations.ai',
    zeroCost: true,
  },
  {
    code: 'llm7',
    name: 'LLM7',
    category: 'international',
    quota: '5M tokens/天，无需密钥',
    signupUrl: 'https://llm7.io',
    zeroCost: true,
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