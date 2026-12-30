// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { formatDate } from '@/lib/date-utils'
import { unwrapApiResult } from '@/lib/api-result'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loading, Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'
import { PageHeader } from '@/components/layout'
import { fetchApi } from '@/lib/api'
import { RefreshCw, Activity, AlertTriangle } from 'lucide-react'
import { AdminPageContainer } from '@/components/common'
import { AiFeedSourceIcon } from './source-icon'

/**
 * AI 资讯采集健康看板（管理端）。
 * 数据源: GET /api/ai-feed/stats（源状态 + 条目/快照数）。
 * 动作: 立即全量采集 POST /api/ai-feed/collect；源启用开关 PUT /api/ai-feed/sources/:id。
 */

interface AiFeedSource {
  id: string
  sourceCode: string
  sourceName: string
  icon: string | null
  color: string | null
  category: string | null
  enabled: boolean
  sourceType: string
  lastFetchStatus: string | null
  lastFetchAt: string | null
  lastFetchCount: number | null
  endpoint: string | null
  description: string | null
}

interface SourceStatsItem {
  source: AiFeedSource
  itemCount: number
  snapshotCount: number
}

function statusVariant(status: string | null): 'default' | 'destructive' | 'secondary' | 'outline' {
  if (status === 'success') return 'default'
  if (status === 'error') return 'destructive'
  return 'secondary'
}

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : formatDate(d)
}

export default function AiFeedHealthPage() {
  const t = useTranslations('admin.aiFeedHealthPage')
  const statusLabel = (st: string | null) =>
    st === 'success' ? t('statusSuccess') : st === 'error' ? t('statusError') : st === 'skipped' ? t('statusSkipped') : (st ?? t('statusNever'))
  const qc = useQueryClient()

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'ai-feed', 'stats'],
    queryFn: async () => {
      const res = await fetchApi<{ list: SourceStatsItem[] }>('/api/ai-feed/stats')
      if (!res.success) throw new Error(res.error)
      return res.data?.list ?? []
    },
    retry: false,
    refetchInterval: 60_000,
  })

  const collectMut = useMutation({
    mutationFn: async () => {
      const res = await fetchApi<{ totalItems: number; fetchedSources: number }>(
        '/api/ai-feed/collect',
        { method: 'POST' },
      )
      return unwrapApiResult(res)
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['admin', 'ai-feed', 'stats'] })
      toastSummary(t('collectDone', { items: d?.totalItems ?? 0, sources: d?.fetchedSources ?? 0 }))
    },
    onError: (e: Error) => toastSummary(t('collectFail', { message: toUserFriendlyMessage(e) })),
  })

  const toggleMut = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const res = await fetchApi(`/api/ai-feed/sources/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'ai-feed', 'stats'] }),
    onError: (e: Error) => toastSummary(t('toggleFail', { message: toUserFriendlyMessage(e) })),
  })

  const list = data ?? []
  // 只统计启用中源:已停用源保留着历史失败状态,不能算进"采集失败源"(否则 14 个停用旧源把汇总顶成 16)
  const errorCount = list.filter(
    (x) => x.source.enabled && x.source.lastFetchStatus === 'error',
  ).length
  const enabledCount = list.filter((x) => x.source.enabled).length
  const totalItems = list.reduce((a, x) => a + x.itemCount, 0)

  return (
    <AdminPageContainer>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? (
                <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
              ) : (
                <RefreshCw className="mr-1 h-4 w-4" />
              )}
              {t('refresh')}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => collectMut.mutate()}
              disabled={collectMut.isPending}
            >
              {collectMut.isPending ? (
                <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
              ) : (
                <Activity className="mr-1 h-4 w-4" />
              )}
              {t('collectAll')}
            </Button>
          </div>
        }
      />

      {isError && (
        <Card className="">
          <CardContent className="flex items-center gap-2 py-4 text-body text-destructive">
            <AlertTriangle className="h-4 w-4" /> {t('loadFail')}
          </CardContent>
        </Card>
      )}

      {/* 汇总卡片 */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryCard label={t('sourcesTotal')} value={list.length} />
        <SummaryCard label={t('enabledTotal')} value={enabledCount} />
        <SummaryCard label={t('errorTotal')} value={errorCount} danger={errorCount > 0} />
        <SummaryCard label={t('itemsTotal')} value={totalItems} />
      </div>

      {/* 源明细 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('sourcesDetail')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> {t('loading')}
            </div>
          ) : list.length === 0 ? (
            <div className="py-10 text-center text-body text-muted-foreground">{t('noSources')}</div>
          ) : (
            <div>
              {list.map(({ source: s, itemCount, snapshotCount }) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                  <AiFeedSourceIcon
                    sourceCode={s.sourceCode}
                    icon={s.icon}
                    name={s.sourceName}
                    color={s.color}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-body font-medium">{s.sourceName}</span>
                      <Badge variant="outline">{s.sourceCode}</Badge>
                      {/* 已停用源只显示"已停用":其历史失败/跳过状态不代表当前采集失灵 */}
                      {s.enabled ? (
                        <Badge variant={statusVariant(s.lastFetchStatus)}>
                          {statusLabel(s.lastFetchStatus)}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">{t('disabled')}</Badge>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-1 text-label text-muted-foreground">
                      {t('meta', {
                        category: s.category ?? t('uncategorized'),
                        type: s.sourceType,
                        time: fmtTime(s.lastFetchAt),
                        count: s.lastFetchCount ?? 0,
                        items: itemCount,
                        snapshots: snapshotCount,
                      })}
                      {s.description ? ` · ${s.description}` : ''}
                    </p>
                  </div>
                  <Button
                    variant={s.enabled ? 'outline' : 'default'}
                    size="sm"
                    disabled={toggleMut.isPending}
                    onClick={() => toggleMut.mutate({ id: s.id, enabled: !s.enabled })}
                  >
                    {s.enabled ? t('disable') : t('enable')}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminPageContainer>
  )
}

function SummaryCard({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <Card className={danger ? '' : undefined}>
      <CardContent className="py-3">
        <p className="text-label text-muted-foreground">{label}</p>
        <p className={`mt-1 text-display font-semibold ${danger ? 'text-destructive' : ''}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  )
}

function toastSummary(msg: string) {
  toast(msg)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠