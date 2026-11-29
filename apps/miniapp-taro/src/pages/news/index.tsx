// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 镜像 packages/app/src/features/article-list/ArticleListScreen.tsx（直接渲染共享屏；RN 由 NewsScreen 承载同一屏）
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Taro, { usePullDownRefresh } from '@tarojs/taro'
import { BASE_URL } from '@/utils/api-config'
import ThemeRoot from '@/components/ThemeRoot'
import { ArticleListScreen } from '@ihui/rn-app/features/article-list/ArticleListScreen'
import type { ArticleListItem } from '@ihui/types'
import { t, useTt } from '@/i18n'
import type { ArticleRow, Envelope } from './types'
import { PAGE_SIZE, authHeader, goBack, goDetail } from './helpers'

/** 「全部」伪分类：与 RN NewsScreen 同口径 —— 端内合成，请求时不带 categoryId */
const ALL_CATEGORY = 'all'

/**
 * 2026-11-24:承接底部第 4 个 tab「动态」。
 * 载体 = 端内原生页(自 pkg-user/square 整体迁入主包,tabBar 页必须留主包)。
 * 2026-11-26:UI/交互整屏改为直接渲染共享 ArticleListScreen —— 搜索/分类/置顶/已读/
 * 刷新/空态/错误态/分页页脚与 RN 同一份源码；本页只保留资讯域取数、分类接口、
 * 已读存储与导航。
 */
export default function SquarePage() {
  const tt = useTt()
  const [rows, setRows] = useState<ArticleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** 输入框值（未提交）与已提交搜索词分离，避免每敲一个字都重拉 */
  const [keyword, setKeyword] = useState('')
  const [searchKeyword, setSearchKeyword] = useState('')
  /** 分类 chips：`news_categories` 实回；取不到就只留「全部」，不拿端内硬编码顶上 */
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([])
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORY)
  /** 已读 id：与 RN NewsScreen 同 key(`news_read_ids`)、同语义，进页读一次、点击乐观写入 */
  const [readIds, setReadIds] = useState<string[]>([])
  const pageRef = useRef(1)
  const totalRef = useRef(0)
  const busyRef = useRef(false)
  const listRef = useRef<unknown>(null)

  /** 原生导航栏标题对齐 RN `news.title`（tabBar 文案仍是「动态」） */
  useEffect(() => {
    void Taro.setNavigationBarTitle({ title: tt('news.title', 'AI资讯') })
  }, [tt])

  const load = useCallback(
    async (reset: boolean) => {
      if (busyRef.current) return
      busyRef.current = true
      const nextPage = reset ? 1 : pageRef.current
      if (reset) {
        setLoading(true)
        pageRef.current = 1
      } else {
        setLoadingMore(true)
      }
      setError(null)
      try {
        const res = await Taro.request({
          url: `${BASE_URL}/news/articles`,
          method: 'GET',
          data: {
            page: nextPage,
            pageSize: PAGE_SIZE,
            ...(selectedCategory === ALL_CATEGORY ? {} : { categoryId: selectedCategory }),
            ...(searchKeyword ? { keyword: searchKeyword } : {}),
          },
          header: authHeader(),
        })
        const body = res.data as Envelope
        if (!body || body.success === false) {
          throw new Error(body?.message || t('common.loadFailed'))
        }
        const list = body.data?.list ?? []
        totalRef.current = body.data?.total ?? list.length
        pageRef.current = nextPage + 1
        setRows((prev) => (reset ? list : [...prev, ...list]))
      } catch (e) {
        setError(e instanceof Error ? e.message : t('common.loadFailed'))
        if (reset) setRows([])
      } finally {
        busyRef.current = false
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [selectedCategory, searchKeyword],
  )

  useEffect(() => {
    void load(true)
  }, [load])

  /** 分类 chips 取源头（`GET /news/categories`，与 RN NewsScreen 同一端点） */
  useEffect(() => {
    void (async () => {
      try {
        const res = await Taro.request({
          url: `${BASE_URL}/news/categories`,
          method: 'GET',
          header: authHeader(),
        })
        const body = res.data as {
          data?: { list?: Array<{ id?: string | number; name?: string }> | null } | null
        } | null
        const list = body?.data?.list ?? []
        setCategories(
          list
            .filter(
              (c) =>
                c &&
                c.id !== undefined &&
                c.id !== null &&
                typeof c.name === 'string' &&
                c.name !== '',
            )
            .map((c) => ({ id: String(c.id), name: String(c.name) })),
        )
      } catch {
        // 分类非关键路径：取不到只留「全部」，不阻塞列表
      }
    })()
  }, [])

  /** 已读表：与 RN 同存储 key，脏数据忽略、读取失败不阻塞 */
  useEffect(() => {
    try {
      const raw = Taro.getStorageSync('news_read_ids')
      if (typeof raw === 'string' && raw) {
        const arr: unknown = JSON.parse(raw)
        if (Array.isArray(arr)) setReadIds(arr.map(String))
      }
    } catch {
      // 已读集合非关键路径
    }
  }, [])

  const hasMore = rows.length < totalRef.current

  /** 平台行 → 共享屏 ArticleListItem（日期由共享屏统一转 `YYYY/MM/DD`） */
  const toItem = useCallback(
    (r: ArticleRow): ArticleListItem => ({
      id: r.id,
      title: r.title,
      author: r.authorName || r.categoryName || tt('news.anonAuthor', '佚名'),
      views: r.viewCount ?? 0,
      publishedAt: r.publishedAt ?? r.createdAt ?? '',
      cover: r.coverImage,
      summary: r.summary,
      category: r.categoryName,
      pinned: Boolean(r.isPinned || r.isTop),
    }),
    [tt],
  )

  /** 置顶条目：优先 `isPinned` / `isTop` 实回，否则「全部」分类下取首条（与 RN 同口径） */
  const pinned = useMemo(() => {
    const hit = rows.find((r) => r.isPinned || r.isTop)
    if (hit) return hit
    return selectedCategory === ALL_CATEGORY ? (rows[0] ?? null) : null
  }, [rows, selectedCategory])

  const items = useMemo(() => rows.map(toItem), [rows, toItem])

  const categoryItems = useMemo(
    () => [
      { id: ALL_CATEGORY, label: tt('news.cat.all', '全部') },
      ...categories.map((c) => ({ id: c.id, label: c.name })),
    ],
    [categories, tt],
  )

  const openDetail = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      try {
        Taro.setStorageSync('news_read_ids', JSON.stringify(next))
      } catch {
        // 已读集合非关键路径
      }
      return next
    })
    goDetail(id)
  }, [])

  const handleSearch = useCallback(() => {
    setSearchKeyword(keyword.trim())
  }, [keyword])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await load(true)
    } finally {
      setRefreshing(false)
      void Taro.stopPullDownRefresh()
    }
  }, [load])

  usePullDownRefresh(() => {
    void refresh()
  })

  const backToTop = useCallback(() => {
    const ref = listRef.current as {
      scrollToOffset?: (opts: { offset: number; animated?: boolean }) => void
    } | null
    ref?.scrollToOffset?.({ offset: 0, animated: true })
  }, [])

  return (
    <ThemeRoot className="min-h-screen bg-background flex flex-col">
      <ArticleListScreen
        t={t}
        items={items}
        loading={loading}
        refreshing={refreshing}
        error={error ?? ''}
        onRefresh={() => void refresh()}
        onRetry={() => void load(true)}
        onPressItem={(item) => openDetail(item.id)}
        onBack={goBack}
        onEndReached={() => {
          if (!loadingMore && hasMore) void load(false)
        }}
        loadingMore={loadingMore}
        onToast={(msg) => {
          void Taro.showToast({ title: msg, icon: 'none' })
        }}
        keyword={keyword}
        searchPlaceholder={tt('news.search', '搜索资讯')}
        onKeywordChange={setKeyword}
        onSearch={handleSearch}
        categories={categoryItems}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        pinnedItem={pinned ? toItem(pinned) : null}
        readIds={readIds}
        hideHeader
        showBackTop
        onListRef={(ref) => {
          listRef.current = ref
        }}
        onBackToTop={backToTop}
        contentBottomPadding={64}
        noMore={!hasMore}
      />
    </ThemeRoot>
  )
}
