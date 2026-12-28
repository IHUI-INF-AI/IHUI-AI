// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的任务」运行账本的派发层级与测试噪音判定（2026-12-16 上收，单一真相源）。
 *
 * Web 与 mobile-rn 的宿主都从同一份账本里挑「总管派发」父任务、按对话任务序号排子任务，
 * 并过滤掉测试定义/e2e 目标，避免各写一份导致两端看到不同的层级。
 */
import { TERMINAL_RUN_STATUSES } from './contracts'
import { isTestDefinition, type MasterHierarchyView, type MasterRunView } from './view'

const TERMINAL = new Set<string>(TERMINAL_RUN_STATUSES)

/** 只按「定义名是测试」或「目标是 e2e」过滤，绝不误伤正常任务。 */
export function isMasterTaskNoise(run: MasterRunView): boolean {
  return isTestDefinition(run.definitionName) || /\be2e[-_]/i.test(run.goal)
}

/** 最新一个「总管派发」父任务：带 masterSessionId 且不在终点态，或最近创建的那个。 */
export function latestHierarchyParent(runs: MasterRunView[]): MasterRunView | null {
  const candidates = runs.filter(
    (run) => run.metadata?.hierarchy === 'master' || run.metadata?.masterSessionId,
  )
  if (candidates.length === 0) return null
  const active = candidates.filter((run) => !TERMINAL.has(run.status))
  if (active.length > 0) return active[0] ?? null
  return candidates[0] ?? null
}

/** 某个父任务拆出的子任务，按对话任务序号（缺省 99）再按创建时间排序。 */
export function hierarchyChildrenOf(
  runs: MasterRunView[],
  parent: MasterRunView,
): MasterRunView[] {
  return runs
    .filter((run) => run.parentRunId === parent.id)
    .sort(
      (a, b) =>
        ((a.metadata?.conversationTaskIndex ?? 99) as number) -
          ((b.metadata?.conversationTaskIndex ?? 99) as number) ||
        a.createdAt.localeCompare(b.createdAt),
    )
}

/** 这组派发是不是已经全部跑完（父与所有子都在终态），跑完才允许收起记录。 */
export function isHierarchyFinished(hierarchy: MasterHierarchyView): boolean {
  if (!TERMINAL.has(hierarchy.parent.status)) return false
  return hierarchy.children.every((child) => TERMINAL.has(child.run.status))
}

/** 取完整派发层级（父任务 + 子任务列表）；没有候任父任务时回 null。 */
export function buildRunHierarchy(runs: MasterRunView[]): MasterHierarchyView | null {
  const parent = latestHierarchyParent(runs)
  if (!parent) return null
  return {
    parent,
    children: hierarchyChildrenOf(runs, parent).map((run) => ({ run, steps: [] })),
  }
}

export type { MasterHierarchyView }
