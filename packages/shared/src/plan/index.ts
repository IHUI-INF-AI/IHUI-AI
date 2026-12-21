// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Plan 模式跨端共享类型(2026-07-24 立, Plan 模式单一计划文档)。
 *
 * Plan 模式与 Spec 模式的差异:
 *  - Plan:单一计划文档(目标 + 修改范围 + 步骤),适用于中小型功能与模块级重构
 *  - Spec:三文件组(spec.md + tasks.md + checklist.md),适用于系统级重构与高质量项目
 *
 * 本模块定义 Plan 单文档数据模型,API 端点待后续补齐(目前 web 端可先用本地状态管理)。
 */

/** Plan 步骤状态 */
export type PlanStepStatus = 'pending' | 'in_progress' | 'completed' | 'blocked' | 'skipped'

/** Plan 优先级 */
export type PlanPriority = 'low' | 'medium' | 'high' | 'critical'

/** Plan 步骤 */
export interface PlanStep {
  id: string
  title: string
  description: string
  status: PlanStepStatus
  priority: PlanPriority
  order: number
  estimatedMinutes?: number
  completedAt?: string
  blockedReason?: string
  affectedFiles?: string[]
  verifyCommands?: string[]
}

/** Plan 文档 */
export interface PlanDocument {
  id: string
  title: string
  goal: string
  scope: string
  constraints: string
  steps: PlanStep[]
  status: 'draft' | 'active' | 'completed' | 'archived'
  createdAt: string
  updatedAt: string
  completedAt?: string
  authorId?: string
  tags?: string[]
}

/** 创建 Plan 请求 */
export interface PlanCreateInput {
  title: string
  goal: string
  scope: string
  constraints: string
  steps?: Array<Omit<PlanStep, 'id' | 'order'>>
  tags?: string[]
}

/** 更新 Plan 步骤请求 */
export interface PlanStepUpdateInput {
  status?: PlanStepStatus
  title?: string
  description?: string
  priority?: PlanPriority
  blockedReason?: string
  completedAt?: string
}

/** Plan 列表查询 */
export interface PlanListQuery {
  status?: PlanDocument['status']
  tag?: string
  limit?: number
  offset?: number
}

/** Plan 列表响应 */
export interface PlanListResponse {
  plans: PlanDocument[]
  total: number
}

/** Plan 进度统计 */
export interface PlanProgressStats {
  total: number
  completed: number
  inProgress: number
  blocked: number
  pending: number
  completionPercent: number
}

/**
 * 计划步骤状态/优先级下拉表(2026-09-22:label 改存 **i18n 键名**)
 *
 * 本包不能引 next-intl(被 web/RN/Taro 共用),所以只出键名,由消费方在组件内
 * `useTranslations('plan')(opt.labelKey)` 取词。曾经这里是中文常量 + 消费方直渲染,
 * 结果非中文界面下拉框全是中文,且扫描器按行计数无法下降。
 */
export const PLAN_STEP_STATUS_OPTIONS: Array<{
  value: PlanStepStatus
  labelKey: string
  color: string
}> = [
  { value: 'pending', labelKey: 'statusPending', color: 'bg-slate-100 text-slate-700' },
  { value: 'in_progress', labelKey: 'statusInProgress', color: 'bg-blue-100 text-blue-700' },
  { value: 'completed', labelKey: 'statusCompleted', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'blocked', labelKey: 'statusBlocked', color: 'bg-rose-100 text-rose-700' },
  { value: 'skipped', labelKey: 'statusSkipped', color: 'bg-amber-100 text-amber-700' },
]

/**
 * 步骤列表上移/下移一位（返回新数组；越界或取值缺失时原样返回，不抛错）。
 *
 * Web 的 PlanForm 与 RN 的 PlanFormScreen 曾各写一份逐字相同的 moveStep 闭包，
 * 两端一起演进必然漂移（比如一处改成 splice、另一处忘了边界），现收口到此，
 * 两端只保留一行 setSteps((s) => moveStepInList(s, i, dir))。
 */
/** 追加一个步骤到列表末尾（返回新数组，不修改原数组）。 */
export function addStepToList<T>(list: T[], step: T): T[] {
  return [...list, step]
}

/** 按下标移除步骤（越界时原样返回）。 */
export function removeStepFromList<T>(list: T[], index: number): T[] {
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return list
  return list.filter((_, idx) => idx !== index)
}

/** 按下标合并步骤字段（越界时原样返回，不修改原数组）。 */
export function updateStepInList<T>(list: T[], index: number, patch: Partial<T>): T[] {
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return list
  return list.map((step, idx) => (idx === index ? { ...step, ...patch } : step))
}

export function moveStepInList<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const target = index + dir
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  const a = next[index]
  const b = next[target]
  if (a === undefined || b === undefined) return list
  next[index] = b
  next[target] = a
  return next
}

/** 优先级元数据(labelKey 同上,由消费方取词) */
export const PLAN_PRIORITY_OPTIONS: Array<{
  value: PlanPriority
  labelKey: string
  color: string
}> = [
  { value: 'low', labelKey: 'priorityLow', color: 'bg-slate-100 text-slate-700' },
  { value: 'medium', labelKey: 'priorityMedium', color: 'bg-blue-100 text-blue-700' },
  { value: 'high', labelKey: 'priorityHigh', color: 'bg-amber-100 text-amber-700' },
  { value: 'critical', labelKey: 'priorityCritical', color: 'bg-rose-100 text-rose-700' },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface StepListHandlers<T> {
  moveStep: (index: number, dir: -1 | 1) => void
  removeStep: (index: number) => void
}

/** 构造步骤列表的移动/移除处理器。 */
export function makeStepListHandlers<T>(
  setSteps: (updater: (list: T[]) => T[]) => void,
): StepListHandlers<T> {
  return {
    moveStep: (index, dir) => setSteps((list) => moveStepInList(list, index, dir)),
    removeStep: (index) => setSteps((list) => removeStepFromList(list, index)),
  }
}
