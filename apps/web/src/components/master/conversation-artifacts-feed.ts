// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 当前对话产物的取数层（2026-12-10 O76 第十五刀）：
 * 会话产物列表、5 秒轮询与预览取链接，从面板原样搬出。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { fetchAiServiceJson } from '@ihui/api-client'

import { nextUpdatedAt } from '@/lib/polling-snapshot-store'
import { useAiPanelStore } from '@/stores/ai-panel'
import { describeMasterError } from './master-error-text'
import { api, type ConversationArtifact } from './conversation-artifacts-meta'

export function useConversationArtifacts() {
  const t = useTranslations('conversationArtifacts')
  // 稳定文案依赖：避免翻译函数变化导致 5 秒轮询被反复重挂、列表反复重拉。
  const loadFailedText = t('loadFailed')
  const previewFailedText = t('previewFailed')
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const [items, setItems] = useState<ConversationArtifact[]>([])
  const [runCount, setRunCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [previewError, setPreviewError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  /** 2026-12-23 性能：5 秒轮询内容一字未变时不换数组引用、不刷更新时间，免整块面板空转重渲染。 */
  const itemsKeyRef = useRef('')
  const runCountRef = useRef(0)

  const load = useCallback(
    async (silent = false) => {
      if (!masterSessionId) {
        itemsKeyRef.current = ''
        runCountRef.current = 0
        setItems([])
        setRunCount(0)
        setError('')
        setLoading(false)
        return
      }
      if (!silent) setLoading(true)
      try {
        const result = await api<{
          items?: ConversationArtifact[]
          total?: number
          run_count?: number
        }>(`/api/master/artifacts?sessionId=${encodeURIComponent(masterSessionId)}`)
        const nextItems = result.items ?? []
        const nextCount = result.run_count ?? 0
        const key = JSON.stringify(nextItems)
        const same = key === itemsKeyRef.current && nextCount === runCountRef.current
        if (!same) {
          itemsKeyRef.current = key
          runCountRef.current = nextCount
          setItems(nextItems)
          setRunCount(nextCount)
        }
        setError('')
        const now = new Date()
        setUpdatedAt((prev) => nextUpdatedAt(prev, !same, now))
      } catch (err) {
        setError(describeMasterError(err, loadFailedText))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [masterSessionId, loadFailedText],
  )

  useEffect(() => {
    void load(false)
    if (!masterSessionId) return
    const timer = window.setInterval(() => {
      // 页面隐藏时不空转请求，回到可见后下一拍（≤5 秒）自然接上。
      if (document.visibilityState !== 'visible') return
      void load(true)
    }, 5_000)
    return () => window.clearInterval(timer)
  }, [load, masterSessionId])

  const preview = useCallback(
    async (item: ConversationArtifact) => {
      setPreviewError('')
      try {
        const res = await fetchAiServiceJson<{ token: string; url: string; expires_in: number }>(
          '/api/artifacts/token',
          { params: { file: item.payload_ref } },
        )
        if (res.success && res.data?.url) {
          window.open(res.data.url, '_blank', 'noopener')
        } else {
          setPreviewError(previewFailedText)
        }
      } catch {
        setPreviewError(previewFailedText)
      }
    },
    [previewFailedText],
  )
  return {
    error,
    items,
    load,
    loading,
    masterSessionId,
    preview,
    previewError,
    runCount,
    setPreviewError,
    updatedAt,
  }
}
