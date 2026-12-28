// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * P1-2.3: 租户实时指标卡片
 * 数据源: GET /admin/api/customers/:slug/metrics(Prometheus)
 * 用于租户详情页内嵌,展示 CPU / 内存 / 网络瞬时数据
 */
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { Activity, Cpu, Database as DatabaseIcon, Info, Network } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatBytes } from '@/lib/format'

import { Skeleton } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { useCustomerMetricsQuery } from '@/hooks/use-saas-tenants'

const BYTE_OPTIONS = { group: false, digits: 1, empty: '0 B' } as const

interface MetricsCardProps {
  slug: string
}

export function MetricsCard({ slug }: MetricsCardProps) {
  const t = useTranslations('admin.saas.metrics')
  const { data, isLoading, error } = useCustomerMetricsQuery(slug, {
    refetchInterval: 15_000,
  })

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-label font-medium uppercase tracking-wide text-muted-foreground">
            {t('cardTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton variant="list" count={4} />
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-label font-medium uppercase tracking-wide text-muted-foreground">
            {t('cardTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-label text-rose-600 dark:text-rose-500">
            {toUserFriendlyMessage(error) ?? t('unavailable')}
          </p>
        </CardContent>
      </Card>
    )
  }

  const { cpu, memoryBytes, networkRxBytesPerSec, networkTxBytesPerSec, available } = data

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between gap-2 text-label font-medium uppercase tracking-wide text-muted-foreground">
          <span className="min-w-0 truncate">{t('cardTitle')}</span>
          {!available ? (
            <Tooltip content={t('degraded')}>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-amber-500/10 px-2 py-0.5 text-size-badge font-medium text-amber-700 dark:text-amber-400">
                <Info className="h-3 w-3 shrink-0" />
                {t('degraded')}
              </span>
            </Tooltip>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-emerald-500/10 px-2 py-0.5 text-size-badge font-medium text-emerald-700 dark:text-emerald-400">
              <Activity className="h-3 w-3 shrink-0" />
              {t('live')}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body">
          <MetricRow
            icon={<Cpu className="h-4 w-4 text-primary" />}
            label={t('cpu')}
            value={`${cpu.toFixed(2)} ${t('unitCores')}`}
            tone={cpu > 1.5 ? 'warn' : 'normal'}
          />
          <MetricRow
            icon={<DatabaseIcon className="h-4 w-4 text-primary" />}
            label={t('memory')}
            value={formatBytes(memoryBytes, BYTE_OPTIONS)}
            tone={memoryBytes > 2 * 1024 ** 3 ? 'warn' : 'normal'}
          />
          <MetricRow
            icon={<Network className="h-4 w-4 text-primary" />}
            label={t('networkRx')}
            value={`${formatBytes(networkRxBytesPerSec, BYTE_OPTIONS)}/s`}
          />
          <MetricRow
            icon={<Network className="h-4 w-4 text-primary" />}
            label={t('networkTx')}
            value={`${formatBytes(networkTxBytesPerSec, BYTE_OPTIONS)}/s`}
          />
        </dl>
      </CardContent>
    </Card>
  )
}

function MetricRow({
  icon,
  label,
  value,
  tone = 'normal',
}: {
  icon: React.ReactNode
  label: string
  value: string
  tone?: 'normal' | 'warn'
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-label text-muted-foreground">
        {icon}
        <span>{label}</span>
      </dt>
      <dd
        className={`mt-1 font-mono tabular-nums ${tone === 'warn' ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}
      >
        {value}
      </dd>
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
