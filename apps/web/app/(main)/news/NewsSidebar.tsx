// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Pin } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import type { NewsCategoryOption, NewsListArticle } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { fmtDate } from './helpers'

interface Props {
  /** 含「全部」在内的筛选选项(由 @ihui/shared/news 的 buildNewsCategoryOptions 生成,两栏不再各自拼「全部」) */
  options: NewsCategoryOption[]
  categoryId: string
  onCategoryChange: (id: string) => void
  pinned: NewsListArticle[]
  /** 点击文章(列表或置顶)时标记已读,与 RN 共用 useNewsReadIds */
  onItemOpen?: (id: string) => void
  className?: string
}

/** 横向分类胶囊条(AIHOT 式):所有宽度共用,不再由右侧竖栏重复一份分类。 */
export function NewsCategoryBar({
  options,
  categoryId,
  onCategoryChange,
}: Omit<Props, 'pinned' | 'className' | 'onItemOpen'>) {
  const t = useTranslations('news')
  return (
    <div
      role="tablist"
      aria-label={t('categories')}
      className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {options.map((option) => {
        const active = categoryId === option.id
        return (
          <Button variant="ghost" size="auto" padX="3" padY="1.5"
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onCategoryChange(option.id)}
            className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'shrink-0 whitespace-nowrap rounded-lg text-body-sm transition-colors', active ? 'bg-foreground font-medium text-background shadow-elevation-sm' : 'text-muted-foreground hover:bg-card hover:text-foreground', ))}
          >
            {option.label}
          </Button>
        )
      })}
    </div>
  )
}

/** 置顶资讯条:压成主栏上方的轻量横条,不再用 252px 右栏挤压正文。 */
export function NewsSidebar({ pinned, onItemOpen, className }: Props) {
  const t = useTranslations('news')
  if (pinned.length === 0) return null

  return (
    <section
      aria-label={t('pinned')}
      className={cn('rounded-2xl bg-card p-3 shadow-elevation-sm sm:p-4', className)}
    >
      <div className="mb-2 flex items-center gap-1.5 text-caption font-medium text-muted-foreground">
        <Pin className="h-3.5 w-3.5 text-primary" />
        {t('pinned')}
      </div>
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {pinned.map((item) => (
          <Link
            key={item.id}
            href={`/news/${item.id}`}
            onClick={() => onItemOpen?.(item.id)}
            className="group flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent"
          >
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span className="line-clamp-1 min-w-0 flex-1 text-body-sm font-medium text-foreground group-hover:text-primary">
              {item.title}
            </span>
            <span className="hidden shrink-0 text-caption text-muted-foreground sm:inline">
              {fmtDate(item.publishedAt)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
