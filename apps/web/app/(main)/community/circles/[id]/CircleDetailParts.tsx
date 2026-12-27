// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Loader2, MessageSquare, PenSquare, UserMinus, UserPlus, Users } from 'lucide-react'
import { resolveCircleCover } from '@ihui/shared/constants'
import { Button, Card, CardDescription, CardHeader, CardTitle } from '@ihui/ui-react'
import { CommunityCover } from '../../_shared/ui'
import type { CommunityCircle } from '../../_shared/types'

export function CircleDetailActions({
  circleId,
  isJoined,
  isAuthenticated,
  joinPending,
  leavePending,
  onJoin,
  onLeave,
}: {
  circleId: string
  isJoined?: boolean
  isAuthenticated: boolean
  joinPending: boolean
  leavePending: boolean
  onJoin: () => void
  onLeave: () => void
}) {
  const t = useTranslations('circleDetail')
  return (
    <div className="flex flex-wrap items-center gap-2">
      {isJoined ? (
        <>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/community/circles/post?circleId=${encodeURIComponent(circleId)}`}>
              <PenSquare className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {t('publishPost')}
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={onLeave} disabled={leavePending}>
            {leavePending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <UserMinus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('leave')}
          </Button>
        </>
      ) : (
        <Button size="sm" onClick={onJoin} disabled={joinPending}>
          {joinPending ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          )}
          {isAuthenticated ? t('join') : t('loginToJoin')}
        </Button>
      )}
    </div>
  )
}

export function CircleInfoCard({ circle }: { circle: CommunityCircle }) {
  const t = useTranslations('circleDetail')
  return (
    <Card className="overflow-hidden">
      <CommunityCover
        src={resolveCircleCover(circle.coverImage)}
        alt={circle.name}
        className="h-36 w-full"
        fallbackClassName="h-36 w-full"
      />
      <CardHeader className="p-4">
        <CardTitle className="text-heading">{circle.name}</CardTitle>
        {circle.description ? (
          <CardDescription className="text-body">{circle.description}</CardDescription>
        ) : null}
        <div className="flex flex-wrap items-center gap-4 pt-2 text-label text-muted-foreground">
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {t('members', { count: circle.memberCount })}
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            {t('posts', { count: circle.postCount })}
          </span>
        </div>
      </CardHeader>
    </Card>
  )
}
