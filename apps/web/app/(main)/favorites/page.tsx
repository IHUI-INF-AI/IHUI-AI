// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Star, Folder, FileText, Loader2, MessageSquare, Globe, Cpu, Newspaper } from 'lucide-react'

import { listFavorites, deleteFavorite } from '@ihui/api-client'
import { TapTarget } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'

type FavoriteTab = 'all' | 'project' | 'file' | 'doc' | 'post' | 'comment' | 'aiworld' | 'agent' | 'news'

const TABS: FavoriteTab[] = ['all', 'project', 'file', 'doc', 'post', 'comment', 'aiworld', 'agent', 'news']

const TAB_KEY: Record<string, string> = {
  all: 'tabs.all',
  project: 'tabs.project',
  file: 'tabs.file',
  doc: 'tabs.doc',
  post: 'tabs.post',
  comment: 'tabs.comment',
  aiworld: 'tabs.aiworld',
  agent: 'tabs.agent',
  news: 'tabs.news',
  // 通用收藏里还可能存在旧类型(课程/直播/文章):不单独设筛选项,但类型标签要显示中文而非「其他」。
  course: 'tabs.course',
  live: 'tabs.live',
  article: 'tabs.article',
}

const TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  project: Folder,
  file: FileText,
  doc: FileText,
  post: MessageSquare,
  comment: MessageSquare,
  aiworld: Globe,
  agent: Cpu,
  news: Newspaper,
}

/**
 * 会话/图片/名片/AI 世界四类收藏各有独立数据源与页面,不在本页八类通用收藏里;
 * 入口收口前先在这里给直达链接,免得用户到「我的收藏」看不到就以为丢了。
 */
const OTHER_COLLECTION_LINKS = [
  { href: '/chat/favorites', labelKey: 'otherChat' },
  { href: '/image-gen/favorites', labelKey: 'otherImage' },
  { href: '/business-card/favorites', labelKey: 'otherCard' },
  { href: '/news/ai-world/favorites', labelKey: 'otherAiWorld' },
] as const

interface Favorite {
  id: string
  resourceType: string
  resourceId: string
  createdAt: string
  /** 关联资源标题(后端 findFavorites 关联资源表返回,2026-08-06 立) */
  title?: string
}

/** 收藏项可安全直达的站内详情页(不确定的既有类型保持文本展示,避免拼出死链)。 */
function favoriteHref(item: Favorite): string | null {
  switch (item.resourceType) {
    case 'project':
      return `/workspace/${item.resourceId}`
    case 'aiworld':
      return `/news/ai-world/${item.resourceId}`
    case 'agent':
      return item.resourceId === 'zhihui-ai-assistant' ? '/' : `/agents/${item.resourceId}`
    case 'course':
      return `/edu/courses/${item.resourceId}/learn`
    case 'live':
      return `/live/${item.resourceId}`
    case 'news':
      return `/news/${item.resourceId}`
    case 'article':
      return `/news/articles/${item.resourceId}`
    default:
      return null
  }
}

export default function FavoritesPage() {
  const t = useTranslations('favorites')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<FavoriteTab>('all')
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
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
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      void qc.invalidateQueries({ queryKey: ['favorites'] })
      void qc.invalidateQueries({ queryKey: ['user', 'profile'] })
    },
    onError: () => toast.error(t('deleteFailed')),
  })

  const handleDelete = async (item: Favorite) => {
    const ok = await confirm({
      title: t('deleteConfirmTitle'),
      description: t('deleteConfirmDesc', { title: item.title || item.resourceId }),
      confirmText: t('remove'),
      variant: 'destructive',
    })
    if (ok) removeMut.mutate(item)
  }

  const dateFmt = createDateFormatter(locale, 'monthDayTime')
  const items = data ?? []
  const deletingId = removeMut.isPending ? removeMut.variables?.id : null

  return (
    <PageShell className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Star className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-muted/30 p-1">
        {TABS.map((tabItem) => (
          <TapTarget
            key={tabItem}
            onClick={() => setTab(tabItem)}
            className={cn(
              'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
              tab === tabItem
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(TAB_KEY[tabItem] ?? 'tabs.other')}
          </TapTarget>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span>{t('moreTitle')}</span>
        {OTHER_COLLECTION_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="font-[weight:inherit] bg-muted text-muted-foreground hover:text-foreground rounded px-2 py-0.5 text-label"
          >
            {t(link.labelKey)}
          </Link>
        ))}
      </div>

      {!ready ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" />
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <Star className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('empty')}</p>
        </div>
      ) : (
        <ul className="space-y-2 rounded-lg p-3">
          {items.map((item) => {
            const Icon = TYPE_ICON[item.resourceType] ?? FileText
            const typeLabel = t(TAB_KEY[item.resourceType] ?? 'tabs.other')
            const href = favoriteHref(item)
            const main = (
              <>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                  {typeLabel}
                </span>
                <span className="min-w-0 flex-1 break-words text-body font-medium">
                  {item.title || item.resourceId}
                </span>
              </>
            )
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30"
              >
                {href ? (
                  <Link
                    href={href}
                    onClick={
                      item.resourceType === 'agent' && item.resourceId === 'zhihui-ai-assistant'
                        ? () => useAiPanelStore.getState().openPanel()
                        : undefined
                    }
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    {main}
                  </Link>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-3">{main}</div>
                )}
                <span className="shrink-0 text-label text-muted-foreground">
                  {formatWithDateFormatterOrRaw(item.createdAt, dateFmt)}
                </span>
                <Tooltip content={t('remove')}>
                  <span className="inline-flex">
                    <RowDeleteButton
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t('remove')}
                      className="shrink-0"
                      onClick={() => void handleDelete(item)}
                      disabled={removeMut.isPending}
                      loading={deletingId === item.id}
                      tone="default"
                      iconClassName="h-3.5 w-3.5"
                    />
                  </span>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      )}
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
