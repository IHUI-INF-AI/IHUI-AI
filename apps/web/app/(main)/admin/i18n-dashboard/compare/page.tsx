// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { selectClassNarrow } from '@/lib/form-styles'

import * as React from 'react'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { GitCompare } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, NativeSelect } from '@ihui/ui-react'
import { AdminPageContainer } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'

type TFn = (key: string, values?: Record<string, string | number>) => string
interface CompareEntry {
  key: string
  namespace: string
  left?: string
  right?: string
}

interface CompareData {
  entries: CompareEntry[]
  leftLocale: string
  rightLocale: string
}

const LOCALES: Array<{ value: string; labelKey: string }> = [
  { value: 'zh-CN', labelKey: 'langZhCN' },
  { value: 'en', labelKey: 'langEn' },
  { value: 'ja', labelKey: 'langJa' },
  { value: 'ko', labelKey: 'langKo' },
  { value: 'zh-TW', labelKey: 'langZhTW' },
]

export default function I18nComparePage() {
  const tc = useTranslations('common')
  const t = useTranslations('admin.i18nDashboard') as unknown as TFn
  const [left, setLeft] = React.useState('zh-CN')
  const [right, setRight] = React.useState('en')

  const { data, isLoading, error, refetch } = useQuery<CompareData>({
    queryKey: ['i18n', 'compare', left, right],
    queryFn: async () => {
      const qs = new URLSearchParams({ left, right })
      return apiOrThrow<CompareData>(`/api/admin/i18n-dashboard/compare?${qs.toString()}`)
    },
    staleTime: 60_000,
  })

  const entries = data?.entries ?? []

  const leftLocale = LOCALES.find((l) => l.value === left)
  const rightLocale = LOCALES.find((l) => l.value === right)
  const leftLabel = leftLocale ? t(leftLocale.labelKey) : left
  const rightLabel = rightLocale ? t(rightLocale.labelKey) : right

  const columns: Column<CompareEntry>[] = [
    {
      key: 'key',
      title: 'Key',
      render: (e) => (
        <div>
          <div className="font-mono text-label text-muted-foreground">{e.namespace}</div>
          <div className="font-mono text-body">{e.key}</div>
        </div>
      ),
    },
    {
      key: 'left',
      title: leftLabel,
      render: (e) =>
        e.left ? <span>{e.left}</span> : <span className="text-label text-amber-600">{t('missingShort')}</span>,
    },
    {
      key: 'right',
      title: rightLabel,
      render: (e) =>
        e.right ? <span>{e.right}</span> : <span className="text-label text-amber-600">{t('missingShort')}</span>,
    },
  ]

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
            <GitCompare className="h-6 w-6 text-primary" />
            <AdminPageTitle>{t('compareTitle')}</AdminPageTitle>
          </div>
          <p className="text-label text-muted-foreground">{t('compareSubtitle')}</p>
        </header>

        <Card>
          <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
            <div className="flex items-center gap-2">
              <span className="text-body text-muted-foreground">{t('langA')}</span>
              <NativeSelect
                value={left}
                onChange={(e) => setLeft(e.target.value)}
                className={selectClassNarrow}
              >
                {LOCALES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {t(l.labelKey)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <GitCompare className="h-4 w-4 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <span className="text-body text-muted-foreground">{t('langB')}</span>
              <NativeSelect
                value={right}
                onChange={(e) => setRight(e.target.value)}
                className={selectClassNarrow}
              >
                {LOCALES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {t(l.labelKey)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {tc('loading')}
          </div>
        ) : error ? (
          <ErrorState
            message={tc('loadFailed')}
            hint={toFriendlyOr(error, '')}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('resultTitle', { count: entries.length })}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={columns}
                data={entries}
                rowKey={(e) => `${e.namespace}-${e.key}`}
                rowClassName={(e) => (!e.left || !e.right ? 'bg-warning-tint' : undefined)}
                emptyState={<span className="text-muted-foreground">{t('compareNoData')}</span>}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠