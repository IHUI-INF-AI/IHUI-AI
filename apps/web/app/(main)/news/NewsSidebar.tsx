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
}

export function NewsSidebar({ categories, categoryId, onCategoryChange, pinned }: Props) {
  const t = useTranslations('news')

  return (
    <aside className="w-full shrink-0 space-y-4 min-[1024px]:w-72">
      <Card>
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-body">{t('categories')}</CardTitle>
        </CardHeader>
        <CardContent className="min-[640px]:p-3 space-y-1 p-3 pt-0">
          <TapTarget
            type="button"
            onClick={() => onCategoryChange('all')}
            className={cn(
              'block w-full rounded-md px-3 py-1.5 text-left text-body transition-colors',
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
              onClick={() => onCategoryChange(c.id)}
              className={cn(
                'block w-full rounded-md px-3 py-1.5 text-left text-body transition-colors',
                categoryId === c.id
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              {c.name}
            </TapTarget>
          ))}
        </CardContent>
      </Card>

      {pinned.length > 0 && (
        <Card>
          <CardHeader className="p-3 pb-2">
            <CardTitle className="flex items-center gap-1.5 text-body">
              <Pin className="h-4 w-4 text-primary" />
              {t('pinned')}
            </CardTitle>
          </CardHeader>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3 pt-0">
            {pinned.map((item) => (
              <Link
                key={item.id}
                href={`/news/${item.id}`}
                className="block rounded-md p-1.5 transition-colors hover:bg-accent"
              >
                <p className="text-body font-medium leading-snug">{item.title}</p>
                <p className="mt-1 text-label text-muted-foreground">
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
