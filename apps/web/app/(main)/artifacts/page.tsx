// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArtifactsScreen, type ArtifactItem } from '@ihui/rn-app/pilot'
import { fetchAiServiceJson, fetchApi } from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

const PAGE_SIZE = 20

interface ArtifactListData {
  list: ArtifactItem[]
  total: number
}

/**
 * 产物库：共享屏 ArtifactsScreen 的 Web 承载器。
 * 2026-12-07 收编：原 322 行 Web 表格版改为共享屏列表（同名/同类型/同动作），
 * 下载走 /api/artifacts/:id/download、预览走 ai-service 签名 token、
 * 会话跳 /chat?conversationId= 三条链路原样保留。
 */
export default function ArtifactsPage() {
  const t = useTranslations()
  const router = useRouter()
  const { ready, allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const [items, setItems] = React.useState<ArtifactItem[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState('')
  const [previewError, setPreviewError] = React.useState('')

  const load = React.useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true)
      else setLoading(true)
      setError('')
      try {
        const res = await fetchApi<ArtifactListData>(
          `/api/artifacts?page=${targetPage}&pageSize=${PAGE_SIZE}`,
        )
        if (res.success && res.data) {
          const list = res.data.list ?? []
          setItems((prev) => (append ? [...prev, ...list] : list))
          setTotal(res.data.total ?? 0)
          setPage(targetPage)
        } else {
          setError(res.error || t('artifacts.loadFailed'))
        }
      } catch {
        setError(t('artifacts.loadFailed'))
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [t],
  )

  React.useEffect(() => {
    if (!allow) return
    void load(1, false)
  }, [allow, load])

  const handlePreview = React.useCallback(
    async (item: ArtifactItem) => {
      setPreviewError('')
      try {
        const res = await fetchAiServiceJson<{ token: string; url: string; expires_in: number }>(
          '/api/artifacts/token',
          { params: { file: item.payload_ref } },
        )
        if (res.success && res.data?.url) {
          window.open(res.data.url, '_blank', 'noopener')
        } else {
          setPreviewError(t('artifacts.previewFailed'))
        }
      } catch {
        setPreviewError(t('artifacts.previewFailed'))
      }
    },
    [t],
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <ArtifactsScreen
      t={t}
      items={items}
      page={page}
      totalPages={totalPages}
      total={total}
      loading={!ready || (!allow ? false : loading)}
      loadingMore={loadingMore}
      error={!allow && ready ? t('artifacts.loginRequired') : error || null}
      previewError={previewError || null}
      downloadingId={null}
      onPageChange={(next) => void load(next, true)}
      onRefresh={() => void load(1, false)}
      onDownload={(item) => {
        if (item.kind === 'video_ref') return
        window.open(`/api/artifacts/${item.id}/download`, '_blank', 'noopener')
      }}
      onPreview={(item) => void handlePreview(item)}
      onViewSession={(item) =>
        router.push(`/chat?conversationId=${encodeURIComponent(item.session_id)}`)
      }
      onBack={() => router.back()}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
