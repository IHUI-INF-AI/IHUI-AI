// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」记忆的取数层（2026-12-11）。
 *
 * 只做两件事：打 `GET /api/memory`、把条目按 scope 折成屏能直接画的分组。
 * 分组的顺序按条数从多到少 —— 记忆多的那一类，通常就是这位用户最在意的那一类。
 * 与 Web 的 MasterMemoryPanel 用同一个端点、同一套 scope 中文名，两端口径不漂移。
 */
import { useCallback, useEffect, useState } from 'react'
import type { MasterRequest } from './master-chat-types'
import type { MasterMemoryGroup } from './master-screen-types'

type MemoryRow = { id?: string; text?: string; scope?: string }

const SCOPE_LABELS: Record<string, string> = {
  working: '工作记忆',
  episodic: '情景记忆',
  semantic: '语义记忆',
  procedural: '程序记忆',
  user: '用户画像',
  project: '项目记忆',
  global: '全局记忆',
}

/** 把接口条目折成分组；未知 scope 也留一组，不静默丢条目。 */
export function groupMemoryRows(rows: MemoryRow[]): MasterMemoryGroup[] {
  const buckets = new Map<string, MasterMemoryGroup>()
  rows.forEach((row, index) => {
    const text = (row.text ?? '').trim()
    if (!text) return
    const scope = (row.scope ?? '').trim() || 'global'
    const group = buckets.get(scope) ?? {
      scope,
      label: SCOPE_LABELS[scope] ?? scope,
      items: [],
    }
    group.items.push({ id: row.id ?? `${scope}-${index}`, text })
    buckets.set(scope, group)
  })
  return [...buckets.values()].sort((a, b) => b.items.length - a.items.length)
}

/** 按关键词筛记忆：命中条目原文或分组名即保留；某组被筛空就整组收起。 */
export function filterMemoryGroups(
  groups: MasterMemoryGroup[],
  keyword: string,
): MasterMemoryGroup[] {
  const needle = keyword.trim().toLowerCase()
  if (!needle) return groups
  return groups
    .map((group) => {
      const groupHit = group.label.toLowerCase().includes(needle)
      return {
        ...group,
        items: groupHit
          ? group.items
          : group.items.filter((item) => item.text.toLowerCase().includes(needle)),
      }
    })
    .filter((group) => group.items.length > 0)
}

export function useMasterMemory(request?: MasterRequest) {
  const [groups, setGroups] = useState<MasterMemoryGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (!request) return
    setLoading(true)
    setError('')
    try {
      const res = await request<{ entries?: MemoryRow[] }>('/api/memory', { method: 'GET' })
      if (!res.success || !res.data) {
        setError(res.message || '记忆没取回来，稍后再试。')
        return
      }
      setGroups(groupMemoryRows(Array.isArray(res.data.entries) ? res.data.entries : []))
    } catch {
      setError('网络不通，记忆没取回来。')
    } finally {
      setLoading(false)
    }
  }, [request])

  // 屏一挂载就先取一次 —— 抽屉打开时才取会让第一个打开的动作看起来卡了一下。
  useEffect(() => {
    void refresh()
  }, [refresh])

  return { groups, loading, error, refresh }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
