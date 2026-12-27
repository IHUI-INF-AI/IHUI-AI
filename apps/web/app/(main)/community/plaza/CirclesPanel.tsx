// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Users, MessageSquare, Circle, ArrowRight } from 'lucide-react'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { resolveCircleCover } from '@ihui/shared/constants'
import { Loading, Card, CardContent, CardHeader, CardTitle, CardDescription } from '@ihui/ui-react'
import type { CircleItem } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { CommunityCover } from '../_shared/ui'

interface Props {
  isLoading: boolean
  error: unknown
  circles: CircleItem[]
  onRetry?: () => void
  emptyTitle?: string
}

export function CirclesPanel({ isLoading, error, circles, onRetry, emptyTitle }: Props) {
  const t = useTranslations('plaza')
  const tc = useTranslations('circles')
  const tcom = useTranslations('common')
  return (
    <section className="space-y-4">
      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : error ? (
        // 同 AsksPanel:文案必须经 toUserFriendlyMessage,否则 401 的原文会直接摊给用户,
        // 而带着 status 的身份在这一步又被丢一次(守门 135 的第二半)。
        // 错误态统一走共享 ErrorState（浅底色 + 状态色图标/文字，按三层模型状态容器不画描边）,
        // 不是实底黑块;§4 禁止把告警图形当错误态的唯一表达。
        <ErrorState
          message={toUserFriendlyMessage(error)}
          onRetry={onRetry}
          retryLabel={tcom('retry')}
        />
      ) : circles.length === 0 ? (
        <Empty icon={Circle} title={emptyTitle ?? tc('empty')} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {circles.map((c) => (
              <Link key={c.id} href={`/community/circles/${c.id}`} className="group block">
                <Card className="h-full overflow-hidden transition-colors hover:bg-accent/40">
                  <CommunityCover
                    src={resolveCircleCover(c.coverImage)}
                    alt={c.name}
                    className="h-28 w-full"
                    fallbackClassName="h-28 w-full"
                  />
                  <CardHeader className="p-3 pb-2">
                    <CardTitle className="text-base group-hover:text-primary">{c.name}</CardTitle>
                    {c.description && (
                      <CardDescription className="line-clamp-2 text-label">{c.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="min-[640px]:p-3 p-3 pt-0">
                    <div className="flex items-center gap-4 text-label text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {tc('memberCount', { count: c.memberCount })}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {tc('postCount', { count: c.postCount })}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          <div className="flex justify-end">
            <Link
              href="/community/circles"
              className="flex items-center gap-1 text-body text-primary hover:underline"
            >
              {t('viewAllCircles')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
