// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mobile-rn 搜索历史 hook —— 与 web 端 apps/web/src/hooks/use-search-history.ts 同构:
 * 同一 key('searchHistory')、同一上限(10 条、去重最新在前),共享层工厂单点实现。
 * 差异仅在 transport:web 用 localStorage,本端用 AsyncStorage。
 */
import * as React from 'react'
import {
  clearSearchHistoryAll,
  getSearchHistoryRows,
  recordSearchHistory,
} from '@ihui/api-client'
import { createHistoryStorage } from '@ihui/shared/utils/storage'
import { createUseHistoryStorage } from '@ihui/shared/hooks/use-storage'
import type { UseSearchHistoryResult } from '@ihui/types'
import { createAsyncStorageTransport } from '../stores/storage-adapter'

const SEARCH_HISTORY_KEY = 'searchHistory'
const MAX_ITEMS = 10

// 模块级构造 transport + storage + hook 工厂(避免每次渲染重建)
const transport = createAsyncStorageTransport()
const searchHistoryStorage = createHistoryStorage<string>({
  transport,
  key: SEARCH_HISTORY_KEY,
  maxItems: MAX_ITEMS,
})
const useSearchHistoryStorage = createUseHistoryStorage<string>({ storage: searchHistoryStorage })

export function useSearchHistory(): UseSearchHistoryResult {
  const { list, push, clear } = useSearchHistoryStorage()
  // I-07(2026-11-27):GET /api/search/history 为权威历史,本端 AsyncStorage 只做即时缓存。
  const [serverList, setServerList] = React.useState<string[] | null>(null)

  React.useEffect(() => {
    let cancelled = false
    void getSearchHistoryRows({ limit: MAX_ITEMS })
      .then((res) => {
        if (cancelled || !res.success) return
        const rows = res.data?.list ?? []
        // 后端同一关键词可能有多行(每次搜索都追加),展示层按最新在前去重。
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
    // trim 后空串/纯空白跳过;先乐观更新面板,实际记录由搜索接口落库。
    addHistory: (item: string) => {
      const trimmed = item.trim()
      if (!trimmed) return
      void push(trimmed)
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
