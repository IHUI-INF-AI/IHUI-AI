// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 搜索历史 hook 工厂 —— web 与 RN 的唯一实现(2026-12-15 收口)。
 *
 * 两个端此前各写一份 80 行、逐字同构的实现:同一 storage key、同一上限、同一去重口径、
 * 同一"服务端权威 + 本端即时缓存 + 乐观更新"三段式。差异只有两处,都做成注入面:
 *   1. `transport`  —— web 落 localStorage、RN 落 AsyncStorage
 *   2. `loadRows` / `record` / `clearAll` —— 端内把 api-client 的函数适配成三个动作
 *
 * 为什么不让 shared 直接调 `@ihui/api-client`:那样工厂就被绑死在一套接口形态上,
 * 端内改一次接口形状要回来改这里。注入三个动作后,工厂只管"列表 + 去重 + 乐观更新"。
 */
import * as React from 'react'
import type { UseSearchHistoryResult } from '@ihui/types'
import { createHistoryStorage, type CreateHistoryStorageOptions } from '../utils/storage'
import { createUseHistoryStorage } from './use-storage'

/** 两端共用同一 key 与同一上限 —— 换端、换设备看到的都是同一份口径。 */
export const SEARCH_HISTORY_KEY = 'searchHistory'
export const SEARCH_HISTORY_MAX_ITEMS = 10

export interface SearchHistorySpec {
  /** 本端存储通道(web: localStorage 包装,RN: AsyncStorage 包装)。 */
  readonly transport: CreateHistoryStorageOptions<string>['transport']
  /** 读服务端权威历史(只给条数上限;是否去重由本工厂统一做)。 */
  readonly loadRows: (limit: number) => Promise<string[]>
  /** 服务端记一条搜索。 */
  readonly record: (query: string) => Promise<unknown>
  /** 清空服务端历史。 */
  readonly clearAll: () => Promise<unknown>
}

/**
 * 按注入面造一个 `useSearchHistory`。
 * 端内薄壳只写 `export const useSearchHistory = createUseSearchHistory({ ... })`。
 */
export function createUseSearchHistory(spec: SearchHistorySpec): () => UseSearchHistoryResult {
  // 模块级构造:transport + storage + hook 工厂只建一次,不走渲染期重建
  const storage = createHistoryStorage<string>({
    transport: spec.transport,
    key: SEARCH_HISTORY_KEY,
    maxItems: SEARCH_HISTORY_MAX_ITEMS,
  })
  const useLocalHistory = createUseHistoryStorage<string>({ storage })

  return function useSearchHistory(): UseSearchHistoryResult {
    const { list, push, clear } = useLocalHistory()
    // 服务端是权威历史:首屏先用本端缓存即时渲染,服务端列表回来后再切过去。
    const [serverList, setServerList] = React.useState<string[] | null>(null)

    React.useEffect(() => {
      let cancelled = false
      void spec
        .loadRows(SEARCH_HISTORY_MAX_ITEMS)
        .then((rows) => {
          if (cancelled) return
          // 后端每搜一次追加一行,同一关键词会有多行 —— 展示层按"最新在前"去重。
          const seen = new Set<string>()
          const unique = rows
            .filter((query) => {
              if (!query || seen.has(query)) return false
              seen.add(query)
              return true
            })
            .slice(0, SEARCH_HISTORY_MAX_ITEMS)
          // 服务端空结果不覆盖本地缓存:离线/接口失败/服务端尚未落库时,
          // 把 [] 盖上去会让用户明明搜过却看到空历史(search-overlay 回归实测)。
          // 服务端真有数据才切换权威;清空走 clearHistory(同时清本地 + setServerList([]))。
          setServerList(unique.length > 0 ? unique : null)
        })
        .catch(() => undefined)
      return () => {
        cancelled = true
      }
      // spec 在模块级一次性传入,生命周期内不变
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const history = serverList ?? list

    return {
      history,
      // 保留原 trim 行为(空串/纯空白跳过);同时做乐观更新,
      // 避免面板在服务端结果回来前短暂回退到旧列表。
      addHistory: (item: string) => {
        const trimmed = item.trim()
        if (!trimmed) return
        void push(trimmed)
        void spec.record(trimmed).catch(() => undefined)
        setServerList((prev) => {
          const base = prev ?? list
          return [trimmed, ...base.filter((entry) => entry !== trimmed)].slice(
            0,
            SEARCH_HISTORY_MAX_ITEMS,
          )
        })
      },
      clearHistory: () => {
        void clear()
        setServerList([])
        void spec.clearAll().catch(() => undefined)
      },
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
