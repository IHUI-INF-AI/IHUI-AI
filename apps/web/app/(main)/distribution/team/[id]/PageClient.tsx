// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDateTimeYmdHm } from '@/lib/format'
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2, ArrowLeft, Users, Crown, Calendar, ChevronRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/data/Avatar'

interface TeamMember {
  id: string
  username: string | null
  nickname: string | null
  avatar: string | null
  createdAt: string
}

interface TreeNode extends TeamMember {
  level?: number
  children?: TreeNode[]
}

interface InvitedUsersData {
  list: TeamMember[]
  total: number
}

interface TreeData {
  tree: TreeNode[]
  totalLevels: number
}

function findInTree(nodes: TreeNode[], id: string): TreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.children?.length) {
      const found = findInTree(node.children, id)
      if (found) return found
    }
  }
  return null
}

export default function DistributionTeamDetailPage() {
  const params = useParams<{ id: string }>()
  const locale = useLocale()
  const t = useTranslations('distributionTeamDetailPage')
  const tc = useTranslations('common')
  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const {
    data: usersData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['distribution', 'invited-users'],
    queryFn: () => apiOrThrow<InvitedUsersData>('/api/distribution/invited-users'),
    enabled: allow,
  })

  const {
    data: treeData,
    error: treeError,
    refetch: refetchTree,
  } = useQuery({
    queryKey: ['distribution', 'tree'],
    queryFn: () => apiOrThrow<TreeData>('/api/distribution/tree'),
    enabled: allow,
  })

  const backLink = (
    <Link
      href="/distribution/team"
      className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {t('back')}
    </Link>
  )

  // 2026-09-30 登录态门
  if (!ready) {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('checkingAuth')}
        </div>
      </div>
    )
  }
  if (!allow) {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      </div>
    )
  }

  const member = usersData?.list.find((u) => u.id === params.id) ?? null
  const treeNode = treeData ? findInTree(treeData.tree, params.id) : null
  const subordinates = treeNode?.children ?? []
  const displayName = member?.nickname || member?.username || t('defaultName')

  if (isLoading) {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <ErrorState
          message={t('loadFailed')}
          hint={errorMessageOr(error, undefined)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      </div>
    )
  }

  if (!member) {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <ErrorState message={t('notExist')} />
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
      {backLink}

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-4 p-3">
          <div className="flex items-center gap-4">
            <Avatar
              src={member.avatar ?? undefined}
              name={displayName}
              size="xl"
              className="bg-primary/10 font-bold text-primary"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="text-heading font-bold tracking-tight">{displayName}</h1>
              {member.username && (
                <p className="font-mono text-body text-muted-foreground">@{member.username}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {t('joinedAt', { time: formatDateTimeYmdHm(member.createdAt, locale) })}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 mt-4 pt-4 min-[768px]:grid-cols-2">
            <div className="space-y-1">
              <div className="text-label text-muted-foreground">{t('subordinateCount')}</div>
              <div className="flex items-center gap-1 text-lg font-bold">
                <Users className="h-4 w-4 text-primary" />
                {subordinates.length}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-label text-muted-foreground">{t('teamLevel')}</div>
              <div className="flex items-center gap-1 text-lg font-bold">
                <Crown className="h-4 w-4 text-amber-500" />
                {treeError ? '—' : `L${(treeNode?.level ?? 1) + 1}`}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {treeError ? (
        <ErrorState
          dense
          message={t('treeLoadFailed')}
          hint={toUserFriendlyMessage(treeError)}
          onRetry={() => void refetchTree()}
          retryLabel={tc('retry')}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{t('directSubordinates')}</h2>
            <span className="text-body text-muted-foreground">
              {t('totalCount', { count: subordinates.length })}
            </span>
          </div>

          {subordinates.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
              <Users className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-body text-muted-foreground">{t('noSubordinates')}</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line-container">
              {subordinates.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/distribution/team/${sub.id}`}
                  className={cn('flex items-center gap-3 p-3 transition-colors hover:bg-accent/40')}
                >
                  <Avatar
                    src={sub.avatar ?? undefined}
                    name={sub.nickname ?? sub.username ?? undefined}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium">
                      {sub.nickname || sub.username || '-'}
                    </div>
                    <div className="text-label text-muted-foreground">
                      {formatDateTimeYmdHm(sub.createdAt, locale)}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
