// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getNews, getNewsCategories, getPinnedNewsArticles } from '@ihui/api-client'
import { useNewsFeed } from '@ihui/shared/hooks/use-news-feed'
import { useNewsIntelligence } from '@ihui/shared/hooks/use-news-intelligence'
import { useNewsFavorites, useNewsFavoritesFeed } from '@ihui/shared/hooks/use-news-favorites'
import { useNewsReadIds } from '@ihui/shared/hooks/use-news-read-ids'
import {
  buildNewsCategoryOptions,
  NEWS_PAGE_SIZE,
  normalizeNewsArticleList,
  normalizeNewsCategories,
} from '@ihui/shared/news'

import { NewsHeader } from './NewsHeader'
import { NewsHero } from './NewsHero'
import { NewsList } from './NewsList'
import { NewsCategoryBar, NewsSidebar } from './NewsSidebar'
import { NewsFeedToolbar, type NewsDeskView } from './NewsFeedToolbar'
import { NewsHotBoard } from './NewsHotBoard'
import { NewsDailyBoard } from './NewsDailyBoard'
import { FeaturePageShell } from '@/components/layout'
import { useAuthStore } from '@/stores/auth'
import { useTranslations } from 'next-intl'
import { Newspaper } from 'lucide-react'
import { unwrapNewsResult } from './helpers'
import { NEWS_WEB_STORAGE } from './news-storage'

export default function NewsPageClient() {
  const t = useTranslations('news')
  const queryClient = useQueryClient()
  // 搜索输入 / 300ms 防抖 / 回车立即生效 / 分类筛选 / 请求参数构造全部来自跨端共享 hook,
  // 与 RN NewsScreen 是同一份实现(页面内不再手写第二套防抖或查询串拼接)。
  const td = useTranslations('newsDesk')
  const feed = useNewsFeed()
  const desk = useNewsIntelligence()
  const [deskView, setDeskView] = React.useState<NewsDeskView>('feed')
  // 已读/收藏状态与 RN NewsScreen 共用同一套共享 hook(localStorage / AsyncStorage 只换适配器);
  // 收藏额外接入账号云端同步,未登录时显式传 null 保持纯本地收藏。
  const authUserId = useAuthStore((s) => s.user?.id ?? null)
  const { readIds, markRead } = useNewsReadIds(NEWS_WEB_STORAGE)
  const favorites = useNewsFavorites(NEWS_WEB_STORAGE, { accountId: authUserId })
  const favoritesFeed = useNewsFavoritesFeed(favorites.favoriteIds)

  // 页码与「搜索 + 分类 + 精选 + 排序 + 主题」绑定:任一筛选条件变化当帧即回落第 1 页,
  // 不用 useEffect 事后 reset(否则会拿旧页码多打一次请求)。
  const feedKey = feed.filterKey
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

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      'news',
      'articles',
      feed.search,
      feed.categoryId,
      feed.onlySelected,
      feed.sort,
      feed.topic,
      page,
    ],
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

  const handleRefresh = React.useCallback(() => {
    void refetch()
    desk.refresh()
    void queryClient.invalidateQueries({ queryKey: ['news'] })
    void queryClient.invalidateQueries({ queryKey: ['ai-world', 'news-brief'] })
    void queryClient.invalidateQueries({ queryKey: ['ai-world', 'news-facets'] })
  }, [refetch, queryClient, desk])

  return (
    // 统一子功能页外壳;主体改为单栏编辑流(首屏 AIHOT 日报/热点 + 分类胶囊 + 时间轴列表),
    // 不再用 252px 右侧栏挤压正文宽度,适配左侧导航 + AI 任务面板后的中等容器。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={Newspaper} domain={null}>
      <div className="@container space-y-4">
        <NewsHeader
          search={feed.searchText}
          onSearchChange={feed.setSearchText}
          onSearchSubmit={() => {
            setDeskView('feed')
            feed.submitSearch()
          }}
          onRefresh={handleRefresh}
          isRefreshing={isFetching || desk.isLoading}
        />
        <NewsHero
          intelligence={desk.data}
          isLoading={desk.isLoading}
          onOpenHot={() => setDeskView('hot')}
          onOpenDaily={() => setDeskView('daily')}
        />
        <NewsFeedToolbar
          view={deskView}
          onViewChange={setDeskView}
          onlySelected={feed.onlySelected}
          onOnlySelectedChange={feed.setOnlySelected}
          sort={feed.sort}
          onSortChange={feed.setSort}
          topic={feed.topic}
          onTopicChange={feed.selectTopic}
        />
        {deskView === 'feed' && (
          <div className="space-y-3">
            <NewsCategoryBar
              options={categoryOptions}
              categoryId={feed.categoryId}
              onCategoryChange={feed.selectCategory}
            />
            <NewsSidebar
              options={categoryOptions}
              categoryId={feed.categoryId}
              onCategoryChange={feed.selectCategory}
              pinned={pinned}
              onItemOpen={markRead}
            />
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
              favoriteIds={favorites.favoriteIds}
              onToggleFavorite={favorites.toggleFavorite}
            />
          </div>
        )}
        {deskView === 'hot' && (
          <NewsHotBoard
            topics={desk.data.hotTopics}
            isLoading={desk.isLoading}
            error={desk.error}
            onRetry={desk.refresh}
          />
        )}
        {deskView === 'daily' && <NewsDailyBoard />}
        {deskView === 'favorites' && (
          <NewsList
            items={favoritesFeed.items}
            isLoading={favoritesFeed.isLoading && favorites.favoriteIds.length > 0}
            error={favoritesFeed.error ? new Error(td('favoritesLoadFailed')) : null}
            page={1}
            totalPages={1}
            total={favoritesFeed.items.length}
            onPageChange={() => {}}
            onRetry={favoritesFeed.refresh}
            readIds={readIds}
            onItemOpen={markRead}
            favoriteIds={favorites.favoriteIds}
            onToggleFavorite={favorites.toggleFavorite}
            emptyTitle={td('favoritesEmpty')}
            emptyDescription={td('favoritesEmptyHint')}
          />
        )}
      </div>
    </FeaturePageShell>
  )
}
