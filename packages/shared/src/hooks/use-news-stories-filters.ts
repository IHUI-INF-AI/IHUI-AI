/**
 * AI 事件库筛选态 Hook（Web / RN 共用）。
 *
 * 统一管理状态/主题/搜索/排序/分页与防抖搜索、筛选切换与重置，
 * 两端只负责各自的输入控件与展示，不再各写一份状态机。
 */
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import type { NewsStoriesArchiveQuery } from './use-news-stories-archive'

export type NewsStoriesStatusFilter = NewsStoriesArchiveQuery['status']
export type NewsStoriesArchiveSort = NonNullable<NewsStoriesArchiveQuery['sort']>

export interface UseNewsStoriesFiltersResult {
  page: number
  setPage: Dispatch<SetStateAction<number>>
  status: NewsStoriesStatusFilter
  topic: string
  sort: NewsStoriesArchiveSort
  searchInput: string
  setSearchInput: Dispatch<SetStateAction<string>>
  q: string
  changeStatus: (next: NewsStoriesStatusFilter) => void
  changeTopic: (next: string) => void
  changeSort: (next: NewsStoriesArchiveSort) => void
  resetFilters: () => void
}

export function useNewsStoriesFilters(): UseNewsStoriesFiltersResult {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<NewsStoriesStatusFilter>('all')
  const [topic, setTopic] = useState('')
  const [sort, setSort] = useState<NewsStoriesArchiveSort>('latest')
  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    const next = searchInput.trim()
    const timer = setTimeout(() => {
      if (next !== q) {
        setQ(next)
        setPage(1)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, q])

  const changeStatus = (next: NewsStoriesStatusFilter) => {
    setStatus(next)
    setPage(1)
  }
  const changeTopic = (next: string) => {
    setTopic((current) => (current === next ? '' : next))
    setPage(1)
  }
  const changeSort = (next: NewsStoriesArchiveSort) => {
    setSort(next)
    setPage(1)
  }
  const resetFilters = () => {
    setStatus('all')
    setTopic('')
    setSort('latest')
    setSearchInput('')
    setQ('')
    setPage(1)
  }

  return {
    page,
    setPage,
    status,
    topic,
    sort,
    searchInput,
    setSearchInput,
    q,
    changeStatus,
    changeTopic,
    changeSort,
    resetFilters,
  }
}