// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 记忆面板（2026-12-09 立 O72；2026-12-13 换真实数据源 + 合并旧库）。
 *
 * 为什么要改（三个实测坑）：
 *  1. 旧版只读 `/api/memory`（Redis 记忆库），引擎真正在写的 PG 表
 *     agent_memory_semantic / episodic / procedural 里 119 行属于当前用户，一条都看不到；
 *  2. 旧版「忘记」只删 Redis 那份，删不掉引擎记忆；
 *  3. 模型回「没有足够的对话内容可提炼…」仍被写库，旧版照单全收当记忆展示。
 *
 * 现在同时读两个源，谁也不丢：
 *  - `/api/memory/layers`：引擎四层（语义 / 情景 / 程序 / 用户画像），可标空话、可真删；
 *  - `/api/memory`：早期记忆库（Redis，按作用域），保留「旧版 · 用户画像」等分组。
 *    实测当前用户这里有 26 条真实内容，直接换源会让人以为记忆丢了。
 *
 * 空话治理：后端逐条标 noise，面板给警示条 + 一键清批（只碰引擎侧空话）。
 *
 * 以人为本：一眼看到「总管这会儿记得什么」，也一眼看到「哪几条其实什么都没记住」。
 */

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Brain,
  FlaskConical,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  deleteMemoryEntry,
  deleteMemoryLayerItem,
  getMemoryLayers,
  listMemoryEntries,
  purgeInternalMemories,
  type MemoryEntry,
  type MemoryLayerItem,
  type MemoryLayerKey,
} from '@ihui/api-client'
import { TapTarget } from '@ihui/ui-react'

import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'

const SCOPE_LABELS: Record<string, string> = {
  working: '工作记忆',
  episodic: '情景记忆',
  semantic: '语义记忆',
  procedural: '程序记忆',
  user: '用户画像',
  project: '项目记忆',
  global: '全局记忆',
}

const MEMORY_CREATED_FORMAT = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** 记忆条目显示「什么时候记住的」：缺时间或格式不对就不显示，不编造。 */
function memoryCreatedLabel(createdAt?: string): string {
  if (!createdAt) return ''
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return ''
  return MEMORY_CREATED_FORMAT.format(date)
}

interface PanelGroup {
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

interface ForgetTarget {
  group: PanelGroup
  item: MemoryLayerItem
}

/** 把 Redis 条目按 scope 分组，转成面板统一形态。 */
function legacyGroupsOf(entries: MemoryEntry[]): PanelGroup[] {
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
      label: `旧版 · ${SCOPE_LABELS[scope] ?? scope}`,
      hint: '早期记忆库，按作用域存放',
      total: items.length,
      source: 'redis' as const,
      items: items.map((entry) => ({ id: entry.id, text: entry.text })),
    }))
}

export interface MasterMemoryPanelProps {
  /** 初始是否自动拉取（默认是） */
  autoLoad?: boolean
  /** 每层最多展示的条数（默认 8，避免长表） */
  perGroupLimit?: number
}

/**
 * 一条记忆的「来自哪次对话」入口（2026-12-13 立）。
 *
 * 为什么值得做：总管说「我记得你偏好中文」，用户第一反应是「我什么时候说的」。
 * 能看到原对话，记忆才可信；看不到就只是黑箱。
 *
 * 跳转用 /chat?conversationId=（该页有深链支持），新标签打开，不砸掉驾驶舱现场。
 * 拿不到对话 id 就只显示文字，不臆造链接（点了没反应比没有更糟）。
 */
function MemorySourceLink({ conversationId, title }: { conversationId?: string; title?: string }) {
  const label = title ? `来自《${title}》` : '来自那次对话'
  const base = 'ml-1 inline-flex items-center gap-0.5 text-master-ink-subtle'
  if (!conversationId) {
    return (
      <span className={base}>
        <MessageSquare className="h-2.5 w-2.5" aria-hidden />
        {label}
      </span>
    )
  }
  return (
    <a
      href={`/chat?conversationId=${encodeURIComponent(conversationId)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`打开记忆来源对话：${title ?? conversationId}`}
      className={`${base} underline-offset-2 hover:text-master-ink hover:underline`}
    >
      <MessageSquare className="h-2.5 w-2.5" aria-hidden />
      {label}
    </a>
  )
}

export function MasterMemoryPanel({ autoLoad = true, perGroupLimit = 8 }: MasterMemoryPanelProps) {
  const [groups, setGroups] = useState<PanelGroup[]>([])
  const [noiseCount, setNoiseCount] = useState(0)
  // 评测来源是全量口径（后端算好的）：面板据此提示「这些不是你的记忆」。
  const [internalCount, setInternalCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 忘记的单条：null=没在确认；有值=确认框打开，删除期间 forgetBusy 防连点。
  const [forgetTarget, setForgetTarget] = useState<ForgetTarget | null>(null)
  const [forgetBusy, setForgetBusy] = useState(false)
  const [forgetError, setForgetError] = useState<string | null>(null)
  // 空话批量清理
  const [sweepOpen, setSweepOpen] = useState(false)
  const [sweepBusy, setSweepBusy] = useState(false)
  const [sweepError, setSweepError] = useState<string | null>(null)
  // 评测来源清理（2026-12-13）：库里这批是跑分脚本写进来的，和用户真记忆必须分得开。
  const [purgeOpen, setPurgeOpen] = useState(false)
  const [purgeBusy, setPurgeBusy] = useState(false)
  const [purgeError, setPurgeError] = useState<string | null>(null)
  // 2026-12-13：记忆原子化后条目从一百出头涨到近两百，「前 8 条 + 一句『还有 N 条未展开』」
  // 成了死胡同——用户看得到数字、点不开内容。加关键词搜索 + 逐组展开。
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [pgRes, legacyRes] = await Promise.all([
        // 一次多拉一些：默认 60 条会让后 100 多条记忆落在分页之外，搜索也搜不到
        getMemoryLayers({ limit: 100 }),
        // 旧库是附加源：它失败不影响引擎四层展示。
        listMemoryEntries<{ entries: MemoryEntry[] }>().catch(() => null),
      ])

      const pgGroups: PanelGroup[] = pgRes.success
        ? (pgRes.data?.layers ?? []).map((layer) => ({
            key: `pg:${layer.key}`,
            layer: layer.key,
            label: layer.label,
            hint: layer.hint,
            total: layer.total,
            items: layer.items,
            source: 'pg' as const,
          }))
        : []

      const legacyEntries =
        legacyRes && legacyRes.success
          ? ((legacyRes.data as { entries?: MemoryEntry[] } | undefined)?.entries ?? [])
          : []

      setGroups([...pgGroups, ...legacyGroupsOf(Array.isArray(legacyEntries) ? legacyEntries : [])])
      setNoiseCount(
        pgRes.success && typeof pgRes.data?.noiseCount === 'number' ? pgRes.data.noiseCount : 0,
      )
      setInternalCount(
        pgRes.success && typeof pgRes.data?.internalSourceCount === 'number'
          ? pgRes.data.internalSourceCount
          : 0,
      )

      if (!pgRes.success) setError(pgRes.error || '读取记忆失败')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取记忆失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (autoLoad) void load()
  }, [autoLoad, load])

  /** 只摘本地这一条，不整表重拉：重拉会把滚动位置和展开状态一起洗掉。 */
  const dropLocal = useCallback((groupKey: string, item: MemoryLayerItem) => {
    setGroups((prev) =>
      prev.map((group) => {
        if (group.key !== groupKey) return group
        if (!group.items.some((row) => row.id === item.id)) return group
        return {
          ...group,
          items: group.items.filter((row) => row.id !== item.id),
          total: Math.max(0, group.total - 1),
        }
      }),
    )
    if (item.noise) setNoiseCount((prev) => Math.max(0, prev - 1))
  }, [])

  const confirmForget = useCallback(async () => {
    const target = forgetTarget
    if (!target) return
    setForgetBusy(true)
    setForgetError(null)
    try {
      const res =
        target.group.source === 'redis'
          ? await deleteMemoryEntry(
              target.item.id,
              target.group.scope ? { scope: target.group.scope } : {},
            )
          : await deleteMemoryLayerItem(target.group.layer as MemoryLayerKey, target.item.id)
      if (!res.success) {
        setForgetError(res.error || '删除失败')
        return
      }
      dropLocal(target.group.key, target.item)
      setForgetTarget(null)
    } catch (reason) {
      setForgetError(reason instanceof Error ? reason.message : '删除失败')
    } finally {
      setForgetBusy(false)
    }
  }, [forgetTarget, dropLocal])

  const sweepTargets = useMemo(
    () =>
      groups.flatMap((group) =>
        group.source === 'pg' && group.layer
          ? group.items
              .filter((item) => item.noise)
              .map((item) => ({ layer: group.layer as MemoryLayerKey, id: item.id }))
          : [],
      ),
    [groups],
  )

  const confirmSweep = useCallback(async () => {
    if (sweepTargets.length === 0) return
    setSweepBusy(true)
    setSweepError(null)
    try {
      const results = await Promise.allSettled(
        sweepTargets.map((target) => deleteMemoryLayerItem(target.layer, target.id)),
      )
      const failed = results.filter(
        (result) =>
          result.status === 'rejected' || (result.status === 'fulfilled' && !result.value.success),
      ).length
      setSweepOpen(false)
      await load()
      if (failed > 0) setSweepError(`有 ${failed} 条没删掉，列表已重载，可再试一次`)
    } catch (reason) {
      setSweepError(reason instanceof Error ? reason.message : '清理失败')
    } finally {
      setSweepBusy(false)
    }
  }, [sweepTargets, load])

  const total = groups.reduce((sum, group) => sum + group.total, 0)
  const loaded = groups.reduce((sum, group) => sum + group.items.length, 0)

  /** 清理确认：只删来源命中内部前缀的条目，删完整表重拉（层总数变了）。 */
  const confirmPurge = useCallback(async () => {
    setPurgeBusy(true)
    setPurgeError(null)
    try {
      const res = await purgeInternalMemories()
      if (!res.success) {
        setPurgeError(res.error || '清理失败')
        return
      }
      setPurgeOpen(false)
      await load()
    } catch (reason) {
      setPurgeError(reason instanceof Error ? reason.message : '清理失败')
    } finally {
      setPurgeBusy(false)
    }
  }, [load])

  // 空话排到该层末尾：真记忆优先露头。stable sort（同 noise 值保持后端时间序）。
  // 搜索在客户端做：命中的记忆往往散在几十条里，等一次接口往返不如即时过滤。
  const sortedGroups = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return groups.map((group) => {
      const filtered = keyword
        ? group.items.filter((item) => item.text.toLowerCase().includes(keyword))
        : group.items
      return {
        ...group,
        items: [...filtered].sort((a, b) => Number(Boolean(a.noise)) - Number(Boolean(b.noise))),
      }
    })
  }, [groups, query])

  return (
    <section className="rounded-xl bg-master-canvas p-3" aria-label="总管记忆">
      <header className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Brain className="h-4 w-4 text-master-ink-muted" aria-hidden />
          <span className="text-body font-medium text-master-ink">记忆</span>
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

      {loaded > 12 ? (
        <div className="mb-2 flex items-center gap-1.5 rounded-md bg-master-soft/60 px-2 py-1">
          <Search className="h-3 w-3 shrink-0 text-master-ink-subtle" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.stopPropagation()
                setQuery('')
              }
            }}
            placeholder={`在 ${loaded} 条记忆里找…`}
            aria-label="搜索记忆"
            className={`min-w-0 flex-1 rounded-xs bg-transparent text-size-caption text-master-ink placeholder:text-master-ink-subtle ${MASTER_FOCUS_RING}`}
          />
          {query ? (
            <TapTarget
              type="button"
              onClick={() => setQuery('')}
              className="shrink-0 rounded p-0.5 text-master-ink-subtle"
              aria-label="清空搜索"
            >
              <X className="h-3 w-3" aria-hidden />
            </TapTarget>
          ) : null}
        </div>
      ) : null}

      {total > loaded ? (
        <p className="px-1 pb-1 text-size-badge leading-snug text-master-ink-subtle">
          这次只载入了 {loaded} 条（共 {total} 条），另有 {total - loaded} 条更早的还没载入。
        </p>
      ) : null}

      {error ? (
        <MasterInlineNotice tone="error" className="mb-2">
          读取失败：{error}
        </MasterInlineNotice>
      ) : null}

      {sweepError ? (
        <MasterInlineNotice tone="error" className="mb-2">
          {sweepError}
        </MasterInlineNotice>
      ) : null}

      {purgeError ? (
        <MasterInlineNotice tone="error" className="mb-2">
          {purgeError}
        </MasterInlineNotice>
      ) : null}

      {internalCount > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-master-soft/60 px-2 py-1.5">
          <span className="min-w-0 text-size-caption leading-snug text-master-ink-muted">
            有 {internalCount} 条是跑分/自检脚本写进来的，不是你说过的话，会干扰对你的判断
          </span>
          <TapTarget
            type="button"
            className="shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
            onClick={() => {
              setPurgeError(null)
              setPurgeOpen(true)
            }}
          >
            清掉
          </TapTarget>
        </div>
      ) : null}

      {noiseCount > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-master-soft/60 px-2 py-1.5">
          <span className="min-w-0 text-size-caption leading-snug text-master-ink-muted">
            已载入 {loaded} 条，其中 {noiseCount} 条是「模型没提炼出内容也算记住」的空话
          </span>
          <TapTarget
            type="button"
            className="shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
            onClick={() => {
              setSweepError(null)
              setSweepOpen(true)
            }}
          >
            清掉
          </TapTarget>
        </div>
      ) : null}

      {!error && !loading && groups.length > 0 && total === 0 ? (
        <p className="px-1 py-2 text-size-caption text-master-ink-subtle">
          总管还没沉淀记忆。对话里被你确认的偏好与事实会自动落到语义层。
        </p>
      ) : null}

      <div className="space-y-3">
        {query.trim() && loaded > 0 && sortedGroups.every((group) => group.items.length === 0) ? (
          <p className="px-1 py-2 text-size-caption text-master-ink-subtle">
            没有包含「{query.trim()}」的记忆。
          </p>
        ) : null}
        {sortedGroups.map((group) => (
          <div key={group.key} className="rounded-lg bg-master-soft/60 p-2">
            <div className="mb-0.5 flex items-baseline justify-between gap-2">
              <span className="text-size-label font-medium text-master-ink">{group.label}</span>
              <span className="shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                {group.total > 0 ? `共 ${group.total} 条` : '暂无'}
              </span>
            </div>
            <p className="mb-1 text-size-badge leading-snug text-master-ink-subtle">{group.hint}</p>
            {group.items.length === 0 ? (
              <p className="text-size-caption text-master-ink-subtle">
                {group.key === 'pg:semantic'
                  ? '对话里被确认的偏好与事实会沉淀到这里。'
                  : '暂无内容。'}
              </p>
            ) : (
              <ul className="space-y-1">
                {group.items
                  .slice(0, expanded[group.key] ? group.items.length : perGroupLimit)
                  .map((item) => (
                    <li
                      key={item.id}
                      className="group flex items-start gap-1.5 text-size-caption leading-relaxed text-master-ink-muted"
                    >
                      <span className="min-w-0 flex-1 break-words">
                        {item.text}
                        {item.createdAt && memoryCreatedLabel(item.createdAt) ? (
                          <time
                            dateTime={item.createdAt}
                            title={`记住时间：${item.createdAt}`}
                            suppressHydrationWarning
                            className="ml-1 whitespace-nowrap text-size-badge tabular-nums text-master-ink-subtle"
                          >
                            记住于 {memoryCreatedLabel(item.createdAt)}
                          </time>
                        ) : null}
                        {item.toolName ? (
                          <span className="text-master-ink-subtle"> · {item.toolName}</span>
                        ) : null}
                        {typeof item.successCount === 'number' ||
                        typeof item.failureCount === 'number' ? (
                          <span className="ml-1 tabular-nums text-master-ink-subtle">
                            成功 {item.successCount ?? 0} / 失败 {item.failureCount ?? 0}
                          </span>
                        ) : null}
                        {item.noise ? (
                          <span className="ml-1 rounded-md border border-stroke-default px-1 text-[10px] leading-4 text-master-ink-subtle">
                            空话
                          </span>
                        ) : null}
                        {item.source?.kind === 'internal' ? (
                          <span className="ml-1 inline-flex items-center gap-0.5 rounded-md border border-stroke-default px-1 text-[10px] leading-4 text-master-ink-subtle">
                            <FlaskConical className="h-2.5 w-2.5" aria-hidden />
                            评测自检
                          </span>
                        ) : null}
                        {item.source?.kind === 'conversation' ? (
                          <MemorySourceLink
                            conversationId={item.source.conversationId}
                            title={item.source.title}
                          />
                        ) : null}
                      </span>
                      <TapTarget
                        type="button"
                        className="shrink-0 rounded-md p-1 text-master-ink-subtle opacity-40 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100"
                        aria-label={`忘记这条记忆：${item.text.slice(0, 24)}`}
                        onClick={() => {
                          setForgetTarget({ group, item })
                          setForgetError(null)
                        }}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden />
                      </TapTarget>
                    </li>
                  ))}
              </ul>
            )}
            {group.items.length > perGroupLimit && !expanded[group.key] ? (
              <TapTarget
                type="button"
                className="mt-1 rounded-md px-1 py-0.5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
                onClick={() => setExpanded((prev) => ({ ...prev, [group.key]: true }))}
              >
                展开剩余 {group.items.length - perGroupLimit} 条
              </TapTarget>
            ) : null}
          </div>
        ))}
      </div>

      {/* 忘记确认（不直接删：DELETE 后无回收站，二次确认防误触） */}
      {forgetTarget ? (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="master-memory-forget-title"
        >
          <div className="w-full max-w-xs rounded-xl bg-master-card p-4 text-master-ink shadow-elevation-xl">
            <p
              id="master-memory-forget-title"
              className="text-compact font-semibold text-master-ink"
            >
              忘记这条{forgetTarget.group.label}？
            </p>
            <p className="mt-2 truncate rounded-lg bg-master-canvas px-2 py-1 text-caption text-master-ink-muted">
              {forgetTarget.item.text.slice(0, 60)}
            </p>
            <p className="mt-1 text-caption text-master-ink-subtle">忘记后不可恢复。</p>
            {forgetError ? (
              <MasterInlineNotice tone="error" className="mt-2">
                {forgetError}
              </MasterInlineNotice>
            ) : null}
            <div className="mt-3 flex justify-end gap-2">
              <TapTarget
                type="button"
                className="rounded-md border border-stroke-default px-2.5 py-1 text-caption text-master-ink-muted"
                disabled={forgetBusy}
                onClick={() => setForgetTarget(null)}
              >
                算了
              </TapTarget>
              <TapTarget
                type="button"
                className="rounded-md bg-master-red px-2.5 py-1 text-caption font-medium text-master-red-foreground"
                disabled={forgetBusy}
                onClick={() => void confirmForget()}
              >
                {forgetBusy ? '忘记中…' : '确认忘记'}
              </TapTarget>
            </div>
          </div>
        </div>
      ) : null}

      {/* 评测来源清理确认（只删跑分/自检条目，真记忆不动） */}
      {purgeOpen ? (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="master-memory-purge-title"
        >
          <div className="w-full max-w-sm rounded-xl bg-master-card p-4 text-master-ink shadow-elevation-xl">
            <p
              id="master-memory-purge-title"
              className="text-compact font-semibold text-master-ink"
            >
              清掉 {internalCount} 条跑分写进来的记忆？
            </p>
            <p className="mt-2 text-caption leading-relaxed text-master-ink-muted">
              这些是自动化测试与自检脚本跑出来的对话被误当成你的记忆存下来的，内容不是你说过的话。
              删掉只影响这些测试条目，你自己对话里产生的记忆一条不动。
            </p>
            {purgeError ? (
              <MasterInlineNotice tone="error" className="mt-2">
                {purgeError}
              </MasterInlineNotice>
            ) : null}
            <div className="mt-3 flex justify-end gap-2">
              <TapTarget
                type="button"
                className="rounded-md border border-stroke-default px-2.5 py-1 text-caption text-master-ink-muted"
                disabled={purgeBusy}
                onClick={() => setPurgeOpen(false)}
              >
                算了
              </TapTarget>
              <TapTarget
                type="button"
                className="rounded-md bg-master-red px-2.5 py-1 text-caption font-medium text-master-red-foreground"
                disabled={purgeBusy}
                onClick={() => void confirmPurge()}
              >
                {purgeBusy ? '清理中…' : '确认清掉'}
              </TapTarget>
            </div>
          </div>
        </div>
      ) : null}

      {/* 空话批量清理确认 */}
      {sweepOpen ? (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="master-memory-sweep-title"
        >
          <div className="w-full max-w-sm rounded-xl bg-master-card p-4 text-master-ink shadow-elevation-xl">
            <p
              id="master-memory-sweep-title"
              className="text-compact font-semibold text-master-ink"
            >
              清掉 {noiseCount} 条空话？
            </p>
            <p className="mt-2 text-caption leading-relaxed text-master-ink-muted">
              这些条目是模型「没有可提炼内容」的回复被误存进来的，删掉不损失任何真实记忆。
            </p>
            {sweepError ? (
              <MasterInlineNotice tone="error" className="mt-2">
                {sweepError}
              </MasterInlineNotice>
            ) : null}
            <div className="mt-3 flex justify-end gap-2">
              <TapTarget
                type="button"
                className="rounded-md border border-stroke-default px-2.5 py-1 text-caption text-master-ink-muted"
                disabled={sweepBusy}
                onClick={() => setSweepOpen(false)}
              >
                算了
              </TapTarget>
              <TapTarget
                type="button"
                className="rounded-md bg-master-red px-2.5 py-1 text-caption font-medium text-master-red-foreground"
                disabled={sweepBusy}
                onClick={() => void confirmSweep()}
              >
                {sweepBusy ? '清理中…' : '确认清掉'}
              </TapTarget>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
