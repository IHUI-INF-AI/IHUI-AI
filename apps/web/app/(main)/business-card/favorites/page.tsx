// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { Star, Loader2, ArrowLeft, Trash2, Share2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { getInitials } from '@/components/data/Avatar'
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
  const qc = useQueryClient()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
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

  const dateFmt = new Intl.DateTimeFormat(locale, { month: '2-digit', day: '2-digit' })
  const fmt = (v?: string) => {
    if (!v) return ''
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d)
  }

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
          <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            收藏的名片
          </h1>
        </div>
        <p className="text-label text-muted-foreground">共收藏 {items.length} 张名片</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看收藏的名片" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <Star className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">暂无收藏名片</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'business_card.favorites_empty' }} />
        </div>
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
                    {card.avatar ? (
                      <Image
                        src={card.avatar}
                        alt={card.name}
                        width={48}
                        height={48}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-body font-semibold text-primary">
                        {getInitials(card.name)}
                      </div>
                    )}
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
                        <span className="text-muted-foreground">收藏于 {fmt(entry.createdAt)}</span>
                        <div className="flex flex-1 justify-end gap-1">
                          <Link
                            href={`/business-card/share/${card.id}`}
                            className="inline-flex items-center rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            title="查看"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </Link>
                          <Tooltip content="取消收藏">
                            <span className="inline-flex">
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => removeMut.mutate(entry.favoriteId)}
                                disabled={removeMut.isPending}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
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
