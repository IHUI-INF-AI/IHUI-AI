// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关模型列表拉取（2026-12-20 立，CLI 与 TUI 共用，单一真相源）。
 * GET <base>/v1/models，兼容 { data: [...] } / { models: [...] } / 纯数组三种响应形状。
 */
export async function fetchGatewayModels(base, key) {
  const url = `${String(base).replace(/\/+$/, '')}/v1/models`
  const headers = { Accept: 'application/json' }
  if (key) headers.Authorization = `Bearer ${key}`
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const err = new Error(`GET ${url} 失败: HTTP ${res.status} ${text.slice(0, 200)}`)
    err.status = res.status
    throw err
  }
  const json = await res.json()
  const list = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.models)
        ? json.models
        : []
  return list
    .map((m) => ({ id: typeof m === 'string' ? m : String(m?.id ?? m?.name ?? '') }))
    .filter((m) => m.id)
}

/** 模型选择器的搜索过滤(对标 Magpie 模型选择器搜索):大小写不敏感的 id 子串匹配;空关键词原样返回。 */
export function filterGatewayModels(models, search) {
  const kw = typeof search === 'string' ? search.trim().toLowerCase() : ''
  if (!kw) return models
  return models.filter((m) => String(m?.id ?? '').toLowerCase().includes(kw))
}

/** 模型选择器的分组:按 id 第一个 `/` 前缀分组(如 group/、auto/、anthropic/),无前缀归「其他」。保持首次出现顺序。 */
export function groupGatewayModels(models) {
  const groups = new Map()
  for (const m of models) {
    const id = String(m?.id ?? '')
    const slash = id.indexOf('/')
    const group = slash > 0 ? id.slice(0, slash) : '其他'
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(m)
  }
  return [...groups.entries()].map(([group, items]) => ({ group, models: items }))
}
