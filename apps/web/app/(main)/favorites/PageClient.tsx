// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { Loading, Button } from '@ihui/ui-react'
import { useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import {
  Star,
  Folder,
  FileText,
  MessageSquare,
  Globe,
  Cpu,
  Newspaper,
  CreditCard,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react'

import { listFavorites, deleteFavorite } from '@ihui/api-client'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, ListPager, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { toast } from '@/components/common/Toaster'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'
import { ChatFavoritesPanel } from './panels/ChatFavoritesPanel'
import { ImageFavoritesPanel } from './panels/ImageFavoritesPanel'
import { CardFavoritesPanel } from './panels/CardFavoritesPanel'
import { AiWorldFavoritesPanel } from './panels/AiWorldFavoritesPanel'

type FavoriteTab =
  'all' | 'project' | 'file' | 'doc' | 'post' | 'comment' | 'aiworld' | 'agent' | 'news'

const TABS: FavoriteTab[] = [
  'all',
  'project',
  'file',
  'doc',
  'post',
  'comment',
  'aiworld',
  'agent',
  'news',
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
  news: 'tabs.news',
  course: 'tabs.course',
  live: 'tabs.live',
  article: 'tabs.article',
}

type FavoriteSection = 'general' | 'chat' | 'image' | 'card' | 'aiworld'

const SECTIONS: Array<{
  value: FavoriteSection
  labelKey: string
  Icon: React.ComponentType<{ className?: string }>
}> = [
  { value: 'general', labelKey: 'title', Icon: Star },
  { value: 'chat', labelKey: 'otherChat', Icon: MessageSquare },
  { value: 'image', labelKey: 'otherImage', Icon: ImageIcon },
  { value: 'card', labelKey: 'otherCard', Icon: CreditCard },
  { value: 'aiworld', labelKey: 'otherAiWorld', Icon: Sparkles },
]

const SECTION_VALUES = new Set<string>(SECTIONS.map((item) => item.value))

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

const PAGE_SIZE = 20

interface Favorite {
  id: string
  resourceType: string
  resourceId: string
  createdAt: string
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

export default function FavoritesPageClient() {
  const t = useTranslations('favorites')
  const tc = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const locale = useLocale()
  const qc = useQueryClient()
  const searchParams = useSearchParams()
  const rawSection = searchParams.get('tab') ?? 'general'
  const activeSection: FavoriteSection = SECTION_VALUES.has(rawSection)
    ? (rawSection as FavoriteSection)
    : 'general'

  const [tab, setTab] = React.useState<FavoriteTab>('all')
  const [page, setPage] = React.useState(1)
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['favorites', tab, page],
    queryFn: async (): Promise<{ list: Favorite[]; total: number }> => {
      const r = await listFavorites<Favorite>({
        page,
        pageSize: PAGE_SIZE,
        resourceType: tab !== 'all' ? tab : undefined,
      })
      if (!r.success) throw new Error(r.error)
      const list = r.data.list ?? []
      return { list, total: Number(r.data.total ?? list.length) }
    },
    enabled: allow && activeSection === 'general',
    placeholderData: (prev) => prev,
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
  const items = data?.list ?? []
  const total = data?.total ?? items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const deletingId = removeMut.isPending ? removeMut.variables?.id : null

  React.useEffect(() => {
    if (data && page > totalPages) setPage(totalPages)
  }, [data, page, totalPages])

  const changeTab = (next: FavoriteTab) => {
    setTab(next)
    setPage(1)
  }

  return (
    <PageShell className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Star className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <nav className="flex flex-wrap gap-1 rounded-lg bg-muted p-1" aria-label={t('title')}>
        {SECTIONS.map(({ value, labelKey, Icon }) => {
          const active = activeSection === value
          return (
            <Button
              asChild
              key={value}
              variant="ghost"
              size="auto"
              padX="3"
              padY="1.5"
              className={cn(
                'hover:bg-transparent hover:text-current text-inherit gap-1.5 justify-start whitespace-normal font-normal text-body font-medium shadow-none',
                active
                  ? 'bg-background text-foreground shadow-elevation-sm hover:bg-background'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Link
                href={value === 'general' ? '/favorites' : `/favorites?tab=${value}`}
                scroll={false}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4 w-4" />
                {t(labelKey)}
              </Link>
            </Button>
          )
        })}
      </nav>

      {activeSection === 'general' ? (
        <>
          <div className="flex flex-wrap gap-1 rounded-lg bg-muted-soft p-1">
            {TABS.map((tabItem) => (
              <Button
                size="sm"
                key={tabItem}
                type="button"
                variant={tab === tabItem ? 'secondary' : 'ghost'}
                onClick={() => changeTab(tabItem)}
                aria-pressed={tab === tabItem}
                className="text-body"
              >
                {t(TAB_KEY[tabItem] ?? 'tabs.other')}
              </Button>
            ))}
          </div>

          {!ready ? (
            <div className="py-10 text-center text-muted-foreground">
              <Loading iconOnly size="md" className="inline h-4 w-4" />
            </div>
          ) : !allow ? (
            <AuthGatePrompt message={t('loginRequired')} />
          ) : isLoading ? (
            <div className="py-10 text-center text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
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
            <>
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
                            item.resourceType === 'agent' &&
                            item.resourceId === 'zhihui-ai-assistant'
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
              {totalPages > 1 && (
                <ListPager
                  summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
                  page={page}
                  totalPages={totalPages}
                  onPrev={() => setPage((p) => Math.max(1, p - 1))}
                  onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
                  prevLabel={tdt('prevPage')}
                  nextLabel={tdt('nextPage')}
                />
              )}
            </>
          )}
        </>
      ) : activeSection === 'chat' ? (
        <ChatFavoritesPanel />
      ) : activeSection === 'image' ? (
        <ImageFavoritesPanel />
      ) : activeSection === 'card' ? (
        <CardFavoritesPanel />
      ) : (
        <AiWorldFavoritesPanel />
      )}

      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
