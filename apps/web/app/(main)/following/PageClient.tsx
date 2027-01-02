// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Users, UserPlus, UserMinus } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { UserCard } from '@/components/business'
import { AuthGatePrompt, LogPager, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Button, Loading } from '@ihui/ui-react'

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
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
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
    queryFn: async () => {
      // 只取第一页 100 条会让关注超过 100 人的用户在「粉丝」页误判未关注，进而重复关注报错。
      const all: FollowUser[] = []
      const seen = new Set<string>()
      for (let p = 1; p <= 50; p += 1) {
        const r = await apiOrThrow<{ list: FollowUser[] }>(
          `/api/follows/following?page=${p}&pageSize=100`,
        )
        const pageList = r.list ?? []
        for (const u of pageList) {
          if (!seen.has(u.userId)) {
            seen.add(u.userId)
            all.push(u)
          }
        }
        if (pageList.length < 100) break
      }
      return all
    },
    enabled: allow,
  })

  const followedIds = React.useMemo(
    () => new Set((myFollowing ?? []).map((u) => u.userId)),
    [myFollowing],
  )

  const followMut = useMutation({
    mutationFn: (userId: string) => apiOrThrow(`/api/follows/${userId}`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('followSuccess'))
      void qc.invalidateQueries({ queryKey: ['follows'] })
    },
    onError: () => toast.error(t('followFailed')),
  })

  const unfollowMut = useMutation({
    mutationFn: (userId: string) => apiOrThrow(`/api/follows/${userId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('unfollowSuccess'))
      void qc.invalidateQueries({ queryKey: ['follows'] })
    },
    onError: () => toast.error(t('unfollowFailed')),
  })

  const pendingUserId = followMut.isPending
    ? followMut.variables
    : unfollowMut.isPending
      ? unfollowMut.variables
      : null

  const items = data?.list ?? []
  const total = data?.total ?? items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Users className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-muted-soft p-1">
        {(['following', 'followers'] as const).map((value) => (
          <Button variant="ghost" size="auto" padX="3" padY="1.5"
            key={value}
            onClick={() => {
              setTab(value)
              setPage(1)
            }}
            className={`text-body font-medium shadow-none hover:bg-transparent ${
              tab === value
                ? 'bg-background text-foreground shadow-elevation-sm hover:bg-background'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t(TAB_KEY[value] ?? 'tabs.unknown')}
          </Button>
        ))}
      </div>

      <div key={tab} className="animate-in fade-in-0 duration-(--duration-unified) ease-unified">
        {!ready ? (
          <div className="py-10 text-center text-muted-foreground">
            <Loading iconOnly size="md" className="inline h-4 w-4" />
          </div>
        ) : !allow ? (
          <AuthGatePrompt message={t('loginRequired')} />
        ) : isLoading ? (
          <div className="py-10 text-center text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
            {t('loading')}
          </div>
        ) : error ? (
          <ErrorState
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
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
                    name={u.nickname || t('unknownUser')}
                    followed={isFollowing}
                    followPending={pendingUserId === u.userId}
                    onFollow={() => (isFollowing ? unfollowMut : followMut).mutate(u.userId)}
                    onClick={() => router.push(`/user/${u.userId}`)}
                  />
                )
              })}
            </div>
            {totalPages > 1 && (
              <LogPager
                summary={tc('pageOf', { page, total: totalPages })}
                page={page}
                totalPages={totalPages}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
                prevLabel={tc('prevPage')}
                nextLabel={tc('nextPage')}
              />
            )}
          </div>
        )}
      </div>
    </PageShell>
  )
}

export default function FollowingPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="inline h-4 w-4" />
        </div>
      }
    >
      <FollowingContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
