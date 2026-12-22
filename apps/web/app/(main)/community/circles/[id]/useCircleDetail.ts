// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { apiOrThrow } from '@/lib/api'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useAuth } from '@/hooks/use-auth'
import { COMMUNITY_PAGE_SIZE, fetchCircle, fetchCirclePosts } from '../../_shared/api'
import { totalPagesOf } from '../../_shared/format'

export function useCircleDetail(circleId: string) {
  const t = useTranslations('circleDetail')
  const router = useRouter()
  const pathname = usePathname()
  const qc = useQueryClient()
  const { isAuthenticated } = useAuth()
  const [page, setPage] = React.useState(1)

  const {
    data: circleData,
    isLoading: circleLoading,
    error: circleError,
    refetch: refetchCircle,
  } = useQuery({
    queryKey: ['circle', circleId],
    queryFn: () => fetchCircle(circleId),
    enabled: !!circleId,
  })

  const {
    data: postsData,
    isLoading: postsLoading,
    error: postsError,
    refetch: refetchPosts,
  } = useQuery({
    queryKey: ['circle-posts', circleId, page],
    queryFn: () => fetchCirclePosts(circleId, { page, pageSize: COMMUNITY_PAGE_SIZE }),
    enabled: !!circleId,
    placeholderData: (prev) => prev,
  })

  const joinMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ joined: boolean }>(`/api/circles/${encodeURIComponent(circleId)}/join`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success(t('joinSuccess'))
      void qc.invalidateQueries({ queryKey: ['circle', circleId] })
      void qc.invalidateQueries({ queryKey: ['circles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const leaveMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ joined: boolean }>(`/api/circles/${encodeURIComponent(circleId)}/leave`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success(t('leaveSuccess'))
      void qc.invalidateQueries({ queryKey: ['circle', circleId] })
      void qc.invalidateQueries({ queryKey: ['circles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const circle = circleData?.circle
  const posts = postsData?.list ?? []
  const totalPages = totalPagesOf(postsData?.total ?? 0, COMMUNITY_PAGE_SIZE)

  const handleJoin = () => {
    if (!isAuthenticated) {
      openLoginDialogOnce(pathname || `/community/circles/${circleId}`)
      return
    }
    joinMut.mutate()
  }

  return {
    router,
    isAuthenticated,
    circle,
    circleLoading,
    circleError,
    refetchCircle,
    posts,
    postsLoading,
    postsError,
    refetchPosts,
    page,
    setPage,
    totalPages,
    joinMut,
    leaveMut,
    handleJoin,
  }
}
