// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import Link from 'next/link'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Star, Loader2, ArrowLeft } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatWithDateFormatter, createDateFormatter } from '@/lib/date-format'
import { Card, CardContent, ShareGlyph } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Avatar } from '@/components/data/Avatar'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface BusinessCard {
  id: string
  name: string
  title?: string | null
  company?: string | null
  phone?: string | null
  email?: string | null
  wechat?: string | null
  address?: string | null
  avatar?: string | null
  intro?: string | null
  template?: string
}

interface FavoriteEntry {
  card: BusinessCard
  favoriteId: string
  createdAt: string
}

interface FavListData {
  list: FavoriteEntry[]
}

export default function CardFavoritesPage() {
  const locale = useLocale()
  const tc = useTranslations('common')
  const qc = useQueryClient()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['business-card', 'favorites', 'list'],
    queryFn: () =>
      apiOrThrow<FavListData>(`/api/business-card/favorites`).then((d) => d.list ?? []),
    enabled: allow,
  })

  const removeMut = useMutation({
    mutationFn: (favId: string) =>
      apiOrThrow(`/api/business-card/favorites/${favId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-card'] }),
  })

  const dateFmt = createDateFormatter(locale, 'monthDay')

  const items = data ?? []

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href="/business-card"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        返回列表
      </Link>

      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Star className="h-6 w-6 text-amber-500" />
          <h1 className="page-heading">收藏的名片</h1>
        </div>
        <p className="text-label text-muted-foreground">共收藏 {items.length} 张名片</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={tc('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <Empty
          icon={Star}
          title="暂无收藏名片"
          action={
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'business_card.favorites_empty' }} />
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          {items.map((entry) => {
            const card = entry.card
            return (
              <Card
                key={entry.favoriteId}
                className="overflow-hidden transition-colors hover:bg-accent/40"
              >
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={card.avatar ?? undefined}
                      name={card.name}
                      size="lg"
                      className="shrink-0 bg-primary/10 text-primary"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link href={`/business-card/share/${card.id}`}>
                        <span className="font-medium transition-colors hover:text-primary">
                          {card.name}
                        </span>
                      </Link>
                      {card.title && (
                        <p className="truncate text-body text-muted-foreground">{card.title}</p>
                      )}
                      {card.company && (
                        <p className="truncate text-body text-muted-foreground">{card.company}</p>
                      )}
                      <div className="flex items-center gap-2 pt-1.5 text-label">
                        <span className="text-muted-foreground">收藏于 {formatWithDateFormatter(entry.createdAt, dateFmt, '')}</span>
                        <div className="flex flex-1 justify-end gap-1">
                          <Tooltip content="查看">
                            <Link
                              href={`/business-card/share/${card.id}`}
                              aria-label="查看"
                              className="inline-flex items-center rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            >
                              <ShareGlyph className="h-3.5 w-3.5" />
                            </Link>
                          </Tooltip>
                          <Tooltip content="取消收藏">
                            <span className="inline-flex">
                              <RowDeleteButton
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => removeMut.mutate(entry.favoriteId)}
                                disabled={removeMut.isPending}
                                tone="default"
                                iconClassName="h-3.5 w-3.5"
                              />
                            </span>
                          </Tooltip>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
