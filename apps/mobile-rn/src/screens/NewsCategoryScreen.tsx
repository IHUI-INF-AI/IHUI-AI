// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getNewsArticles, getNewsCategories } from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  NewsCategoryScreen as SharedNewsCategoryScreen,
  type NewsCategoryArticle,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { API_BASE_URL } from '../lib/config'
import type { RootStackParamList } from '../navigation/RootNavigator'

/** 本票路由由 manifest 交集成方统一注册(禁改 RootNavigator),本地交叉类型补齐。 */
type ShellParams = RootStackParamList & {
  NewsCategory: { id: string }
}
type NavigationProp = NativeStackNavigationProp<ShellParams>
type CategoryRoute = RouteProp<ShellParams, 'NewsCategory'>

/** 与 web 同参:PAGE_SIZE=20(PageClient.tsx:55) */
const PAGE_SIZE = 20

function toAbsolute(uri: string): string {
  if (/^https?:\/\//i.test(uri)) return uri
  return `${API_BASE_URL.replace(/\/$/, '')}${uri.startsWith('/') ? '' : '/'}${uri}`
}

/**
 * RN 端「资讯分类」薄壳 —— 承载 web /news/category/[id]。渲染全部委托共享屏
 * (`packages/app/src/features/news/NewsCategoryScreen.tsx`),本文件只管三件事:
 *
 * 1. 分类目录(`GET /api/news/categories`)→ 只用于 id→name 解析(文章行自带 categoryName);
 * 2. 分类文章(`GET /api/news/articles?page&pageSize&categoryId`,与 web 逐字同参)
 *    → 归一成共享屏的 `NewsCategoryArticle`,coverImage 相对路径绝对化;
 * 3. 翻页方式换成**上拉追加**(web 是 `?page=` 翻页;RN 无地址栏,共享屏设计即为无限滚动)。
 *
 * ⚠️ 2026-10-30 契约修正:此前这里误接了 `NewsCategoryArticleRow`(community 分类屏的
 * 预格式化行类型:coverUri/pinned/dateText/viewText)并传了 page/totalPages/onPrevPage/
 * onNextPage 一套分页 props。共享屏已改为 `items/loading/error/onLoadMore/hasMore` 且
 * **自己**格式化日期与阅读数(news 屏 :212/:217)。两套契约零交集 ⇒ 属性全被忽略、
 * items 恒空,整屏只显示「共 0 篇」。现按 news 屏的真实契约接回。
 *
 * 降级说明:RN 无资讯详情路由(RootNavigator 无 NewsDetail)⇒ onSelect 为空实现,
 * 条目只读展示;要接详情需先在 manifest 注册路由,不属本文件职责。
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
          setCategories((res.data.list ?? []).map((c) => ({ id: c.id, name: c.name })))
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
        const res = await getNewsArticles({ page, pageSize, categoryId })
        if (!res.success || !res.data) {
          return { success: false as const, error: res.error ?? t('news.categoryLoadFailed') }
        }
        const rows: NewsCategoryArticle[] = (res.data.list ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          summary: a.summary ?? null,
          coverImage: a.coverImage ? toAbsolute(a.coverImage) : null,
          isPinned: Boolean(a.isPinned),
          authorName: a.authorName ?? null,
          viewCount: a.viewCount ?? 0,
          publishedAt: a.publishedAt ?? null,
        }))
        return { success: true as const, data: { list: rows, total: res.data.total ?? 0 } }
      } catch {
        return { success: false as const, error: t('news.categoryLoadFailed') }
      }
    },
    [categoryId, t],
  )

  const list = usePaginatedList<NewsCategoryArticle>(fetchArticles, PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  const categoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name ?? null,
    [categories, categoryId],
  )

  /**
   * RN 无资讯详情路由 ⇒ 点条目不跳转(见文件头注)。
   * 仍传真函数而非 undefined:共享屏按 `onPress={() => onSelect(item.id)}` 直接调用。
   */
  const onSelect = useCallback(() => {}, [])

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
