// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 2026-07-28 立:SearchBar 三段式搜索面板的"历史"段数据 hook。
// 2026-08-01 重构:接入 @ihui/shared 的 createUseHistoryStorage 工厂,
//   消除端内重复的 localStorage 读写 + useState/useEffect 同步逻辑(AGENTS.md §3 共享层优先)。
// 封装 localStorage 'searchHistory' 键的读写,带 SSR + quota exceeded 防护,
// 上限 10 条 + 提交去重(最新在前)。
// 用法:
//   const { history, addHistory, clearHistory } = useSearchHistory()
// 仅在客户端运行(SSR 安全 transport),可被任意 SearchBar 消费者独立使用。

import * as React from 'react'
import {
  clearSearchHistoryAll,
  getSearchHistoryRows,
  recordSearchHistory,
} from '@ihui/api-client'
import { createHistoryStorage } from '@ihui/shared/utils/storage'
import { createUseHistoryStorage } from '@ihui/shared/hooks/use-storage'
import type { UseSearchHistoryResult } from '@ihui/types'
import { createSSRSafeWebTransport } from '@/stores/storage-adapter'

const SEARCH_HISTORY_KEY = 'searchHistory'
const MAX_ITEMS = 10

// 模块级构造 transport + storage + hook 工厂(避免每次渲染重建)
const transport = createSSRSafeWebTransport()
const searchHistoryStorage = createHistoryStorage<string>({
  transport,
  key: SEARCH_HISTORY_KEY,
  maxItems: MAX_ITEMS,
})
const useSearchHistoryStorage = createUseHistoryStorage<string>({ storage: searchHistoryStorage })

export function useSearchHistory(): UseSearchHistoryResult {
  const { list, push, clear } = useSearchHistoryStorage()
  // I-07(2026-11-27):服务端 `/api/search/history` 是权威历史。首屏先用本端缓存即时渲染,
  // 登录态返回后切到服务端列表;换端后不再丢历史。
  const [serverList, setServerList] = React.useState<string[] | null>(null)

  React.useEffect(() => {
    let cancelled = false
    void getSearchHistoryRows({ limit: MAX_ITEMS })
      .then((res) => {
        if (cancelled || !res.success) return
        const rows = res.data?.list ?? []
        // 后端每次搜索都会追加一行,同一关键词可能有重复;展示层按"最新在前"去重。
        const seen = new Set<string>()
        const unique = rows
          .map((row) => row.query)
          .filter((query) => {
            if (!query || seen.has(query)) return false
            seen.add(query)
            return true
          })
          .slice(0, MAX_ITEMS)
        setServerList(unique)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const history = serverList ?? list

  return {
    history,
    // 保留原 trim 行为(空串/纯空白跳过);服务端历史由实际搜索请求写入,
    // 这里同时做乐观更新,避免面板在搜索结果回来前短暂回退。
    addHistory: (item: string) => {
      const trimmed = item.trim()
      if (!trimmed) return
      void push(trimmed)
      // 本端全局搜索若已由 GET /search 顺带落库,这里会多一行;展示层已去重,
      // 但端内本地筛选路径只有这一次显式写入,不能省。
      void recordSearchHistory({ query: trimmed }).catch(() => undefined)
      setServerList((prev) => {
        const base = prev ?? list
        return [trimmed, ...base.filter((entry) => entry !== trimmed)].slice(0, MAX_ITEMS)
      })
    },
    clearHistory: () => {
      void clear()
      setServerList([])
      void clearSearchHistoryAll().catch(() => undefined)
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
