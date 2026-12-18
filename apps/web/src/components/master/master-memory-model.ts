// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 总管记忆面板的共享类型与小工具（2026-12-18 从 MasterMemoryPanel.tsx 拆出）。 */

import type { MemoryEntry, MemoryLayerItem, MemoryLayerKey } from '@ihui/api-client'

export type MemoryT = (key: string, values?: Record<string, string | number>) => string

const SCOPE_KEYS: Record<string, string> = {
  working: 'scopeWorking',
  episodic: 'scopeEpisodic',
  semantic: 'scopeSemantic',
  procedural: 'scopeProcedural',
  user: 'scopeUser',
  project: 'scopeProject',
  global: 'scopeGlobal',
}

const MEMORY_CREATED_FORMAT = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** 记忆条目显示「什么时候记住的」：缺时间或格式不对就不显示，不编造。 */
export function memoryCreatedLabel(createdAt?: string): string {
  if (!createdAt) return ''
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return ''
  return MEMORY_CREATED_FORMAT.format(date)
}

export interface PanelGroup {
  /** 渲染键，带来源前缀保证唯一 */
  key: string
  /** 只对引擎层有效，删除时用 */
  layer?: MemoryLayerKey
  /** 只对 Redis 组有效，删除时用 */
  scope?: string
  label: string
  hint: string
  total: number
  items: MemoryLayerItem[]
  source: 'pg' | 'redis'
}

export interface ForgetTarget {
  group: PanelGroup
  item: MemoryLayerItem
}

/** 把 Redis 条目按 scope 分组，转成面板统一形态。 */
export function legacyGroupsOf(entries: MemoryEntry[], t: MemoryT): PanelGroup[] {
  const map = new Map<string, MemoryEntry[]>()
  for (const entry of entries) {
    const scope = entry.scope || 'global'
    const bucket = map.get(scope)
    if (bucket) bucket.push(entry)
    else map.set(scope, [entry])
  }
  return [...map.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([scope, items]) => ({
      key: `redis:${scope}`,
      scope,
      label: t('legacyLabel', { label: SCOPE_KEYS[scope] ? t(SCOPE_KEYS[scope]) : scope }),
      hint: t('legacyHint'),
      total: items.length,
      source: 'redis' as const,
      items: items.map((entry) => ({ id: entry.id, text: entry.text })),
    }))
}
