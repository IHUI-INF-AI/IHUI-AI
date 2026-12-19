// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * useNewsFavorites —— 资讯收藏跨端行为单一真相源(2026-12-20 立)。
 *
 * 与 useNewsReadIds 同构:读取/增删/落盘规则唯一实现,Web localStorage 与
 * RN AsyncStorage 只注入平台存储适配器;收藏列表取数同样收在此处,Web / RN
 * 不再各写一套请求、排序或错误文案。
 */
import * as React from 'react'
import { getNewsFavorites } from '@ihui/api-client'

import {
  NEWS_FAVORITE_IDS_STORAGE_KEY,
  normalizeNewsArticleList,
  parseNewsFavoriteIds,
  withNewsFavoriteId,
  type NewsListArticle,
} from '../news/feed'

/** 平台存储适配器:Web localStorage 同步、RN AsyncStorage 异步,接口一致 */
export interface NewsFavoriteStorage {
  getItem(key: string): string | null | Promise<string | null>
  setItem(key: string, value: string): void | Promise<void>
}

export interface UseNewsFavoritesResult {
  /** 收藏文章 id 列表(按收藏先后顺序) */
  favoriteIds: string[]
  /** 切换收藏态(幂等增删并写回存储) */
  toggleFavorite: (id: string) => void
  /** 显式设置某篇收藏态(幂等) */
  setFavorite: (id: string, nextFavorited: boolean) => void
  /** 判断某篇文章是否已收藏 */
  isFavorite: (id: string) => boolean
}

export function useNewsFavorites(adapter: NewsFavoriteStorage): UseNewsFavoritesResult {
  const [favoriteIds, setFavoriteIds] = React.useState<string[]>([])
  const favoriteIdsRef = React.useRef<string[]>([])

  const apply = React.useCallback((next: string[]) => {
    favoriteIdsRef.current = next
    setFavoriteIds(next)
  }, [])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const raw = await adapter.getItem(NEWS_FAVORITE_IDS_STORAGE_KEY)
        if (cancelled || !raw) return
        const loaded = parseNewsFavoriteIds(raw)
        if (loaded.length === 0) return
        // 读取期间若用户已经点过收藏,保留本轮点击结果,避免异步回填把新收藏冲掉
        const current = favoriteIdsRef.current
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
        // 存储读取失败时静默忽略(收藏集合非关键路径)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [apply, adapter])

  const setFavorite = React.useCallback(
    (id: string, nextFavorited: boolean) => {
      const prev = favoriteIdsRef.current
      const next = withNewsFavoriteId(prev, id, nextFavorited)
      if (next === prev) return
      apply(next)
      try {
        void Promise.resolve(
          adapter.setItem(NEWS_FAVORITE_IDS_STORAGE_KEY, JSON.stringify(next)),
        ).catch(() => {
          // 写入失败不阻断阅读(收藏态非关键路径)
        })
      } catch {
        // 同步存储异常(如隐私模式禁用)同样不阻断阅读
      }
    },
    [apply, adapter],
  )

  const toggleFavorite = React.useCallback(
    (id: string) => {
      setFavorite(id, !favoriteIdsRef.current.includes(id))
    },
    [setFavorite],
  )

  const isFavorite = React.useCallback((id: string) => favoriteIds.includes(id), [favoriteIds])

  return { favoriteIds, toggleFavorite, setFavorite, isFavorite }
}

export interface UseNewsFavoritesFeedResult {
  items: NewsListArticle[]
  isLoading: boolean
  error: string | null
  refresh: () => void
}

/** 按收藏 id 批量取回已发布文章(保持输入顺序,接口异常显式报错不静默清空) */
export function useNewsFavoritesFeed(ids: readonly string[]): UseNewsFavoritesFeedResult {
  const [items, setItems] = React.useState<NewsListArticle[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [version, setVersion] = React.useState(0)
  const idsKey = ids.join(',')

  React.useEffect(() => {
    let cancelled = false
    const wanted = idsKey ? idsKey.split(',') : []
    if (wanted.length === 0) {
      setItems([])
      setError(null)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError(null)
    void (async () => {
      try {
        const res = await getNewsFavorites(wanted)
        if (!res.success) throw new Error(res.error || '收藏加载失败')
        const list = normalizeNewsArticleList(res.data?.list)
        const byId = new Map(list.map((article) => [article.id, article]))
        // 按收藏顺序重排:接口按发布时间返回,但用户心智是「最近收藏在最前」
        const ordered = wanted
          .map((id) => byId.get(id))
          .filter((article): article is NewsListArticle => Boolean(article))
        if (!cancelled) setItems(ordered)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '收藏加载失败')
          setItems([])
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [idsKey, version])

  const refresh = React.useCallback(() => setVersion((v) => v + 1), [])

  return { items, isLoading, error, refresh }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
