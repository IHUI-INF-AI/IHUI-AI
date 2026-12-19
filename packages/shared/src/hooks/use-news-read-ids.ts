// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * useNewsReadIds —— 资讯已读状态跨端行为单一真相源(2026-12-19 立)。
 *
 * 把「进页读取已读集合 / 点击幂等追加 / 落同一存储键」收成一份,
 * Web `PageClient`(localStorage)与 RN `NewsScreen`(AsyncStorage)只注入平台存储适配器,
 * 不再各自写一套 useState + useEffect + AsyncStorage/localStorage 读写。
 * 解析与追加规则来自 `@ihui/shared/news` 的 `parseNewsReadIds` / `withNewsReadId`。
 */
import * as React from 'react'

import { NEWS_READ_IDS_STORAGE_KEY, parseNewsReadIds, withNewsReadId } from '../news/feed'

/** 平台存储适配器:Web localStorage 同步、RN AsyncStorage 异步,接口一致 */
export interface NewsReadIdStorage {
  getItem(key: string): string | null | Promise<string | null>
  setItem(key: string, value: string): void | Promise<void>
}

export interface UseNewsReadIdsResult {
  /** 已读文章 id 列表(点击过的文章,按首次点击顺序) */
  readIds: string[]
  /** 标记已读:幂等追加并写回存储(重复点击不重复写) */
  markRead: (id: string) => void
  /** 判断某篇文章是否已读 */
  isRead: (id: string) => boolean
}

export function useNewsReadIds(adapter: NewsReadIdStorage): UseNewsReadIdsResult {
  const [readIds, setReadIds] = React.useState<string[]>([])
  const readIdsRef = React.useRef<string[]>([])

  const apply = React.useCallback((next: string[]) => {
    readIdsRef.current = next
    setReadIds(next)
  }, [])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const raw = await adapter.getItem(NEWS_READ_IDS_STORAGE_KEY)
        if (cancelled || !raw) return
        const loaded = parseNewsReadIds(raw)
        if (loaded.length === 0) return
        // 读取期间若用户已经点过文章,保留本轮点击结果,避免异步回填把新已读冲掉
        const current = readIdsRef.current
        if (current.length === 0) {
          apply(loaded)
          return
        }
        const merged = [...loaded]
        for (const id of current) {
          if (!merged.includes(id)) merged.push(id)
        }
        apply(merged)
      } catch {
        // 存储读取失败时静默忽略(已读集合非关键路径)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [apply, adapter])

  const markRead = React.useCallback(
    (id: string) => {
      const prev = readIdsRef.current
      const next = withNewsReadId(prev, id)
      if (next === prev) return
      apply(next)
      try {
        void Promise.resolve(
          adapter.setItem(NEWS_READ_IDS_STORAGE_KEY, JSON.stringify(next)),
        ).catch(() => {
          // 写入失败不阻断阅读(已读态非关键路径)
        })
      } catch {
        // 同步存储异常(如隐私模式禁用)同样不阻断阅读
      }
    },
    [apply, adapter],
  )

  const isRead = React.useCallback((id: string) => readIds.includes(id), [readIds])

  return { readIds, markRead, isRead }
}
