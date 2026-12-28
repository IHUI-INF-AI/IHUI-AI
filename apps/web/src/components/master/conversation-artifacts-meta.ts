// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 当前对话产物的类型、种类文案与取数封装（2026-12-10 O76 第十五刀），从面板原样抽出。 */
'use client'

import { FileText, Presentation, Table2, Video } from 'lucide-react'

import type { ArtifactStatus, DeliverableKind } from '@ihui/shared/artifact'
import { formatDateTimeFields } from '@/lib/format'

export interface ConversationArtifact {
  id: string
  kind: DeliverableKind
  name: string
  version: number
  created_at: string
  /** v2 更新后的真实时间；缺省兼容旧数据时回退 created_at。 */
  updated_at?: string
  status?: ArtifactStatus
  session_id: string
  payload_ref: string
  agent_name: string
  run_id: string | null
  run_status: string | null
  parent_run_id: string | null
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

export const KIND_LABEL_KEYS: Record<DeliverableKind, string> = {
  html_report: 'kindHtmlReport',
  slides: 'kindSlides',
  sheet: 'kindSheet',
  doc: 'kindDoc',
  video_ref: 'kindVideoRef',
}

export const KIND_ICONS = {
  html_report: FileText,
  slides: Presentation,
  sheet: Table2,
  doc: FileText,
  video_ref: Video,
} as const

export const KIND_CLASSES: Record<DeliverableKind, string> = {
  html_report: 'bg-master-violet-soft text-master-violet',
  slides: 'bg-master-blue-soft text-master-blue',
  sheet: 'bg-master-green-soft text-master-green',
  doc: 'bg-master-soft-3 text-master-ink-muted',
  video_ref: 'bg-master-orange-soft text-master-gold',
}

export function timeText(iso: string): string {
  return formatDateTimeFields(
    iso,
    { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' },
    { locale: 'zh-CN', empty: '' },
  )
}

export async function api<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}
