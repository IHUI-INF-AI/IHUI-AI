// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { Clock, Loader2, RefreshCw, Cloud, FileText } from 'lucide-react'

import { getCloudRun, listCloudRuns } from '@ihui/api-client'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTopBarBack } from '@/stores/topbar-back'

function formatRunTime(value?: string) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

interface CloudRun {
  run_id: string
  task: string
  status: 'running' | 'done' | 'error'
  agent_type?: string
  output_summary?: string
  output?: string
  error?: string
  session_alias?: string
  user_id?: string
  started_at?: string
  ended_at?: string
}

interface RunListData {
  list: CloudRun[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

export function CloudRunsView() {
  const t = useTranslations('cloudRuns')
  const tRef = React.useRef(t)
  tRef.current = t
  const { allow } = useAuthGate()
  const [data, setData] = React.useState<RunListData | null>(null)
  const [selected, setSelected] = React.useState<CloudRun | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')

  // 加载历史列表(供列表页/刷新用)
  const loadList = React.useCallback(
    async (page = 1) => {
      if (!allow) return
      setLoading(true)
      setError('')
      const res = await listCloudRuns({ page, page_size: PAGE_SIZE })
      setLoading(false)
      if (res.success && res.data) {
        setData(res.data)
      } else {
        setError((res as { message?: string }).message || tRef.current('loadFailed'))
      }
    },
    [allow],
  )

  // 打开某条运行详情
  const openDetail = React.useCallback(
    async (run: CloudRun) => {
      if (!allow) return
      setLoading(true)
      setError('')
      const res = await getCloudRun(run.run_id)
      setLoading(false)
      if (res.success && res.data) {
        setSelected(res.data)
      } else {
        setError((res as { message?: string }).message || tRef.current('loadFailed'))
      }
    },
    [allow],
  )

  React.useEffect(() => {
    if (allow) void loadList(1)
  }, [allow, loadList])

  // 统一返回键(2026-09-08 立):详情视图时向顶栏声明返回意图(拉出顶栏返回按钮),
  // 列表视图时撤回(顶栏返回按钮动画收起)。页内内联返回按钮已废除。
  const backConfig = React.useMemo(
    () => (selected ? { onBack: () => setSelected(null) } : null),
    [selected],
  )
  useTopBarBack(backConfig)

  const statusLabel = (s: CloudRun['status']) =>
    s === 'running' ? t('running') : s === 'done' ? t('done') : t('error')
  const statusDot = (s: CloudRun['status']) =>
    s === 'error'
      ? 'bg-destructive'
      : s === 'running'
        ? 'animate-pulse bg-primary'
        : 'bg-emerald-500'

  if (!allow) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-4">
        <AuthGatePrompt message={t('loginRequired')} />
      </div>
    )
  }

  // 详情视图(返回键已统一收敛到顶栏,见 useTopBarBack 声明)
  if (selected) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-4">
        <div className="mb-6 flex items-center gap-2">
          <Cloud className="h-5 w-5 text-primary" />
          <h1 className="text-display font-bold">{t('detailTitle')}</h1>
        </div>

        <div className="rounded-xl p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="section-title-sm">{t('runId')}</span>
            <span className="inline-flex items-center gap-1.5 text-body font-medium">
              <span className={`h-2 w-2 rounded-full ${statusDot(selected.status)}`} />
              {statusLabel(selected.status)}
            </span>
          </div>
          <p className="mb-3 text-body">
            <code className="rounded bg-muted px-1">{selected.run_id}</code>
          </p>
          <dl className="space-y-3 text-body">
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">{t('agentType')}</dt>
              <dd className="font-medium">
                {!selected.agent_type || selected.agent_type === 'loop_v2'
                  ? t('agentTypeStandard')
                  : t('agentTypeCustom')}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">{t('sessionAlias')}</dt>
              <dd className="break-all">{selected.session_alias || '-'}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">{t('startTime')}</dt>
              <dd>{formatRunTime(selected.started_at)}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">{t('endTime')}</dt>
              <dd>{formatRunTime(selected.ended_at)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 rounded-xl p-3">
          <h2 className="mb-2 flex items-center gap-2 section-title-sm">
            <FileText className="h-4 w-4" /> {t('task')}
          </h2>
          <p className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-body">
            {selected.task || '-'}
          </p>
        </div>

        <div className="mt-4 rounded-xl p-3">
          <h2 className="mb-2 flex items-center gap-2 section-title-sm">
            <FileText className="h-4 w-4" /> {t('output')}
          </h2>
          {selected.output ? (
            <pre className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-body">
              {selected.output}
            </pre>
          ) : (
            <p className="text-body text-muted-foreground">
              {selected.status === 'running' ? t('runningHint') : t('noOutput')}
            </p>
          )}
          {selected.error && (
            <p className="mt-3 rounded-lg bg-destructive/10 p-3 text-body text-destructive">
              {selected.error}
            </p>
          )}
        </div>
      </div>
    )
  }

  // 列表视图
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <div className="mx-auto max-w-4xl px-4 py-4">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Cloud className="h-5 w-5 text-primary" />
          <h1 className="text-display font-bold">{t('title')}</h1>
        </div>
        <Button
          variant="outline"
          onClick={() => void loadList(data?.page ?? 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-line-container px-3 py-1.5 text-body transition hover:bg-muted disabled:opacity-40"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {t('refresh')}
        </Button>
      </div>

      <p className="mb-4 text-body text-muted-foreground">{t('subtitle')}</p>

      {error && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3 text-body text-destructive">{error}</p>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-16 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t('loading')}
        </div>
      ) : !data || data.list.length === 0 ? (
        error ? null : (
          <div className="flex items-center justify-center gap-2 rounded-xl py-16 text-body text-muted-foreground">
            <Cloud className="h-5 w-5" /> {t('empty')}
          </div>
        )
      ) : (
        <>
          <ul className="space-y-2">
            {data.list.map((run) => (
              <li key={run.run_id}>
                <Button
                  variant="outline"
                  onClick={() => void openDetail(run)}
                  className="w-full rounded-md border border-line-container p-3 text-left transition hover:border-line-container-strong hover:bg-muted/30"
                >
                  <div className="mb-1 flex items-center justify-end gap-3">
                    <span className="inline-flex items-center gap-1.5 text-label font-medium">
                      <span className={`h-2 w-2 rounded-full ${statusDot(run.status)}`} />
                      {statusLabel(run.status)}
                    </span>
                  </div>
                  <p className="mb-1 line-clamp-2 text-body font-medium">
                    {run.task ? run.task : t('noTask')}
                  </p>
                  <div className="flex items-center gap-3 text-label text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {formatRunTime(run.started_at)}
                    </span>
                    {run.output_summary && (
                      <span className="line-clamp-1 text-muted-foreground">
                        {run.output_summary}
                      </span>
                    )}
                  </div>
                </Button>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3 text-body">
              <Button
                variant="outline"
                onClick={() => void loadList(Math.max(1, (data.page ?? 1) - 1))}
                disabled={(data.page ?? 1) <= 1}
                className="rounded-md border border-line-container px-3 py-1 transition hover:bg-muted disabled:opacity-40"
              >
                {t('prev')}
              </Button>
              <span className="text-muted-foreground">
                {t('pagination', { page: data.page, totalPages, total: data.total })}
              </span>
              <Button
                variant="outline"
                onClick={() => void loadList(Math.min(totalPages, (data.page ?? 1) + 1))}
                disabled={(data.page ?? 1) >= totalPages}
                className="rounded-md border border-line-container px-3 py-1 transition hover:bg-muted disabled:opacity-40"
              >
                {t('next')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
