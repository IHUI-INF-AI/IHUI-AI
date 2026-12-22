// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent 计划「最近查看」统一存取(2026-12-22)。
 * 计划工作台新建/审批后写入,进度页读取,避免用户在进度页手动抄 plan_id。
 * 两页共用同一份键与数据形状,禁止各写一套 localStorage 读写。
 */

export interface RecentPlanEntry {
  plan_id: string
  goal: string
  status: string
  done: number
  total: number
  at: string
}

export const AGENT_PLAN_RECENT_KEY = 'agentPlan.recent.v1'
const MAX_RECENT = 20

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

export function loadRecentPlans(): RecentPlanEntry[] {
  if (!hasStorage()) return []
  try {
    const raw = window.localStorage.getItem(AGENT_PLAN_RECENT_KEY)
    const arr: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(arr)) return []
    return arr
      .filter(
        (item): item is RecentPlanEntry =>
          !!item &&
          typeof item === 'object' &&
          typeof (item as RecentPlanEntry).plan_id === 'string' &&
          (item as RecentPlanEntry).plan_id.length > 0,
      )
      .slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

function writeRecent(list: RecentPlanEntry[]): RecentPlanEntry[] {
  const next = list.slice(0, MAX_RECENT)
  if (hasStorage()) {
    try {
      window.localStorage.setItem(AGENT_PLAN_RECENT_KEY, JSON.stringify(next))
    } catch {
      /* 忽略存储失败 */
    }
  }
  return next
}

/** 新增或置顶一条计划记录,返回更新后的列表 */
export function recordRecentPlan(entry: RecentPlanEntry): RecentPlanEntry[] {
  const prev = loadRecentPlans()
  return writeRecent([entry, ...prev.filter((p) => p.plan_id !== entry.plan_id)])
}

/** 原地更新计划状态(不改更新时间排序),返回更新后的列表 */
export function patchRecentPlan(
  planId: string,
  patch: Partial<Pick<RecentPlanEntry, 'status' | 'done' | 'total' | 'goal'>>,
): RecentPlanEntry[] {
  const prev = loadRecentPlans()
  return writeRecent(prev.map((p) => (p.plan_id === planId ? { ...p, ...patch } : p)))
}
