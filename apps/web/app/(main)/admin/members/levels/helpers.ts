// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ExportColumn } from '@/lib/export-utils'
import type { FormState } from './types'

export const PAGE_SIZE = 10

export interface FieldConfig {
  key: string
  label: string
  required?: boolean
}

export interface VipCrudConfig {
  resource: string
  perm: string
  fields: FieldConfig[]
  searchFields: { key: string; label: string }[]
  dateFields: { key: string; label: string }[]
  allKeys: string[]
  labels: Record<string, string>
  empty: FormState
  exportColumns: ExportColumn[]
  exportName: string
  exportMode: 'api' | 'list'
  enabled?: boolean
}

export const LEVEL_RESOURCE = '/api/admin/auth-vip-level'
export const LEVEL_PERM = 'ai:vip_level'
export const LEVEL_FIELDS: FieldConfig[] = [
  { key: 'title', label: 'fieldTitle', required: true },
  { key: 'level', label: 'fieldLevel', required: true },
  { key: 'remark', label: 'fieldRemark', required: true },
  { key: 'progress', label: 'fieldProgress', required: true },
  { key: 'model1', label: 'fieldModel1', required: true },
  { key: 'model2', label: 'fieldModel2', required: true },
  { key: 'creator', label: 'fieldCreator' },
]
export const LEVEL_SEARCH: { key: string; label: string }[] = [
  { key: 'title', label: 'fieldTitle' },
  { key: 'level', label: 'fieldLevel' },
  { key: 'progress', label: 'fieldProgress' },
  { key: 'model1', label: 'fieldModel1' },
]
export const LEVEL_DATE_FIELDS: { key: string; label: string }[] = [
  { key: 'createdTime', label: 'fieldCreatedTime' },
]
export const LEVEL_ALL_KEYS = [
  ...LEVEL_FIELDS.map((f) => f.key),
  ...LEVEL_DATE_FIELDS.map((d) => d.key),
]
export const LEVEL_LABELS: Record<string, string> = Object.fromEntries(
  [...LEVEL_FIELDS, ...LEVEL_DATE_FIELDS].map((f) => [f.key, f.label]),
)
export const LEVEL_EMPTY: FormState = Object.fromEntries(LEVEL_ALL_KEYS.map((k) => [k, '']))
export function buildLevelExport(t: (key: string) => string): ExportColumn[] {
  return [
    { key: 'id', title: 'ID' },
    ...LEVEL_ALL_KEYS.map((k) => ({ key: k, title: t(LEVEL_LABELS[k] ?? '') })),
  ]
}

export const USER_RESOURCE = '/api/admin/auth-user-vip'
export const USER_PERM = 'ai:user_vip'
export const USER_FIELDS: FieldConfig[] = [
  { key: 'userId', label: 'fieldUserId' },
  { key: 'openId', label: 'fieldOpenId', required: true },
  { key: 'vipId', label: 'fieldVipId', required: true },
  { key: 'progress', label: 'fieldProgress', required: true },
  { key: 'creator', label: 'fieldCreator' },
]
export const USER_SEARCH: { key: string; label: string }[] = [
  { key: 'userId', label: 'fieldUserId' },
  { key: 'openId', label: 'fieldOpenId' },
  { key: 'vipId', label: 'fieldVipId' },
  { key: 'progress', label: 'fieldProgress' },
]
export const USER_DATE_FIELDS: { key: string; label: string }[] = [
  { key: 'createdTime', label: 'fieldCreatedTime' },
]
export const USER_ALL_KEYS = [
  ...USER_FIELDS.map((f) => f.key),
  ...USER_DATE_FIELDS.map((d) => d.key),
]
export const USER_LABELS: Record<string, string> = Object.fromEntries(
  [...USER_FIELDS, ...USER_DATE_FIELDS].map((f) => [f.key, f.label]),
)
export const USER_EMPTY: FormState = Object.fromEntries(USER_ALL_KEYS.map((k) => [k, '']))
export function buildUserExport(t: (key: string) => string): ExportColumn[] {
  return [
    { key: 'id', title: 'ID' },
    ...USER_ALL_KEYS.map((k) => ({ key: k, title: t(USER_LABELS[k] ?? '') })),
  ]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠