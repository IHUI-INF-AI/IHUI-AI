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

import {
  buildNewsArticlesQuery,
  NEWS_ALL_CATEGORY_ID,
  NEWS_PAGE_SIZE,
  NEWS_SEARCH_DEBOUNCE_MS,
  normalizeNewsSearchText,
  resolveNewsCategoryFilter,
  resolveNewsSearch,
  type NewsArticlesQuery,
} from '../news/feed'
import { useDebounce } from './use-debounce'

export interface UseNewsFeedOptions {
  /** 初始分类,缺省「全部」 */
  initialCategoryId?: string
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
  /** 按当前搜索 + 分类构造某页请求参数(唯一参数入口) */
  queryFor: (page: number, pageSize?: number) => NewsArticlesQuery
}

export function useNewsFeed(options: UseNewsFeedOptions = {}): UseNewsFeedResult {
  const { initialCategoryId = NEWS_ALL_CATEGORY_ID, debounceMs = NEWS_SEARCH_DEBOUNCE_MS } = options
  const [searchText, setSearchTextState] = useState('')
  /** 提交值快照:仅当与当前输入一致时生效;继续输入后清空回到防抖节奏 */
  const [submitted, setSubmitted] = useState<string | null>(null)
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

  const queryFor = useCallback(
    (page: number, pageSize: number = NEWS_PAGE_SIZE): NewsArticlesQuery =>
      buildNewsArticlesQuery({ page, pageSize, categoryId, search }),
    [categoryId, search],
  )

  return { searchText, setSearchText, submitSearch, search, categoryId, selectCategory, queryFor }
}
