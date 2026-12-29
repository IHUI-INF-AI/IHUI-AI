// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管记忆面板的数据与动作（2026-12-18 从 MasterMemoryPanel.tsx 拆出）。
 *
 * 同时读两个源（引擎四层 `/api/memory/layers` + 早期 Redis 库 `/api/memory`），
 * 负责加载、搜索、逐组展开、单条忘记、空话清理、评测来源清理。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  deleteMemoryEntry,
  deleteMemoryLayerItem,
  getMemoryLayers,
  listMemoryEntries,
  purgeInternalMemories,
  updateMemoryLayerItem,
  type MemoryEntry,
  type MemoryLayerItem,
  type MemoryLayerKey,
} from '@ihui/api-client'

import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'
import { legacyGroupsOf, type ForgetTarget, type PanelGroup } from './master-memory-model'
import { logMasterOperation } from './master-audit-log'

export function useMasterMemory(autoLoad: boolean) {
  const t = useTranslations('masterMemory')
  const tRef = useRef(t)
  tRef.current = t
  const [groups, setGroups] = useState<PanelGroup[]>([])
  const [noiseCount, setNoiseCount] = useState(0)
  // 评测来源是全量口径（后端算好的）：面板据此提示「这些不是你的记忆」。
  const [internalCount, setInternalCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [guest, setGuest] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 忘记的单条：null=没在确认；有值=确认框打开，删除期间 forgetBusy 防连点。
  const [forgetTarget, setForgetTarget] = useState<ForgetTarget | null>(null)
  const [forgetBusy, setForgetBusy] = useState(false)
  const [forgetError, setForgetError] = useState<string | null>(null)
  // 改写单条：只对引擎四层开放（旧版 Redis 条目没有改写接口），保存期间防连点。
  const [editTarget, setEditTarget] = useState<ForgetTarget | null>(null)
  const [editBusy, setEditBusy] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  // 空话批量清理
  const [sweepOpen, setSweepOpen] = useState(false)
  const [sweepBusy, setSweepBusy] = useState(false)
  const [sweepError, setSweepError] = useState<string | null>(null)
  // 评测来源清理（2026-12-13）：库里这批是跑分脚本写进来的，和用户真记忆必须分得开。
  const [purgeOpen, setPurgeOpen] = useState(false)
  const [purgeBusy, setPurgeBusy] = useState(false)
  const [purgeError, setPurgeError] = useState<string | null>(null)
  // 记忆原子化后条目从一百出头涨到近两百：「前 8 条 + 还有 N 条」成了死胡同，加搜索 + 逐组展开。
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const load = useCallback(async () => {
    if (!isPollingLoggedIn()) {
      setGuest(true)
      setLoading(false)
      setError(null)
      return
    }
    setGuest(false)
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

      setGroups([
        ...pgGroups,
        ...legacyGroupsOf(Array.isArray(legacyEntries) ? legacyEntries : [], tRef.current),
      ])
      setNoiseCount(
        pgRes.success && typeof pgRes.data?.noiseCount === 'number' ? pgRes.data.noiseCount : 0,
      )
      setInternalCount(
        pgRes.success && typeof pgRes.data?.internalSourceCount === 'number'
          ? pgRes.data.internalSourceCount
          : 0,
      )

      if (!pgRes.success) setError(pgRes.error || tRef.current('loadFailedFallback'))
    } catch (reason) {
      setError(toFriendlyOr(reason, tRef.current('loadFailedFallback')))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (autoLoad) void load()
  }, [autoLoad, load])

  useEffect(
    () =>
      onPollingAuthChange((loggedIn) => {
        if (loggedIn) {
          setGuest(false)
          void load()
        } else {
          setGuest(true)
          setGroups([])
          setError(null)
          setLoading(false)
        }
      }),
    [load],
  )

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
        setForgetError(res.error || tRef.current('deleteFailedFallback'))
        return
      }
      dropLocal(target.group.key, target.item)
      setForgetTarget(null)
      logMasterOperation({
        action: tRef.current('auditForget'),
        detail: target.item.text,
        tone: 'danger',
      })
    } catch (reason) {
      setForgetError(toFriendlyOr(reason, tRef.current('deleteFailedFallback')))
    } finally {
      setForgetBusy(false)
    }
  }, [forgetTarget, dropLocal])

  /** 保存改写：成功只就地换这一条的文本与空话标记，不洗掉展开状态和滚动位置。 */
  const saveEdit = useCallback(
    async (rawText: string) => {
      const target = editTarget
      if (!target) return
      const text = rawText.trim()
      if (!text) {
        setEditError(tRef.current('editEmpty'))
        return
      }
      if (text === target.item.text) {
        setEditTarget(null)
        setEditError(null)
        return
      }
      setEditBusy(true)
      setEditError(null)
      try {
        const res = await updateMemoryLayerItem(
          target.group.layer as MemoryLayerKey,
          target.item.id,
          text,
        )
        if (!res.success) {
          setEditError(res.error || tRef.current('editFailedFallback'))
          return
        }
        const noise = Boolean(res.data?.noise ?? target.item.noise)
        setGroups((prev) =>
          prev.map((group) =>
            group.key !== target.group.key
              ? group
              : {
                  ...group,
                  items: group.items.map((row) =>
                    row.id === target.item.id ? { ...row, text, noise } : row,
                  ),
                },
          ),
        )
        if (Boolean(target.item.noise) !== noise) {
          setNoiseCount((prev) => Math.max(0, prev + (noise ? 1 : -1)))
        }
        setEditTarget(null)
        logMasterOperation({ action: tRef.current('auditEdit'), detail: text, tone: 'default' })
      } catch (reason) {
        setEditError(toFriendlyOr(reason, tRef.current('editFailedFallback')))
      } finally {
        setEditBusy(false)
      }
    },
    [editTarget],
  )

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
      logMasterOperation({
        action: tRef.current('auditSweep'),
        detail: tRef.current(failed > 0 ? 'auditSweepDetailFail' : 'auditSweepDetail', {
          n: sweepTargets.length - failed,
          failed,
        }),
        tone: 'danger',
      })
      if (failed > 0) setSweepError(tRef.current('sweepPartialFailed', { failed }))
    } catch (reason) {
      setSweepError(toFriendlyOr(reason, tRef.current('clearFailedFallback')))
    } finally {
      setSweepBusy(false)
    }
  }, [sweepTargets, load])

  /** 清理确认：只删来源命中内部前缀的条目，删完整表重拉（层总数变了）。 */
  const confirmPurge = useCallback(async () => {
    setPurgeBusy(true)
    setPurgeError(null)
    try {
      const res = await purgeInternalMemories()
      if (!res.success) {
        setPurgeError(res.error || tRef.current('clearFailedFallback'))
        return
      }
      setPurgeOpen(false)
      await load()
      logMasterOperation({ action: tRef.current('auditPurgeInternal'), tone: 'danger' })
    } catch (reason) {
      setPurgeError(toFriendlyOr(reason, tRef.current('clearFailedFallback')))
    } finally {
      setPurgeBusy(false)
    }
  }, [load])

  // 空话排到该层末尾：真记忆优先露头（stable sort）。搜索在客户端做，即时过滤不等往返。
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

  const total = groups.reduce((sum, group) => sum + group.total, 0)
  const loaded = groups.reduce((sum, group) => sum + group.items.length, 0)

  return {
    groups,
    noiseCount,
    internalCount,
    loading,
    guest,
    error,
    forgetTarget,
    setForgetTarget,
    forgetBusy,
    forgetError,
    setForgetError,
    editTarget,
    setEditTarget,
    editBusy,
    editError,
    setEditError,
    saveEdit,
    sweepOpen,
    setSweepOpen,
    sweepBusy,
    sweepError,
    setSweepError,
    purgeOpen,
    setPurgeOpen,
    purgeBusy,
    purgeError,
    setPurgeError,
    query,
    setQuery,
    expanded,
    setExpanded,
    load,
    confirmForget,
    confirmSweep,
    confirmPurge,
    total,
    loaded,
    sortedGroups,
  }
}
