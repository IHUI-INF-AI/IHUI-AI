// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { errorMessageOr } from '../utils/error-messages'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type PageData } from '@ihui/api-client'

export type Fetcher<T> = (query: {
  page: number
  pageSize: number
}) => Promise<{ success: true; data: PageData<T> | T[] } | { success: false; error?: string }>

/**
 * 取数语义:
 * - `initial` 首屏 —— 整屏 loading,替换 items
 * - `refresh` 下拉重置 —— 下拉指示器,替换 items
 * - `append`  上拉追页 —— 底部加载指示,追加 items(可按 dedupeBy 去重)
 * - `jump`    页码跳转 —— 整屏 loading,替换 items(翻页型列表用)
 */
type PageFetchMode = 'initial' | 'refresh' | 'append' | 'jump'

export interface PaginatedListResult<T> {
  items: T[]
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  error: string
  page: number
  total: number
  /** 总页数。后端不给 total 时恒为 0(不知道总数就没有"第几页/共几页"可显示) */
  totalPages: number
  /** 还有下一页(判据见 fetch 内两分支:后端给 total 就按条数,不给就按本页条数) */
  hasMore: boolean
  refresh: () => void
  loadMore: () => void
  /** 跳到指定页(**替换**语义,不是追加):页码导航型列表用;与 loadMore 共用同一把并发锁 */
  goToPage: (page: number) => void
  removeItem: (predicate: (item: T) => boolean) => void
  /** 原地改列表项(标记已读、切换收藏态这类"不重取、只改这一条"的动作) */
  patchItem: (predicate: (item: T) => boolean, patch: Partial<T>) => void
}

/**
 * 到底判定的入参(交给 options.hasMore 覆盖时用)
 */
export interface HasMoreContext<T> {
  items: T[]
  page: number
  total: number
  /** 最近一页取回的条数 */
  lastCount: number
  pageSize: number
}

export interface UsePaginatedListOptions<T> {
  /**
   * 追加分页时按此键去重(默认不去重)。
   *
   * 后端页边界会因数据插入而回退:第 1 页取完、别人插了一条新数据,再取第 2 页时
   * 原来第 20 条会被挤到第 2 页首位 ⇒ 列表里同一项出现两次。
   * 传 `(item) => item.id` 即可消除;不传则保持历史行为(直接拼接)。
   */
  dedupeBy?: (item: T) => string | number

  /**
   * 覆盖默认到底判定。
   *
   * 默认两分支(后端给 total 就按累计条数、不给就按"本页是否取满")在**一次取多源合并**
   * 的列表上判不出来:比如记录页把「消耗流水」与「充值记录」两套分页并成一张时间线,
   * 任一源还有下一页就得继续取,而合并后的 items 条数与任一源的 total 都对不上。
   * 这类调用方传本函数返回真实值即可;必须是**纯函数**(每帧都会调,不得在里面 setState)。
   */
  hasMore?: (ctx: HasMoreContext<T>) => boolean
}

/**
 * 分页列表管理 Hook(无平台依赖,纯 React hooks)
 *
 * 在 shared/use-pagination 纯状态 hook 之上扩展列表管理:
 * items / loading / refreshing / loadingMore / error / refresh / loadMore / goToPage / removeItem。
 *
 * 各端(RN/Taro/Web)可直接 re-export 使用,避免重复实现。
 *
 * **fetcher 必须稳定**(useCallback 包裹)。本 hook 的挂载取数挂在 `[fetch]` 上,
 * 而 fetch 依赖 fetcher 身份:传内联箭头函数会让每次渲染都重建 fetch ⇒ 无限重取第一页。
 */
export function usePaginatedList<T>(
  fetcher: Fetcher<T>,
  pageSize = 20,
  options: UsePaginatedListOptions<T> = {},
): PaginatedListResult<T> {
  const { dedupeBy, hasMore: hasMoreOf } = options
  const [items, setItems] = useState<T[]>([])
  // 初值必须是 true:effect 在 paint 之后才跑,写 false 会让首帧"既不 loading 也没数据",
  // 列表屏的 `loading && items.length === 0` 骨架屏判据当场落空 ⇒ 先闪一帧空态再进骨架
  // (2026-10-29 接 ArticleListScreen 时实测到,故在源头改,而不是让每张屏各自兜一层)。
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  /** 后端给不给 total 是两回事:给了就按累计条数判到底,不给就只能按"本页是否取满"自守。 */
  const [totalKnown, setTotalKnown] = useState(false)
  const [lastCount, setLastCount] = useState(0)
  // XUI-032:loadMore 的门口锁必须同步生效(state 在闭包里滞后,同 tick 连点会并发取同一页);
  // requestSeq 用于丢弃被刷新/新请求覆盖的过期响应,避免旧页数据后到把列表拼错。
  const requestSeqRef = useRef(0)
  const loadingMoreLockRef = useRef(false)
  /** 合并策略与"何时重取"无关,走 ref 让调用方可以内联传,不逼它再包一层 useCallback */
  const dedupeByRef = useRef(dedupeBy)
  dedupeByRef.current = dedupeBy
  const hasMoreOfRef = useRef(hasMoreOf)
  hasMoreOfRef.current = hasMoreOf

  const fetch = useCallback(
    async (nextPage: number, mode: PageFetchMode) => {
      const seq = ++requestSeqRef.current
      // replace 语义:首屏/下拉重置/跳页都是"这一页就是全部",只有 append 才往后面接
      const replaces = mode !== 'append'
      if (replaces) {
        loadingMoreLockRef.current = false
        if (mode === 'refresh') setRefreshing(true)
        else setLoading(true)
      } else {
        loadingMoreLockRef.current = true
        setLoadingMore(true)
      }
      setError('')
      try {
        const res = await fetcher({ page: nextPage, pageSize })
        if (seq !== requestSeqRef.current) return
        if (res.success) {
          const list = Array.isArray(res.data) ? res.data : res.data.list
          setItems((prev) => {
            if (replaces) return list
            const key = dedupeByRef.current
            if (!key) return [...prev, ...list]
            const seen = new Set(prev.map(key))
            return [...prev, ...list.filter((item) => !seen.has(key(item)))]
          })
          setLastCount(list.length)
          if (!Array.isArray(res.data)) {
            const nextTotal = res.data.total
            // total 缺失/非有限数绝不能当作 0:hasMore 会恒为 false,第二页永远取不到。
            // 取不到总数就退回"本页是否取满"那一路(见下面 hasMore)。
            if (typeof nextTotal === 'number' && Number.isFinite(nextTotal)) {
              setTotal(nextTotal)
              setTotalKnown(true)
            }
          }
          setPage(nextPage)
        } else {
          setError(res.error || '加载失败')
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return
        setError(errorMessageOr(err, '加载失败'))
      } finally {
        // 只有最新请求才允许收尾,过期请求不得覆盖新一轮的 loading 状态。
        if (seq === requestSeqRef.current) {
          setLoading(false)
          setRefreshing(false)
          setLoadingMore(false)
          loadingMoreLockRef.current = false
        }
      }
    },
    [fetcher, pageSize],
  )

  useEffect(() => {
    void fetch(1, 'initial')
  }, [fetch])

  const hasMore = hasMoreOfRef.current
    ? hasMoreOfRef.current({ items, page, total, lastCount, pageSize })
    : totalKnown
      ? items.length < total
      : lastCount === pageSize
  const totalPages = totalKnown && pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 0

  const refresh = useCallback(() => {
    void fetch(1, 'refresh')
  }, [fetch])

  const loadMore = useCallback(() => {
    if (loadingMoreLockRef.current || !hasMore) return
    void fetch(page + 1, 'append')
  }, [fetch, hasMore, page])

  const goToPage = useCallback(
    (target: number) => {
      if (!Number.isFinite(target) || target < 1 || target === page) return
      if (loadingMoreLockRef.current) return
      void fetch(Math.floor(target), 'jump')
    },
    [fetch, page],
  )

  const removeItem = useCallback((predicate: (item: T) => boolean) => {
    setItems((prev) => prev.filter((item) => !predicate(item)))
    setTotal((prev) => Math.max(0, prev - 1))
  }, [])

  const patchItem = useCallback((predicate: (item: T) => boolean, patch: Partial<T>) => {
    setItems((prev) => prev.map((item) => (predicate(item) ? { ...item, ...patch } : item)))
  }, [])

  return {
    items,
    loading,
    refreshing,
    loadingMore,
    error,
    page,
    total,
    totalPages,
    hasMore,
    refresh,
    loadMore,
    goToPage,
    removeItem,
    patchItem,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
