// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getNews, getNewsCategories } from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  buildNewsArticlesQuery,
  NEWS_PAGE_SIZE,
  normalizeNewsArticleList,
  normalizeNewsCategories,
  toNewsCategoryArticle,
} from '@ihui/shared/news'
import {
  NewsCategoryScreen as SharedNewsCategoryScreen,
  type NewsCategoryArticle,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import type { RootStackParamList } from '../navigation/RootNavigator'

/** 本票路由由 manifest 交集成方统一注册(禁改 RootNavigator),本地交叉类型补齐。 */
type ShellParams = RootStackParamList & {
  NewsCategory: { id: string }
}
type NavigationProp = NativeStackNavigationProp<ShellParams>
type CategoryRoute = RouteProp<ShellParams, 'NewsCategory'>

/** 分页大小/请求参数/条目归一统一来自 `@ihui/shared/news`(与 Web 分类页同一份) */

/**
 * RN 端「资讯分类」薄壳 —— 承载 web /news/category/[id]。渲染全部委托共享屏
 * (`packages/app/src/features/news/NewsCategoryScreen.tsx`),本文件只管三件事:
 *
 * 1. 分类目录(api-client `getNewsCategories`)→ 只用于 id→name 解析(文章行自带 categoryName);
 * 2. 分类文章(api-client `getNews` + 共享 `buildNewsArticlesQuery`,与 web 同参同归一)
 *    → 归一成共享屏的 `NewsCategoryArticle`,coverImage 相对路径绝对化;
 * 3. 翻页方式换成**上拉追加**(web 是 `?page=` 翻页;RN 无地址栏,共享屏设计即为无限滚动),
 *    点击条目与 web 分类页一致跳资讯详情路由 NewsArticle。
 */
export function NewsCategoryScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<CategoryRoute>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()

  const categoryId = route.params?.id ?? ''

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  /** 分类目录是否已定局(成功/失败都算):未定局时不能判「资讯不存在」 */
  const [categoriesReady, setCategoriesReady] = useState(false)

  // 分类目录:取不到不判整屏失败 —— 文章接口自带 categoryName,退化成通用标题照常渲染列表
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const res = await getNewsCategories()
        if (!alive) return
        if (res.success && res.data) {
          setCategories(normalizeNewsCategories(res.data.list))
        }
      } catch {
        // 静默降级,见上
      } finally {
        if (alive) setCategoriesReady(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  /**
   * `categoryId` 进依赖 ⇒ 换分类时 fetcher 换身份 ⇒ hook 重新取第 1 页(替换语义),
   * 上一分类已追加的行不会黏在屏幕上;过期响应丢弃由 hook 的 requestSeq 承担。
   */
  const fetchArticles = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      if (!categoryId) {
        return { success: true as const, data: { list: [] as NewsCategoryArticle[], total: 0 } }
      }
      try {
        const res = await getNews(buildNewsArticlesQuery({ page, pageSize, categoryId }))
        if (!res.success || !res.data) {
          return { success: false as const, error: res.error ?? t('news.categoryLoadFailed') }
        }
        const rows: NewsCategoryArticle[] = normalizeNewsArticleList(res.data.list).map((article) =>
          toNewsCategoryArticle(article, { resolveCoverUrl: resolveContentCoverUrl }),
        )
        return { success: true as const, data: { list: rows, total: res.data.total ?? 0 } }
      } catch {
        return { success: false as const, error: t('news.categoryLoadFailed') }
      }
    },
    [categoryId, t],
  )

  const list = usePaginatedList<NewsCategoryArticle>(fetchArticles, NEWS_PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  const categoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name ?? null,
    [categories, categoryId],
  )

  /** 与 Web 分类页一致:点条目进入资讯详情(NewsArticle 路由参数 { id })。 */
  const onSelect = useCallback(
    (id: string) => {
      if (!id) return
      navigation.navigate('NewsArticle', { id })
    },
    [navigation],
  )

  return (
    <SharedNewsCategoryScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.navigate('Main', { screen: 'NewsMain' })}
      categoryName={categoryName}
      items={list.items}
      total={list.total}
      // 分类目录未定局前不进「资讯不存在」分支(否则目录慢一拍就闪一屏假缺失)
      loading={list.loading || !categoriesReady}
      refreshing={list.refreshing}
      loadingMore={list.loadingMore}
      hasMore={list.hasMore}
      error={list.error}
      onRefresh={list.refresh}
      onRetry={list.refresh}
      onLoadMore={list.loadMore}
      onSelect={onSelect}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
