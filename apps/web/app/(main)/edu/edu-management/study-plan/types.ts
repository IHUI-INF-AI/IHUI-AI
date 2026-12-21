// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { EDU_TEACHER_PLAN_STATUSES } from '@ihui/types'
/* ─── Types ─── */

export interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
  createdAt: string
  updatedAt: string
}

export interface EduClass {
  id: string
  termId: string
  name: string
  grade: string | null
  createdAt: string
  updatedAt: string
}

export type PlanType = 'monthly' | 'weekly'
export type PlanStatus = (typeof EDU_TEACHER_PLAN_STATUSES)[number]

export interface StudyPlan {
  id: string
  title: string
  planType: PlanType
  classId: string
  termId: string
  startDate: string
  endDate: string
  description: string | null
  status: PlanStatus
  parentPlanId: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface PlanItem {
  id: string
  planId: string
  content: string
  objective: string | null
  notes: string | null
  dueDate: string | null
  studentId: string | null
  parentItemId: string | null
  completed: boolean
  completedAt: string | null
  sortOrder: number
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

/* ─── Constants ─── */

/** 取词键表:只存 eduStudyPlan 命名空间下的键名,渲染处 t(KEYS[x]) 取词 */
export const PLAN_TYPE_KEYS: Record<PlanType, string> = {
  monthly: 'planTypeMonthly',
  weekly: 'planTypeWeekly',
}

export const PLAN_STATUS_KEYS: Record<PlanStatus, string> = {
  draft: 'statusDraft',
  active: 'statusActive',
  completed: 'statusCompleted',
  archived: 'statusArchived',
}

export const PLAN_STATUS_VARIANTS: Record<PlanStatus, string> = {
  draft: 'bg-gray-200 text-gray-700 border-line-container-strong',
  active: 'bg-blue-100 text-blue-700',
  completed: 'bg-green-100 text-green-700',
  archived: 'bg-gray-100 text-gray-500 border-line-container',
}

export const STATUS_ORDER: PlanStatus[] = [...EDU_TEACHER_PLAN_STATUSES]

/* ─── Helpers ─── */

export function formatDateDisplay(dateStr: string): string {
  return dateStr.split('-').slice(0, 2).join('-')
}

export function formatDateFull(dateStr: string): string {
  return dateStr
}

export { formatDateKey as formatDate, getMonday } from '../calendar-date'

/* ─── Types for form data ─── */

export interface StudyPlanFormData {
  title: string
  planType: PlanType
  classId: string
  termId: string
  startDate: string
  endDate: string
  description: string
}

export const emptyPlanForm: StudyPlanFormData = {
  title: '',
  planType: 'monthly',
  classId: '',
  termId: '',
  startDate: '',
  endDate: '',
  description: '',
}

export interface PlanItemFormData {
  content: string
  objective: string
  dueDate: string
  notes: string
  completed: boolean
}

export const emptyItemForm: PlanItemFormData = {
  content: '',
  objective: '',
  dueDate: '',
  notes: '',
  completed: false,
}

/* ─── API response types ─── */

export interface CompletionStatsResponse {
  overallRate: number
  totalItems: number
  totalCompleted: number
  plans: Array<{
    planId: string
    planTitle: string
    planType: string
    status: string
    totalItems: number
    completedItems: number
    completionRate: number
  }>
}

export interface ProgressTimelineResponse {
  plan: { id: string; title: string; planType: string; startDate: string; endDate: string }
  totalItems: number
  completedItems: number
  completionRate: number
  timeline: Array<{
    date: string
    items: Array<{ id: string; content: string; completedAt: string }>
  }>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
