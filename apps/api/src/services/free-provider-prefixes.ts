/**
 * 免费 provider 前缀清单（唯一真相源）。
 * 来源：ai-service 侧 llm_gateway.py 中标注为免费/无需 API Key 的 provider。
 * relay-billing-service.isFreeProvider 与 earnings-routes.isFreeProviderModel 均从此处取词表。
 */
export const FREE_PROVIDER_PREFIXES = [
  'cloudflare/',
  '@cf/',
  'github/',
  'huggingface/',
  'pollinations/',
  'llm7/',
  'ovh/',
  'aihorde/',
  'reka/',
  'routeway/',
  'bazaarlink/',
  'ainative/',
  'opencode/',
  'vercel/',
  'modal/',
  'inferencenet/',
  'nlpcloud/',
  'scaleway/',
  'alibaba-intl/',
] as const

/** 判断模型是否属于免费 provider（大小写不敏感前缀匹配）。 */
export function isFreeProviderModel(model: string): boolean {
  const m = model.toLowerCase()
  return FREE_PROVIDER_PREFIXES.some((p) => m.startsWith(p))
}
