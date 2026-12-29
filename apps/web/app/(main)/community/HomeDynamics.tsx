// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  ChevronRight,
  Circle as CircleIcon,
  HelpCircle,
  LayoutGrid,
  Users,
} from 'lucide-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { resolveCircleCover } from '@ihui/shared/constants'
import { cn } from '@/lib/utils'
import { excerptOf, formatCommunityDate } from './_shared/format'
import { CommunityCover, LoginRequiredCard } from './_shared/ui'
import type { CommunityAsk, CommunityCircle } from './_shared/types'
import { Loading, Button } from '@ihui/ui-react'

export interface HomeCategory {
  categoryId: string
  name: string
}

export function HomeEntryNav() {
  const t = useTranslations('community')
  return (
    <nav className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
      {[
        {
          href: '/community/plaza',
          icon: LayoutGrid,
          label: t('entryPlaza'),
          hint: t('entryPlazaHint'),
        },
        {
          href: '/community/asks',
          icon: HelpCircle,
          label: t('entryAsks'),
          hint: t('entryAsksHint'),
        },
        {
          href: '/community/circles',
          icon: CircleIcon,
          label: t('entryCircles'),
          hint: t('entryCirclesHint'),
        },
      ].map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="flex items-center gap-3 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-secondary/40"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-foreground">
            <item.icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-body font-medium text-foreground">{item.label}</span>
            <span className="block truncate text-label text-muted-foreground">{item.hint}</span>
          </span>
        </Link>
      ))}
    </nav>
  )
}

export function HomeDynamicsSection({
  hotCircles,
  circlesLoading,
  circlesError,
  latestAsks,
  asksLoading,
  asksError,
  isAuthenticated,
}: {
  hotCircles: CommunityCircle[]
  circlesLoading: boolean
  circlesError: unknown
  latestAsks: CommunityAsk[]
  asksLoading: boolean
  asksError: unknown
  isAuthenticated: boolean
}) {
  const t = useTranslations('community')
  const tci = useTranslations('circles')
  const tc = useTranslations('common')
  const locale = useLocale()
  return (
    <section className="space-y-3">
      <h2 className="text-heading font-semibold text-foreground">{t('dynamics')}</h2>
      <div className="grid grid-cols-1 gap-4 min-[960px]:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-title font-semibold text-foreground">{t('hotCircles')}</h3>
            <Link
              href="/community/circles"
              className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
            >
              {t('viewAll')}
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {circlesLoading ? (
            <div className="flex items-center text-body text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {tc('loading')}
            </div>
          ) : circlesError ? (
            <p className="text-body text-muted-foreground">{toUserFriendlyMessage(circlesError)}</p>
          ) : hotCircles.length === 0 ? (
            <p className="text-body text-muted-foreground">{tc('noData')}</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
              {hotCircles.map((c) => (
                <Link
                  key={c.id}
                  href={`/community/circles/${c.id}`}
                  className="overflow-hidden rounded-lg border border-line-container bg-card transition-colors hover:bg-secondary/40"
                >
                  <CommunityCover
                    src={resolveCircleCover(c.coverImage)}
                    alt={c.name}
                    className="h-20 w-full"
                    fallbackClassName="h-20 w-full"
                  />
                  <div className="p-3">
                    <p className="line-clamp-1 text-body font-medium text-foreground">{c.name}</p>
                    <p className="mt-0.5 flex items-center gap-2 text-label text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" aria-hidden="true" />
                        {tci('memberCount', { count: c.memberCount })}
                      </span>
                      <span>{tci('postCount', { count: c.postCount })}</span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-title font-semibold text-foreground">{t('latestAsks')}</h3>
            <Link
              href="/community/asks"
              className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
            >
              {t('viewAll')}
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {!isAuthenticated ? (
            <LoginRequiredCard
              title={t('asksLoginTitle')}
              hint={t('asksLoginHint')}
              actionLabel={tc('login')}
            />
          ) : asksLoading ? (
            <div className="flex items-center text-body text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {tc('loading')}
            </div>
          ) : asksError ? (
            <p className="text-body text-muted-foreground">{toUserFriendlyMessage(asksError)}</p>
          ) : latestAsks.length === 0 ? (
            <p className="text-body text-muted-foreground">{tc('noData')}</p>
          ) : (
            <div className="space-y-2">
              {latestAsks.map((a) => (
                <Link
                  key={a.id}
                  href={`/community/asks/${a.id}`}
                  className="block rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-secondary/40"
                >
                  <p className="line-clamp-1 text-body font-medium text-foreground">{a.title}</p>
                  {a.content ? (
                    <p className="mt-0.5 line-clamp-1 text-label text-muted-foreground">
                      {excerptOf(a.content, 60)}
                    </p>
                  ) : null}
                  <p className="mt-1 flex items-center gap-3 text-label text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <HelpCircle className="h-3 w-3" aria-hidden="true" />
                      {a.answerCount}
                    </span>
                    {a.createdAt ? (
                      <span>{formatCommunityDate(a.createdAt, locale, false)}</span>
                    ) : null}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export function HomeCategoryChips({
  categories,
  activeCategoryId,
  onToggleCategory,
}: {
  categories: HomeCategory[]
  activeCategoryId: string | null
  onToggleCategory: (categoryId: string) => void
}) {
  const t = useTranslations('community')
  if (categories.length === 0) return null
  return (
    <section className="space-y-3">
      <h2 className="text-heading font-semibold text-foreground">{t('categories')}</h2>
      <div className="flex flex-wrap gap-2">
        {categories.slice(0, 12).map((c) => {
          const active = activeCategoryId === c.categoryId
          return (
            <Button
              variant="bare"
              key={c.categoryId}
              type="button"
              aria-pressed={active}
              onClick={() => onToggleCategory(c.categoryId)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-body transition-colors',
                active
                  ? 'border-line-selected bg-cta text-cta-foreground'
                  : 'border-line-container bg-card text-foreground hover:bg-secondary/60',
              )}
            >
              {/* 分类接口的 icon 是语义名(code/edit/...),不是图片 URL;
                  旧实现塞进 <img> 会留下 16px 空白占位,这里只渲染文字,与小程序一致 */}
              {c.name}
            </Button>
          )
        })}
      </div>
    </section>
  )
}
