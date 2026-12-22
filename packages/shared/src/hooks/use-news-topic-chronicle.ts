// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主题大事记共享 Hook(2026-12-21 立,Web / RN 唯一取数实现)。
 * slug 为空时不发请求,弹层关闭即静默。
 */
import { toFriendlyOr } from '../utils/error-messages'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getNewsTopicChronicle } from '@ihui/api-client'

import {
  DEFAULT_NEWS_TOPIC_CHRONICLE_DAYS,
  emptyNewsTopicChronicle,
  normalizeNewsTopicChronicle,
  type NewsTopicChronicleDays,
  type NewsTopicChroniclePayload,
} from '../news/chronicle'

interface UseNewsTopicChronicleResult {
  data: NewsTopicChroniclePayload
  isLoading: boolean
  error: string | null
  refresh: () => void
}

export function useNewsTopicChronicle(
  slug: string | null | undefined,
  days: NewsTopicChronicleDays = DEFAULT_NEWS_TOPIC_CHRONICLE_DAYS,
  topicLabel?: string,
): UseNewsTopicChronicleResult {
  const normalizedSlug = (slug ?? '').trim().toLowerCase()
  const [data, setData] = useState<NewsTopicChroniclePayload>(() =>
    emptyNewsTopicChronicle({ slug: normalizedSlug, label: topicLabel || normalizedSlug }, days),
  )
  const [isLoading, setIsLoading] = useState(Boolean(normalizedSlug))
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
    const fallbackTopic = { slug: normalizedSlug, label: topicLabel || normalizedSlug }
    if (!normalizedSlug) {
      setIsLoading(false)
      setError(null)
      setData(emptyNewsTopicChronicle(fallbackTopic, days))
      return
    }
    let cancelled = false
    setIsLoading(true)
    setError(null)
    setData((current) =>
      current.topic.slug === normalizedSlug && current.days === days
        ? current
        : emptyNewsTopicChronicle(fallbackTopic, days),
    )
    void (async () => {
      try {
        const res = await getNewsTopicChronicle(normalizedSlug, days)
        if (!res.success) throw new Error(res.error || '主题大事记加载失败')
        if (!cancelled) {
          setData(normalizeNewsTopicChronicle(res.data, fallbackTopic, days))
        }
      } catch (err) {
        if (!cancelled) setError(toFriendlyOr(err, '主题大事记加载失败'))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [normalizedSlug, days, topicLabel, version])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  return { data, isLoading, error, refresh }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠