// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * models.dev 目录原始拉取层（2026-12-20 立，单一真相源）。
 *
 * 价表解析（model-price-resolver.ts）与元数据回填（models-dev-metadata.ts）共用这一处
 * 「地址 + 请求 + 原始 JSON 形状约定」，端内不得再各自 fetch https://models.dev/api.json。
 * 只做拉取与形状约定，不做缓存 —— 缓存策略由消费方各自持有（价表每次现拉，元数据 6h 缓存）。
 */

export const MODELS_DEV_URL = process.env.MODELS_DEV_API_URL ?? 'https://models.dev/api.json'

export interface RawModelsDevModel {
  id?: string
  name?: string
  description?: string
  reasoning?: boolean
  tool_call?: boolean
  limit?: { context?: number; output?: number }
  cost?: { input?: number; output?: number }
}

export interface RawModelsDevProvider {
  id?: string
  name?: string
  models?: Record<string, RawModelsDevModel>
}

export type ModelsDevRawCatalog = Record<string, RawModelsDevProvider>

/** 拉取 models.dev 原始目录 JSON；HTTP 非 2xx / 非对象响应一律抛错（由调用方决定回退策略）。 */
export async function fetchModelsDevRaw(
  opts: { timeoutMs?: number } = {},
): Promise<ModelsDevRawCatalog> {
  const res = await fetch(MODELS_DEV_URL, {
    signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
    headers: { accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`models.dev HTTP ${res.status}`)
  const body = (await res.json()) as unknown
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('models.dev 返回非对象')
  }
  return body as ModelsDevRawCatalog
}