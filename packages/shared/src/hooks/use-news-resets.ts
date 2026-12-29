// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 额度重置监控共享 Hook（2026-12-21 立，Web / RN 唯一取数实现）。
 * 一次拉总览 + 当前服务的详情；切服务时只重拉详情；失败保留上一次成功数据。
 */
import { toFriendlyOr } from '../utils/error-messages'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getNewsResetDetail, getNewsResetsOverview } from '@ihui/api-client'

import {
  NEWS_RESET_PROVIDERS,
  buildNewsResetOverview,
  normalizeNewsResetDetail,
  normalizeNewsResetOverview,
  type NewsResetOverview,
  type NewsResetProviderDetail,
  type NewsResetProviderId,
} from '../news/resets'

interface UseNewsResetsResult {
  overview: NewsResetOverview
  detail: NewsResetProviderDetail
  isLoading: boolean
  error: string | null
  refresh: () => void
}

function emptyOverview(): NewsResetOverview {
  return buildNewsResetOverview([])
}

export function useNewsResets(provider: NewsResetProviderId): UseNewsResetsResult {
  const [overview, setOverview] = useState<NewsResetOverview>(emptyOverview)
  const [detail, setDetail] = useState<NewsResetProviderDetail>(() =>
    normalizeNewsResetDetail(null, provider),
  )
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
    setDetail((current) =>
      current.provider.id === provider ? current : normalizeNewsResetDetail(null, provider),
    )
  }, [provider])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    void (async () => {
      try {
        const [overviewRes, detailRes] = await Promise.all([
          getNewsResetsOverview(),
          getNewsResetDetail(provider),
        ])
        if (!overviewRes.success) throw new Error(overviewRes.error || '额度重置总览加载失败')
        if (!detailRes.success) throw new Error(detailRes.error || '额度重置详情加载失败')
        if (cancelled) return
        setOverview(normalizeNewsResetOverview(overviewRes.data))
        setDetail(normalizeNewsResetDetail(detailRes.data, provider))
      } catch (err) {
        if (!cancelled) setError(toFriendlyOr(err, '额度重置监控加载失败'))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [provider, version])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  return { overview, detail, isLoading, error, refresh }
}

export { NEWS_RESET_PROVIDERS }
export type { NewsResetProviderId, NewsResetOverview, NewsResetProviderDetail }