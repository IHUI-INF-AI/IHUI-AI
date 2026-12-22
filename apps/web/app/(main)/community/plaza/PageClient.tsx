// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { HelpCircle, Plus, Search } from 'lucide-react'

import { getAsks } from '@ihui/api-client'
import { apiFailureToError } from '@ihui/shared/utils'
import { Input } from '@ihui/ui-react'
import { PlazaHeader } from './PlazaHeader'
import { CirclesPanel } from './CirclesPanel'
import { AsksPanel } from './AsksPanel'
import { PREVIEW_SIZE, api } from './helpers'
import type { CirclesData, AsksData, Tab } from './types'
import { PageShell } from '@/components/common'
import { useAuth } from '@/hooks/use-auth'
import { LoginRequiredCard } from '../_shared/ui'

export default function PlazaPageClient() {
  const t = useTranslations('plaza')
  const tc = useTranslations('common')
  const { isAuthenticated } = useAuth()
  const [tab, setTab] = React.useState<Tab>('circles')
  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')

  React.useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const circlesQuery = useQuery({
    queryKey: ['plaza-circles', search],
    queryFn: () =>
      api<CirclesData>(
        `/api/circles?page=1&pageSize=${PREVIEW_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      ),
  })

  const asksQuery = useQuery({
    queryKey: ['plaza-asks', search],
    enabled: isAuthenticated,
    queryFn: async (): Promise<AsksData> => {
      const r = await getAsks({ page: 1, pageSize: PREVIEW_SIZE, search: search || undefined })
      if (!r.success) throw apiFailureToError(r)
      return r.data as unknown as AsksData
    },
  })

  const circles = circlesQuery.data?.list ?? []
  const asks = asksQuery.data?.list ?? []
  const emptyTitle = search ? t('emptySearch') : undefined

  return (
    <PageShell backFallbackHref="/community" className="mx-auto w-full max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/community/plaza/new"
          className="inline-flex items-center gap-1.5 ui-control rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('publish')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/community/asks/edit"
            className="inline-flex items-center gap-1.5 ui-control rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            {t('publishAsk')}
          </Link>
          <Link
            href="/community/circles/create"
            className="inline-flex items-center gap-1.5 ui-control rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('createCircle')}
          </Link>
        </div>
      </div>
      <PlazaHeader
        tab={tab}
        setTab={setTab}
        circlesTotal={circlesQuery.data?.total}
        asksTotal={isAuthenticated ? asksQuery.data?.total : undefined}
      />

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="pl-9"
          aria-label={t('searchPlaceholder')}
        />
      </div>

      <div key={tab} className="animate-in fade-in-0 duration-(--duration-unified) ease-unified">
        {tab === 'circles' && (
          <CirclesPanel
            isLoading={circlesQuery.isLoading}
            error={circlesQuery.error}
            circles={circles}
            onRetry={() => void circlesQuery.refetch()}
            emptyTitle={emptyTitle}
          />
        )}

        {tab === 'asks' &&
          (isAuthenticated ? (
            <AsksPanel
              isLoading={asksQuery.isLoading}
              error={asksQuery.error}
              asks={asks}
              onRetry={() => void asksQuery.refetch()}
              emptyTitle={emptyTitle}
            />
          ) : (
            <LoginRequiredCard
              title={t('loginTitle')}
              hint={t('loginHint')}
              actionLabel={tc('login')}
            />
          ))}
      </div>
    </PageShell>
  )
}