// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 号池任务中心(2026-10-27 立,号池对齐缺口清单第 4 项,机主定案「观测面+手动触发」)。
 *
 * 数据源 GET /api/admin/relay/account-pool/tasks(四载体聚合:bullmq×4/guardian×2/
 * schtasks×1/apscheduler×1);不新造调度器、不落执行历史表(服务端 relay-task-center.ts
 * 边界定案)。每行:任务名/载体徽章/频率/上次执行(成败色)/下次执行/触发按钮;
 * 状态源读不到 ⇒ 黄条如实显示未判定原因(§0.3 不冒绿)。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Play, RefreshCw, TriangleAlert, Zap } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatZhDateTimeSecondsOrRaw as fmtTime } from '@/lib/format'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@ihui/ui-react'
import {
  WORKBUDDY_TASK_KINDS,
  fetchWorkbuddyAccounts,
  fetchWorkbuddyTasks,
  runWorkbuddyTask,
  type WorkbuddyTaskKind,
  type WorkbuddyTaskRunView,
} from '@/lib/relay-task-center'
import { PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'

interface RelayTask {
  id: string
  name: string
  carrier: 'bullmq' | 'guardian' | 'schtasks' | 'apscheduler'
  schedule: string
  cron?: string
  triggerable: boolean
  note?: string
  schedulable: boolean
  sourceOk: boolean
  nextRunAt: string | null
  /** tick 载体语义 = 心跳时刻;执行成败另走 lastRunOk 分栏(2026-11-01 心跳≠成功) */
  lastRunAt: string | null
  /** null = 未判定(器物没自述执行结果/状态源读不到);绿/红只在真有结论时出现 */
  lastRunOk: boolean | null
  lastRunDetail: string | null
  /** 心跳在位但超节律阈值:疑似停摆(仅 tick 载体且登记了节律才可能为 true) */
  lastRunStale: boolean
  indeterminateReason: string | null
  /** 判过且判成"门关":点名的闸门 env 键与出路(与"未判定"分栏,2026-10-31) */
  disabledReason: string | null
}

const CARRIER_LABEL_KEY: Record<RelayTask['carrier'], string> = {
  bullmq: 'BullMQ',
  guardian: 'pageCarrierGuardian',
  schtasks: 'pageCarrierSchtasks',
  apscheduler: 'ai-service',
}

export default function RelayTasksPage() {
  const tr = useTranslations('admin.relayTasks') as unknown as (key: string, values?: Record<string, string | number | null>) => string
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: ['relay-task-center'],
    queryFn: async () => {
      return apiOrThrow<{ tasks: RelayTask[] }>('/api/admin/relay/account-pool/tasks').then(
        (d) => d.tasks,
      )
    },
    refetchInterval: 60_000,
  })

  const runMut = useMutation({
    mutationFn: async (id: string) => {
      return apiOrThrow<{ id: string; detail: string }>(
        `/api/admin/relay/account-pool/tasks/${id}/run`,
        { method: 'POST' },
      )
    },
    onSuccess: (r) => toast.success(tr('pageTriggered', { detail: r.detail })),
    onError: (e: Error) => toast.error(tr('pageTriggerFailed', { message: toUserFriendlyMessage(e) })),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['relay-task-center'] }),
  })

  const tasks = query.data ?? []

  const columns: Column<RelayTask>[] = [
    {
      key: 'name',
      title: tr('pageColTask'),
      render: (t) => (
        <div>
          <div className="font-medium">{t.name}</div>
          {t.indeterminateReason && (
            <div className="mt-1 text-label text-amber-600">
              <TriangleAlert className="mr-1 inline h-3 w-3" aria-hidden="true" />
              {tr('pageIndeterminate', { reason: t.indeterminateReason })}
            </div>
          )}
          {t.disabledReason && !t.indeterminateReason && (
            <div className="mt-1 text-label text-red-600">{tr('pageDisabled', { reason: t.disabledReason })}</div>
          )}
          {!t.indeterminateReason && !t.disabledReason && t.lastRunDetail && (
            <div className="mt-1 text-label text-muted-foreground">{t.lastRunDetail}</div>
          )}
          {t.note && <div className="mt-1 text-label text-muted-foreground">{tr('pageNote', { note: t.note })}</div>}
        </div>
      ),
    },
    {
      key: 'carrier',
      title: tr('pageColCarrier'),
      render: (t) => (
        <span className="rounded bg-muted px-1.5 py-0.5 text-label">
          {tr(CARRIER_LABEL_KEY[t.carrier])}
        </span>
      ),
    },
    {
      key: 'schedule',
      title: tr('pageColSchedule'),
      render: (t) => <span className="text-label text-muted-foreground">{t.schedule}</span>,
    },
    {
      key: 'lastRunAt',
      title: tr('pageColLastRun'),
      render: (t) => (
        <div>
          <div>{fmtTime(t.lastRunAt)}</div>
          {t.lastRunOk === false && (
            <div className="text-label text-red-600">{tr('pageFailed', { detail: t.lastRunDetail })}</div>
          )}
          {t.lastRunOk === true && !t.indeterminateReason && (
            <div className="text-label text-emerald-600">{tr('pageNormal')}</div>
          )}
          {t.lastRunOk === null &&
            t.sourceOk &&
            (t.carrier === 'guardian' || t.carrier === 'schtasks') && (
              <div className="text-label text-amber-600">{tr('pageUnjudgedRun')}</div>
            )}
          {t.lastRunStale && (
            <div className="text-label text-amber-600">{tr('pageStaleHeartbeat')}</div>
          )}
        </div>
      ),
    },
    {
      key: 'nextRunAt',
      title: tr('pageColNextRun'),
      render: (t) => (
        <span className="text-label text-muted-foreground">{fmtTime(t.nextRunAt)}</span>
      ),
    },
    {
      key: 'action',
      title: tr('pageColAction'),
      render: (t) =>
        t.triggerable ? (
          <Button
            size="sm"
            variant="outline"
            disabled={runMut.isPending}
            onClick={() => runMut.mutate(t.id)}
          >
            {runMut.isPending && runMut.variables === t.id ? (
              <Loading iconOnly size="md" className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
            {tr('pageTrigger')}
          </Button>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <div className="flex items-center justify-between">
        <AdminPageHeading
          title={<>{tr('pageTitle')}</>}
          subtitle={
            tr('pageSubtitle')
          }
          subtitleClassName="text-muted-foreground mt-1 text-body"
        />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? (
              <Loading iconOnly size="md" className="size-4" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            {tr('pageRefresh')}
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="text-muted-foreground flex items-center gap-2 p-8 text-body">
          <Loading iconOnly size="md" className="size-4" /> {tr('pageLoading')}
        </div>
      ) : (
        <DataTable columns={columns} data={tasks} rowKey={(t) => t.id} />
      )}

      <WorkbuddyAutomation />
    </PageShell>
  )
}

/**
 * WorkBuddy 任务自动化(O68,2026-10-29 立):账号下拉 + 任务清单观测 + 按 kind 手动触发。
 * 定案不变(观测面+手动触发,无新调度器);触发默认预览(干跑开关常开),正式执行需显式关断。
 * unjudged 显式渲染为「未判定」徽章,绝不与"无任务/0 增量"混同;失败(reason/HTTP 错误)标红。
 */
function WorkbuddyAutomation() {
  const t = useTranslations('admin.relayTasks')
  // kind → 文案(逐键显式,不拿模板串过 typed next-intl)
  const kindLabel = React.useCallback(
    (kind: WorkbuddyTaskKind): string =>
      kind === 'growth'
        ? t('wbKindGrowth')
        : kind === 'travel'
          ? t('wbKindTravel')
          : kind === 'activity'
            ? t('wbKindActivity')
            : t('wbKindBlackcat'),
    [t],
  )
  const qc = useQueryClient()
  const [accountId, setAccountId] = React.useState('')
  const [dryRun, setDryRun] = React.useState(true)
  const [lastRun, setLastRun] = React.useState<WorkbuddyTaskRunView | null>(null)

  const accounts = useQuery({
    queryKey: ['relay-workbuddy-accounts'],
    queryFn: fetchWorkbuddyAccounts,
    staleTime: 60_000,
  })
  React.useEffect(() => {
    if (!accountId && accounts.data && accounts.data.length > 0) {
      setAccountId(accounts.data[0]!.id)
    }
  }, [accountId, accounts.data])

  const tasks = useQuery({
    queryKey: ['relay-workbuddy-tasks', accountId],
    queryFn: () => fetchWorkbuddyTasks(accountId),
    enabled: Boolean(accountId),
  })

  const runMut = useMutation({
    mutationFn: (kind: WorkbuddyTaskKind) => runWorkbuddyTask(accountId, kind, dryRun),
    onSuccess: (r) => {
      setLastRun(r)
      if (r.ok && !r.unjudged) toast.success(t('wbRunOk'))
      else if (!r.unjudged) toast.error(`${t('wbRunFailed')}:${r.reason ?? ''}`)
      void qc.invalidateQueries({ queryKey: ['relay-workbuddy-tasks', accountId] })
    },
    onError: (e: Error) => toast.error(`${t('wbRunFailed')}:${toUserFriendlyMessage(e)}`),
  })

  const view = tasks.data
  const taskRows = view?.tasks ?? []

  const wbColumns: Column<(typeof taskRows)[number]>[] = [
    {
      key: 'title',
      title: t('wbColTask'),
      render: (tk) => (
        <span>
          <span className="font-medium">{tk.title}</span>
          <span className="ml-2 text-label text-muted-foreground">{tk.taskCode}</span>
        </span>
      ),
    },
    {
      key: 'progress',
      title: t('wbColProgress'),
      render: (tk) => (
        <span className="tabular-nums">
          {tk.progress !== null && tk.target !== null
            ? `${tk.progress}/${tk.target}`
            : t('wbUnjudged')}
        </span>
      ),
    },
    {
      key: 'status',
      title: t('wbColStatus'),
      render: (tk) => (
        <span className="text-label text-muted-foreground">
          {[tk.status, tk.acceptStatus].filter(Boolean).join(' · ') || '—'}
        </span>
      ),
    },
    {
      key: 'reward',
      title: t('wbColReward'),
      render: (tk) => (
        <span className="text-label tabular-nums">
          <span
            className={
              tk.rewardCredit !== null && tk.rewardCredit > 0 ? 'text-emerald-600' : undefined
            }
          >
            {tk.rewardCredit !== null ? `+${tk.rewardCredit}` : t('wbUnjudged')}
          </span>
          {tk.rewardEnergy !== null && (
            <span className="ml-2 inline-flex items-center gap-0.5 text-muted-foreground">
              <Zap className="size-3" />
              {tk.rewardEnergy}
            </span>
          )}
        </span>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('wbTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted-foreground text-body">{t('wbAccount')}</span>
          <Select value={accountId} onValueChange={setAccountId} disabled={accounts.isPending}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder={t('wbAccountEmpty')} />
            </SelectTrigger>
            <SelectContent>
              {(accounts.data ?? []).map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-body">
            <Switch checked={dryRun} onCheckedChange={(v) => setDryRun(v === true)} />
            {t('wbDryRun')}
          </label>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void tasks.refetch()}
            disabled={!accountId || tasks.isFetching}
          >
            {tasks.isFetching ? (
              <Loading iconOnly size="md" className="size-4" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            {t('wbRefresh')}
          </Button>
        </div>

        {/* 清单三态:未判定(琥珀)/失败读取(红)/判过(绿底数据,空表如实说空) */}
        {!accountId ? (
          <p className="text-muted-foreground text-body">{t('wbNoAccount')}</p>
        ) : tasks.isPending ? (
          <p className="text-muted-foreground flex items-center gap-2 text-body">
            <Loading iconOnly size="md" className="size-4" />
            {t('wbLoading')}
          </p>
        ) : tasks.isError ? (
          <p className="text-body text-red-600">
            {t('wbReadFailed')}:{toUserFriendlyMessage(tasks.error)}
          </p>
        ) : view?.unjudged ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-amber-500/15 px-1 text-size-badge font-semibold leading-none text-amber-600 tabular-nums">
              {t('wbUnjudged')}
            </span>
            <span className="text-muted-foreground text-label">{view.reason ?? ''}</span>
          </div>
        ) : taskRows.length === 0 ? (
          <p className="text-muted-foreground text-body">{t('wbNoTasks')}</p>
        ) : (
          <DataTable columns={wbColumns} data={taskRows} rowKey={(tk) => tk.taskCode} />
        )}

        {/* 按 kind 手动触发 + 最近一次结果 */}
        <div className="flex flex-wrap items-center gap-2">
          {WORKBUDDY_TASK_KINDS.map((kind) => (
            <Button
              key={kind}
              size="sm"
              variant="outline"
              disabled={!accountId || runMut.isPending}
              onClick={() => runMut.mutate(kind)}
            >
              {runMut.isPending && runMut.variables === kind ? (
                <Loading iconOnly size="md" className="size-4" />
              ) : (
                <Play className="size-4" />
              )}
              {kindLabel(kind)}
            </Button>
          ))}
        </div>
        <div className="text-body">
          {!lastRun ? (
            <span className="text-muted-foreground">{t('wbNeverRun')}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">{kindLabel(lastRun.kind)}:</span>
              {lastRun.unjudged ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-amber-500/15 px-1 text-size-badge font-semibold leading-none text-amber-600 tabular-nums">
                  {t('wbUnjudged')}
                </span>
              ) : lastRun.ok ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-emerald-500/15 px-1 text-size-badge font-semibold leading-none text-emerald-600 tabular-nums">
                  {t('wbRunOk')}
                </span>
              ) : (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-red-500/15 px-1 text-size-badge font-semibold leading-none text-red-600 tabular-nums">
                  {t('wbRunFailed')}
                </span>
              )}
              <span className="text-muted-foreground text-label">
                {t('wbAccepted')} {lastRun.accepted.length} · {t('wbClaimed')}{' '}
                {lastRun.claimed.length}
              </span>
              <span className="text-label tabular-nums">
                {t('wbCreditDelta')}:{' '}
                <span
                  className={
                    lastRun.creditDelta === null
                      ? 'text-amber-600'
                      : lastRun.creditDelta >= 0
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  }
                >
                  {lastRun.creditDelta === null ? t('wbUnjudged') : lastRun.creditDelta}
                </span>
              </span>
              <span className="text-label tabular-nums">
                {t('wbEnergyDelta')}:{' '}
                <span
                  className={lastRun.energyDelta === null ? 'text-amber-600' : 'text-emerald-600'}
                >
                  {lastRun.energyDelta === null ? t('wbUnjudged') : lastRun.energyDelta}
                </span>
              </span>
              {lastRun.reason && (
                <span className="text-muted-foreground text-label">{lastRun.reason}</span>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠