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
import { errorMessageOr } from '../utils/error-messages'
import * as React from 'react'
import {
  addFavorite,
  deleteFavorite,
  getMe,
  getNewsFavorites,
  getToken,
  listFavorites,
} from '@ihui/api-client'

import {
  NEWS_FAVORITE_IDS_STORAGE_KEY,
  NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY,
  mergeNewsFavoriteIds,
  normalizeNewsArticleList,
  parseNewsFavoriteIds,
  parseNewsFavoriteSyncBase,
  withNewsFavoriteId,
  type NewsFavoriteSyncBase,
  type NewsListArticle,
} from '../news/feed'

/** 平台存储适配器:Web localStorage 同步、RN AsyncStorage 异步,接口一致 */
export interface NewsFavoriteStorage {
  getItem(key: string): string | null | Promise<string | null>
  setItem(key: string, value: string): void | Promise<void>
}

export interface UseNewsFavoritesOptions {
  /**
   * 当前登录账号 ID(用于账号云端收藏同步)。
   * 省略时自动探测本地令牌与当前用户;显式传 null 表示匿名态,不发云端请求。
   */
  accountId?: string | null
}

export interface UseNewsFavoritesResult {
  /** 收藏文章 id 列表(按收藏先后顺序) */
  favoriteIds: string[]
  /** 切换收藏态(幂等增删并写回本地与账号云端) */
  toggleFavorite: (id: string) => void
  /** 显式设置某篇收藏态(幂等) */
  setFavorite: (id: string, nextFavorited: boolean) => void
  /** 判断某篇文章是否已收藏 */
  isFavorite: (id: string) => boolean
}

const NEWS_CLOUD_PAGE_SIZE = 100
const NEWS_CLOUD_MAX_PAGES = 10

/** 拉取当前账号全部资讯收藏 id(按收藏时间倒序;任一步失败返回 null,不覆盖本地) */
async function fetchCloudNewsFavoriteIds(): Promise<string[] | null> {
  const ids: string[] = []
  for (let page = 1; page <= NEWS_CLOUD_MAX_PAGES; page += 1) {
    try {
      const res = await listFavorites({
        resourceType: 'news',
        page,
        pageSize: NEWS_CLOUD_PAGE_SIZE,
      })
      if (!res.success || !res.data || !Array.isArray(res.data.list)) return null
      for (const row of res.data.list) {
        const id = String(row?.resourceId ?? '').trim()
        if (id) ids.push(id)
      }
      if (res.data.list.length < NEWS_CLOUD_PAGE_SIZE) break
    } catch {
      return null
    }
  }
  return parseNewsFavoriteIds(JSON.stringify(ids))
}

/** 解析当前云同步账号;显式传 null 即匿名态,不发任何云请求 */
async function resolveCloudAccountId(explicit: string | null | undefined): Promise<string | null> {
  if (explicit !== undefined) {
    const clean = typeof explicit === 'string' ? explicit.trim() : ''
    return clean || null
  }
  try {
    if (!getToken()) return null
    const res = await getMe()
    if (res.success && res.data?.user?.id) return String(res.data.user.id)
  } catch {
    // 未登录或网络异常时静默退回纯本地收藏
  }
  return null
}

export function useNewsFavorites(
  adapter: NewsFavoriteStorage,
  options?: UseNewsFavoritesOptions,
): UseNewsFavoritesResult {
  const [favoriteIds, setFavoriteIds] = React.useState<string[]>([])
  const favoriteIdsRef = React.useRef<string[]>([])
  const cloudAccountRef = React.useRef<string | null>(null)
  const syncBaseRef = React.useRef<NewsFavoriteSyncBase | null>(null)
  const cloudQueueRef = React.useRef<Promise<void>>(Promise.resolve())
  const localVersionRef = React.useRef(0)
  const explicitAccountId = options?.accountId

  const apply = React.useCallback((next: string[]) => {
    favoriteIdsRef.current = next
    setFavoriteIds(next)
  }, [])

  const persistFavoriteIds = React.useCallback(
    (ids: string[]) => {
      try {
        void Promise.resolve(
          adapter.setItem(NEWS_FAVORITE_IDS_STORAGE_KEY, JSON.stringify(ids)),
        ).catch(() => {
          // 写入失败不阻断阅读(收藏态非关键路径)
        })
      } catch {
        // 同步存储异常(如隐私模式禁用)同样不阻断阅读
      }
    },
    [adapter],
  )

  const persistBase = React.useCallback(
    (base: NewsFavoriteSyncBase) => {
      try {
        void Promise.resolve(
          adapter.setItem(NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY, JSON.stringify(base)),
        ).catch(() => {
          // 基线写入失败仅影响下一轮增量合并,不阻断收藏
        })
      } catch {
        // 存储不可用时不阻断收藏
      }
    },
    [adapter],
  )

  React.useEffect(() => {
    let cancelled = false
    localVersionRef.current = 0
    cloudAccountRef.current = null
    syncBaseRef.current = null
    cloudQueueRef.current = Promise.resolve()

    void (async () => {
      // 1. 先读本地收藏:即使未登录/云端失败也照常可用
      try {
        const raw = await adapter.getItem(NEWS_FAVORITE_IDS_STORAGE_KEY)
        if (cancelled) return
        const loaded = parseNewsFavoriteIds(raw)
        if (loaded.length > 0) {
          // 读取期间若用户已经点过收藏,保留本轮点击结果,避免异步回填把新收藏冲掉
          const current = favoriteIdsRef.current
          if (current.length === 0) {
            apply(loaded)
          } else {
            const merged = [...loaded]
            for (const id of current) {
              if (!merged.includes(id)) merged.push(id)
            }
            apply(merged)
          }
        }
      } catch {
        // 存储读取失败时静默忽略(收藏集合非关键路径)
      }

      // 2. 读取上次账号对齐基线
      let storedBase: NewsFavoriteSyncBase | null = null
      try {
        storedBase = parseNewsFavoriteSyncBase(
          await adapter.getItem(NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY),
        )
      } catch {
        storedBase = null
      }

      // 3. 解析账号并排队执行一次「拉取 + 三向合并 + 差量回推」
      const accountId = await resolveCloudAccountId(explicitAccountId)
      if (cancelled || !accountId) return
      cloudAccountRef.current = accountId
      const initialBase: NewsFavoriteSyncBase =
        storedBase && storedBase.accountId === accountId ? storedBase : { accountId, ids: [] }
      syncBaseRef.current = initialBase

      cloudQueueRef.current = cloudQueueRef.current
        .then(async () => {
          if (cancelled || cloudAccountRef.current !== accountId) return
          const remote = await fetchCloudNewsFavoriteIds()
          if (!remote || cancelled || cloudAccountRef.current !== accountId) return
          const versionAtStart = localVersionRef.current
          const currentLocal = favoriteIdsRef.current
          const baseIds =
            syncBaseRef.current?.accountId === accountId ? syncBaseRef.current.ids : []
          const merged = mergeNewsFavoriteIds(baseIds, currentLocal, remote)
          const remoteSet = new Set(remote)
          const mergedSet = new Set(merged)
          const failedAdds = new Set<string>()
          const failedDeletes = new Set<string>()
          await Promise.all([
            ...merged
              .filter((id) => !remoteSet.has(id))
              .map(async (id) => {
                try {
                  const res = await addFavorite('news', id)
                  if (!res.success) failedAdds.add(id)
                } catch {
                  failedAdds.add(id)
                }
              }),
            ...remote
              .filter((id) => !mergedSet.has(id))
              .map(async (id) => {
                try {
                  const res = await deleteFavorite('news', id)
                  if (!res.success) failedDeletes.add(id)
                } catch {
                  failedDeletes.add(id)
                }
              }),
          ])
          if (cancelled || cloudAccountRef.current !== accountId) return
          const nextBaseIds = merged.filter((id) => !failedAdds.has(id))
          for (const id of failedDeletes) {
            if (!nextBaseIds.includes(id)) nextBaseIds.push(id)
          }
          const nextBase: NewsFavoriteSyncBase = { accountId, ids: nextBaseIds }
          syncBaseRef.current = nextBase
          persistBase(nextBase)
          // 同步期间用户又点过收藏则保留本地最新态,后续入队的写穿请求会继续对齐
          if (localVersionRef.current !== versionAtStart) return
          const current = favoriteIdsRef.current
          const same =
            current.length === merged.length && current.every((id, index) => id === merged[index])
          if (!same) {
            apply(merged)
            persistFavoriteIds(merged)
          }
        })
        .catch(() => {
          // 云端同步失败静默,本地收藏保持可用;基线未推进,下次进入自动重试
        })
    })()

    return () => {
      cancelled = true
    }
  }, [adapter, explicitAccountId, apply, persistBase, persistFavoriteIds])

  const setFavorite = React.useCallback(
    (id: string, nextFavorited: boolean) => {
      const prev = favoriteIdsRef.current
      const next = withNewsFavoriteId(prev, id, nextFavorited)
      if (next === prev) return
      localVersionRef.current += 1
      apply(next)
      persistFavoriteIds(next)

      const accountId = cloudAccountRef.current
      const cleanId = id.trim()
      if (!accountId || !cleanId) return
      // 写穿:排队在初始同步之后,成功才推进基线;失败留给下次三向合并重试
      cloudQueueRef.current = cloudQueueRef.current
        .then(async () => {
          if (cloudAccountRef.current !== accountId) return
          try {
            const res = nextFavorited
              ? await addFavorite('news', cleanId)
              : await deleteFavorite('news', cleanId)
            if (!res.success) return
          } catch {
            return
          }
          if (cloudAccountRef.current !== accountId) return
          const currentBase =
            syncBaseRef.current?.accountId === accountId ? syncBaseRef.current.ids : []
          const nextBaseIds = nextFavorited
            ? currentBase.includes(cleanId)
              ? currentBase
              : [cleanId, ...currentBase]
            : currentBase.filter((item) => item !== cleanId)
          const nextBase: NewsFavoriteSyncBase = { accountId, ids: nextBaseIds }
          syncBaseRef.current = nextBase
          persistBase(nextBase)
        })
        .catch(() => {
          // 离线/接口失败不阻断本地收藏
        })
    },
    [apply, persistBase, persistFavoriteIds],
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
          setError(errorMessageOr(err, '收藏加载失败'))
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
