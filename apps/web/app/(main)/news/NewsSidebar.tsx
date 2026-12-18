// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Pin } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { fmtDate } from './helpers'
import type { NewsArticle, NewsCategory } from './types'

interface Props {
  categories: NewsCategory[]
  categoryId: string
  onCategoryChange: (id: string) => void
  pinned: NewsArticle[]
  className?: string
}

function categoryItemClass(active: boolean) {
  return cn(
    'block w-full rounded-lg px-3 py-2 text-left text-body transition-colors',
    active
      ? 'bg-primary/10 font-medium text-primary'
      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
  )
}

/** 窄容器下的横向分类条：超过 960px 容器宽度时由右侧分类栏接管 */
export function NewsCategoryBar({ categories, categoryId, onCategoryChange }: Omit<Props, 'pinned' | 'className'>) {
  const t = useTranslations('news')

  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden @[960px]:hidden">
      <TapTarget
        type="button"
        aria-pressed={categoryId === 'all'}
        onClick={() => onCategoryChange('all')}
        className={cn(
          'shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-body-sm transition-colors',
          categoryId === 'all'
            ? 'bg-primary/10 font-medium text-primary'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        )}
      >
        {t('allCategories')}
      </TapTarget>
      {categories.map((c) => (
        <TapTarget
          key={c.id}
          type="button"
          aria-pressed={categoryId === c.id}
          onClick={() => onCategoryChange(c.id)}
          className={cn(
            'shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-body-sm transition-colors',
            categoryId === c.id
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
          )}
        >
          {c.name}
        </TapTarget>
      ))}
    </div>
  )
}

export function NewsSidebar({ categories, categoryId, onCategoryChange, pinned, className }: Props) {
  const t = useTranslations('news')

  return (
    <aside className={cn('min-w-0 space-y-3', className)}>
      <Card>
        <CardHeader className="p-4 pb-2 min-[640px]:p-4 min-[640px]:pb-2">
          <CardTitle className="text-label font-medium uppercase tracking-wide text-muted-foreground">
            {t('categories')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-0.5 p-2 pt-0 min-[640px]:p-2 min-[640px]:pt-0">
          <TapTarget
            type="button"
            aria-pressed={categoryId === 'all'}
            onClick={() => onCategoryChange('all')}
            className={categoryItemClass(categoryId === 'all')}
          >
            {t('allCategories')}
          </TapTarget>
          {categories.map((c) => (
            <TapTarget
              key={c.id}
              type="button"
              aria-pressed={categoryId === c.id}
              onClick={() => onCategoryChange(c.id)}
              className={categoryItemClass(categoryId === c.id)}
            >
              {c.name}
            </TapTarget>
          ))}
        </CardContent>
      </Card>

      {pinned.length > 0 && (
        <Card>
          <CardHeader className="p-4 pb-2 min-[640px]:p-4 min-[640px]:pb-2">
            <CardTitle className="flex items-center gap-1.5 text-label font-medium uppercase tracking-wide text-muted-foreground">
              <Pin className="h-3.5 w-3.5 text-primary" />
              {t('pinned')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-0.5 p-2 pt-0 min-[640px]:p-2 min-[640px]:pt-0">
            {pinned.map((item) => (
              <Link
                key={item.id}
                href={`/news/${item.id}`}
                className="block rounded-lg px-3 py-2 transition-colors hover:bg-accent"
              >
                <p className="line-clamp-2 text-body-sm font-medium">{item.title}</p>
                <p className="mt-1 text-caption text-muted-foreground">
                  {t('publishedAt', { date: fmtDate(item.publishedAt) })}
                </p>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
