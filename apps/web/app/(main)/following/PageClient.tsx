// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Users, UserPlus, UserMinus, Loader2 } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { UserCard } from '@/components/business'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface FollowUser {
  id: string
  userId: string
  nickname: string | null
  avatar: string | null
  createdAt: string
}

/**
 * 关注页 tab i18n key 静态映射表:tabs.${value} — 用于消除 `t(\`tabs.${var}\`)` 动态拼接
 */
const TAB_KEY: Record<string, string> = {
  following: 'tabs.following',
  followers: 'tabs.followers',
}

/** i18n 静态映射表 — 用于消除 `t(\`empty.${var}\`)` 动态拼接 */
const EMPTY_KEY: Record<string, string> = {
  following: 'empty.following',
  followers: 'empty.followers',
}

/** 2026-12-10：/user/follow 收敛到本页后，列表必须有分页，不能停在 100 条截断。 */
const PAGE_SIZE = 30

function FollowingContent() {
  const t = useTranslations('follows')
  const tc = useTranslations('common')
  const router = useRouter()
  const qc = useQueryClient()
  const searchParams = useSearchParams()
  const initialTab = searchParams.get('tab') === 'followers' ? 'followers' : 'following'
  const [tab, setTab] = React.useState<'following' | 'followers'>(initialTab)
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['follows', tab, page],
    queryFn: () =>
      apiOrThrow<{ list: FollowUser[]; total?: number }>(
        `/api/follows/${tab}?page=${page}&pageSize=${PAGE_SIZE}`,
      ),
    enabled: allow,
    placeholderData: (prev) => prev,
  })

  const { data: myFollowing } = useQuery({
    queryKey: ['follows', 'following', 'ids'],
    queryFn: () =>
      apiOrThrow<{ list: FollowUser[] }>(`/api/follows/following?pageSize=100`).then(
        (d) => d.list ?? [],
      ),
    enabled: allow,
  })

  const followedIds = React.useMemo(
    () => new Set((myFollowing ?? []).map((u) => u.userId)),
    [myFollowing],
  )

  const followMut = useMutation({
    mutationFn: (userId: string) => apiOrThrow(`/api/follows/${userId}`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['follows'] }),
  })

  const unfollowMut = useMutation({
    mutationFn: (userId: string) => apiOrThrow(`/api/follows/${userId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['follows'] }),
  })

  const items = data?.list ?? []
  const total = data?.total ?? items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="py-4 mx-auto max-w-3xl space-y-4 px-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <Users className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1">
        {(['following', 'followers'] as const).map((value) => (
          <button
            key={value}
            onClick={() => {
              setTab(value)
              setPage(1)
            }}
            className={`rounded-md px-3 py-1.5 text-body font-medium transition-colors ${
              tab === value
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t(TAB_KEY[value] ?? 'tabs.unknown')}
          </button>
        ))}
      </div>

      <div key={tab} className="animate-in fade-in-0 duration-(--duration-unified) ease-unified">
        {!allow ? (
          <AuthGatePrompt message="请先登录后查看关注与粉丝" />
        ) : isLoading ? (
          <div className="py-10 text-center text-muted-foreground">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : error ? (
          <div className="py-10 text-center text-destructive">{(error as Error).message}</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
            {tab === 'following' ? (
              <UserPlus className="h-8 w-8 opacity-40" />
            ) : (
              <UserMinus className="h-8 w-8 opacity-40" />
            )}
            <p className="text-body">{t(EMPTY_KEY[tab] ?? 'empty.unknown')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {items.map((u) => {
                const isFollowing = followedIds.has(u.userId)
                return (
                  <UserCard
                    key={u.id}
                    avatar={u.avatar ?? undefined}
                    name={u.nickname || 'User'}
                    followed={isFollowing}
                    onFollow={() => (isFollowing ? unfollowMut : followMut).mutate(u.userId)}
                    onClick={() => router.push(`/user/${u.userId}`)}
                  />
                )
              })}
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border px-3 py-1.5 text-label text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {tc('prevPage')}
                </button>
                <span className="text-label text-muted-foreground">
                  {tc('pageOf', { page, total: totalPages })}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-md border px-3 py-1.5 text-label text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {tc('nextPage')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function FollowingPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" />
        </div>
      }
    >
      <FollowingContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
