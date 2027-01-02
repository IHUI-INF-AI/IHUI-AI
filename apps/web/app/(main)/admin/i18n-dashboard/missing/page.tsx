// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle, ChevronDown } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button, Loading, Card, CardContent, TapTarget, StatusPill } from '@ihui/ui-react'
import { CHART_BLUE, CHART_AMBER, CHART_VIOLET, CHART_PINK } from '@ihui/design-tokens'
import { AdminPageContainer, AdminPageTitle, Empty, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface MissingKey {
  key: string
  namespace: string
  locale: string
}

interface MissingData {
  list: MissingKey[]
  total: number
  page?: number
  pageSize?: number
}

const PAGE_SIZE = 100

type TFn = (key: string, values?: Record<string, string | number>) => string
const LOCALE_COLORS: Record<string, string> = {
  en: CHART_BLUE,
  ja: CHART_AMBER,
  ko: CHART_VIOLET,
  'zh-TW': CHART_PINK,
}

export default function I18nMissingPage() {
  const t = useTranslations('admin.i18nDashboard') as unknown as TFn
  const tdt = useTranslations('dataTable')
  const LOCALES = [
    { value: 'all', label: t('allLanguages') },
    { value: 'en', label: 'English' },
    { value: 'ja', label: '日本語' },
    { value: 'ko', label: '한국어' },
    { value: 'zh-TW', label: '繁體中文' },
  ]
  const [locale, setLocale] = React.useState<string>('all')
  const [page, setPage] = React.useState(1)
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({})

  const { data, isLoading, error, refetch } = useQuery<MissingData>({
    queryKey: ['i18n', 'missing', locale, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (locale !== 'all') qs.set('locale', locale)
      return apiOrThrow<MissingData>(`/api/admin/i18n-dashboard/missing?${qs.toString()}`)
    },
    staleTime: 60_000,
  })

  const items = React.useMemo(() => data?.list ?? [], [data])
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  React.useEffect(() => {
    if (data && page > totalPages) setPage(totalPages)
  }, [data, page, totalPages])

  const groups = React.useMemo(() => {
    const m = new Map<string, MissingKey[]>()
    for (const item of items) {
      if (locale !== 'all' && item.locale !== locale) continue
      const arr = m.get(item.namespace) ?? []
      arr.push(item)
      m.set(item.namespace, arr)
    }
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [items, locale])

  function toggle(ns: string) {
    setExpanded((p) => ({ ...p, [ns]: !p[ns] }))
  }

  return (
    <AdminPageContainer>
      <div className="w-full space-y-sm">
        <Link
          href="/admin/i18n-dashboard"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          {t('backToOverview')}
        </Link>

        <header className="space-y-1">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-amber-500" />
            <AdminPageTitle>{t('missingTitle')}</AdminPageTitle>
          </div>
          <p className="text-label text-muted-foreground">
            {t('missingSubtitle', { total: data?.total ?? 0 })}
          </p>
        </header>

        <div className="flex flex-wrap gap-1 rounded-lg bg-muted-soft p-1">
          {LOCALES.map((l) => (
            <Button variant="ghost" size="auto" padX="3" padY="1.5"
              key={l.value}
              type="button"
              onClick={() => {
                setLocale(l.value)
                setPage(1)
              }}
              className={cn(
                'text-body font-medium shadow-none hover:bg-transparent',
                locale === l.value
                  ? 'bg-background text-foreground shadow-elevation-sm hover:bg-background'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {l.label}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : error ? (
          <ErrorState
            message={toFriendlyOr(error, t('loadFailedShort'))}
            onRetry={() => void refetch()}
            retryLabel={t('retry')}
          />
        ) : groups.length === 0 ? (
          <Empty icon={AlertCircle} title={t('noMissing')} />
        ) : (
          <div className="space-y-3">
            {groups.map(([ns, keys]) => {
              const isOpen = expanded[ns] ?? true
              return (
                <Card key={ns}>
                  <CardContent className="p-0">
                    <TapTarget
                      type="button"
                      onClick={() => toggle(ns)}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/30"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="font-mono text-body font-medium">{ns}</span>
                      <StatusPill className="bg-muted text-muted-foreground">
                        {keys.length}
                      </StatusPill>
                    </TapTarget>
                    {isOpen && (
                      <div className="space-y-2">
                        {keys.map((k) => (
                          <div
                            key={`${k.locale}-${k.key}`}
                            className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/30"
                          >
                            <span
                              className="shrink-0 rounded px-1.5 py-0.5 text-label font-medium"
                              style={{
                                background: `color-mix(in srgb, ${LOCALE_COLORS[k.locale] ?? CHART_BLUE} 12.5%, var(--color-card))`,
                                color: LOCALE_COLORS[k.locale] ?? CHART_BLUE,
                              }}
                            >
                              {k.locale}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-mono text-body">
                              {k.key}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
        {!isLoading && !error && total > 0 ? (
          <ListPager
            summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
            page={page}
            totalPages={totalPages}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            prevLabel={tdt('prevPage')}
            nextLabel={tdt('nextPage')}
          />
        ) : null}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
