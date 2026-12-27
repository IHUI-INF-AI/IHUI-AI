// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useDebounce } from '@/hooks/use-debounce'
import { Tooltip } from '@/components/feedback'
import { createDateFormatter } from '@/lib/date-format'

interface LogItem {
  id: string
  method: string
  path: string
  statusCode: number
  duration: number
  ip?: string
  keyName?: string
  createdAt: string
  request?: string
  response?: string
}

interface LogsData {
  list: LogItem[]
  total: number
}

const STATUS_FILTERS = [{ key: 'all' }, { key: '2xx' }, { key: '4xx' }, { key: '5xx' }] as const

const METHOD_CLASS: Record<string, string> = {
  GET: 'text-emerald-600 dark:text-emerald-400',
  POST: 'text-blue-600 dark:text-blue-400',
  PUT: 'text-amber-600 dark:text-amber-400',
  DELETE: 'text-rose-600 dark:text-rose-400',
  PATCH: 'text-purple-600 dark:text-purple-400',
}

const STATUS_FILTER_KEY: Record<string, string> = {
  all: 'statusFilter.all',
  '2xx': 'statusFilter.2xx',
  '4xx': 'statusFilter.4xx',
  '5xx': 'statusFilter.5xx',
}

export default function LogsPage() {
  const locale = useLocale()
  const t = useTranslations('developerLogsPage')
  const tc = useTranslations('common')
  const [statusFilter, setStatusFilter] = React.useState<string>('all')
  const [keyword, setKeyword] = React.useState('')
  const debouncedKeyword = useDebounce(keyword, 300)
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({})

  const dateFmt = createDateFormatter(locale, 'monthDayTimeSeconds')

  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['developer', 'logs', statusFilter, debouncedKeyword],
    queryFn: () =>
      apiOrThrow<LogsData>(
        `/api/developer/logs?status=${statusFilter}&keyword=${encodeURIComponent(debouncedKeyword)}`,
      ).catch(() => ({ list: [], total: 0 }) as LogsData),
    enabled: allow,
  })

  const list = data?.list ?? []

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <AuthGatePrompt message={t('loginRequired')} />
      </PageShell>
    )
  }

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function statusClass(code: number) {
    if (code < 300) return 'text-emerald-600 dark:text-emerald-400'
    if (code < 500) return 'text-amber-600 dark:text-amber-400'
    return 'text-rose-600 dark:text-rose-400'
  }

  return (
    <PageShell className="space-y-4">
      {error && (
        <ErrorState
          message={tc('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex shrink-0 flex-nowrap gap-1">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.key}
              size="sm"
              variant={statusFilter === f.key ? 'default' : 'outline'}
              onClick={() => setStatusFilter(f.key)}
              className="shrink-0 whitespace-nowrap"
            >
              {t(STATUS_FILTER_KEY[f.key] ?? `statusFilter.${f.key}`)}
            </Button>
          ))}
        </div>
        <SearchInput
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="ml-auto w-48"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{t('loading')}</span>
            </div>
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-body text-muted-foreground">{t('empty')}</p>
          ) : (
            <div className="space-y-2">
              {list.map((log) => (
                <div key={log.id}>
                  <TapTarget
                    onClick={() => toggleExpand(log.id)}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-label transition-colors hover:bg-accent"
                  >
                    {expanded[log.id] ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span
                      className={cn(
                        'w-12 shrink-0 whitespace-nowrap font-bold',
                        METHOD_CLASS[log.method],
                      )}
                    >
                      {log.method}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono">{log.path}</span>
                    <span
                      className={cn(
                        'shrink-0 whitespace-nowrap font-medium',
                        statusClass(log.statusCode),
                      )}
                    >
                      {log.statusCode}
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">
                      {log.duration}ms
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">
                      {dateFmt.format(new Date(log.createdAt))}
                    </span>
                  </TapTarget>
                  {expanded[log.id] && (
                    <div className="min-w-0 space-y-2 bg-muted/30 px-4 py-3 text-label">
                      {log.keyName && (
                        <Tooltip content={log.keyName}>
                          <p className="truncate text-muted-foreground">
                            {t('keyValue', { value: log.keyName })}
                          </p>
                        </Tooltip>
                      )}
                      {log.ip && (
                        <Tooltip content={log.ip}>
                          <p className="truncate text-muted-foreground">IP: {log.ip}</p>
                        </Tooltip>
                      )}
                      {log.request && (
                        <div>
                          <p className="mb-1 font-semibold">{t('requestBody')}</p>
                          <pre className="overflow-x-auto rounded bg-card p-2">
                            <code>{log.request}</code>
                          </pre>
                        </div>
                      )}
                      {log.response && (
                        <div>
                          <p className="mb-1 font-semibold">{t('responseBody')}</p>
                          <pre className="overflow-x-auto rounded bg-card p-2">
                            <code>{log.response}</code>
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
