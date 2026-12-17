// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useTranslations, useLocale } from 'next-intl'
import { Star, Folder, FileText, Trash2, Loader2 } from 'lucide-react'

import { listFavorites, deleteFavorite } from '@ihui/api-client'
import { Button, TapTarget } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

type ResourceType = 'project' | 'file' | 'doc' | 'post' | 'comment' | 'aiworld' | 'agent'

interface Favorite {
  id: string
  resourceType: ResourceType
  resourceId: string
  createdAt: string
  /** 关联资源标题(后端 findFavorites 关联资源表返回,2026-08-06 立) */
  title?: string
}

const TYPE_ICON: Record<ResourceType, React.ComponentType<{ className?: string }>> = {
  project: Folder,
  file: FileText,
  doc: FileText,
  post: FileText,
  comment: FileText,
  aiworld: Star,
  agent: Star,
}

const TABS: { value: 'all' | ResourceType; labelKey: 'all' | ResourceType }[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'project', labelKey: 'project' },
  { value: 'file', labelKey: 'file' },
  { value: 'doc', labelKey: 'doc' },
  { value: 'post', labelKey: 'post' },
  { value: 'comment', labelKey: 'comment' },
  { value: 'aiworld', labelKey: 'aiworld' },
  { value: 'agent', labelKey: 'agent' },
]

const TAB_KEY: Record<string, string> = {
  all: 'tabs.all',
  project: 'tabs.project',
  file: 'tabs.file',
  doc: 'tabs.doc',
  post: 'tabs.post',
  comment: 'tabs.comment',
  aiworld: 'tabs.aiworld',
  agent: 'tabs.agent',
  other: 'tabs.other',
}

export default function FavoritesPage() {
  const t = useTranslations('favorites')
  const locale = useLocale()
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'all' | ResourceType>('all')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['favorites', tab],
    queryFn: () =>
      listFavorites<Favorite>({
        pageSize: 100,
        resourceType: tab !== 'all' ? tab : undefined,
      }).then((r) => {
        if (!r.success) throw new Error(r.error)
        return r.data.list ?? []
      }),
    enabled: allow,
  })

  const removeMut = useMutation({
    mutationFn: async (f: Favorite) => {
      const r = await deleteFavorite(f.resourceType, f.resourceId)
      if (!r.success) throw new Error(r.error)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const items = data ?? []

  return (
    <PageShell className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Star className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg border border-stroke-default bg-muted/30 p-1">
        {TABS.map((tabItem) => (
          <TapTarget
            key={tabItem.value}
            onClick={() => setTab(tabItem.value)}
            className={cn(
              'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
              tab === tabItem.value
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(TAB_KEY[tabItem.labelKey] ?? `tabs.${tabItem.labelKey}`)}
          </TapTarget>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
        <span>{t('moreTitle')}:</span>
        <Link href="/chat/favorites" className="text-primary hover:underline">
          {t('otherChat')}
        </Link>
        <Link href="/image-gen/favorites" className="text-primary hover:underline">
          {t('otherImage')}
        </Link>
        <Link href="/business-card/favorites" className="text-primary hover:underline">
          {t('otherCard')}
        </Link>
        <Link href="/ai-world/favorites" className="text-primary hover:underline">
          {t('otherAiWorld')}
        </Link>
      </div>

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看收藏" />
      ) : isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <div className="py-10 text-center text-destructive">{(error as Error).message}</div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <Star className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('empty')}</p>
        </div>
      ) : (
        <ul className="space-y-2 rounded-lg border border-stroke-default p-3">
          {items.map((item) => {
            const Icon = TYPE_ICON[item.resourceType] ?? FileText
            const typeLabel = t(TAB_KEY[item.resourceType] ?? 'tabs.other')
            return (
              <li
                key={item.id}
                className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30"
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                  {typeLabel}
                </span>
                <span className="min-w-0 flex-1 break-words text-body font-medium">
                  {item.title || typeLabel}
                </span>
                <span className="shrink-0 text-label text-muted-foreground">
                  {dateFmt.format(new Date(item.createdAt))}
                </span>
                <Tooltip content={t('remove')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                      onClick={() => removeMut.mutate(item)}
                      disabled={removeMut.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </span>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
