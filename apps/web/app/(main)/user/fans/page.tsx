// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 我的粉丝 —— 共享屏 UserFansScreen 的 Web 承载器（2026-12-08 收编）。
 *
 * 版面/总数行/头像行/回关按钮/加载更多全部由共享屏
 * `@ihui/rn-app/features/user-fans/UserFansScreen`（react-native-web）输出；
 * Web 只保留 ① 鉴权门；② `/api/follows/followers` 分页取数与 `/api/follows/{id}` 关注写端点；
 * ③ 已关注集合判定（`/api/follows/following`）；④ 日期与本端提示注入。
 * 词条走 web `user.fans.*` 既有词包（与「我的粉丝」页同一口径；RN 侧 userFans.* 是移动端独立词包）。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  UserFansScreen,
  type UserFansRowView,
} from '@ihui/rn-app/features/user-fans/UserFansScreen'

import { fetchApi, apiOrThrow } from '@/lib/api'
import { AuthGatePrompt } from '@/components/common'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { pushError } from '@/stores/error-banner'

interface FanUser {
  id: string
  userId: string
  nickname?: string | null
  avatar?: string | null
  createdAt?: string | null
}

interface FollowersData {
  list?: FanUser[]
  total?: number
}

const PAGE_SIZE = 100

export default function FansPage() {
  const t = useTranslations()
  const tGate = useTranslations('chatHistory')
  const locale = useLocale()
  const router = useRouter()
  const qc = useQueryClient()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const [page, setPage] = React.useState(1)
  const [rows, setRows] = React.useState<FanUser[]>([])
  const [total, setTotal] = React.useState(0)
  const [failed, setFailed] = React.useState(false)

  const followersQ = useQuery({
    queryKey: ['user', 'fans', page],
    queryFn: async () => {
      const r = await fetchApi<FollowersData>(
        `/api/follows/followers?page=${page}&pageSize=${PAGE_SIZE}`,
      )
      if (!r.success) {
        if (r.status === 404) return { list: [] as FanUser[], total: 0 }
        throw new Error(r.error)
      }
      return { list: r.data.list ?? [], total: r.data.total ?? 0 }
    },
    enabled: allow,
  })

  const followersData = followersQ.data
  const followersError = followersQ.error

  React.useEffect(() => {
    if (!followersData) return
    setRows((prev) => (page === 1 ? followersData.list : [...prev, ...followersData.list]))
    setTotal(followersData.total)
    setFailed(false)
  }, [followersData, page])

  React.useEffect(() => {
    if (!followersError) return
    setFailed(true)
    pushError(followersError)
  }, [followersError])

  const followingQ = useQuery({
    queryKey: ['follows', 'following'],
    queryFn: () =>
      apiOrThrow<{ list: { userId: string }[] }>(`/api/follows/following?pageSize=200`).then(
        (d) => d.list ?? [],
      ),
    enabled: allow,
  })

  const followedIds = React.useMemo(
    () => new Set((followingQ.data ?? []).map((u) => u.userId)),
    [followingQ.data],
  )

  const followMut = useMutation({
    mutationFn: (userId: string) => apiOrThrow(`/api/follows/${userId}`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('user.fans.followSuccess'))
      void qc.invalidateQueries({ queryKey: ['follows', 'following'] })
    },
    onError: (e: Error) => pushError(e),
  })

  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }),
    [locale],
  )

  const viewRows = React.useMemo<UserFansRowView[]>(
    () =>
      rows.map((f) => ({
        id: f.id,
        userId: f.userId,
        nickname: f.nickname ?? t('user.fans.anonymous'),
        avatarUrl: f.avatar ?? null,
        followedAtText: f.createdAt ? dateFmt.format(new Date(f.createdAt)) : '',
        followed: followedIds.has(f.userId),
      })),
    [rows, followedIds, dateFmt, t],
  )

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <UserFansScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      rows={viewRows}
      total={total}
      loading={followersQ.isLoading}
      loadingMore={followersQ.isFetching && page > 1}
      failed={failed}
      pendingUserId={followMut.isPending ? (followMut.variables ?? null) : null}
      onBack={() => router.back()}
      onRetry={() => void followersQ.refetch()}
      onLoadMore={() => setPage((p) => p + 1)}
      onFollowBack={(userId) => followMut.mutate(userId)}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
