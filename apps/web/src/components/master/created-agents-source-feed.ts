// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { nextUpdatedAt } from '@/lib/polling-snapshot-store'
import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { useSmartPoll } from './master-poll'
import type { AgentDefinitionView } from './created-agents-card-meta'
import type { UnifiedAgentItem, UnifiedAgentPayload } from './master-types'
import type { CreatedAgentsSourceView } from './created-agents-source-contracts'
import { collectUnifiedDetailTargets, staleUnifiedDetailIds } from './created-agents-source-model'

export function useCreatedAgentsSourceFeed({
  view,
  loadFailedText,
  loadUnifiedFailedText,
}: {
  view: CreatedAgentsSourceView
  loadFailedText: string
  loadUnifiedFailedText: string
}) {
  const [definitions, setDefinitions] = useState<AgentDefinitionView[]>([])
  /** 上一次写入状态的定义清单（2026-12-23 性能）：5 秒轮询多数拍内容一字未变，
   *  用它做同比，内容不变就不 setDefinitions，避免每 5 秒把整块面板重渲染一遍。 */
  const definitionsRef = useRef<AgentDefinitionView[]>([])
  /** 每次取数发一个递增序号（2026-12-27）：切页签/刷新时旧请求晚回不能覆盖新页签的清单。 */
  const loadSeqRef = useRef(0)
  // 首帧就按“还在读取”呈现：初始 false 会让空清单抢在首拍请求之前先渲染一帧
  // “还没有你自己的智能体”，和总账已读出的数量自相矛盾；读完后由 load 的 finally 关掉。
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [unified, setUnified] = useState<UnifiedAgentPayload | null>(null)
  const [unifiedLoading, setUnifiedLoading] = useState(false)
  const [unifiedError, setUnifiedError] = useState('')
  /**
   * 统一清单刷新失败但手上还有上一份可读数据（2026-12-12）：
   * 轮询每 15 秒一次，一次网络抖动不该把整页清单换成错误页。
   * 保留旧数据 + 明说“这是上次的”，用户仍能操作，也知道不是最新。
   */
  const [unifiedStale, setUnifiedStale] = useState(false)
  const unifiedRef = useRef<UnifiedAgentPayload | null>(null)
  /** 上一次拉 /unified 的时刻：非「全部」视图也要给头部总账一份读数，15 秒内不重复打。 */
  const unifiedAtRef = useRef(0)
  /**
   * 「全部（三套）」里注册表条目的完整定义（2026-12-12）：
   * /unified 只给摘要，卡片要的 version/isBuiltin/systemPrompt 缺一不可。
   * 不把别人的定义塞进 definitions —— 那会污染「在用的」清单和批量选择；
   * 单独缓一份，按 updatedAt 判断新鲜度，只补缺失或变过的。
   */
  const [unifiedDetails, setUnifiedDetails] = useState<Record<string, AgentDefinitionView>>({})
  const unifiedDetailsRef = useRef<Record<string, AgentDefinitionView>>({})
  const unifiedDetailTriedAt = useRef<Record<string, number>>({})

  const load = useCallback(
    async (silent = false) => {
      const seq = ++loadSeqRef.current
      // all 视图也要一份注册表明细：卡片上的对话/编辑/停用/删除要靠它带 version 与 isBuiltin。
      if (!silent) setLoading(true)
      try {
        const suffix = view === 'deleted' ? '&status=deleted' : ''
        // 接口契约上限就是 100（zod max(100)），传 200 会整条 400：
        // 「全部（三套）」的跨体系清单来自 /unified，这里只要动作要用的明细。
        const limit = 100
        // `defs` 可能整份是 null（接口这次只回了空壳）：`defs.items` 会抛
        // 「Cannot read properties of null (reading 'items')」，那句英文会原样上屏。
        const defs = await api<{ items?: AgentDefinitionView[] } | null>(
          `/api/agent-registry/definitions?mine=1&limit=${limit}${suffix}`,
        )
        if (seq !== loadSeqRef.current) return
        const nextItems = defs?.items ?? []
        // 2026-12-23 性能：5 秒轮询回来的绝大多数拍内容一字未变。旧写法每拍都
        // setDefinitions(新数组) + setUpdatedAt(new Date())，整块面板连同卡片重渲染
        // （实测稳定态每 5 秒一次 138ms 长任务）。现在内容不变不换引用；
        // 「最近」时间只在数据变化或跨分钟时更新，空转重渲染压到每分钟最多一次。
        const same =
          definitionsRef.current.length === nextItems.length &&
          JSON.stringify(definitionsRef.current) === JSON.stringify(nextItems)
        if (!same) {
          definitionsRef.current = nextItems
          setDefinitions(nextItems)
        }
        setError('')
        const now = new Date()
        setUpdatedAt((prev) => nextUpdatedAt(prev, !same, now))
      } catch (err) {
        if (seq === loadSeqRef.current) setError(describeMasterError(err, loadFailedText))
      } finally {
        if (seq === loadSeqRef.current) setLoading(false)
      }
    },
    [loadFailedText, view],
  )

  /**
   * 补齐「全部（三套）」里注册表条目的明细：一次最多并发 6 个，按 updatedAt 只补变过的；
   * 失败不抛给页面（摘要仍可读），60 秒内不重复打同一个失败项。
   */
  const hydrateUnifiedDetails = useCallback(async (items: UnifiedAgentItem[]) => {
    const now = Date.now()
    const targets = collectUnifiedDetailTargets(items)
    const stale = staleUnifiedDetailIds(
      targets,
      unifiedDetailsRef.current,
      unifiedDetailTriedAt.current,
      now,
    )
    if (stale.length === 0) return
    const next = { ...unifiedDetailsRef.current }
    let changed = false
    for (let start = 0; start < stale.length; start += 6) {
      await Promise.allSettled(
        stale.slice(start, start + 6).map(async (id) => {
          unifiedDetailTriedAt.current[id] = Date.now()
          try {
            const detail = await api<AgentDefinitionView>(`/api/agent-registry/definitions/${id}`)
            next[detail.id] = detail
            changed = true
          } catch {
            // 读不到就保留原缓存；行内给重试入口，下个轮询再补。
          }
        }),
      )
    }
    if (changed) {
      unifiedDetailsRef.current = next
      setUnifiedDetails(next)
    }
  }, [])

  const loadUnified = useCallback(
    async (silent = false) => {
      if (!silent) setUnifiedLoading(true)
      try {
        const payload = await api<UnifiedAgentPayload>('/api/agent-registry/unified')
        const prev = unifiedRef.current
        // 2026-12-23 性能：15 秒轮询内容没变就不 setUnified（新对象会让整块面板白重渲染）。
        const same = prev !== null && JSON.stringify(prev) === JSON.stringify(payload)
        unifiedRef.current = payload
        if (!same) setUnified(payload)
        setUnifiedError('')
        setUnifiedStale(false)
        void hydrateUnifiedDetails(payload.items)
      } catch (err) {
        // 有旧数据就留着并标明未刷新；只有第一次就没读到时才整页报错。
        if (unifiedRef.current) {
          setUnifiedError('')
          setUnifiedStale(true)
        } else {
          setUnifiedError(describeMasterError(err, loadUnifiedFailedText))
        }
      } finally {
        unifiedAtRef.current = Date.now()
        if (!silent) setUnifiedLoading(false)
      }
    },
    [hydrateUnifiedDetails, loadUnifiedFailedText],
  )

  // 对话里刚把某个智能体停用/启用/删除/改完，列表要当场跟着变；
  // 不能等下一拍轮询——用户会以为操作没生效，又去点一次按钮。
  useEffect(() => {
    const onRegistryChanged = () => {
      void load(true)
      void loadUnified(true)
    }
    window.addEventListener('master:registry-changed', onRegistryChanged)
    return () => window.removeEventListener('master:registry-changed', onRegistryChanged)
  }, [load, loadUnified])

  /**
   * 自动刷新（2026-12-13 收口）：原来用 setInterval + visibility 判断，
   * 真实页面出现过「停用/启用成功了，左侧卡片仍停在旧状态」——定时器一旦
   * 被后台节流或 effect 重挂就再也不补拍。改用全站同一个 useSmartPoll：
   * 用 setTimeout 链、页面切回前台立刻补一拍，慢请求也不会叠。
   */
  const firstPollRef = useRef(true)
  const lastPollViewRef = useRef(view)
  useSmartPoll(
    async () => {
      const viewChanged = lastPollViewRef.current !== view
      lastPollViewRef.current = view
      const silent = !firstPollRef.current && !viewChanged
      firstPollRef.current = false
      if (view === 'all') {
        await Promise.all([loadUnified(silent), load(silent)])
      } else {
        // 头部总账读数（共 N 个 · 三套各多少）常驻后，非「全部」视图也要有一份 /unified：
        // 挂载首拍拉一次，之后最多每 15 秒静默补一拍，不和 5 秒的定义轮询同频。
        const stale = Date.now() - unifiedAtRef.current >= 15_000
        await Promise.all([stale ? loadUnified(true) : Promise.resolve(), load(silent)])
      }
    },
    { active: false, idleMs: view === 'all' ? 15_000 : 5_000, resetKey: view },
  )

  const clearDefinitions = useCallback(() => {
    // 切页签收场要和同比基准一起清，否则清空后第一拍相同内容会被误判“没变化”而不写回。
    definitionsRef.current = []
    setDefinitions([])
  }, [])

  return {
    definitions,
    clearDefinitions,
    loading,
    error,
    updatedAt,
    unified,
    unifiedLoading,
    unifiedError,
    unifiedStale,
    unifiedDetails,
    load,
    loadUnified,
    setDefinitions,
    setLoading,
    setError,
    setUpdatedAt,
    setUnified,
    setUnifiedError,
    setUnifiedLoading,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
