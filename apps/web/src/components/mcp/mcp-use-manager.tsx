// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Activity, CheckCircle2, Clock, Loader2 } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { fetchApi } from '@/lib/api'

interface ToolUsage {
  server: string
  tool: string
  calls: number
  successCount: number
  avgDuration: number
}

interface UsageStats {
  totalCalls: number
  successRate: number
  avgDuration: number
  byServer: ToolUsage[]
}

type Range = 'today' | '7d' | '30d'

interface StatCardProps {
  title: string
  value: string
  icon: React.ComponentType<{ className?: string }>
}

function StatCard({ title, value, icon: Icon }: StatCardProps) {
  return (
    <Card className="transition-colors hover:bg-accent">
      <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="page-title">{value}</div>
          <div className="break-words text-label text-muted-foreground">{title}</div>
        </div>
      </CardContent>
    </Card>
  )
}

export function McpUseManager() {
  const t = useTranslations('mcp')
  const [range, setRange] = React.useState<Range>('7d')

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['mcp', 'usage', range],
    queryFn: async () => {
      const res = await fetchApi<UsageStats>(`/api/ai/mcp/usage?range=${range}`)
      if (res.success && res.data) return res.data
      throw new Error(res.error || t('loadFailed'))
    },
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">{t('useTitle')}</h2>
        <Select value={range} onValueChange={(v) => setRange(v as Range)}>
          <SelectTrigger className="w-[140px]" aria-label={t('useTitle')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">{t('today')}</SelectItem>
            <SelectItem value="7d">{t('days7')}</SelectItem>
            <SelectItem value="30d">{t('days30')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-stroke-default bg-card p-6 text-center">
          <p className="text-body text-destructive">
            {error instanceof Error && error.message ? error.message : t('loadFailed')}
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : !data || data.byServer.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stroke-default p-12 text-center text-body text-muted-foreground">
          {t('noUsage')}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
            <StatCard title={t('totalCalls')} value={String(data.totalCalls)} icon={Activity} />
            <StatCard
              title={t('overallSuccessRate')}
              value={`${data.successRate.toFixed(1)}%`}
              icon={CheckCircle2}
            />
            <StatCard
              title={t('overallAvgDuration')}
              value={`${data.avgDuration.toFixed(0)}ms`}
              icon={Clock}
            />
          </div>

          <div className="overflow-auto rounded-lg border border-stroke-default">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('server')}</TableHead>
                  <TableHead>{t('tool')}</TableHead>
                  <TableHead className="text-right">{t('calls')}</TableHead>
                  <TableHead className="text-right">{t('successRate')}</TableHead>
                  <TableHead className="text-right">{t('avgDuration')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.byServer.map((u) => {
                  const rate = u.calls > 0 ? (u.successCount / u.calls) * 100 : 0
                  return (
                    <TableRow key={`${u.server}-${u.tool}`}>
                      <TableCell className="font-medium">{u.server}</TableCell>
                      <TableCell className="font-mono text-label">{u.tool}</TableCell>
                      <TableCell className="text-right">{u.calls}</TableCell>
                      <TableCell className="text-right">
                        <span
                          className={cn(
                            'font-medium',
                            rate >= 95
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : rate >= 80
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-destructive',
                          )}
                        >
                          {rate.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {u.avgDuration}ms
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
