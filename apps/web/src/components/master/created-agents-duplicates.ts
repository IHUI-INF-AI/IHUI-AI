// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 同名智能体整理（2026-12-24）：
 *
 * 「我的智能体」里同名的定义会越积越多（例如 13 个「数据助手」），
 * 总管选人分不清、人也找不到该派给谁。这里只做纯计算，不发起任何动作：
 *  - 同名按去首尾空白、合并连续空白、忽略大小写归组；
 *  - 每组保留最值得留下的 1 个：启用优先 → 累计派活多优先 → 最近更新优先；
 *  - 其余 id 作为「可整理项」返回，由界面一键选中后交给现有批量停用链路；
 *    删除仍逐个走预检与审批，不在这里开放批量删除。
 */
import type { AgentDefinitionView } from './created-agents-card-meta'

export interface DuplicateAgentGroup {
  name: string
  keepId: string
  extraIds: string[]
}

export interface DuplicateAgentSummary {
  groupCount: number
  extraIds: string[]
  groups: DuplicateAgentGroup[]
}

export function normalizeAgentNameKey(name: string): string {
  return (name || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function compareKeepPriority(a: AgentDefinitionView, b: AgentDefinitionView): number {
  const activeA = a.status === 'active' ? 1 : 0
  const activeB = b.status === 'active' ? 1 : 0
  if (activeA !== activeB) return activeB - activeA
  const runsA = a.stats?.runsTotal ?? 0
  const runsB = b.stats?.runsTotal ?? 0
  if (runsA !== runsB) return runsB - runsA
  const updatedA = Number.isFinite(Date.parse(a.updatedAt)) ? Date.parse(a.updatedAt) : 0
  const updatedB = Number.isFinite(Date.parse(b.updatedAt)) ? Date.parse(b.updatedAt) : 0
  if (updatedA !== updatedB) return updatedB - updatedA
  return compareIds(a.id, b.id)
}

export function findDuplicateAgentSummary(
  items: readonly AgentDefinitionView[],
): DuplicateAgentSummary {
  const byName = new Map<string, AgentDefinitionView[]>()
  for (const item of items) {
    if (item.isBuiltin) continue
    const key = normalizeAgentNameKey(item.displayName || item.name)
    if (!key) continue
    const existing = byName.get(key)
    if (existing) existing.push(item)
    else byName.set(key, [item])
  }

  const groups: DuplicateAgentGroup[] = []
  for (const members of byName.values()) {
    if (members.length < 2) continue
    const ranked = [...members].sort(compareKeepPriority)
    const keep = ranked[0]
    if (!keep) continue
    groups.push({
      name: keep.displayName || keep.name,
      keepId: keep.id,
      extraIds: ranked.slice(1).map((item) => item.id),
    })
  }

  groups.sort(
    (a, b) =>
      b.extraIds.length - a.extraIds.length ||
      a.name.localeCompare(b.name) ||
      compareIds(a.keepId, b.keepId),
  )
  return {
    groupCount: groups.length,
    extraIds: groups.flatMap((group) => group.extraIds),
    groups,
  }
}