// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { ShieldAlert, Search, ChevronDown, ChevronUp } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent, Button, Input, Badge, cn } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import {
  fetchAnomalies,
  formatTime,
  scoreClass,
  recommendationClass,
  recommendationLabel,
  PAGE_SIZE,
} from './helpers'
import type { AnomalyEvent } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'

export default function AnomaliesPage() {
  const t = useTranslations('admin.anomalies')
  const [page, setPage] = React.useState(1)
  const [ipInput, setIpInput] = React.useState('')
  const [ip, setIp] = React.useState('')
  const [minScoreInput, setMinScoreInput] = React.useState('')
  const [minScore, setMinScore] = React.useState<number | undefined>(undefined)
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())

  const offset = (page - 1) * PAGE_SIZE
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'anomalies', ip, minScore, page],
    queryFn: () => fetchAnomalies({ limit: PAGE_SIZE, offset, ip: ip || undefined, minScore }),
  })

  React.useEffect(() => {
    if (error) toast.error((error as Error).message)
  }, [error])

  const list = data?.list ?? []
  const total = data?.total ?? 0
  /** 行标识：时间戳 + IP；同时用作展开态键，翻页/刷新后仍能对上同一事件 */
  const anomalyKey = (ev: AnomalyEvent) => `${ev.timestamp}-${ev.ip}`

  const columns: Column<AnomalyEvent>[] = [
    {
      key: 'time',
      title: t('colTime'),
      render: (ev) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {formatTime(ev.timestamp)}
        </span>
      ),
    },
    {
      key: 'ip',
      title: t('colIp'),
      render: (ev) => <span className="font-mono text-label">{ev.ip}</span>,
    },
    {
      key: 'user',
      title: t('colUser'),
      render: (ev) => <span className="text-label">{ev.userId ? ev.userId.slice(0, 8) : '-'}</span>,
    },
    {
      key: 'url',
      title: t('colUrl'),
      render: (ev) => (
        <span className="text-label text-muted-foreground">
          <Tooltip content={ev.url}>
            <span className="block truncate">
              {ev.url.length > 50 ? ev.url.slice(0, 50) + '…' : ev.url}
            </span>
          </Tooltip>
        </span>
      ),
    },
    {
      key: 'score',
      title: t('colScore'),
      align: 'right',
      render: (ev) => (
        <span className={cn('font-semibold tabular-nums', scoreClass(ev.score))}>{ev.score}</span>
      ),
    },
    {
      key: 'recommendation',
      title: t('colRecommendation'),
      render: (ev) => (
        <Badge className={recommendationClass(ev.recommendation)}>
          {recommendationLabel(ev.recommendation)}
        </Badge>
      ),
    },
    {
      key: 'detail',
      title: t('colDetail'),
      render: (ev) => {
        const key = anomalyKey(ev)
        const isOpen = expanded.has(key)
        return (
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => toggleRow(key)}
            aria-label={isOpen ? t('collapse') : t('expand')}
          >
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        )
      },
    },
  ]

  function applyFilters() {
    setPage(1)
    setIp(ipInput.trim())
    const n = minScoreInput === '' ? undefined : Number(minScoreInput)
    setMinScore(n !== undefined && !Number.isNaN(n) ? n : undefined)
  }
  function resetFilters() {
    setPage(1)
    setIpInput('')
    setMinScoreInput('')
    setIp('')
    setMinScore(undefined)
  }
  function toggleRow(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle>{t('title')}</AdminPageTitle>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('filters')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              applyFilters()
            }}
          >
            <Input
              className="max-w-[200px]"
              placeholder={t('ipPlaceholder')}
              value={ipInput}
              onChange={(e) => setIpInput(e.target.value)}
            />
            <Input
              type="number"
              min={0}
              max={100}
              className="max-w-[180px]"
              placeholder={t('minScorePlaceholder')}
              value={minScoreInput}
              onChange={(e) => setMinScoreInput(e.target.value)}
            />
            <Button type="submit" size="sm">
              <Search className="h-4 w-4" />
              {t('search')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
              {t('reset')}
            </Button>
          </form>

          <DataTable
            columns={columns}
            data={list}
            rowKey={anomalyKey}
            loading={isLoading}
            errorState={
              error ? (
                <ErrorState
                  dense
                  message="异常事件加载失败"
                  hint={(error as Error).message}
                  onRetry={() => void refetch()}
                />
              ) : undefined
            }
            emptyState={
              <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
                <ShieldAlert className="empty-state-icon" />
                {t('empty')}
              </span>
            }
            expandedKeys={expanded}
            renderExpanded={(ev) =>
              ev.dimensions.length === 0 ? (
                <span className="text-label text-muted-foreground">{t('noDimensions')}</span>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {ev.dimensions.map((d) => (
                    <span
                      key={d.name}
                      className="rounded-md border border-stroke-default bg-background px-2 py-1 text-label"
                    >
                      <span className="text-muted-foreground">{d.name}</span>
                      <span className="ml-2 font-semibold tabular-nums">{d.score}</span>
                      <span className="ml-1 text-muted-foreground">w{d.weight}</span>
                    </span>
                  ))}
                </div>
              )
            }
            pagination={{ page, pageSize: PAGE_SIZE, total }}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
