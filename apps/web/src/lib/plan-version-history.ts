// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Plan 历史版本(按"轮")快照 / 对比纯逻辑(D93)。
 *
 * 核心算法真相源：@ihui/shared/plan/plan-version-core；本文件仅做 web 端适配：
 * 中文字段描述映射 + localStorage 持久化(带 SSR 内存兜底)。
 */

import {
  appendVersion as appendVersionCore,
  diffPlanVersions as diffPlanVersionsCore,
  isValidVersionSnapshot,
  PLAN_VERSION_STORAGE_PREFIX,
  snapshotPlan as snapshotPlanCore,
  shouldRecordVersion as shouldRecordVersionCore,
  type PlanStepChange as SharedPlanStepChange,
  type PlanStepFieldKey,
  type PlanStructureLike,
  type PlanVersionDiffSummary,
  type PlanVersionSnapshot as SharedPlanVersionSnapshot,
} from '@ihui/shared/plan/plan-version-core'

export type {
  PlanStepChangeKind,
  PlanVersionDiffSummary,
  PlanVersionStepSnapshot,
} from '@ihui/shared/plan/plan-version-core'
export {
  PLAN_VERSION_MAX_KEPT,
  PLAN_VERSION_STORAGE_PREFIX,
} from '@ihui/shared/plan/plan-version-core'
export { signatureOf } from '@ihui/shared/plan/plan-version-core'

/** 一轮版本快照(web 端 label 必填) */
export interface PlanVersionSnapshot extends SharedPlanVersionSnapshot {
  label: string
}

export interface PlanStepChange {
  kind: SharedPlanStepChange['kind']
  stepId: string
  title: string
  detail: string
}

export interface PlanVersionDiffResult {
  fromVersion: number
  toVersion: number
  goalChanged: boolean
  scopeChanged: boolean
  changes: PlanStepChange[]
  summary: PlanVersionDiffSummary
}

/** 为当前 plan 构造一轮快照(不落盘,调用方决定是否 append) */
export function snapshotPlan(
  plan: PlanStructureLike,
  version: number,
  label?: string,
): PlanVersionSnapshot {
  return {
    ...snapshotPlanCore(plan, version, label),
    label: label ?? `第 ${version} 轮`,
  }
}

/** 上一版与当前 plan 结构不一致即应记一版 */
export function shouldRecordVersion(
  prev: PlanVersionSnapshot | null,
  plan: PlanStructureLike,
): boolean {
  return shouldRecordVersionCore(prev, plan)
}

/** 追加一版(去重相邻同签名 + 截断上限),返回新历史(不变更入参) */
export function appendVersion(
  history: PlanVersionSnapshot[],
  snapshot: PlanVersionSnapshot,
): PlanVersionSnapshot[] {
  return appendVersionCore(history, snapshot)
}

const FIELD_LABELS: Record<PlanStepFieldKey, string> = {
  title: '标题',
  description: '描述',
  status: '状态',
  priority: '优先级',
  order: '排序',
}

function detailOf(change: SharedPlanStepChange): string {
  if (change.kind === 'removed') return '本轮已删除'
  if (change.kind === 'added') return '本轮新增'
  if (change.kind === 'unchanged') return '无变化'
  return `变化字段:${change.fields.map((field) => FIELD_LABELS[field]).join('、')}`
}

/** 跨版本 diff:按步骤 id 对齐,目标/范围变化单独标记 */
export function diffPlanVersions(
  from: PlanVersionSnapshot,
  to: PlanVersionSnapshot,
): PlanVersionDiffResult {
  const base = diffPlanVersionsCore(from, to)
  return {
    ...base,
    changes: base.changes.map((change) => ({
      kind: change.kind,
      stepId: change.stepId,
      title: change.title,
      detail: detailOf(change),
    })),
  }
}

/** localStorage 键(声明:持久化仅用此键,不碰其他 store 的键) */
function storageKeyFor(planId: string): string {
  return `${PLAN_VERSION_STORAGE_PREFIX}${planId}`
}

/** SSR 安全的内存兜底(Window 不可用 / localStorage 抛错时用) */
const memoryFallback = new Map<string, PlanVersionSnapshot[]>()

function isValidSnapshot(value: unknown): value is PlanVersionSnapshot {
  return isValidVersionSnapshot(value)
}

/** 读取某计划的版本历史(SSR 下返回内存兜底,无记录返回空数组 = 空态) */
export function loadPlanVersions(planId: string): PlanVersionSnapshot[] {
  if (typeof window === 'undefined') return memoryFallback.get(storageKeyFor(planId)) ?? []
  try {
    const raw = window.localStorage.getItem(storageKeyFor(planId))
    if (raw === null) return memoryFallback.get(storageKeyFor(planId)) ?? []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isValidSnapshot)
  } catch {
    return memoryFallback.get(storageKeyFor(planId)) ?? []
  }
}

/** 持久化某计划的版本历史(同步写内存兜底,localStorage 失败不抛错) */
export function savePlanVersions(planId: string, history: PlanVersionSnapshot[]): void {
  memoryFallback.set(storageKeyFor(planId), history)
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKeyFor(planId), JSON.stringify(history))
  } catch {
    // 配额不足或隐私模式:内存兜底已写,本轮可用,下轮重建
  }
}
