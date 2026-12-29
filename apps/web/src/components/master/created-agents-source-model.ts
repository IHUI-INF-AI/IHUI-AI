// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { AgentCreateDraft } from './MasterAgentCreateForm'
import type { AgentDefinitionView } from './created-agents-card-meta'
import type { UnifiedAgentItem } from './master-types'

/**
 * 补齐「全部（三套）」里注册表条目的明细目标：
 * 注册表条目按自身 id 补；工作台条目按它指向的 definitionId 补。
 * 后者保证注册表那一腿降级或分页没带上时，已接调度的工作台行仍能直接开对话。
 */
export function collectUnifiedDetailTargets(items: UnifiedAgentItem[]) {
  const targets = new Map<string, string | null>()
  for (const item of items) {
    if (item.source === 'registry') targets.set(item.id, item.updatedAt)
    else if (item.source === 'workspace' && item.definitionId) {
      // 注册表那一条若也在清单里，保留它的 updatedAt 以便定义变更后刷新；
      // 只有清单缺这一条时才用 null 兜底补详情。
      if (!targets.has(item.definitionId)) targets.set(item.definitionId, null)
    }
  }
  return targets
}

/** 只挑缓存缺失或 updatedAt 变过的明细细项；失败过的 60 秒内不重复打。 */
export function staleUnifiedDetailIds(
  targets: Map<string, string | null>,
  cached: Record<string, AgentDefinitionView>,
  triedAt: Record<string, number>,
  now: number,
): string[] {
  return [...targets.entries()]
    .filter(([id, updatedAt]) => {
      const hit = cached[id]
      if (hit && (updatedAt === null || hit.updatedAt === updatedAt)) return false
      return now - (triedAt[id] ?? 0) >= 60_000
    })
    .map(([id]) => id)
}

/** 新建智能体请求体：机器名由 masterAgentSlug 统一生成，团队范围才带 teamId。 */
export function buildCreateAgentPayload(draft: AgentCreateDraft, slug: string) {
  const displayName = draft.displayName.trim()
  return {
    scope: draft.scope,
    name: slug,
    displayName,
    description: draft.description.trim() || undefined,
    role: draft.role || 'custom',
    model: draft.model.trim() || null,
    tools: draft.tools,
    skills: draft.skills,
    systemPrompt: draft.systemPrompt.trim() || undefined,
    teamId: draft.scope === 'team' && draft.teamId ? draft.teamId : null,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
