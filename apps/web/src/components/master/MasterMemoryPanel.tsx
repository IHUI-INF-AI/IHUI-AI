// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 记忆面板（2026-12-09 立 O72；2026-12-13 换真实数据源）。
 *
 * 为什么换（旧版三个坑，都已实测）：
 *  1. 旧版读 `/api/memory`（Redis MemoryEntry），总管对话从不往那儿写 —— 恒空。
 *     李总看到的「总管还没有记住任何内容」是读错源，引擎库里其实有上百条；
 *  2. 旧版「忘记」调 DELETE /memory/:id，删的也是 Redis 那份，点了等于没删；
 *  3. 模型回「没有足够的对话内容可提炼…」时仍被写库，旧版照单全收当记忆展示。
 *
 * 现在：读 `/api/memory/layers`（语义 / 情景 / 程序 / 用户画像四层，来自
 * agent_memory_semantic / episodic / procedural 与 user_memories），
 * 删除走 DELETE /memory/layers/:layer/:id（真删，二次确认）；
 * 后端逐条标 noise 的空话单独列警示条，支持一键清批（只碰空话）。
 *
 * 以人为本：一眼看到「总管这会儿记得什么」，也一眼看到「哪几条其实什么都没记住」。
 */

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Brain, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import {
  deleteMemoryLayerItem,
  getMemoryLayers,
  type MemoryLayerGroup,
  type MemoryLayerItem,
  type MemoryLayerKey,
} from '@ihui/api-client'
import { TapTarget } from '@ihui/ui-react'

interface ForgetTarget {
  layer: MemoryLayerKey
  label: string
  item: MemoryLayerItem
}

export interface MasterMemoryPanelProps {
  /** 初始是否自动拉取（默认是） */
  autoLoad?: boolean
  /** 每层最多展示的条数（默认 8，避免长表） */
  perGroupLimit?: number
}

export function MasterMemoryPanel({ autoLoad = true, perGroupLimit = 8 }: MasterMemoryPanelProps) {
  const [layers, setLayers] = useState<MemoryLayerGroup[]>([])
  const [noiseCount, setNoiseCount] = useState(0)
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

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getMemoryLayers()
      if (res.success) {
        const payload = res.data
        setLayers(Array.isArray(payload?.layers) ? payload.layers : [])
        setNoiseCount(typeof payload?.noiseCount === 'number' ? payload.noiseCount : 0)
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

  /** 只摘本地这一条，不整表重拉：重拉会把滚动位置和展开状态一起洗掉。 */
  const dropLocal = useCallback((layer: MemoryLayerKey, item: MemoryLayerItem) => {
    setLayers((prev) =>
      prev.map((group) => {
        if (group.key !== layer) return group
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
      const res = await deleteMemoryLayerItem(target.layer, target.item.id)
      if (!res.success) {
        setForgetError(res.error || '删除失败')
        return
      }
      dropLocal(target.layer, target.item)
      setForgetTarget(null)
    } catch (reason) {
      setForgetError(reason instanceof Error ? reason.message : '删除失败')
    } finally {
      setForgetBusy(false)
    }
  }, [forgetTarget, dropLocal])

  const sweepTargets = useMemo(
    () =>
      layers.flatMap((group) =>
        group.items.filter((item) => item.noise).map((item) => ({ layer: group.key, id: item.id })),
      ),
    [layers],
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

  const total = layers.reduce((sum, group) => sum + group.total, 0)
  const loaded = layers.reduce((sum, group) => sum + group.items.length, 0)

  // 空话排到该层末尾：真记忆优先露头。stable sort（同 noise 值保持后端时间序）。
  const sortedLayers = useMemo(
    () =>
      layers.map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => Number(Boolean(a.noise)) - Number(Boolean(b.noise))),
      })),
    [layers],
  )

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

      {error ? (
        <p className="px-1 text-size-caption text-master-ink-subtle">读取失败：{error}</p>
      ) : null}

      {sweepError ? (
        <p className="mb-2 px-1 text-size-caption text-master-red">{sweepError}</p>
      ) : null}

      {noiseCount > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-master-line-2 bg-master-soft/60 px-2 py-1.5">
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

      {!error && !loading && layers.length > 0 && total === 0 ? (
        <p className="px-1 py-2 text-size-caption text-master-ink-subtle">
          总管还没沉淀记忆。对话里被你确认的偏好与事实会自动落到语义层。
        </p>
      ) : null}

      <div className="space-y-3">
        {sortedLayers.map((group) => (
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
                {group.key === 'semantic' ? '对话里被确认的偏好与事实会沉淀到这里。' : '暂无内容。'}
              </p>
            ) : (
              <ul className="space-y-1">
                {group.items.slice(0, perGroupLimit).map((item) => (
                  <li
                    key={item.id}
                    className="group flex items-start gap-1.5 text-size-caption leading-relaxed text-master-ink-muted"
                  >
                    <span className="min-w-0 flex-1 break-words">
                      {item.text}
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
                        <span className="ml-1 rounded-md border border-master-line-2 px-1 text-[10px] leading-4 text-master-ink-subtle">
                          空话
                        </span>
                      ) : null}
                    </span>
                    <TapTarget
                      type="button"
                      className="shrink-0 rounded-md p-1 text-master-ink-subtle opacity-40 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`忘记这条记忆：${item.text.slice(0, 24)}`}
                      onClick={() => {
                        setForgetTarget({ layer: group.key, label: group.label, item })
                        setForgetError(null)
                      }}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden />
                    </TapTarget>
                  </li>
                ))}
              </ul>
            )}
            {group.items.length > perGroupLimit ? (
              <p className="mt-1 text-size-badge text-master-ink-subtle">
                还有 {group.items.length - perGroupLimit} 条未展开
              </p>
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
          <div className="w-full max-w-xs rounded-xl border border-master-line-3 bg-master-card p-4 text-master-ink shadow-elevation-xl">
            <p
              id="master-memory-forget-title"
              className="text-compact font-semibold text-master-ink"
            >
              忘记这条{forgetTarget.label}？
            </p>
            <p className="mt-2 truncate rounded-lg bg-master-canvas px-2 py-1 text-caption text-master-ink-muted">
              {forgetTarget.item.text.slice(0, 60)}
            </p>
            <p className="mt-1 text-caption text-master-ink-subtle">忘记后不可恢复。</p>
            {forgetError ? (
              <p className="mt-2 text-caption text-master-red">{forgetError}</p>
            ) : null}
            <div className="mt-3 flex justify-end gap-2">
              <TapTarget
                type="button"
                className="rounded-md border border-master-line-2 px-2.5 py-1 text-caption text-master-ink-muted"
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

      {/* 空话批量清理确认 */}
      {sweepOpen ? (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="master-memory-sweep-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-master-line-3 bg-master-card p-4 text-master-ink shadow-elevation-xl">
            <p
              id="master-memory-sweep-title"
              className="text-compact font-semibold text-master-ink"
            >
              清掉 {noiseCount} 条空话？
            </p>
            <p className="mt-2 text-caption leading-relaxed text-master-ink-muted">
              这些条目是模型「没有可提炼内容」的回复被误存进来的，删掉不损失任何真实记忆。
            </p>
            {sweepError ? <p className="mt-2 text-caption text-master-red">{sweepError}</p> : null}
            <div className="mt-3 flex justify-end gap-2">
              <TapTarget
                type="button"
                className="rounded-md border border-master-line-2 px-2.5 py-1 text-caption text-master-ink-muted"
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
