// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯情报台数据 Hook（Web / RN 共用）。
 *
 * 不绑定 React Query / SWR：Web 与 RN 都能直接调用同一个 Hook，
 * 只负责取数 + 归一 + 重新加载；界面呈现由各端按自身组件体系实现。
 */
import { errorMessageOr } from '../utils/error-messages'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getNewsIntelligence, getNewsReport } from '@ihui/api-client'

import {
  normalizeNewsIntelligence,
  normalizeNewsReportResponse,
  type NewsIntelligencePayload,
  type NewsReportKind,
  type NewsReportResponse,
} from '../news/intelligence'

const EMPTY_INTELLIGENCE: NewsIntelligencePayload = {
  stats: {
    totalArticles: 0,
    totalSources: 0,
    hotTopics: 0,
    latestReportPeriod: null,
    maxAiScore: null,
    selectedCount: 0,
  },
  hotTopics: [],
  reports: { daily: null, weekly: null, monthly: null },
  updatedAt: '',
  source: 'empty',
}

export interface UseNewsIntelligenceResult {
  data: NewsIntelligencePayload
  isLoading: boolean
  error: string | null
  refresh: () => void
}

export function useNewsIntelligence(): UseNewsIntelligenceResult {
  const [data, setData] = useState<NewsIntelligencePayload>(EMPTY_INTELLIGENCE)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    void (async () => {
      try {
        const res = await getNewsIntelligence()
        if (!res.success) throw new Error(res.error || '情报加载失败')
        if (!cancelled) setData(normalizeNewsIntelligence(res.data))
      } catch (err) {
        if (!cancelled) setError(errorMessageOr(err, '情报加载失败'))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [version])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  return { data, isLoading, error, refresh }
}

export interface UseNewsReportResult {
  data: NewsReportResponse
  isLoading: boolean
  error: string | null
}

const EMPTY_REPORT: NewsReportResponse = { kind: 'daily', report: null, archive: [] }

export function useNewsReport(kind: NewsReportKind, period?: string): UseNewsReportResult {
  const [data, setData] = useState<NewsReportResponse>({ ...EMPTY_REPORT, kind })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    void (async () => {
      try {
        const res = await getNewsReport(kind, period || undefined)
        if (!res.success) throw new Error(res.error || '报告加载失败')
        if (!cancelled) setData(normalizeNewsReportResponse(res.data))
      } catch (err) {
        if (!cancelled) setError(errorMessageOr(err, '报告加载失败'))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [kind, period])

  return { data, isLoading, error }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
