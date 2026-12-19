// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { getNews, getNewsCategories, getPinnedNewsArticles } from '@ihui/api-client'
import { useNewsFeed } from '@ihui/shared/hooks/use-news-feed'
import { useNewsReadIds, type NewsReadIdStorage } from '@ihui/shared/hooks/use-news-read-ids'
import {
  buildNewsCategoryOptions,
  NEWS_PAGE_SIZE,
  normalizeNewsArticleList,
  normalizeNewsCategories,
} from '@ihui/shared/news'

import { NewsHeader } from './NewsHeader'
import { NewsList } from './NewsList'
import { NewsCategoryBar, NewsSidebar } from './NewsSidebar'
import { FeaturePageShell } from '@/components/layout'
import { useTranslations } from 'next-intl'
import { Newspaper } from 'lucide-react'
import { unwrapNewsResult } from './helpers'

/**
 * 资讯已读存储适配器(模块级单例,保证 hook 依赖引用稳定):
 * 键名/解析/幂等追加全在 @ihui/shared 的 useNewsReadIds,与 RN 消费同一份实现。
 */
const NEWS_READ_STORAGE: NewsReadIdStorage = {
  getItem: (key) => (typeof window === 'undefined' ? null : window.localStorage.getItem(key)),
  setItem: (key, value) => {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value)
  },
}

export default function NewsPageClient() {
  const t = useTranslations('news')
  // 搜索输入 / 300ms 防抖 / 回车立即生效 / 分类筛选 / 请求参数构造全部来自跨端共享 hook,
  // 与 RN NewsScreen 是同一份实现(页面内不再手写第二套防抖或查询串拼接)。
  const feed = useNewsFeed()
  // 已读状态与 RN NewsScreen 共用同一个 useNewsReadIds(localStorage / AsyncStorage 只换适配器)
  const { readIds, markRead } = useNewsReadIds(NEWS_READ_STORAGE)

  // 页码与「生效搜索词 + 分类」绑定:任一筛选条件变化当帧即回落第 1 页,
  // 不用 useEffect 事后 reset(否则会拿旧页码多打一次请求)。
  const feedKey = `${feed.search}\u0000${feed.categoryId}`
  const [pager, setPager] = React.useState<{ key: string; page: number }>({ key: feedKey, page: 1 })
  const page = pager.key === feedKey ? pager.page : 1
  const setPage = React.useCallback(
    (next: number) => setPager({ key: feedKey, page: next }),
    [feedKey],
  )

  const { data: categories = [] } = useQuery({
    queryKey: ['news', 'categories'],
    queryFn: async () => normalizeNewsCategories(unwrapNewsResult(await getNewsCategories()).list),
  })
  const categoryOptions = React.useMemo(
    () => buildNewsCategoryOptions(categories, t('allCategories')),
    [categories, t],
  )

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['news', 'articles', feed.search, feed.categoryId, page],
    queryFn: async () => unwrapNewsResult(await getNews(feed.queryFor(page))),
  })

  const { data: pinned = [] } = useQuery({
    queryKey: ['news', 'pinned'],
    queryFn: async () =>
      normalizeNewsArticleList(unwrapNewsResult(await getPinnedNewsArticles()).list),
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE))
  const items = React.useMemo(() => normalizeNewsArticleList(data?.list), [data])

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + NewsHeader 手写页头收编为页头卡,
    // 标题/副标题迁入外壳(取 news.title/subtitle),NewsHeader 只保留搜索栏;
    // 资讯已是一级导航,不再显示「教育」返回 chip;域内互链由工作区顶部的族导航承担。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={Newspaper} domain={null}>
      <div className="@container space-y-4">
        <NewsHeader
          search={feed.searchText}
          onSearchChange={feed.setSearchText}
          onSearchSubmit={() => feed.submitSearch()}
        />
        <NewsCategoryBar
          options={categoryOptions}
          categoryId={feed.categoryId}
          onCategoryChange={feed.selectCategory}
        />
        <div className="grid grid-cols-1 items-start gap-5 @[960px]:grid-cols-[minmax(0,1fr)_252px]">
          <NewsList
            items={items}
            isLoading={isLoading}
            error={error}
            page={page}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
            onRetry={() => void refetch()}
            readIds={readIds}
            onItemOpen={markRead}
          />
          <NewsSidebar
            className="hidden @[960px]:block"
            options={categoryOptions}
            categoryId={feed.categoryId}
            onCategoryChange={feed.selectCategory}
            pinned={pinned}
            onItemOpen={markRead}
          />
        </div>
      </div>
    </FeaturePageShell>
  )
}
