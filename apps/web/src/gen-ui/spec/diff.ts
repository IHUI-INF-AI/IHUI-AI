// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 发布前后的 spec 差异摘要（第十三轮安全阀）
 *
 * 设计目标：不是做代码 diff，而是让「AI 生成 → 覆盖生产」这一步有一个人能看懂的
 * 确认清单。所有判断都是纯函数，不读配置库、不调模型；AI 页只负责展示和阻止未确认发布。
 */

import type { CrudSpec, SpecColumn, SpecFormField } from './schema'

export type SpecDiffStatus = 'new' | 'same' | 'changed'

export interface SpecDiffSummary {
  status: SpecDiffStatus
  changes: string[]
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function labelOf(label?: { fallback?: string; key?: string }): string {
  return label?.fallback ?? label?.key ?? ''
}

function describeAdded(
  prefix: string,
  item: { key?: string; id?: string; label?: { fallback?: string; key?: string } },
): string {
  const key = item.key ?? item.id ?? ''
  const label = item.label ? `（${labelOf(item.label)}）` : ''
  return `新增${prefix}：${key}${label}`
}

function describeRemoved(prefix: string, key: string): string {
  return `移除${prefix}：${key}`
}

function diffKeys<T extends { key: string }>(
  prev: T[],
  next: T[],
  prefix: string,
  changes: string[],
): void {
  const prevMap = new Map(prev.map((item) => [item.key, item]))
  const nextMap = new Map(next.map((item) => [item.key, item]))
  for (const [key, item] of nextMap) {
    const old = prevMap.get(key)
    if (!old) {
      changes.push(describeAdded(prefix, item))
    } else if (!same(old, item)) {
      changes.push(`${prefix}定义变化：${key}`)
    }
  }
  for (const key of prevMap.keys()) {
    if (!nextMap.has(key)) changes.push(describeRemoved(prefix, key))
  }
}

/** 比较上一版（生产）与本次候选；prev=null 表示新页面，不需要覆盖确认 */
export function diffSpecs(prev: CrudSpec | null, next: CrudSpec): SpecDiffSummary {
  if (!prev) {
    return {
      status: 'new',
      changes: ['新页面：生产库中还没有同名 spec，发布不会覆盖任何既有配置'],
    }
  }

  if (same(prev, next)) return { status: 'same', changes: [] }

  const changes: string[] = []

  if (prev.title.fallback !== next.title.fallback) {
    changes.push(`标题：${prev.title.fallback} → ${next.title.fallback}`)
  }
  if (prev.primaryKey !== next.primaryKey) {
    changes.push(`主键：${prev.primaryKey} → ${next.primaryKey}`)
  }
  if (prev.list.capability !== next.list.capability) {
    changes.push(`列表能力：${prev.list.capability} → ${next.list.capability}`)
  }
  if (!same(prev.permission, next.permission)) {
    changes.push(`权限点：${prev.permission ?? '无'} → ${next.permission ?? '无'}`)
  }

  diffKeys<SpecColumn>(prev.columns, next.columns, '列', changes)
  diffKeys<SpecFormField>(prev.form.fields, next.form.fields, '表单字段', changes)

  const prevActions = new Map(prev.actions.map((action) => [action.id, action]))
  const nextActions = new Map(next.actions.map((action) => [action.id, action]))
  for (const [id, action] of nextActions) {
    const old = prevActions.get(id)
    if (!old) changes.push(describeAdded('动作', action))
    else if (!same(old, action)) changes.push(`动作定义变化：${id}`)
  }
  for (const id of prevActions.keys()) {
    if (!nextActions.has(id)) changes.push(describeRemoved('动作', id))
  }

  if (!same(prev.filters, next.filters)) {
    changes.push(`筛选器变化：${prev.filters.length} → ${next.filters.length}`)
  }
  if (!same(prev.pagination, next.pagination)) {
    changes.push('分页配置变化')
  }
  if (!same(prev.texts, next.texts)) {
    changes.push('页面文案变化')
  }

  return {
    status: 'changed',
    changes: changes.length > 0 ? changes.slice(0, 12) : ['其他配置变化'],
  }
}

/** 给页面上的短标签用 */
export function summarizeDiff(summary: SpecDiffSummary): string {
  if (summary.status === 'new') return '新页面，可直接发布'
  if (summary.status === 'same') return '与生产版本一致'
  return `检测到 ${summary.changes.length} 处变化，需要确认后覆盖`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
