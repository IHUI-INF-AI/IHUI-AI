// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { ChevronLeft, ChevronRight, Clock, Coins, Eye, FileText } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { Skeleton } from '@/components/ui/skeleton'
import { BackButton } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { LogDetailDialog } from './LogDetailDialog'

const PAGE_SIZE = 20
const selectClass =
  'h-8 rounded-md border border-input bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

interface LogRow {
  /** llm_call_logs.id 是 uuid 主键(旧标注 number 是笔误:详情面要拿它拼 URL) */
  id: string
  userId: string
  model: string
  promptTokens: number
  completionTokens: number
  totalTokens: number
  latencyMs: number
  status: 'success' | 'error'
  errorMessage: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  username: string | null
  email: string | null
}
interface ListData {
  list: LogRow[]
  total: number
  page: number
  pageSize: number
}
interface StatsRow {
  groupKey: string
  callCount: number
  totalTokens: number
  promptTokens: number
  completionTokens: number
  successCount: number
  errorCount: number
  avgLatencyMs: number
  totalCostCents: number
}
interface StatsData {
  groupBy: 'model' | 'day' | 'user'
  rows: StatsRow[]
}

export default function AdminRelayLogsPage() {
  const locale = useLocale()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [model, setModel] = React.useState('')
  const [status, setStatus] = React.useState<'all' | 'success' | 'error'>('all')
  const [startDate, setStartDate] = React.useState('')
  const [endDate, setEndDate] = React.useState('')
  const [groupBy, setGroupBy] = React.useState<'model' | 'day' | 'user'>('model')
  /** 打开详情抽屉的行 id(null = 关闭) */
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (search) p.set('search', search)
    if (model) p.set('model', model)
    if (status !== 'all') p.set('status', status)
    if (startDate) p.set('startDate', startDate)
    if (endDate) p.set('endDate', endDate)
    return p.toString()
  }, [page, search, model, status, startDate, endDate])

  const statsQs = React.useMemo(() => {
    const p = new URLSearchParams({ groupBy })
    if (startDate) p.set('startDate', startDate)
    if (endDate) p.set('endDate', endDate)
    return p.toString()
  }, [groupBy, startDate, endDate])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'logs', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/logs?${qs}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['admin', 'relay', 'logs', 'stats', statsQs],
    queryFn: async () => {
      const r = await fetchApi<StatsData>(`/api/admin/relay/logs/stats?${statsQs}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const numFmt = new Intl.NumberFormat(locale)
  const statsRows = statsData?.rows ?? []
  const totalCalls = statsRows.reduce((s, r) => s + r.callCount, 0)
  const totalTokens = statsRows.reduce((s, r) => s + r.totalTokens, 0)
  const totalCostCents = statsRows.reduce((s, r) => s + r.totalCostCents, 0)

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <FileText className="h-6 w-6 text-primary" />
          调用日志
        </h1>
        <p className="mt-1 text-body text-muted-foreground">中转站请求日志与按维度聚合统计</p>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
              <span className="min-w-0 truncate">区间调用次数</span>
              <Clock className="h-4 w-4 shrink-0 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : (
              <div className="text-display font-bold tabular-nums">{numFmt.format(totalCalls)}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
              <span className="min-w-0 truncate">区间 Token 总量</span>
              <Coins className="h-4 w-4 shrink-0 text-amber-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="text-display font-bold tabular-nums">
                {numFmt.format(totalTokens)}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
              <span className="min-w-0 truncate">区间成本(¥)</span>
              <Coins className="h-4 w-4 shrink-0 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="text-display font-bold tabular-nums">
                {(totalCostCents / 100).toFixed(2)}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }}
          placeholder="搜索 model / errorMessage"
          wrapperClassName="max-w-xs flex-1"
        />
        <Input
          value={model}
          onChange={(e) => {
            setPage(1)
            setModel(e.target.value)
          }}
          placeholder="model 精确匹配"
          className="h-8 w-40 text-label"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | 'success' | 'error')
          }}
        >
          <SelectTrigger className={selectClass} aria-label="状态">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="success">成功</SelectItem>
            <SelectItem value="error">错误</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-8 w-36 text-label"
          aria-label="开始日期"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-8 w-36 text-label"
          aria-label="结束日期"
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between bg-muted/50 px-3 py-2">
          <span className="text-label font-medium uppercase text-muted-foreground">聚合统计</span>
          <Select value={groupBy} onValueChange={(v) => setGroupBy(v as 'model' | 'day' | 'user')}>
            <SelectTrigger className={selectClass} aria-label="分组">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="model">按模型</SelectItem>
              <SelectItem value="day">按日期</SelectItem>
              <SelectItem value="user">按用户</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="text-label uppercase text-muted-foreground [&>tr>th]:whitespace-nowrap">
              <tr>
                <th className="px-3 py-2 text-left">分组</th>
                <th className="px-3 py-2 text-right">调用</th>
                <th className="px-3 py-2 text-right">Tokens</th>
                <th className="px-3 py-2 text-right">成功</th>
                <th className="px-3 py-2 text-right">失败</th>
                <th className="px-3 py-2 text-right">均延迟(ms)</th>
                <th className="px-3 py-2 text-right">成本(¥)</th>
              </tr>
            </thead>
            <tbody>
              {statsLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={`ss-${i}`}>
                    <td colSpan={7} className="px-3 py-2">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : statsRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    暂无数据
                  </td>
                </tr>
              ) : (
                statsRows.map((r) => (
                  <tr key={r.groupKey}>
                    <td className="px-3 py-2 font-medium">{r.groupKey}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {numFmt.format(r.callCount)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {numFmt.format(r.totalTokens)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {numFmt.format(r.successCount)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-red-600 dark:text-red-400">
                      {numFmt.format(r.errorCount)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {numFmt.format(r.avgLatencyMs)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {(r.totalCostCents / 100).toFixed(4)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="bg-muted/50 px-3 py-2 text-label font-medium uppercase text-muted-foreground">
          调用明细
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead className="text-label uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">时间</th>
                <th className="px-3 py-2 text-left">用户</th>
                <th className="px-3 py-2 text-left">模型</th>
                <th className="px-3 py-2 text-right">Tokens</th>
                <th className="px-3 py-2 text-right">延迟(ms)</th>
                <th className="px-3 py-2 text-left">状态</th>
                <th className="px-3 py-2 text-left">错误</th>
                <th className="px-3 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    <td colSpan={8} className="px-3 py-2">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">
                    暂无数据
                  </td>
                </tr>
              ) : (
                list.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2 text-label text-muted-foreground">
                      {fmt.format(new Date(l.createdAt))}
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-label">{l.username ?? l.userId.slice(0, 8)}</div>
                      {l.email && (
                        <div className="text-size-badge text-muted-foreground">{l.email}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-label">{l.model}</td>
                    <td className="px-3 py-2 text-right text-label tabular-nums">
                      {numFmt.format(l.totalTokens)}
                      <div className="text-size-badge text-muted-foreground">
                        {l.promptTokens}/{l.completionTokens}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right text-label tabular-nums">{l.latencyMs}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-label ${
                          l.status === 'success'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-red-500/10 text-red-600 dark:text-red-400'
                        }`}
                      >
                        {l.status === 'success' ? '成功' : '错误'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-label text-red-600 dark:text-red-400">
                      {l.errorMessage ?? '-'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end">
                        <Tooltip content="查看单条详情">
                          <span className="inline-flex">
                            <Button
                              size="icon-2xs"
                              variant="ghost"
                              onClick={() => setDetailId(l.id)}
                            >
                              <Eye className="h-4 w-4" />
                              <span className="sr-only">查看该条请求详情</span>
                            </Button>
                          </span>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-body text-muted-foreground">共 {total} 条</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            上一页
          </Button>
          <span className="text-body text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            下一页
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <LogDetailDialog logId={detailId} onOpenChange={(open) => !open && setDetailId(null)} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
