// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 记忆可视化面板（2026-12-09 立，O72）。
 *
 * 读 `/api/memory`（经 api-client 的 listMemoryEntries，fetchApi 托管基址/令牌/重试/包络），
 * 按作用域（working/episodic/semantic/procedural/…）分组，展示每层条数与最近条目文本。
 * 只读展示：写入/遗忘仍走各自 API，此处不做删除，避免误操作不可恢复。
 *
 * 以人为本：一眼看到「总管这会儿记得什么」，而不是翻日志。
 */

'use client'

import { useCallback, useEffect, useState } from 'react'
import { Brain, Loader2, RefreshCw } from 'lucide-react'
import { listMemoryEntries } from '@ihui/api-client'
import type { MemoryEntry } from '@ihui/types'
import { TapTarget } from '@ihui/ui-react'

const SCOPE_LABELS: Record<string, string> = {
  working: '工作记忆',
  episodic: '情景记忆',
  semantic: '语义记忆',
  procedural: '程序记忆',
  user: '用户画像',
  project: '项目记忆',
  global: '全局记忆',
}

function labelOf(scope: string): string {
  if (!scope) return '未分类'
  return SCOPE_LABELS[scope] ?? scope
}

function groupByScope(entries: MemoryEntry[]): Array<{ scope: string; items: MemoryEntry[] }> {
  const map = new Map<string, MemoryEntry[]>()
  for (const entry of entries) {
    const key = entry.scope || 'global'
    const bucket = map.get(key)
    if (bucket) bucket.push(entry)
    else map.set(key, [entry])
  }
  return [...map.entries()]
    .map(([scope, items]) => ({ scope, items }))
    .sort((a, b) => b.items.length - a.items.length)
}

export interface MasterMemoryPanelProps {
  /** 初始是否自动拉取（默认是） */
  autoLoad?: boolean
  /** 每组最多展示的条数（默认 5，避免长表） */
  perGroupLimit?: number
}

export function MasterMemoryPanel({ autoLoad = true, perGroupLimit = 5 }: MasterMemoryPanelProps) {
  const [entries, setEntries] = useState<MemoryEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listMemoryEntries<{ entries: MemoryEntry[] }>()
      if (res.success) {
        const list = (res.data as { entries?: MemoryEntry[] } | undefined)?.entries ?? []
        setEntries(Array.isArray(list) ? list : [])
      } else {
        setError(res.error || '读取记忆失败')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取记忆失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (autoLoad) void load()
  }, [autoLoad, load])

  const groups = groupByScope(entries)
  const total = entries.length

  return (
    <section className="rounded-xl bg-master-canvas p-3" aria-label="总管记忆">
      <header className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Brain className="h-4 w-4 text-master-ink-muted" aria-hidden />
          <span className="text-sm font-medium text-master-ink">记忆</span>
          {total > 0 ? (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-soft px-1 text-[10px] font-semibold leading-none tabular-nums text-master-ink-muted">
              {total}
            </span>
          ) : null}
        </div>
        <TapTarget
          type="button"
          onClick={() => void load()}
          className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          aria-label="刷新记忆"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden />
          )}
        </TapTarget>
      </header>

      {error ? <p className="px-1 text-[11px] text-master-ink-subtle">读取失败：{error}</p> : null}

      {!error && groups.length === 0 && !loading ? (
        <p className="px-1 py-2 text-[11px] text-master-ink-subtle">
          总管还没有记住任何内容。对话中产生的偏好与事实会自动沉淀到这里。
        </p>
      ) : null}

      <div className="space-y-3">
        {groups.map((group) => (
          <div key={group.scope} className="rounded-lg bg-master-soft/60 p-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[12px] font-medium text-master-ink">
                {labelOf(group.scope)}
              </span>
              <span className="text-[10px] tabular-nums text-master-ink-subtle">
                {group.items.length} 条
              </span>
            </div>
            <ul className="space-y-1">
              {group.items.slice(0, perGroupLimit).map((entry) => (
                <li key={entry.id} className="text-[11px] leading-relaxed text-master-ink-muted">
                  {entry.text}
                </li>
              ))}
            </ul>
            {group.items.length > perGroupLimit ? (
              <p className="mt-1 text-[10px] text-master-ink-subtle">
                还有 {group.items.length - perGroupLimit} 条未展开
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
