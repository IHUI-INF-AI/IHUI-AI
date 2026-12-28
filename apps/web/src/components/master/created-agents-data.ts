// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的智能体」装配层：取数层 + 动作层 + 派生，组合成对外 ctx（组件只 import 这个入口）。 */
'use client'

import { useTranslations } from 'next-intl'

import { isTestDefinition } from './master-utils'
import type {} from './MasterAgentChatDrawer'
import { useCreatedAgentsSource } from './created-agents-source'
import type { CreatedAgentsSourceView } from './created-agents-source-contracts'
import { createLifecycleActions } from './created-agents-actions'
import { createDeleteActions } from './created-agents-delete-actions'

export function useCreatedAgents(className = '') {
  const t = useTranslations('createdAgentsActions')
  const tOps = useTranslations('createdAgentsOps')
  const src = useCreatedAgentsSource()

  const visibleDefinitions = src.definitions.filter((item) => !isTestDefinition(item.name))
  // 两个编辑器弹层共用同一份工具集：选项只认当前可见定义的并集，不另造清单。
  const knownToolOptions = Array.from(
    new Set(visibleDefinitions.flatMap((item) => item.tools)),
  ).sort()
  const hasDefinitions = visibleDefinitions.length > 0
  // 内置定义不属于任何个人，既不批量停，也不批量恢复。
  const selectableDefinitions = visibleDefinitions.filter((item) => !item.isBuiltin)
  const selectedCount = selectableDefinitions.filter((item) => src.selected.has(item.id)).length

  // 「全部」视图里，注册表项能直接操作：靠这份明细把 id 还原成带 version 的完整定义。
  // 自己的定义优先（刚编辑/启停过的最新），系统与他人可见定义用 /unified 补的缓存兜底。
  // 2026-12-14：先建这份表再建动作层 —— 批量启停要按 id 还原系统/团队定义，
  // 动作层拿不到它就只认得到自己的清单。
  const defById = new Map([
    ...Object.values(src.unifiedDetails).map((item) => [item.id, item] as const),
    ...src.definitions.map((item) => [item.id, item] as const),
  ])

  const lifecycle = createLifecycleActions(src, selectableDefinitions, defById, t)
  const deletion = createDeleteActions(src, tOps)

  return {
    ...src,
    ...lifecycle,
    ...deletion,
    className,
    visibleDefinitions,
    knownToolOptions,
    hasDefinitions,
    selectableDefinitions,
    selectedCount,
    defById,
  }
}

export type CreatedAgentsCtx = ReturnType<typeof useCreatedAgents>

/** 「我的智能体」同一份切页签动作：页头页签与回收站空态恢复入口共用，避免两处清状态逻辑漂移。 */
export function switchCreatedAgentsView(ctx: CreatedAgentsCtx, view: CreatedAgentsSourceView) {
  const changed = view !== ctx.view
  ctx.setView(view)
  ctx.setSelected(new Set())
  ctx.setBulkReceipt(null)
  if (changed) {
    // 切页签先收起上一页签的旧清单并进入读取态，避免「回收站」短暂挂着在用的卡片。
    ctx.setError('')
    ctx.clearDefinitions()
    ctx.setUpdatedAt(null)
    ctx.setLoading(true)
  }
}
