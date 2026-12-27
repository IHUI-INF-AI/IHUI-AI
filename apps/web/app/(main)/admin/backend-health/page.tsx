// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Activity,
  Server,
  Database,
  Cpu,
  Brain,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { getHealth } from '@ihui/api-client'
import { Loading, Badge, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AdminPageContainer, Empty } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
// RP-35：/api/health 实际返回裸单对象，入口类型保留联合形状，取值前必须归一化。
import { normalizeHealthPayload } from '@/lib/health-payload'

interface HealthEvent {
  id: string
  service: string
  level: 'info' | 'warning' | 'error'
  message: string
  time: string
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  API: Server,
  DB: Database,
  Redis: Cpu,
  'AI-Service': Brain,
}

export default function BackendHealthPage() {
  const t = useTranslations('adminTools')
  const tc = useTranslations('common')

  const {
    data: services,
    isLoading,
    error: servicesError,
    refetch: refetchServices,
  } = useQuery({
    queryKey: ['admin', 'backend-health'],
    queryFn: async () => {
      // 单对象与数组都从 normalizeHealthPayload 出口，页面内部只认数组。
      // 2026-11-05:改走共享 getHealth（门 300 A 类:该端点跨端同语义,401/续期/超时由共享 client 处理）。
      const res = await getHealth()
      if (!res.success) throw new Error(res.error)
      return normalizeHealthPayload(res.data)
    },
  })
  const {
    data: events,
    isLoading: eventsLoading,
    error: eventsError,
    refetch: refetchEvents,
  } = useQuery({
    queryKey: ['admin', 'backend-health', 'events'],
    queryFn: async () => {
      const r = await fetchApi<HealthEvent[]>('/api/admin/backend-health/events')
      return unwrapApiResult(r)
    },
  })

  const servicesList = services ?? []
  const eventsList = events ?? []
  const healthyCount = servicesList.filter((s) => s.status === 'healthy').length

  const eventColumns: Column<HealthEvent>[] = [
    {
      key: 'service',
      title: t('backendHealth.colService'),
      render: (e) => <span className="font-medium">{e.service}</span>,
    },
    {
      key: 'level',
      title: t('backendHealth.colLevel'),
      render: (e) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex rounded-md px-2 py-0.5 text-label font-medium',
              e.level === 'error'
                ? 'bg-red-500/10 text-red-600'
                : e.level === 'warning'
                  ? 'bg-amber-500/10 text-amber-600'
                  : 'bg-emerald-500/10 text-emerald-600',
            ),
          )}
        >
          {e.level}
        </Badge>
      ),
    },
    {
      key: 'message',
      title: t('backendHealth.colMessage'),
      render: (e) => <span className="text-muted-foreground">{toUserFriendlyMessage(e)}</span>,
    },
    {
      key: 'time',
      title: t('backendHealth.colTime'),
      render: (e) => <span className="text-muted-foreground">{e.time}</span>,
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Activity}
        titleClassName="flex items-center gap-2"
        title={t('backendHealth.title')}
        subtitle={t('backendHealth.subtitle')}
      />

      {/* 服务状态卡片 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title">{t('backendHealth.services')}</h2>
          <span className="text-body text-muted-foreground">
            {t('backendHealth.healthyCount', { healthy: healthyCount, total: servicesList.length })}
          </span>
        </div>
        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {tc('loading')}
          </div>
        ) : servicesError ? (
          <ErrorState
            message={t('backendHealth.serviceLoadFailed')}
            hint={toUserFriendlyMessage(servicesError)}
            onRetry={() => void refetchServices()}
            retryLabel={tc('retry')}
          />
        ) : servicesList.length === 0 ? (
          <Empty title={t('backendHealth.noData')} variant="dense" />
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {servicesList.map((s) => {
              const Icon = ICONS[s.name] ?? Server
              const ok = s.status === 'healthy'
              const unknown = s.status === 'unknown'
              const tone = ok
                ? 'text-emerald-600'
                : unknown
                  ? 'text-muted-foreground'
                  : 'text-red-600'
              return (
                <Card key={s.name}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-body font-medium text-muted-foreground">
                      {s.name}
                    </CardTitle>
                    <Icon className={cn('h-4 w-4', tone)} />
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      {ok ? (
                        <CheckCircle2 className={cn('h-5 w-5', tone)} />
                      ) : unknown ? (
                        <HelpCircle className={cn('h-5 w-5', tone)} />
                      ) : (
                        <XCircle className={cn('h-5 w-5', tone)} />
                      )}
                      {/* unknown 显示中性占位符：缺字段不等于正常，不落绿。 */}
                      <span className={cn('text-lg font-bold', tone)}>
                        {ok
                          ? t('backendHealth.healthy')
                          : unknown
                            ? '—'
                            : t('backendHealth.unhealthy')}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-1 text-label text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {s.latency === null ? '—' : `${s.latency}ms`}
                    </div>
                    {s.message && (
                      <div className="mt-1 text-label text-red-600">
                        {toUserFriendlyMessage(s.message)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* 响应时间 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('backendHealth.responseTime')}</h2>
        {servicesError ? null : (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t('backendHealth.responseTimeDesc')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
                {servicesList.map((s) => (
                  <div key={s.name} className="rounded-md p-3">
                    <div className="text-label text-muted-foreground">{s.name}</div>
                    {/* 未测得延迟显示占位符，不把 null 渲染成 0ms。 */}
                    <div className="mt-1 text-heading font-bold">
                      {s.latency === null ? '—' : `${s.latency}ms`}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-md',
                          s.latency === null
                            ? 'bg-muted-foreground/30'
                            : s.latency < 100
                              ? 'bg-emerald-500'
                              : s.latency < 500
                                ? 'bg-amber-500'
                                : 'bg-red-500',
                        )}
                        style={{
                          width: `${s.latency === null ? 0 : Math.min(100, (s.latency / 1500) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </section>

      {/* 最近事件 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('backendHealth.recentEvents')}</h2>
        {eventsLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {tc('loading')}
          </div>
        ) : eventsError ? (
          <ErrorState
            message={t('backendHealth.eventsLoadFailed')}
            hint={toUserFriendlyMessage(eventsError)}
            onRetry={() => void refetchEvents()}
            retryLabel={tc('retry')}
            dense
          />
        ) : eventsList.length === 0 ? (
          <Empty title={t('backendHealth.noData')} variant="dense" />
        ) : (
          <DataTable
            columns={eventColumns}
            data={eventsList}
            rowKey={(e) => e.id}
            emptyState={<span className="text-muted-foreground">{t('backendHealth.noData')}</span>}
          />
        )}
      </section>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
