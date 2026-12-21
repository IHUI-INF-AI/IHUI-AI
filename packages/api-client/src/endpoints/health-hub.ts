// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 健康板块端点：健康档案、指标记录、设备批量同步与结构健康问答。
 * 路由与后端 `apps/api/src/routes/user/health-routes.ts` 对齐，统一经共享传输层处理鉴权与错误。
 */
import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'

export type HealthMetricKey =
  | 'weight'
  | 'systolic'
  | 'diastolic'
  | 'heart_rate'
  | 'blood_glucose'
  | 'sleep_hours'
  | 'steps'
  | 'temperature'
  | 'spo2'
  | 'waist_cm'
  | 'water_ml'
  | 'mood'
  | 'symptom'

export type HealthRecordSource =
  'manual' | 'ai_chat' | 'health_connect' | 'healthkit' | 'wearable' | 'import'

export type HealthMetricStatus = 'low' | 'normal' | 'high' | 'unknown'

export interface HealthRecord {
  id: string
  metric: HealthMetricKey
  value: number | null
  valueText: string | null
  unit: string
  measuredAt: string
  source: HealthRecordSource
  note: string | null
  createdAt?: string
}

export interface HealthProfile {
  heightCm: number | null
  birthYear: number | null
  sex: 'male' | 'female' | 'other' | null
  bloodType: string | null
  allergies: string | null
  chronicConditions: string | null
  medications: string | null
  familyHistory: string | null
  updatedAt?: string
}

export interface HealthMetricSummary {
  metric: HealthMetricKey
  latest: HealthRecord | null
  avg7d: number | null
  avg30d: number | null
  count30d: number
  status: HealthMetricStatus
}

export interface HealthAlert {
  metric: HealthMetricKey
  level: 'info' | 'warn'
  value: number
  text: string
}

export interface HealthSummary {
  generatedAt: string
  metrics: HealthMetricSummary[]
  alerts: HealthAlert[]
  recordCount: number
}

export interface HealthOverviewResult {
  profile: HealthProfile
  records: HealthRecord[]
  summary: HealthSummary
  reports?: HealthReport[]
  historyRecordCount: number
  days: number
}

export interface HealthReportMetricSnapshot {
  metric: HealthMetricKey
  value: number
  unit: string
  status: HealthMetricStatus
  measuredAt: string
}

export interface HealthReportSymptomItem {
  text: string
  measuredAt: string
  source: HealthRecordSource
}

export interface HealthReportDeepItem {
  title: string
  detail: string
}

/** 与 `@ihui/shared/health` 的 `HealthReportDeepAnalysis` 字段保持一致。 */
export interface HealthReportDeepAnalysis {
  summary: string
  patternAnalysis: string[]
  possibleDirections: HealthReportDeepItem[]
  redFlags: string[]
  actionPlan: HealthReportDeepItem[]
  informationGaps: string[]
  doctorQuestions: string[]
}

export interface HealthReport {
  id: string
  createdAt: string
  version: 1
  kind: 'ai' | 'local'
  question: string
  answer: string
  model: string | null
  structureName: string | null
  alerts: string[]
  symptoms: HealthReportSymptomItem[]
  metrics: HealthReportMetricSnapshot[]
  profileNotes: string[]
  advice: string[]
  /** 旧报告由后端解析为 null；新报告为结构化深度分析，页面据此渲染深度分区。 */
  deep: HealthReportDeepAnalysis | null
}

export interface HealthRecordInput {
  metric: HealthMetricKey
  value?: number | null
  valueText?: string | null
  measuredAt: string
  source?: HealthRecordSource
  externalId?: string | null
  note?: string | null
}

export interface HealthChatSelection {
  kind: 'anatomy' | 'meridian' | 'fascia'
  id: string
}

export interface HealthChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface HealthChatInput {
  message: string
  selection?: HealthChatSelection | null
  history?: HealthChatMessage[]
}

export interface HealthChatResult {
  content: string
  model: string
  autoRecorded?: boolean
  autoRecordId?: string
  autoReported?: boolean
  reportId?: string
}

export interface HealthBatchResult {
  synced: number
  rejected: Array<{ index: number; message: string }>
}

/** 获取健康总览 — GET /api/health/overview?days=30 */
export async function getHealthOverview(days = 30): Promise<ApiResult<HealthOverviewResult>> {
  return fetchApi<HealthOverviewResult>(
    `/api/health/overview?days=${encodeURIComponent(String(days))}`,
  )
}

/** 更新健康档案 — PUT /api/health/profile */
export async function updateHealthProfile(
  profile: Partial<Omit<HealthProfile, 'updatedAt'>>,
): Promise<ApiResult<{ profile: HealthProfile }>> {
  return fetchApi<{ profile: HealthProfile }>('/api/health/profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  })
}

/** 新增一条健康记录 — POST /api/health/records */
export async function createHealthRecord(
  input: HealthRecordInput,
): Promise<ApiResult<{ record: HealthRecord }>> {
  return fetchApi<{ record: HealthRecord }>('/api/health/records', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 批量同步设备健康记录 — POST /api/health/records/batch */
export async function batchHealthRecords(input: {
  source?: HealthRecordSource
  records: HealthRecordInput[]
}): Promise<ApiResult<HealthBatchResult>> {
  return fetchApi<HealthBatchResult>('/api/health/records/batch', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 删除一条健康记录 — DELETE /api/health/records/:id */
export async function deleteHealthRecord(id: string): Promise<ApiResult<{ deleted: true }>> {
  return fetchApi<{ deleted: true }>(`/api/health/records/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

/** 获取最近 AI 健康报告 — GET /api/health/reports?limit=20 */
export async function getHealthReports(limit = 20): Promise<ApiResult<{ list: HealthReport[] }>> {
  return fetchApi<{ list: HealthReport[] }>(
    `/api/health/reports?limit=${encodeURIComponent(String(limit))}`,
  )
}

/** 删除一份 AI 健康报告 — DELETE /api/health/reports/:id */
export async function deleteHealthReport(id: string): Promise<ApiResult<{ deleted: true }>> {
  return fetchApi<{ deleted: true }>(`/api/health/reports/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

/** 健康智能体对话 — POST /api/health/chat */
export async function healthChat(input: HealthChatInput): Promise<ApiResult<HealthChatResult>> {
  return fetchApi<HealthChatResult>('/api/health/chat', {
    method: 'POST',
    // 后端一次模型调用最长等待 120s（超时还会落本地深度报告），客户端默认 30s
    // 会提前中断并把正常的长回答误判为超时；统一给 135s 留出服务端兜底落库余量。
    timeoutMs: 135_000,
    body: JSON.stringify(input),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
