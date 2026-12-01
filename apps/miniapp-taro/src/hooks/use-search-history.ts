// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序搜索历史 hook —— 与 web / mobile-rn 同构(I-07)。
 *
 * 权威源是后端 GET /api/search/history;Taro.storage 的 'searchHistory' 只做首屏即时缓存。
 * 小程序多数搜索是端内本地筛选,不会经过 GET /api/search 的隐式落库,
 * 因此提交时显式走 POST /api/search/history。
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
import { createTaroStorageTransport } from '@/stores/storage-adapter'

const SEARCH_HISTORY_KEY = 'searchHistory'
const MAX_ITEMS = 10

const transport = createTaroStorageTransport()
const searchHistoryStorage = createHistoryStorage<string>({
  transport,
  key: SEARCH_HISTORY_KEY,
  maxItems: MAX_ITEMS,
})
const useSearchHistoryStorage = createUseHistoryStorage<string>({ storage: searchHistoryStorage })

export function useSearchHistory(): UseSearchHistoryResult {
  const { list, push, clear } = useSearchHistoryStorage()
  const [serverList, setServerList] = React.useState<string[] | null>(null)

  React.useEffect(() => {
    let cancelled = false
    void getSearchHistoryRows({ limit: MAX_ITEMS })
      .then((res) => {
        if (cancelled || !res.success) return
        const rows = res.data?.list ?? []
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
