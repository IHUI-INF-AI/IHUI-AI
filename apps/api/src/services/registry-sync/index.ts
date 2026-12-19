// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { RegistrySourceType, RegistryUpstreamSource } from '@ihui/types'
import { githubAdapter } from './github-adapter.js'
import { npmAdapter } from './npm-adapter.js'
import { mcpMarketplaceAdapter } from './mcp-marketplace-adapter.js'
import { customRegistryAdapter } from './custom-registry-adapter.js'
import type { RawRegistryItem, RegistryAdapter, SyncOptions } from './types.js'

export * from './types.js'
export { githubAdapter, npmAdapter, mcpMarketplaceAdapter, customRegistryAdapter }

const ADAPTERS: Record<RegistryUpstreamSource, RegistryAdapter> = {
  github: githubAdapter,
  npm: npmAdapter,
  mcp_marketplace: mcpMarketplaceAdapter,
  custom: customRegistryAdapter,
}

/** 计算热度评分:stars + recent_releases * 10 + downloads 归一化(上限 500) */
export function calculateHeatScore(raw: RawRegistryItem): number {
  const stars = raw.meta?.stars ?? 0
  const recentReleases = raw.meta?.recentReleases ?? 0
  const downloads = raw.meta?.downloads ?? 0
  // downloads 归一化:每 100 周下载量 = 1 分,上限 500 分(避免超大包垄断热度)
  const downloadsScore = Math.min(downloads / 100, 500)
  return Math.round(stars + recentReleases * 10 + downloadsScore)
}

/** 计算质量评分:文档完整度(50)+ 维护活跃度(30)+ 兼容性(20) */
export function calculateQualityScore(raw: RawRegistryItem): number {
  const hasDoc = raw.meta?.hasDocumentation ? 50 : 0
  const lastCommit = raw.meta?.lastCommitAt ? new Date(raw.meta.lastCommitAt) : null
  const now = new Date()
  const daysSinceCommit = lastCommit
    ? Math.floor((now.getTime() - lastCommit.getTime()) / 86400000)
    : 999
  const maintenanceScore =
    daysSinceCommit < 30 ? 30 : daysSinceCommit < 90 ? 20 : daysSinceCommit < 365 ? 10 : 0
  const compatibilityScore = raw.tags.includes('stable') ? 20 : 10
  return hasDoc + maintenanceScore + compatibilityScore
}

/** 单次 源×类型 拉取的失败明细。 */
export interface RegistryFetchFailure {
  source: RegistryUpstreamSource
  type: RegistrySourceType
  error: string
}

/** 聚合拉取结果:失败必须随结果返回,不能压成"上游没有数据"。 */
export interface RegistryFetchResult {
  items: RawRegistryItem[]
  failures: RegistryFetchFailure[]
  /** 实际尝试的 源×类型 组合数,用于把"全部失败"与"真的没数据"分开。 */
  attempted: number
}

/** 拉取所有源(或指定源)的条目,单源失败不影响其他源;失败明细随结果返回 */
export async function fetchAllRawItems(
  sourceType?: RegistrySourceType,
  source?: RegistryUpstreamSource,
  options?: SyncOptions,
): Promise<RegistryFetchResult> {
  const sources: RegistryUpstreamSource[] = source
    ? [source]
    : ['github', 'npm', 'mcp_marketplace', 'custom']
  const types: RegistrySourceType[] = sourceType ? [sourceType] : ['mcp', 'skill', 'plugin']
  const results: RawRegistryItem[] = []
  const failures: RegistryFetchFailure[] = []
  let attempted = 0
  for (const s of sources) {
    const adapter = ADAPTERS[s]
    if (!adapter) continue
    for (const t of types) {
      attempted += 1
      try {
        const items = await adapter.fetch(t, options)
        results.push(...items)
      } catch (err) {
        const message = errorMessage(err)
        failures.push({ source: s, type: t, error: message })
        console.warn(
          `[registry-sync] adapter ${s} fetch ${t} failed (force=${options?.force ?? false}):`,
          message,
        )
      }
    }
  }
  return { items: results, failures, attempted }
}

/** 计算条目 payload 的 SHA-256(用于变更检测) */
export async function computePayloadHash(payload: Record<string, unknown>): Promise<string> {
  const text = JSON.stringify(payload)
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
