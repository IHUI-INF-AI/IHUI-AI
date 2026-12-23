// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Tag, Hash, Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { CHART_BLUE, CHART_GREEN, CHART_AMBER, CHART_RED, CHART_VIOLET } from '@ihui/design-tokens'
import { BackButton } from '@/components/common'
import { Button } from '@ihui/ui-react'
import { Tag as TagChip } from '@/components/data/Tag'

interface TagItem {
  id: string
  slug: string
  name: string
  usageCount: number
  description?: string
}

const TAG_COLORS = [
  'text-primary',
  'text-emerald-600 dark:text-emerald-400',
  'text-amber-600 dark:text-amber-400',
  'text-rose-600 dark:text-rose-400',
  'text-violet-600 dark:text-violet-400',
  'text-cyan-600 dark:text-cyan-400',
]

const TAG_CHIP_COLORS = [CHART_BLUE, CHART_GREEN, CHART_AMBER, CHART_RED, CHART_VIOLET]

export default function TagsPage() {
  const t = useTranslations('tags')

  const tc = useTranslations('common')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tags'],
    queryFn: () => apiOrThrow<{ tags: TagItem[] }>('/api/tags').then((d) => d.tags ?? []),
  })

  const tags = data ?? []
  const counts = tags.map((x) => x.usageCount)
  const max = Math.max(1, ...counts)
  const min = Math.min(max, ...counts)
  const fontSize = (count: number) => {
    if (max === min) return 16
    return Math.round(12 + ((count - min) / (max - min)) * 16)
  }

  return (
    <div className="px-4 py-4 mx-auto max-w-4xl space-y-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <Hash className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-destructive">{toUserFriendlyMessage(error)}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {tc('retry')}
          </Button>
        </div>
      ) : tags.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <Tag className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('empty')}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border p-3">
            {tags.map((tag, i) => (
              <Link
                key={tag.id}
                href={`/tags/${tag.slug}`}
                className={cn(
                  'inline-flex items-center gap-1 font-medium transition-colors hover:underline',
                  TAG_COLORS[i % TAG_COLORS.length],
                )}
                style={{ fontSize: `${fontSize(tag.usageCount)}px` }}
                title={t('usageCount', { count: tag.usageCount })}
              >
                <Tag className="h-3 w-3" />
                {tag.name}
              </Link>
            ))}
          </div>

          {tags.length > 0 && (
            <div className="rounded-lg border p-3">
              <h2 className="mb-3 flex items-center gap-1.5 text-body font-semibold">
                <Hash className="h-4 w-4 text-primary" />
                {t('popular')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {tags.slice(0, 5).map((tag, i) => (
                  <Link key={tag.id} href={`/tags/${tag.slug}`}>
                    <TagChip
                      size="md"
                      color={TAG_CHIP_COLORS[i % TAG_CHIP_COLORS.length]}
                      className="transition-opacity hover:opacity-80"
                    >
                      {tag.name}
                      <span className="ml-1 text-label opacity-70">{tag.usageCount}</span>
                    </TagChip>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
