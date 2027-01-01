// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { CreditCard, Plus, Star, Pencil } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatWithDateFormatter, createDateFormatter } from '@/lib/date-format'
import { AuthGatePrompt, PageShell, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { Loading, Button, buttonVariants, Card, CardContent, ShareGlyph } from '@ihui/ui-react'
import { ICON_BUTTON_SIZES } from '@ihui/design-tokens'
import { Tooltip } from '@/components/feedback'
import { Avatar } from '@/components/data/Avatar'
import { IconDeleteButton } from '@/components/common/row-delete-button'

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
  createdAt: string
}

interface CardListData {
  list: BusinessCard[]
}

interface FavCardListData {
  list: (BusinessCard & { favoriteId: string })[]
}

function CardItem({ card, footer }: { card: BusinessCard; footer?: React.ReactNode }) {
  return (
    <Card className="overflow-hidden transition-colors hover:bg-accent/40">
      <CardContent className="min-[640px]:p-3 flex items-start gap-3 p-3">
        <Avatar
          src={card.avatar ?? undefined}
          name={card.name}
          size="lg"
          className="shrink-0 bg-muted-soft text-primary"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-medium">{card.name}</span>
            {card.title && (
              <span className="truncate text-body text-muted-foreground">{card.title}</span>
            )}
          </div>
          {card.company && (
            <p className="truncate text-body text-muted-foreground">{card.company}</p>
          )}
          {card.intro && (
            <p className="line-clamp-1 text-label text-muted-foreground">{card.intro}</p>
          )}
          {footer}
        </div>
      </CardContent>
    </Card>
  )
}

export default function BusinessCardPage() {
  const locale = useLocale()
  const t = useTranslations('businessCardPage')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const {
    data: mine,
    isLoading: mineLoading,
    error: mineErr,
    refetch: refetchMine,
  } = useQuery({
    queryKey: ['business-card', 'mine'],
    // 2026-10-04:原先打 /api/business-card(后端无此空路径端点,恒 404),
    // 且语义也不对 —— /api/business-card/list 是 isPublic=true 的全体公开卡(广场)。
    // 本页是"我的名片"且每卡带 edit/delete/share,改指按 userId 归属过滤的 /mine。
    queryFn: () => apiOrThrow<CardListData>(`/api/business-card/mine`).then((d) => d.list ?? []),
    enabled: allow, // 2026-09-30 登录态门
  })

  const {
    data: favs,
    isLoading: favLoading,
    error: favErr,
    refetch: refetchFavs,
  } = useQuery({
    queryKey: ['business-card', 'favorites'],
    queryFn: () =>
      apiOrThrow<FavCardListData>(`/api/business-card/favorites`).then((d) => d.list ?? []),
    enabled: allow, // 2026-09-30 登录态门
  })

  const removeMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/business-card/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-card'] }),
  })

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: t('delete'),
      description: tc('confirmIrreversibleDesc'),
      confirmText: t('delete'),
      variant: 'destructive',
    })
    if (ok) removeMut.mutate(id)
  }

  const dateFmt = createDateFormatter(locale, 'monthDay')

  return (
    <PageShell className="mx-auto w-full max-w-4xl space-y-4">
      <header className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-primary" />
            <h1 className="page-heading">{t('title')}</h1>
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button asChild>
          <Link href="/business-card/edit">
            <Plus className="mr-1 h-4 w-4" />
            {t('create')}
          </Link>
        </Button>
      </header>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 section-title">
          <CreditCard className="h-4 w-4 text-primary" />
          {t('myCards')}
          <span className="text-body font-normal text-muted-foreground">{(mine ?? []).length}</span>
        </h2>
        {!allow ? (
          // 2026-09-30 登录态门
          <AuthGatePrompt message={tc('loginRequired')} />
        ) : mineLoading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : mineErr ? (
          <ErrorState
            message={toFriendlyOr(mineErr, tc('loadFailed'))}
            onRetry={() => void refetchMine()}
            retryLabel={tc('retry')}
          />
        ) : (mine ?? []).length === 0 ? (
          <Empty icon={CreditCard} title={t('emptyMine')} />
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {(mine ?? []).map((card) => (
              <CardItem
                key={card.id}
                card={card}
                footer={
                  <div className="flex items-center gap-2 pt-1.5 text-label">
                    <span className="text-muted-foreground">
                      {formatWithDateFormatter(card.createdAt, dateFmt, '')}
                    </span>
                    <div className="flex flex-1 justify-end gap-1">
                      <Tooltip content={t('share')}>
                        <Link
                          href={`/business-card/share/${card.id}`}
                          aria-label={t('share')}
                          className={buttonVariants({ variant: 'icon-muted', size: 'icon-xs' })}
                        >
                          <ShareGlyph className={ICON_BUTTON_SIZES.xs.icon} />
                        </Link>
                      </Tooltip>
                      <Tooltip content={t('edit')}>
                        <Link
                          href={`/business-card/edit?id=${card.id}`}
                          aria-label={t('edit')}
                          className={buttonVariants({ variant: 'icon-muted', size: 'icon-xs' })}
                        >
                          <Pencil className={ICON_BUTTON_SIZES.xs.icon} />
                        </Link>
                      </Tooltip>
                      <Tooltip content={t('delete')}>
                        <span className="inline-flex">
                          <IconDeleteButton
                            size="xs"
                            as="tap"
                            type="button"
                            onClick={() => void handleDelete(card.id)}
                            disabled={removeMut.isPending}
                            className="inline-flex items-center text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            iconClassName={'h-3.5 w-3.5'}
                          />
                        </span>
                      </Tooltip>
                    </div>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 section-title">
            <Star className="h-4 w-4 text-amber-500" />
            {t('favorites')}
            <span className="text-body font-normal text-muted-foreground">
              {(favs ?? []).length}
            </span>
          </h2>
          <Link
            href="/favorites?tab=card"
            className="text-body text-primary transition-colors hover:opacity-80"
          >
            {t('viewAll')}
          </Link>
        </div>
        {!allow ? (
          // 2026-09-30 登录态门
          <AuthGatePrompt message={tc('loginRequired')} />
        ) : favLoading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : favErr ? (
          <ErrorState
            message={toFriendlyOr(favErr, tc('loadFailed'))}
            onRetry={() => void refetchFavs()}
            retryLabel={tc('retry')}
          />
        ) : (favs ?? []).length === 0 ? (
          <Empty icon={Star} title={t('emptyFavorites')} />
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {(favs ?? []).slice(0, 4).map((card) => (
              <Link key={card.id} href={`/business-card/share/${card.id}`}>
                <CardItem card={card} />
              </Link>
            ))}
          </div>
        )}
      </section>
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
