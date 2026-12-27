// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Bell, BellOff, User, Folder, Tag, FolderTree } from 'lucide-react'

import { cancelSubscription, getSubscriptions } from '@ihui/api-client'
import { Loading, Button } from '@ihui/ui-react'
import { ListPager, PageShell, AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { createDateFormatter } from '@/lib/date-format'

type TargetType = 'user' | 'project' | 'tag' | 'category'

interface Subscription {
  id: string
  targetType: TargetType
  targetId: string
  createdAt: string
}

const TYPE_ICON: Record<TargetType, React.ComponentType<{ className?: string }>> = {
  user: User,
  project: Folder,
  tag: Tag,
  category: FolderTree,
}

/**
 * 订阅目标类型 i18n key 静态映射表:types.${targetType} — 用于消除 `t(\`types.${var}\`)` 动态拼接
 */
const TYPE_KEY: Record<TargetType, string> = {
  user: 'types.user',
  project: 'types.project',
  tag: 'types.tag',
  category: 'types.category',
}

/**
 * 订阅 tab i18n key 静态映射表:tabs.${value} — 用于消除 `t(\`tabs.${var}\`)` 动态拼接
 */
const TAB_KEY: Record<string, string> = {
  all: 'tabs.all',
  user: 'tabs.user',
  project: 'tabs.project',
  tag: 'tabs.tag',
  category: 'tabs.category',
}

const TABS: { value: 'all' | TargetType }[] = [
  { value: 'all' },
  { value: 'user' },
  { value: 'project' },
  { value: 'tag' },
  { value: 'category' },
]

const PAGE_SIZE = 20

export default function SubscriptionsPage() {
  const t = useTranslations('subscriptions')
  const tc = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const locale = useLocale()
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'all' | TargetType>('all')
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['subscriptions', tab, page],
    queryFn: async (): Promise<{ list: Subscription[]; total: number }> => {
      const r = await getSubscriptions({
        page,
        pageSize: PAGE_SIZE,
        ...(tab !== 'all' ? { targetType: tab } : {}),
      })
      if (!r.success) throw new Error(r.error)
      const list = (r.data.list ?? []) as unknown as Subscription[]
      return { list, total: Number(r.data.total ?? list.length) }
    },
    enabled: allow,
    placeholderData: (prev) => prev,
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  React.useEffect(() => {
    if (data && page > totalPages) setPage(totalPages)
  }, [data, page, totalPages])

  const cancelMut = useMutation({
    mutationFn: async (s: { targetType: TargetType; targetId: string }) => {
      const r = await cancelSubscription(s.targetType, s.targetId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('cancelSuccess'))
      void qc.invalidateQueries({ queryKey: ['subscriptions'] })
    },
    onError: (e) => {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('cancelFailed'))
    },
  })

  const dateFmt = createDateFormatter(locale, 'monthDay')
  const items = data?.list ?? []

  return (
    <PageShell className="mx-auto max-w-3xl">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Bell className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1">
        {TABS.map((tabItem) => (
          <Button
            variant="bare"
            key={tabItem.value}
            onClick={() => {
              setTab(tabItem.value)
              setPage(1)
            }}
            className={cn(
              'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
              tab === tabItem.value
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(TAB_KEY[tabItem.value] ?? 'tabs.unknown')}
          </Button>
        ))}
      </div>

      {!ready ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {tc('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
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
          <BellOff className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('empty')}</p>
        </div>
      ) : (
        <>
          <ul className="space-y-2 rounded-lg border p-2">
            {items.map((s) => {
              const Icon = TYPE_ICON[s.targetType] ?? Bell
              const typeKey = TYPE_KEY[s.targetType]
              const createdDate = new Date(s.createdAt)
              const createdText = Number.isNaN(createdDate.getTime())
                ? s.createdAt
                : dateFmt.format(createdDate)
              return (
                <li
                  key={s.id}
                  className="flex items-center gap-3 rounded-md px-4 py-2.5 transition-colors hover:bg-muted/30"
                >
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-body font-medium">
                      {typeKey ? t(typeKey) : t('tabs.unknown')}
                    </p>
                    <p className="break-words font-mono text-label text-muted-foreground">
                      {s.targetId}
                    </p>
                  </div>
                  <span className="shrink-0 text-label text-muted-foreground">{createdText}</span>
                  <Tooltip content={t('cancel')}>
                    <span className="inline-flex">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('cancel')}
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          cancelMut.mutate({ targetType: s.targetType, targetId: s.targetId })
                        }
                        disabled={cancelMut.isPending}
                      >
                        <BellOff className="h-3.5 w-3.5" />
                      </Button>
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
              prevLabel={tdt('prevPageAriaLabel')}
              nextLabel={tdt('nextPageAriaLabel')}
            />
          )}
        </>
      )}
    </PageShell>
  )
}
