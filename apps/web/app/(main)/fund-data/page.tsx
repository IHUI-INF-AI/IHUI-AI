// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Calendar, DollarSign, Search, TrendingUp } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'

interface Fund {
  id: string
  code: string
  name: string
  type: string | null
  status: number
  createdAt: string
}

interface FundNetValue {
  id: string
  fundId: string
  date: string
  value: string | null
  createdAt: string
}

interface FundListData {
  list: Fund[]
  total: number
  page: number
  pageSize: number
}

interface HistoryData {
  list: FundNetValue[]
  total: number
  page: number
  pageSize: number
}

function formatValue(v: string | null): string {
  if (v === null) return '-'
  const n = Number(v)
  return Number.isFinite(n) ? n.toFixed(4) : v
}

export default function FundDataPage() {
  const t = useTranslations('fundData')
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [selectedCode, setSelectedCode] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error } = useQuery({
    queryKey: ['fund-data', debounced],
    queryFn: () => {
      const qs = new URLSearchParams({ page: '1', pageSize: '50' })
      if (debounced) qs.set('search', debounced)
      return apiOrThrow<FundListData>(`/api/fund?${qs.toString()}`)
    },
  })

  const historyQuery = useQuery({
    queryKey: ['fund-data', 'history', selectedCode],
    queryFn: () => {
      if (!selectedCode) throw new Error('missing code')
      return apiOrThrow<HistoryData>(
        `/api/fund/${encodeURIComponent(selectedCode)}/history?page=1&pageSize=100`,
      )
    },
    enabled: !!selectedCode,
  })

  const funds = data?.list ?? []
  const history = historyQuery.data?.list ?? []

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <TrendingUp className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Search className="h-4 w-4 text-primary" />
            {t('search')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search')}
            wrapperClassName="w-full max-w-xs"
          />

          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.fund-data.error' }}
              variant="danger"
              title={t('error')}
              description={toUserFriendlyMessage(error)}
            />
          ) : funds.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-10">
              <DollarSign className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('noFunds')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40 text-left text-label text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">{t('fundCode')}</th>
                    <th className="pb-2 pr-4 font-medium">{t('fundName')}</th>
                    <th className="pb-2 pr-4 font-medium">{t('fundType')}</th>
                    <th className="pb-2 pr-4 font-medium">{t('fundStatus')}</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody>
                  {funds.map((fund) => (
                    <tr key={fund.id}>
                      <td className="py-2.5 pr-4 font-mono text-label">{fund.code}</td>
                      <td className="py-2.5 pr-4">{fund.name}</td>
                      <td className="py-2.5 pr-4">
                        {fund.type && (
                          <StatusPill className="rounded-md bg-primary/10 px-2 py-0.5 text-label text-primary">
                            {fund.type}
                          </StatusPill>
                        )}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant="outline"
                          className={cn(
                            'h-auto border-transparent hover:bg-transparent',
                            cn(
                              'rounded-md px-2 py-0.5 text-label font-medium',
                              fund.status === 1
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : 'bg-muted text-muted-foreground',
                            ),
                          )}
                        >
                          {fund.status === 1 ? t('active') : t('inactive')}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedCode(fund.code)}
                        >
                          {t('viewDetail')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedCode} onOpenChange={(open) => !open && setSelectedCode(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8">
              <DollarSign className="h-4 w-4 text-primary" />
              {t('viewDetail')}
            </DialogTitle>
            <DialogDescription>{t('history')}</DialogDescription>
          </DialogHeader>

          {historyQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : historyQuery.isError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.fund-data.error' }}
              variant="danger"
              title={t('error')}
              description={toUserFriendlyMessage(historyQuery.error)}
            />
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8">
              <Calendar className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('noFunds')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40 text-left text-label text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">{t('date')}</th>
                    <th className="pb-2 text-right font-medium">{t('netValue')}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((nv) => (
                    <tr key={nv.id}>
                      <td className="py-2 pr-4 font-mono text-label">{nv.date}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatValue(nv.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
