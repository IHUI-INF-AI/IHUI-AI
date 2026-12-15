// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型上下文窗口索引(纯逻辑,2026-12-15 立)。
 *
 * 背景:同一个模型会同时登记在多个接入配置里(官方直连、OpenRouter、SwiftAPI、
 * 号池反代…)。旧目录聚合只取「第一条非零」,于是 SwiftAPI 行的 200K/0 会盖住
 * 官方直连行的 1M,用户看到的就是被截小的窗口。
 *
 * 本模块只做一件事:把每条配置**明确上报**的窗口按模型身份取最大值。
 * - 32000 是历史抓取占位值,`normalizeContextLength` 一律当未知;
 * - 小于 4096 的值是音频/审核模型字段误填,不参与聊天窗口;
 * - `auto/default/gmodel…` 这类路由别名没有版本号,不继承任何真实模型的窗口。
 *
 * 不按模型名字猜窗口:没有明确上报值的模型保持未知,由上层不展示。
 */
import { normalizeContextLength } from '@ihui/api-client/model-context-capacity'
import { poolModelIdentity } from './pool-model-identity.js'

export interface ModelContextRow {
  model_id: string | null
  provider_code: string | null
  context_length: number | string | null
}

/** 聊天模型的最小可信窗口。低于它的值通常是音频/审核模型的字段误填。 */
export const MIN_CONTEXT_WINDOW = 4_096

/** 路由别名没有版本号,不能把某个真实模型的窗口套到它头上。 */
function hasVersionMarker(id: string): boolean {
  return /\d/.test(id)
}

/**
 * 一条配置行能命中的身份键。
 *
 * 主键走 `poolModelIdentity`(与目录聚合完全同源);模型 id 带厂商命名空间时
 * (`moonshotai/kimi-k3.1-pro`、`xiaomi/mimo-v2.6-pro`),再补一个裸名键,
 * 让平台腿的 `swiftapi/kimi-k3.1-pro` 也能命中同一个模型。
 */
export function contextKeysForRow(
  row: ModelContextRow,
  knownVendorCodes?: ReadonlySet<string>,
): string[] {
  const modelId = (row.model_id ?? '').trim()
  if (!modelId || !hasVersionMarker(modelId)) return []
  const keys = new Set<string>()
  keys.add(poolModelIdentity(row.provider_code ?? '', modelId, knownVendorCodes).key)
  const slash = modelId.lastIndexOf('/')
  if (slash >= 0) {
    const bare = modelId.slice(slash + 1).trim()
    if (bare && bare !== modelId && hasVersionMarker(bare)) {
      keys.add(`|${bare.toLowerCase()}`)
    }
  }
  return [...keys]
}

/**
 * 把配置行折成 `模型身份键 → 最大明确上报窗口`。
 *
 * 纯函数,不碰数据库;测试直接喂行,避免为了验证一条聚合规则拉起连接池。
 */
export function buildContextIndex(
  rows: readonly ModelContextRow[],
  knownVendorCodes?: ReadonlySet<string>,
): Map<string, number> {
  const out = new Map<string, number>()
  for (const row of rows) {
    const raw =
      typeof row.context_length === 'number' ? row.context_length : Number(row.context_length)
    const contextLength = normalizeContextLength(raw)
    if (!contextLength || contextLength < MIN_CONTEXT_WINDOW) continue
    for (const key of contextKeysForRow(row, knownVendorCodes)) {
      const previous = out.get(key) ?? 0
      if (contextLength > previous) out.set(key, contextLength)
    }
  }
  return out
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
