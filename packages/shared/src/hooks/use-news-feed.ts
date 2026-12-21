// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * useNewsFeed —— 资讯列表跨端行为单一真相源(2026-12-19 立)。
 *
 * 把「搜索输入 / 300ms 防抖 / 回车立即生效 / 分类选择 / 请求参数构造」收成一份,
 * Web `PageClient` 与 RN `NewsScreen` 直接消费;端内不再各写 `setTimeout` 防抖、
 * 各拼 `URLSearchParams`、各起一套参数名(这正是 RN 搜索发 keyword 被后端丢掉的根因)。
 *
 * 平台无关:不碰存储、不碰网络、不碰导航;只产出受控状态 + `queryFor(page)`。
 */
import { useCallback, useState } from 'react'

import { resolveNewsSearchKeyword } from '../news/ask'
import {
  buildNewsChannelArticlesQuery,
  getNewsChannel,
  normalizeNewsChannelId,
  type NewsChannelId,
  type NewsChannelSpec,
} from '../news/channels'
import {
  NEWS_ALL_CATEGORY_ID,
  NEWS_PAGE_SIZE,
  NEWS_SEARCH_DEBOUNCE_MS,
  normalizeNewsSearchText,
  resolveNewsCategoryFilter,
  resolveNewsSearch,
  type NewsArticlesQuery,
  type NewsCategorySourceRow,
} from '../news/feed'
import { useDebounce } from './use-debounce'

export interface UseNewsFeedOptions {
  /** 初始分类,缺省「全部」 */
  initialCategoryId?: string
  /** 初始搜索词（来自 URL 查询参数时直接进入已提交态，避免首屏空搜一次） */
  initialSearch?: string
  /** 初始主题 slug */
  initialTopic?: string
  /** 初始频道 id（缺省「精选」，与 Web /news 默认一致；未识别回落默认） */
  initialChannel?: string
  /** 分类表实回行（「行业」频道按 categoryName 动态解析真实分类 id 用） */
  categories?: readonly NewsCategorySourceRow[] | null
  /** 搜索防抖毫秒数,缺省 NEWS_SEARCH_DEBOUNCE_MS */
  debounceMs?: number
}

export interface UseNewsFeedResult {
  /** 搜索框当前输入(受控值,可含首尾空白) */
  searchText: string
  /** 输入变化(防抖后再进请求) */
  setSearchText: (text: string) => void
  /** 提交搜索(回车/点搜索):立即生效,不等防抖 */
  submitSearch: (text?: string) => void
  /** 已生效的搜索词(trim 后;空串=不筛) */
  search: string
  /** 当前分类 id(「全部」= NEWS_ALL_CATEGORY_ID) */
  categoryId: string
  /** 选择分类(「全部」/空 归一为 NEWS_ALL_CATEGORY_ID) */
  selectCategory: (id: string) => void
  /** 按当前频道 + 搜索 + 分类 + 筛选构造某页请求参数(唯一参数入口) */
  queryFor: (page: number, pageSize?: number) => NewsArticlesQuery
  /** 当前频道 id（默认「精选」，与 Web /news 的 ?channel= 同一口径） */
  channel: NewsChannelId
  /** 当前频道的筛选语义与文案键（唯一目录在 @ihui/shared/news channels.ts） */
  channelSpec: NewsChannelSpec
  /** 纯切换频道（不清搜索/分类/主题；「选主题后退出主题型频道」等场景用） */
  setChannel: (next: NewsChannelId | string) => void
  /** 用户切频道：切频道并清空主题与分类（Web/RN 频道条点击的统一语义） */
  selectChannel: (next: NewsChannelId | string) => void
  /** 只看未读（客户端按已读记录过滤，不发后端） */
  onlyUnread: boolean
  setOnlyUnread: (next: boolean) => void
  /** 排序：latest=最新 / score=AI 高分优先 */
  sort: 'latest' | 'score'
  setSort: (next: 'latest' | 'score') => void
  /** 当前主题 slug(空串=不筛主题) */
  topic: string
  /** 选择/取消主题 */
  selectTopic: (slug: string | null | undefined) => void
  /** 任一筛选态变化都会变的键，供宿主绑定页码/reset */
  filterKey: string
}

export function useNewsFeed(options: UseNewsFeedOptions = {}): UseNewsFeedResult {
  const {
    initialCategoryId = NEWS_ALL_CATEGORY_ID,
    debounceMs = NEWS_SEARCH_DEBOUNCE_MS,
    categories = null,
  } = options
  const initialSearchText =
    typeof options.initialSearch === 'string' ? normalizeNewsSearchText(options.initialSearch) : ''
  const [searchText, setSearchTextState] = useState(initialSearchText)
  /** 提交值快照:仅当与当前输入一致时生效;继续输入后清空回到防抖节奏 */
  const [submitted, setSubmitted] = useState<string | null>(
    initialSearchText ? initialSearchText : null,
  )
  const debouncedText = useDebounce(searchText, debounceMs)
  const search = resolveNewsSearch(searchText, debouncedText, submitted)

  const setSearchText = useCallback((text: string) => {
    setSearchTextState(text)
    setSubmitted(null)
  }, [])

  const submitSearch = useCallback(
    (text?: string) => {
      const next = typeof text === 'string' ? text : searchText
      if (typeof text === 'string') setSearchTextState(text)
      setSubmitted(normalizeNewsSearchText(next))
    },
    [searchText],
  )

  const [categoryId, setCategoryId] = useState(initialCategoryId)
  const selectCategory = useCallback((id: string) => {
    setCategoryId(resolveNewsCategoryFilter(id) ?? NEWS_ALL_CATEGORY_ID)
  }, [])

  const [onlyUnread, setOnlyUnread] = useState(false)
  const [sort, setSortState] = useState<'latest' | 'score'>('latest')
  const [topic, setTopic] = useState(() =>
    typeof options.initialTopic === 'string' ? options.initialTopic.trim() : '',
  )
  const [channel, setChannelState] = useState<NewsChannelId>(() =>
    normalizeNewsChannelId(options.initialChannel),
  )
  const channelSpec = getNewsChannel(channel)
  const setSort = useCallback((next: 'latest' | 'score') => setSortState(next), [])
  const selectTopic = useCallback((slug: string | null | undefined) => {
    setTopic(typeof slug === 'string' ? slug.trim() : '')
  }, [])
  const setChannel = useCallback((next: NewsChannelId | string) => {
    setChannelState(normalizeNewsChannelId(next))
  }, [])
  const selectChannel = useCallback((next: NewsChannelId | string) => {
    setChannelState(normalizeNewsChannelId(next))
    setTopic('')
    setCategoryId(NEWS_ALL_CATEGORY_ID)
  }, [])

  const queryFor = useCallback(
    (page: number, pageSize: number = NEWS_PAGE_SIZE): NewsArticlesQuery =>
      buildNewsChannelArticlesQuery({
        channel,
        categories,
        page,
        pageSize,
        categoryId,
        search: resolveNewsSearchKeyword(search),
        sort,
        topic,
      }),
    [channel, categories, categoryId, search, sort, topic],
  )
  const filterKey = `${search}\u0000${categoryId}\u0000${channel}\u0000${onlyUnread ? '1' : '0'}\u0000${sort}\u0000${topic}`

  return {
    searchText,
    setSearchText,
    submitSearch,
    search,
    categoryId,
    selectCategory,
    queryFor,
    channel,
    channelSpec,
    setChannel,
    selectChannel,
    onlyUnread,
    setOnlyUnread,
    sort,
    setSort,
    topic,
    selectTopic,
    filterKey,
  }
}
