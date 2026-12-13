// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 表结构巡检页（第三十三轮）。
 *
 * 只读展示 API 进程内巡检的最近结果：已发布 spec 是否仍与来源表结构匹配。
 * 不提供“自动修复/自动下线/改表结构”的按钮；阻断项需要回到生成式 UI 管理台重新导入/发布。
 */
'use client'

import { useMemo, useState } from 'react'
import { Button } from '@ihui/ui-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Database,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  Table2,
} from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageShell, AdminTable } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

type DriftStatus = 'ok' | 'warning' | 'error' | 'unavailable'

interface DriftPatrolItem {
  specId: string
  table: string | null
  status: DriftStatus
  blocking: boolean
  issueCount: number
  errors: string[]
  warnings: string[]
  specColumns: number
  tableColumns: number
  message: string
}

interface DriftPatrolState {
  version: 1
  checkedAt: string
  durationMs: number
  trigger: 'scheduler' | 'manual'
  databasePages: number
  applicable: number
  okCount: number
  warningCount: number
  errorCount: number
  unavailableCount: number
  blockingCount: number
  issueCount: number
  items: DriftPatrolItem[]
  error: string | null
}

interface DriftPatrolStatus {
  enabled: boolean
  intervalMs: number
  last: DriftPatrolState | null
}

const STATUS_META: Record<DriftStatus, { label: string; className: string; dotClassName: string }> =
  {
    ok: {
      label: '一致',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      dotClassName: 'bg-emerald-500',
    },
    warning: {
      label: '有警告',
      className: 'border-amber-200 bg-amber-50 text-amber-700',
      dotClassName: 'bg-amber-500',
    },
    error: {
      label: '阻断',
      className: 'border-red-200 bg-red-50 text-red-700',
      dotClassName: 'bg-red-500',
    },
    unavailable: {
      label: '读取失败',
      className: 'border-orange-200 bg-orange-50 text-orange-700',
      dotClassName: 'bg-orange-500',
    },
  }

function formatTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

function intervalLabel(ms: number): string {
  if (ms <= 0) return '未启用'
  if (ms % 60_000 === 0) return `${ms / 60_000} 分钟`
  if (ms % 1_000 === 0) return `${ms / 1_000} 秒`
  return `${ms} 毫秒`
}

function durationLabel(ms: number): string {
  if (ms < 1_000) return `${Math.max(1, Math.round(ms))}ms`
  return `${(ms / 1_000).toFixed(1)}s`
}

export default function GenUiDriftPage() {
  const [issuesOnly, setIssuesOnly] = useState(false)
  const patrolQuery = useQuery({
    queryKey: ['gen-ui-drift-patrol'],
    queryFn: () =>
      apiOrThrow<DriftPatrolStatus>('/api/gen-ui/drift/patrol', {
        fallbackError: '读取表结构巡检状态失败',
      }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })
  const runPatrol = useMutation({
    mutationFn: () =>
      apiOrThrow<DriftPatrolState>('/api/gen-ui/drift/patrol/run', {
        method: 'POST',
        fallbackError: '手动巡检失败',
      }),
    onSuccess: () => {
      void patrolQuery.refetch()
    },
  })

  const patrol = patrolQuery.data
  const last = patrol?.last
  const items = useMemo(() => {
    const list = last?.items ?? []
    return issuesOnly ? list.filter((item) => item.status !== 'ok') : list
  }, [issuesOnly, last?.items])
  const firstBlocking = last?.items.find((item) => item.blocking)
  const firstUnavailable = last?.items.find((item) => item.status === 'unavailable')

  return (
    <PageShell
      adminSurface
      padded={false}
      back={false}
      className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <a
            href="/admin/gen-ui"
            className="font-[weight:inherit] mb-2 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回生成式 UI 管理台
          </a>
          <AdminPageTitle>表结构巡检</AdminPageTitle>
          <p className="text-body text-muted-foreground">
            跨页面检查已发布 spec 与来源表的列/主键/只读/类型/默认值/字典是否仍然匹配；只读，不会改
            spec 或表结构。
          </p>
        </div>
        <Button
          variant="outline"
          type="button"
          onClick={() => void patrolQuery.refetch()}
          disabled={patrolQuery.isFetching}
          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-stroke-field px-3 py-1.5 text-body text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          {patrolQuery.isFetching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          刷新
        </Button>
      </div>

      <section
        data-testid="gen-ui-drift-patrol"
        className={cn(
          'rounded-lg border bg-shell-panel p-4',
          last?.blockingCount || last?.unavailableCount || last?.error
            ? 'border-red-200'
            : last?.warningCount
              ? 'border-amber-200'
              : 'border-stroke-field',
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 section-title-sm">
                <Clock className="h-4 w-4 text-muted-foreground" />
                自动巡检
              </h2>
              <span className="inline-flex rounded-full border border-stroke-field bg-muted px-2 py-0.5 text-caption text-muted-foreground">
                {patrolQuery.isLoading
                  ? '读取中'
                  : patrol?.enabled
                    ? `每 ${intervalLabel(patrol.intervalMs)}`
                    : '未启用'}
              </span>
            </div>
            <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
              服务端定时读取已发布 spec 与来源表真实结构，结果写入 configs；本页只读展示。
            </p>
          </div>
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-drift-patrol-run"
            onClick={() => runPatrol.mutate()}
            disabled={runPatrol.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-stroke-field px-3 py-1.5 text-body text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            {runPatrol.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {runPatrol.isPending ? '巡检中…' : '立即巡检'}
          </Button>
        </div>

        {last ? (
          <div
            data-testid="gen-ui-drift-patrol-last"
            className="font-[weight:inherit] mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-label text-muted-foreground"
          >
            <span>上次巡检 {formatTime(last.checkedAt)}</span>
            <span>{last.trigger === 'manual' ? '手动' : '定时'}触发</span>
            <span>用时 {durationLabel(last.durationMs)}</span>
            <span className="text-foreground">
              已发布 {last.databasePages} / 适用 {last.applicable} / 通过 {last.okCount} / 阻断{' '}
              {last.blockingCount} / 警告 {last.warningCount} / 读取失败 {last.unavailableCount}
            </span>
          </div>
        ) : (
          <p className="font-[weight:inherit] mt-3 pt-3 text-label text-muted-foreground">
            还没有巡检记录。可以点「立即巡检」先跑一次；未启用自动巡检不影响手动检查。
          </p>
        )}

        {last?.error && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-label text-red-700">
            巡检执行失败：{last.error}
          </p>
        )}

        {last && !last.error && last.blockingCount > 0 && (
          <div
            data-testid="gen-ui-drift-patrol-alert"
            className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-label text-red-700"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">发现 {last.blockingCount} 个阻断项，页面可能已经不可用</p>
              {firstBlocking && (
                <p className="mt-0.5 leading-5">
                  {firstBlocking.specId} · {firstBlocking.table ?? '来源表缺失'}：
                  {firstBlocking.message}
                </p>
              )}
            </div>
          </div>
        )}

        {last && !last.error && last.blockingCount === 0 && last.unavailableCount > 0 && (
          <div
            data-testid="gen-ui-drift-patrol-alert"
            className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-label text-orange-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">有 {last.unavailableCount} 个页面读取不到来源表结构</p>
              {firstUnavailable && (
                <p className="mt-0.5 leading-5">
                  {firstUnavailable.specId} · {firstUnavailable.message}
                </p>
              )}
            </div>
          </div>
        )}

        {last &&
          !last.error &&
          last.blockingCount === 0 &&
          last.unavailableCount === 0 &&
          last.warningCount > 0 && (
            <div
              data-testid="gen-ui-drift-patrol-warning"
              className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-label text-amber-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                发现 {last.warningCount}{' '}
                个页面有非阻断警告（新增列、类型族、默认值/字典候选等），不影响当前发布，但建议同步。
              </p>
            </div>
          )}

        {runPatrol.isError && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-label text-red-700">
            手动巡检失败：{runPatrol.error instanceof Error ? runPatrol.error.message : '未知错误'}
          </p>
        )}
      </section>

      {patrolQuery.isError && (
        <div className="font-[weight:inherit] rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-body text-red-700">
          读取失败：{patrolQuery.error instanceof Error ? patrolQuery.error.message : '未知错误'}
        </div>
      )}

      {last?.items.length ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-stroke-field bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Database className="h-3.5 w-3.5" />
                已发布页面
              </div>
              <p className="mt-2 text-display font-semibold">{last.databasePages}</p>
            </div>
            <div className="rounded-lg border border-stroke-field bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Table2 className="h-3.5 w-3.5" />
                适用页面
              </div>
              <p className="mt-2 text-display font-semibold">{last.applicable}</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                通过
              </div>
              <p className="mt-2 text-display font-semibold text-emerald-700">{last.okCount}</p>
            </div>
            <div
              className={cn(
                'rounded-lg border p-4',
                last.blockingCount || last.unavailableCount
                  ? 'border-red-200 bg-red-50'
                  : last.warningCount
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-stroke-field bg-shell-panel',
              )}
            >
              <div
                className={cn(
                  'font-[weight:inherit] flex items-center gap-2 text-label',
                  last.blockingCount || last.unavailableCount
                    ? 'text-red-700'
                    : last.warningCount
                      ? 'text-amber-700'
                      : 'text-muted-foreground',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                需关注
              </div>
              <p
                className={cn(
                  'mt-2 text-display font-semibold',
                  last.blockingCount || last.unavailableCount
                    ? 'text-red-700'
                    : last.warningCount
                      ? 'text-amber-700'
                      : 'text-foreground',
                )}
              >
                {last.issueCount}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-stroke-field bg-shell-panel">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <h2 className="section-title-sm">页面明细</h2>
                <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground">
                  生成于 {formatTime(last.checkedAt)} · 共 {last.items.length} 个适用页面
                </p>
              </div>
              <label className="font-[weight:inherit] inline-flex items-center gap-2 text-label text-muted-foreground">
                <input
                  type="checkbox"
                  checked={issuesOnly}
                  onChange={(event) => setIssuesOnly(event.target.checked)}
                  className="h-3.5 w-3.5"
                />
                只看问题
              </label>
            </div>
            <div className="overflow-x-auto">
              <AdminTable className="font-[weight:inherit] w-full min-w-[860px] text-left text-body">
                <thead className="font-[weight:inherit] bg-muted/40 text-label text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">specId</th>
                    <th className="px-4 py-2 font-medium">来源表</th>
                    <th className="px-4 py-2 font-medium">状态</th>
                    <th className="px-4 py-2 font-medium">阻断</th>
                    <th className="px-4 py-2 font-medium">问题数</th>
                    <th className="px-4 py-2 font-medium">说明</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const meta = STATUS_META[item.status]
                    return (
                      <tr
                        key={item.specId}
                        data-testid="gen-ui-drift-patrol-row"
                        className="even:bg-muted/30"
                      >
                        <td className="font-[weight:inherit] max-w-[220px] break-all px-4 py-2.5 font-mono text-label">
                          {item.specId}
                        </td>
                        <td className="font-[weight:inherit] px-4 py-2.5 text-label text-muted-foreground">
                          {item.table ?? '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            data-testid="gen-ui-drift-patrol-status"
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-caption',
                              meta.className,
                            )}
                          >
                            <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotClassName)} />
                            {meta.label}
                          </span>
                        </td>
                        <td className="font-[weight:inherit] px-4 py-2.5 text-label">
                          {item.blocking ? (
                            <span className="font-medium text-red-700">阻断</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="font-[weight:inherit] px-4 py-2.5 text-label text-muted-foreground">
                          {item.issueCount}
                        </td>
                        <td className="font-[weight:inherit] max-w-[420px] px-4 py-2.5 text-label leading-5 text-muted-foreground">
                          {item.message}
                          {item.issueCount > 1 && (
                            <span className="ml-1 text-muted-foreground/80">
                              （另 {item.issueCount - 1} 条）
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </AdminTable>
            </div>
            {items.length === 0 && (
              <p className="font-[weight:inherit] px-4 py-8 text-center text-body text-muted-foreground">
                没有符合筛选条件的页面。
              </p>
            )}
          </section>
        </>
      ) : (
        !patrolQuery.isLoading &&
        !patrolQuery.isError && (
          <div className="font-[weight:inherit] rounded-lg border border-stroke-field bg-shell-panel px-4 py-8 text-body text-muted-foreground">
            还没有可展示的巡检结果。已发布页面里没有{' '}
            <code className="font-mono">gen.&lt;table&gt;.list</code> 形态的 spec，或尚未运行巡检。
          </div>
        )
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
