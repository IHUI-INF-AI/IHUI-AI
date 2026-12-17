// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ShieldCheck, KeyRound, Activity, AlertTriangle, Loader2 } from 'lucide-react'

import { fetchApi, apiOrThrow } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/date-utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'

interface AuditStats {
  totalAuth: number
  todayAuth: number
  activeApps: number
  anomalyEvents: number
}

interface AuditLog {
  id: string
  time: string
  app: string
  event: string
  status: 'success' | 'failed' | 'warning'
  ip: string
}

const STATUS_STYLE: Record<AuditLog['status'], { bg: string; text: string; label: string }> = {
  success: { bg: 'bg-emerald-500/10', text: 'text-emerald-600', label: 'Success' },
  failed: { bg: 'bg-red-500/10', text: 'text-red-600', label: 'Failed' },
  warning: { bg: 'bg-amber-500/10', text: 'text-amber-600', label: 'Warning' },
}

export default function OauthAuditDashboardPage() {
  const t = useTranslations('adminTools')
  const tc = useTranslations('common')

  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin', 'oauth-audit', 'stats'],
    queryFn: async () => {
      const r = await fetchApi<AuditStats>('/api/admin/oauth-audit/stats')
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const { data: logs } = useQuery({
    queryKey: ['admin', 'oauth-audit', 'logs'],
    queryFn: async () => {
      const d = await apiOrThrow<{ list?: AuditLog[] } | AuditLog[]>(
        '/api/agents/oauth-apps/audit-logs',
      )
      return Array.isArray(d) ? d : (d.list ?? [])
    },
  })

  const logsList = logs ?? []

  const columns: Column<AuditLog>[] = [
    {
      key: 'time',
      title: t('oauthAudit.colTime'),
      render: (l) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">{l.time}</span>
      ),
    },
    {
      key: 'app',
      title: t('oauthAudit.colApp'),
      render: (l) => <span className="font-medium">{l.app}</span>,
    },
    {
      key: 'event',
      title: t('oauthAudit.colEvent'),
      render: (l) => <code className="font-mono text-label text-muted-foreground">{l.event}</code>,
    },
    {
      key: 'status',
      title: t('oauthAudit.colStatus'),
      render: (l) => {
        const st = STATUS_STYLE[l.status]
        return (
          <span
            className={cn(
              'inline-flex rounded-md px-2 py-0.5 text-label font-medium',
              st.bg,
              st.text,
            )}
          >
            {st.label}
          </span>
        )
      },
    },
    {
      key: 'ip',
      title: t('oauthAudit.colIp'),
      render: (l) => <span className="font-mono text-label text-muted-foreground">{l.ip}</span>,
    },
  ]
  const cards = stats
    ? [
        {
          label: t('oauthAudit.totalAuth'),
          value: formatNumber(stats.totalAuth),
          icon: KeyRound,
          color: 'text-primary',
        },
        {
          label: t('oauthAudit.todayAuth'),
          value: formatNumber(stats.todayAuth),
          icon: Activity,
          color: 'text-primary',
        },
        {
          label: t('oauthAudit.activeApps'),
          value: stats.activeApps,
          icon: ShieldCheck,
          color: 'text-emerald-600',
        },
        {
          label: t('oauthAudit.anomalyEvents'),
          value: stats.anomalyEvents,
          icon: AlertTriangle,
          color: 'text-red-600',
        },
      ]
    : []

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          {t('oauthAudit.title')}
        </AdminPageTitle>
        <p className="page-subtitle">{t('oauthAudit.subtitle')}</p>
      </div>

      {/* 统计卡 */}
      <section>
        {isLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {tc('search')}
          </div>
        ) : !stats ? (
          <div className="rounded-lg border border-stroke-default border-dashed py-8 text-center text-muted-foreground">
            {t('oauthAudit.noData')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium text-muted-foreground">
                    {c.label}
                  </CardTitle>
                  <c.icon className={cn('h-4 w-4', c.color)} />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{c.value}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* 审计日志 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('oauthAudit.auditLogs')}</h2>
        {logsList.length === 0 ? (
          <div className="rounded-lg border border-stroke-default border-dashed py-8 text-center text-muted-foreground">
            {t('oauthAudit.noData')}
          </div>
        ) : (
          <DataTable columns={columns} data={logsList} rowKey={(l) => l.id} />
        )}
      </section>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
