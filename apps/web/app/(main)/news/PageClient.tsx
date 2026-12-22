// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌​‌‍​‌‌‌‍​​‌‍​​​‌‍‌‌‍​‌‍​‌‍​‍​​‌​‌‍​​‌‍‌‌​​‌‍​‌​‍​​‍‍​​‌‌​‌‌‍​‌​​‌​‌‍‍​​‌‍‌​‌‌‌​‌‍‌‍​‌​​‌‌​‍​‍​‌‍‌‍​‌‌​‌‌‌​​‌‌‌​‌‍​​‌‍‌‌​‌‍​​‌‍‌​‌​‌‌‌‍‌‍‍​‌​‌‌​‌‌‍​‌‌​‌‍‍​‌​‌‌​​​‌​‍​‌‍​‌‌​‌​‍​‍​‌‌‌​​‍‍‌​‌‍‌​‌‍​‌​​‍​​‌‍‌​​‌‍‌‌‌‍‍‍‌​‌‌‍‌‌​​​‌​​‍‍‌​​‌‌​​‌‍​‌‌​‌‍‍‍​‌‌​‍‌​​⁠

'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getNews, getNewsCategories, getPinnedNewsArticles } from '@ihui/api-client'
import { useNewsFeed } from '@ihui/shared/hooks/use-news-feed'
import { useNewsIntelligence } from '@ihui/shared/hooks/use-news-intelligence'
import { useNewsFavorites, useNewsFavoritesFeed } from '@ihui/shared/hooks/use-news-favorites'
import { useNewsReadIds } from '@ihui/shared/hooks/use-news-read-ids'
import {
  buildNewsArticlesQuery,
  buildNewsCategoryOptions,
  buildNewsChannelHref,
  findNewsTopic,
  getNewsChannel,
  NEWS_ALL_CATEGORY_ID,
  NEWS_PAGE_SIZE,
  normalizeNewsArticleList,
  normalizeNewsCategories,
  normalizeNewsChannelId,
  resolveNewsCategoryFilter,
  resolveNewsSearchKeyword,
  type NewsChannelId,
} from '@ihui/shared/news'

import { NewsHeader } from './NewsHeader'
import { NewsHero } from './NewsHero'
import { NewsDailyCard } from './NewsDailyCard'
import { NewsPortalRail } from './NewsPortalRail'
import { NewsTrendCard } from './NewsTrendCard'
import { NewsChannelBar } from './NewsChannelBar'
import { NewsList } from './NewsList'
import { NewsCategoryBar, NewsSidebar } from './NewsSidebar'
import { NewsFeedToolbar, type NewsDeskView } from './NewsFeedToolbar'
import { NewsDeskNav, NewsDeskActions } from './NewsDeskNav'
import { PageShell } from '@/components/common'
import { useAuthStore } from '@/stores/auth'
import { useTranslations } from 'next-intl'
import { unwrapNewsResult } from './helpers'
import { NEWS_WEB_STORAGE } from './news-storage'

const NewsAnswerCard = dynamic(() => import('./NewsAnswerCard').then((m) => m.NewsAnswerCard), {
  ssr: false,
})

export default function NewsPageClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('news')
  const queryClient = useQueryClient()
  // 搜索输入 / 300ms 防抖 / 回车立即生效 / 分类筛选 / 请求参数构造全部来自跨端共享 hook,
  // 与 RN NewsScreen 是同一份实现(页面内不再手写第二套防抖或查询串拼接)。
  const td = useTranslations('newsDesk')
  const initialSearch = searchParams?.get?.('search') ?? searchParams?.get?.('q') ?? ''
  const urlTopic = searchParams?.get?.('topic') ?? ''
  const initialTopic = urlTopic && findNewsTopic(urlTopic) ? urlTopic : ''
  const feed = useNewsFeed({ initialSearch, initialTopic })
  // 频道条与 AIHOT 对齐：默认「精选」（只展示 AI 精选要闻），?channel= 可分享直达。
  const [channel, setChannel] = React.useState<NewsChannelId>(() =>
    normalizeNewsChannelId(searchParams?.get?.('channel') ?? ''),
  )
  const channelSpec = React.useMemo(() => getNewsChannel(channel), [channel])
  const desk = useNewsIntelligence()
  const urlKey = `${initialSearch}\u0000${initialTopic}`
  const appliedUrlKey = React.useRef(urlKey)
  // 搜索直达与主题总览卡片都以 /news?search=… / /news?topic=… 进入，同源应用到筛选态。
  React.useEffect(() => {
    if (appliedUrlKey.current === urlKey) return
    appliedUrlKey.current = urlKey
    feed.submitSearch(initialSearch)
    feed.selectTopic(initialTopic)
  }, [urlKey, initialSearch, initialTopic, feed])
  const [deskView, setDeskView] = React.useState<NewsDeskView>('feed')
  // 已读/收藏状态与 RN NewsScreen 共用同一套共享 hook(localStorage / AsyncStorage 只换适配器);
  // 收藏接入账号云端同步,未登录显式传 null 保持纯本地收藏。
  const authUserId = useAuthStore((s) => s.user?.id ?? null)
  const { readIds, markRead } = useNewsReadIds(NEWS_WEB_STORAGE)
  const favorites = useNewsFavorites(NEWS_WEB_STORAGE, { accountId: authUserId })
  const favoritesFeed = useNewsFavoritesFeed(favorites.favoriteIds)

  // 页码与「搜索 + 分类 + 精选 + 排序 + 主题」绑定:任一筛选条件变化当帧即回落第 1 页,
  // 不用 useEffect 事后 reset(否则会拿旧页码多打一次请求)。
  const feedKey = `${feed.filterKey}\u0000${channel}`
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
  // 「行业」频道按分类名解析动态分类 id（分类接口返回顺序/ID 不写死）。
  const industryCategoryId =
    channelSpec.categoryName !== undefined
      ? categories.find((item) => item.name === channelSpec.categoryName)?.id
      : undefined

  const articlesQuery = React.useMemo(
    () =>
      buildNewsArticlesQuery({
        page,
        pageSize: NEWS_PAGE_SIZE,
        categoryId: resolveNewsCategoryFilter(feed.categoryId) ?? industryCategoryId,
        search: resolveNewsSearchKeyword(feed.search),
        selected: channelSpec.selected === true,
        firstParty: channelSpec.firstParty === true,
        sort: feed.sort,
        topic: feed.topic || channelSpec.topic || '',
      }),
    [page, feed.categoryId, industryCategoryId, feed.search, channelSpec, feed.sort, feed.topic],
  )

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['news', 'articles', articlesQuery],
    queryFn: async () => unwrapNewsResult(await getNews(articlesQuery)),
  })

  const { data: pinned = [] } = useQuery({
    queryKey: ['news', 'pinned'],
    queryFn: async () =>
      normalizeNewsArticleList(unwrapNewsResult(await getPinnedNewsArticles()).list),
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE))
  const items = React.useMemo(() => normalizeNewsArticleList(data?.list), [data])
  const unreadCount = React.useMemo(
    () => items.filter((item) => !readIds.includes(item.id)).length,
    [items, readIds],
  )
  const visibleItems = React.useMemo(
    () => (feed.onlyUnread ? items.filter((item) => !readIds.includes(item.id)) : items),
    [items, feed.onlyUnread, readIds],
  )

  const handleRefresh = React.useCallback(() => {
    void refetch()
    desk.refresh()
    void queryClient.invalidateQueries({ queryKey: ['news'] })
    void queryClient.invalidateQueries({ queryKey: ['ai-world', 'news-brief'] })
    void queryClient.invalidateQueries({ queryKey: ['ai-world', 'news-facets'] })
  }, [refetch, queryClient, desk])

  const selectChannel = React.useCallback(
    (next: NewsChannelId) => {
      setChannel(next)
      setDeskView('feed')
      feed.selectTopic(null)
      feed.selectCategory(NEWS_ALL_CATEGORY_ID)
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', buildNewsChannelHref(next))
      }
    },
    [feed.selectTopic, feed.selectCategory],
  )

  // 频道自带主题（模型/论文等）时，下拉另选主题即退出该频道，避免高亮频道与实际筛选不一致。
  const handleTopicChange = React.useCallback(
    (slug: string | null) => {
      feed.selectTopic(slug)
      if (slug && channelSpec.topic) {
        setChannel('all')
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', buildNewsChannelHref('all'))
        }
      }
    },
    [feed.selectTopic, channelSpec.topic],
  )

  return (
    // 统一资讯子产品壳：顶部轻量标题 + 全量入口导航，主体为高密度编辑流。
    <PageShell
      back={false}
      padded={false}
      className="mx-auto w-full max-w-[1240px] space-y-3 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title font-semibold tracking-tight text-foreground">
            {td('home.pageTitle')}
          </h1>
          <p className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">
            {td('home.pageSubtitle')}
          </p>
        </div>
        <NewsDeskActions onRefresh={handleRefresh} isRefreshing={isFetching || desk.isLoading} />
      </div>
      <NewsDeskNav />
      <div className="@container news-desk space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[150px] flex-1">
            <NewsChannelBar active={channel} onChange={selectChannel} />
          </div>
          <div className="w-36 shrink-0">
            <NewsHeader
              compact
              search={feed.searchText}
              onSearchChange={feed.setSearchText}
              onSearchSubmit={() => {
                setDeskView('feed')
                feed.submitSearch()
              }}
            />
          </div>
        </div>
        <div className="news-home-layout">
          <main className="min-w-0 space-y-3">
            <NewsHero
              intelligence={desk.data}
              isLoading={desk.isLoading}
              onOpenHot={() => router.push('/news/hot')}
              onOpenDaily={() => router.push('/news/daily')}
            />
            <NewsFeedToolbar
              view={deskView}
              onViewChange={setDeskView}
              sort={feed.sort}
              onSortChange={feed.setSort}
              topic={feed.topic}
              onTopicChange={handleTopicChange}
              onlyUnread={feed.onlyUnread}
              onOnlyUnreadChange={feed.setOnlyUnread}
              unreadCount={unreadCount}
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
                {feed.search.trim() ? (
                  <NewsAnswerCard
                    query={feed.search}
                    onOpen={markRead}
                    onAsk={(next) => {
                      setDeskView('feed')
                      feed.submitSearch(next)
                    }}
                  />
                ) : null}
                <NewsList
                  items={visibleItems}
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
                  emptyTitle={feed.onlyUnread ? td('unreadEmptyTitle') : undefined}
                  emptyDescription={feed.onlyUnread ? td('unreadEmptyHint') : undefined}
                />
              </div>
            )}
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
          </main>
          <aside className="news-home-rail min-w-0 space-y-3" aria-label={t('title')}>
            <NewsDailyCard
              intelligence={desk.data}
              onOpenDaily={() => router.push('/news/daily')}
            />
            <NewsTrendCard onSelectTopic={feed.selectTopic} compact />
            <NewsPortalRail />
          </aside>
        </div>
      </div>
    </PageShell>
  )
}
