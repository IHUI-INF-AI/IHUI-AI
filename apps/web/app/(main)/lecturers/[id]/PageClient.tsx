// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { LecturerProfileScreen } from '@ihui/rn-app/pilot'

interface Lecturer {
  id: string
  name: string
  avatar: string | null
  title: string | null
  intro: string | null
  sort: number
  status: number
}
interface LecturerResp {
  lecturer: Lecturer | null
}
interface ChannelItem {
  id: string
  title: string
  coverImage: string | null
  lecturerName: string | null
  isLive: boolean
  viewCount: number
  intro: string | null
}
interface ChannelsResp {
  list: ChannelItem[]
  total: number
  page: number
  pageSize: number
}

type ApiFailure = Error & { status?: number }
const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * 直播讲师详情承载器:取数 + 导航注入,渲染体走共享屏 LecturerProfileScreen。
 * 两段取数保持分开(讲师本体 / 频道课程),与移动端同口径。
 * 404 归一成「讲师不存在」(error 留空),其余失败才给可重试错误态 —— 与旧 Web 页同判据。
 */
export default function LecturerDetailPageClient() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()

  const lecturerQuery = useQuery({
    queryKey: ['live', 'lecturer', id],
    queryFn: () => apiOrThrow<LecturerResp>(`/api/live/lecturers/${id}`),
    retry: false,
  })

  const channelsQuery = useQuery({
    queryKey: ['live', 'channels', 'lecturer', id],
    queryFn: () =>
      apiOrThrow<ChannelsResp>(`/api/live/channels?lecturerId=${encodeURIComponent(id)}`),
  })

  const onBack = useCallback(() => router.push('/lecturers'), [router])
  const onRetry = useCallback(() => void lecturerQuery.refetch(), [lecturerQuery])
  const onRetryChannels = useCallback(() => void channelsQuery.refetch(), [channelsQuery])
  const onOpenChannel = useCallback(
    (item: { id: string }) => router.push(`/live/${item.id}`),
    [router],
  )

  const lecturer = lecturerQuery.data?.lecturer ?? null
  const lecturerError = lecturerQuery.error as ApiFailure | null
  const lecturerFailed = Boolean(lecturerError) && lecturerError?.status !== 404
  const channelsError = channelsQuery.error as ApiFailure | null

  return (
    <LecturerProfileScreen
      t={t}
      lecturer={lecturer}
      channels={channelsQuery.data?.list ?? []}
      loading={lecturerQuery.isLoading}
      channelsLoading={channelsQuery.isLoading}
      error={lecturerFailed ? messageOf(lecturerError) : ''}
      channelsError={channelsError ? messageOf(channelsError) : ''}
      onBack={onBack}
      onRetry={onRetry}
      onRetryChannels={onRetryChannels}
      onOpenChannel={onOpenChannel}
    />
  )
}
