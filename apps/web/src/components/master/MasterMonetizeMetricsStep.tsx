// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 第④步「上架后记一笔真实数据」（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

import { useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'

import { buildMetricsPrompt, metricsSummaryText } from '@ihui/shared/master'
import { Loading, Button, Input } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { useListingMetrics } from './use-listing-metrics'

export function MasterMonetizeMetricsStep({
  m,
  focusName,
  onAskMaster,
}: {
  m: ReturnType<typeof useListingMetrics>
  focusName: string
  onAskMaster: (text: string) => void
}) {
  const t = useTranslations('masterMonetize')
  const rootT = useTranslations()
  const metrics = m.metrics
  const metricsReady = metrics.status === 'ok'
  const metricFields = [
    { labelKey: 'fieldExposure', value: m.metricExposure, set: m.setMetricExposure },
    { labelKey: 'fieldInquiries', value: m.metricInquiries, set: m.setMetricInquiries },
    { labelKey: 'fieldOrders', value: m.metricOrders, set: m.setMetricOrders },
    { labelKey: 'fieldRevenue', value: m.metricRevenue, set: m.setMetricRevenue },
  ]
  return (
    <li className="rounded-lg border border-line-divider bg-master-surface px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-size-label font-medium text-master-ink">{t('stepTitle')}</h3>
          <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">{t('stepHint')}</p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <label className="col-span-2 text-size-badge text-master-ink-subtle">
          {t('nameLabel')}
          <Input
            value={m.metricName}
            onChange={(event) => m.setMetricName(event.target.value)}
            maxLength={120}
            placeholder={t('namePlaceholder')}
            aria-label={t('nameLabel')}
            className="mt-0.5 h-7 text-size-label"
          />
        </label>
        {metricFields.map((field) => (
          <label key={field.labelKey} className="text-size-badge text-master-ink-subtle">
            {t(field.labelKey)}
            <Input
              value={field.value}
              onChange={(event) => field.set(event.target.value)}
              inputMode="decimal"
              placeholder="0"
              aria-label={t(field.labelKey)}
              className="mt-0.5 h-7 text-size-label tabular-nums"
            />
          </label>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <Button
          variant="default"
          size="xs"
          type="button"
          disabled={m.metricSaving || m.metrics.status === 'loading'}
          onClick={() => void m.saveMetric()}
          aria-label={t('saveAria')}
          className="gap-1 px-2 text-size-caption"
        >
          {m.metricSaving ? (
            <>
              <Loading iconOnly size="md" className="h-3 w-3" />
              {t('saving')}
            </>
          ) : (
            t('saveBtn')
          )}
        </Button>
        <span className="text-size-badge leading-4 text-master-ink-faint">
          {t('overwriteHint')}
        </span>
      </div>
      {m.metricMsg ? (
        <p
          role="status"
          className={cn(
            'mt-1.5 text-size-badge leading-4',
            m.metricMsg.tone === 'error' ? 'text-master-gold' : 'text-master-green',
          )}
        >
          {m.metricMsg.text}
        </p>
      ) : null}
      {m.metrics.status === 'error' ? (
        <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
          {t('loadError')}
        </p>
      ) : null}
      {metricsReady ? (
        <div className="mt-2 rounded-md bg-master-soft px-2 py-1.5">
          <p className="text-size-badge leading-4 text-master-ink-subtle">
            {metricsSummaryText(metrics.data, rootT)}
          </p>
          {m.metricItems.length > 0 ? (
            <ul className="mt-1 space-y-1" aria-label={t('recordedListAria')}>
              {m.metricItems.map((item) => (
                <li
                  key={item.name}
                  className="flex items-start justify-between gap-2 text-size-badge leading-4"
                >
                  <span className="min-w-0 text-master-ink">
                    <span className="block truncate font-medium">
                      {t('itemTitle', { name: item.name })}
                    </span>
                    <span className="block tabular-nums text-master-ink-subtle">
                      {`${t('itemStats', { exposure: item.exposure, inquiries: item.inquiries, orders: item.orders, revenue: item.revenueYuan })}${item.recordedAt ? ` · ${item.recordedAt.slice(0, 10)}` : ''}`}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="2xs"
                    type="button"
                    onClick={() => void m.deleteMetric(item.name)}
                    aria-label={t('deleteAria', { name: item.name })}
                    className="shrink-0 px-1.5 text-size-badge text-master-ink-faint hover:text-master-ink"
                  >
                    {t('deleteBtn')}
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          <Button
            variant="ghost"
            size="2xs"
            type="button"
            disabled={m.metricItems.length === 0}
            onClick={() => onAskMaster(buildMetricsPrompt(metrics.data, focusName, rootT))}
            aria-label={t('askMasterAria')}
            className="mt-1 gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
          >
            <Sparkles className="h-3 w-3" aria-hidden />
            {t('askMasterBtn')}
          </Button>
        </div>
      ) : null}
    </li>
  )
}
