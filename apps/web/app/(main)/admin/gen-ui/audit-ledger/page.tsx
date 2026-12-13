// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo, useState } from 'react'
import { Button } from '@ihui/ui-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Clock,
  Database,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageShell, AdminTable } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

type LedgerStatus = 'ok' | 'missing' | 'corrupt' | 'ahead' | 'behind' | 'mismatch'

interface LedgerOverviewItem {
  specId: string | null
  eventCount: number
  ledgerEntries: number
  latestEventVersion: number | null
  latestLedgerVersion: number | null
  latestLedgerAt: string | null
  status: LedgerStatus
  message: string
  corruptFile: boolean
}

interface LedgerOverview {
  generatedAt: string
  ledgerFiles: number
  databasePages: number
  total: number
  okCount: number
  issueCount: number
  items: LedgerOverviewItem[]
}

interface PatrolIssue {
  specId: string | null
  status: LedgerStatus
  message: string
}

interface PatrolState {
  version: 1
  checkedAt: string
  durationMs: number
  trigger: 'scheduler' | 'manual'
  databasePages: number
  ledgerFiles: number
  total: number
  okCount: number
  issueCount: number
  issues: PatrolIssue[]
  error: string | null
}

interface PatrolStatus {
  enabled: boolean
  intervalMs: number
  last: PatrolState | null
}

const STATUS_META: Record<LedgerStatus, { label: string; className: string }> = {
  ok: { label: '一致', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  missing: { label: '缺账本', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  corrupt: { label: '账本损坏', className: 'border-red-200 bg-red-50 text-red-700' },
  ahead: { label: '账本领先', className: 'border-orange-200 bg-orange-50 text-orange-700' },
  behind: { label: '账本落后', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  mismatch: { label: '内容不一致', className: 'border-red-200 bg-red-50 text-red-700' },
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

export default function GenUiAuditLedgerPage() {
  const [issuesOnly, setIssuesOnly] = useState(false)
  const query = useQuery({
    queryKey: ['gen-ui-ledger-overview'],
    queryFn: () =>
      apiOrThrow<LedgerOverview>('/api/gen-ui/spec-events/ledger/overview', {
        fallbackError: '读取账本总览失败',
      }),
    refetchOnWindowFocus: true,
  })
  const patrolQuery = useQuery({
    queryKey: ['gen-ui-ledger-patrol'],
    queryFn: () =>
      apiOrThrow<PatrolStatus>('/api/gen-ui/spec-events/ledger/patrol', {
        fallbackError: '读取巡检状态失败',
      }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })
  const runPatrol = useMutation({
    mutationFn: () =>
      apiOrThrow<PatrolState>('/api/gen-ui/spec-events/ledger/patrol/run', {
        method: 'POST',
        fallbackError: '手动巡检失败',
      }),
    onSuccess: () => {
      void Promise.all([query.refetch(), patrolQuery.refetch()])
    },
  })

  const items = useMemo(() => {
    const list = query.data?.items ?? []
    return issuesOnly ? list.filter((item) => item.status !== 'ok') : list
  }, [issuesOnly, query.data?.items])

  const patrol = patrolQuery.data
  const lastPatrol = patrol?.last
  const firstIssue = lastPatrol?.issues[0]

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
          <AdminPageTitle>审计账本总览</AdminPageTitle>
          <p className="text-body text-muted-foreground">
            跨页面汇总数据库事件与 API 主机本地 JSONL 账本；只读，不会清账本或修改事件。
          </p>
        </div>
        <Button
          variant="outline"
          type="button"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-stroke-field px-3 py-1.5 text-body text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          {query.isFetching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          刷新
        </Button>
      </div>

      <section
        data-testid="gen-ui-ledger-patrol"
        className={cn(
          'rounded-lg border bg-shell-panel p-4',
          lastPatrol?.issueCount && !lastPatrol.error ? 'border-red-200' : 'border-stroke-field',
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
                    ? `每 ${intervalLabel(patrol?.intervalMs ?? 0)}`
                    : '未启用'}
              </span>
            </div>
            <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
              服务端定时重跑跨页账本校验，结果写入 configs；本页只读展示，不清理账本。
            </p>
          </div>
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-ledger-patrol-run"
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

        {lastPatrol ? (
          <div
            data-testid="gen-ui-ledger-patrol-last"
            className="font-[weight:inherit] mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-label text-muted-foreground"
          >
            <span>上次巡检 {formatTime(lastPatrol.checkedAt)}</span>
            <span>{lastPatrol.trigger === 'manual' ? '手动' : '定时'}触发</span>
            <span>用时 {durationLabel(lastPatrol.durationMs)}</span>
            <span className="text-foreground">
              数据库 {lastPatrol.databasePages} / 账本 {lastPatrol.ledgerFiles} / 一致{' '}
              {lastPatrol.okCount} / 异常 {lastPatrol.issueCount}
            </span>
          </div>
        ) : (
          <p className="font-[weight:inherit] mt-3 pt-3 text-label text-muted-foreground">
            还没有巡检记录。可以点「立即巡检」先跑一次；未启用自动巡检不影响手动检查。
          </p>
        )}

        {lastPatrol?.error && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-label text-red-700">
            巡检执行失败：{lastPatrol.error}
          </p>
        )}

        {lastPatrol && !lastPatrol.error && lastPatrol.issueCount > 0 && (
          <div
            data-testid="gen-ui-ledger-patrol-alert"
            className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-label text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">发现 {lastPatrol.issueCount} 条账本异常</p>
              {firstIssue && (
                <p className="mt-0.5 leading-5">
                  {firstIssue.specId ?? '(无法识别 specId)'} ·{' '}
                  {STATUS_META[firstIssue.status]?.label ?? firstIssue.status}：{firstIssue.message}
                  {lastPatrol.issueCount > lastPatrol.issues.length
                    ? `（仅展示前 ${lastPatrol.issues.length} 条）`
                    : ''}
                </p>
              )}
            </div>
          </div>
        )}

        {runPatrol.isError && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-label text-red-700">
            手动巡检失败：{runPatrol.error instanceof Error ? runPatrol.error.message : '未知错误'}
          </p>
        )}
      </section>

      {query.isLoading && (
        <div className="font-[weight:inherit] flex items-center gap-2 rounded-lg border border-stroke-field bg-shell-panel px-4 py-8 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          正在读取本地账本…
        </div>
      )}

      {query.isError && (
        <div className="font-[weight:inherit] rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-body text-red-700">
          读取失败：{query.error instanceof Error ? query.error.message : '未知错误'}
        </div>
      )}

      {query.data && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-stroke-field bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Database className="h-3.5 w-3.5" />
                数据库页面
              </div>
              <p className="mt-2 text-display font-semibold">{query.data.databasePages}</p>
            </div>
            <div className="rounded-lg border border-stroke-field bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" />
                账本文件
              </div>
              <p className="mt-2 text-display font-semibold">{query.data.ledgerFiles}</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                一致
              </div>
              <p className="mt-2 text-display font-semibold text-emerald-700">
                {query.data.okCount}
              </p>
            </div>
            <div
              className={cn(
                'rounded-lg border p-4',
                query.data.issueCount > 0
                  ? 'border-red-200 bg-red-50'
                  : 'border-stroke-field bg-shell-panel',
              )}
            >
              <div
                className={cn(
                  'font-[weight:inherit] flex items-center gap-2 text-label',
                  query.data.issueCount > 0 ? 'text-red-700' : 'text-muted-foreground',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                异常
              </div>
              <p
                className={cn(
                  'mt-2 text-display font-semibold',
                  query.data.issueCount > 0 ? 'text-red-700' : 'text-foreground',
                )}
              >
                {query.data.issueCount}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-stroke-field bg-shell-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <h2 className="section-title-sm">页面账本明细</h2>
                <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground">
                  生成于 {formatTime(query.data.generatedAt)} · 共 {query.data.total} 个页面
                </p>
              </div>
              <label className="font-[weight:inherit] inline-flex cursor-pointer items-center gap-2 text-label text-muted-foreground">
                <input
                  type="checkbox"
                  checked={issuesOnly}
                  onChange={(event) => setIssuesOnly(event.target.checked)}
                  className="h-3.5 w-3.5"
                />
                只看异常
              </label>
            </div>

            {items.length === 0 ? (
              <p className="font-[weight:inherit] px-4 py-10 text-center text-body text-muted-foreground">
                {query.data.total === 0 ? '还没有任何审计事件或账本文件。' : '没有异常账本。'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <AdminTable className="font-[weight:inherit] w-full min-w-[860px] text-left text-label">
                  <thead className="text-muted-foreground bg-muted/40">
                    <tr>
                      <th className="px-4 py-2 font-medium">specId</th>
                      <th className="px-3 py-2 font-medium">数据库事件</th>
                      <th className="px-3 py-2 font-medium">账本条数</th>
                      <th className="px-3 py-2 font-medium">最新账本版本</th>
                      <th className="px-3 py-2 font-medium">最新账本时间</th>
                      <th className="px-3 py-2 font-medium">状态</th>
                      <th className="px-4 py-2 font-medium">说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => {
                      const meta = STATUS_META[item.status] ?? STATUS_META.corrupt
                      return (
                        <tr
                          key={`${item.specId ?? 'unknown'}-${index}`}
                          className="even:bg-muted/30"
                          data-testid="gen-ui-ledger-overview-row"
                        >
                          <td className="px-4 py-3 font-mono text-caption">
                            {item.specId ?? '(无法识别 specId)'}
                          </td>
                          <td className="px-3 py-3 tabular-nums">{item.eventCount}</td>
                          <td className="px-3 py-3 tabular-nums">{item.ledgerEntries}</td>
                          <td className="px-3 py-3 tabular-nums">
                            {item.latestLedgerVersion ?? '—'}
                          </td>
                          <td className="px-3 py-3 text-caption text-muted-foreground">
                            {formatTime(item.latestLedgerAt)}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={cn(
                                'inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-caption',
                                meta.className,
                              )}
                              data-testid="gen-ui-ledger-overview-status"
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-caption leading-5 text-muted-foreground">
                            {item.message}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </AdminTable>
              </div>
            )}
          </section>

          <p className="text-caption leading-5 text-muted-foreground">
            本地账本与 PostgreSQL 不在同一存储；单独删除数据库事件会被标成「账本领先」。但能同时访问
            API 主机文件系统的人仍可把账本一起删除，这不是外部 WORM。
          </p>
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
