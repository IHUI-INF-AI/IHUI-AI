// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 第④步「上架后记一笔真实数据」（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

import { Loader2, Sparkles } from 'lucide-react'

import { buildMetricsPrompt, metricsSummaryText } from '@ihui/shared/master'
import { Button, Input } from '@ihui/ui-react'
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
  const metrics = m.metrics
  const metricsReady = metrics.status === 'ok'
  const metricFields = [
    { label: '曝光量', value: m.metricExposure, set: m.setMetricExposure },
    { label: '咨询数', value: m.metricInquiries, set: m.setMetricInquiries },
    { label: '成交数', value: m.metricOrders, set: m.setMetricOrders },
    { label: '收入（元）', value: m.metricRevenue, set: m.setMetricRevenue },
  ]
  return (
    <li className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-size-label font-medium text-master-ink">④ 上架后记一笔真实数据</h3>
          <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
            曝光、咨询、成交、收入由你自己填，不连平台后台；记录跟着账号跨端保存，
            总管分析时只读这些真数。
          </p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <label className="col-span-2 text-size-badge text-master-ink-subtle">
          在售名称
          <Input
            value={m.metricName}
            onChange={(event) => m.setMetricName(event.target.value)}
            maxLength={120}
            placeholder="例如：口播稿代写助手"
            aria-label="在售名称"
            className="mt-0.5 h-7 text-size-label"
          />
        </label>
        {metricFields.map((field) => (
          <label key={field.label} className="text-size-badge text-master-ink-subtle">
            {field.label}
            <Input
              value={field.value}
              onChange={(event) => field.set(event.target.value)}
              inputMode="decimal"
              placeholder="0"
              aria-label={field.label}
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
          aria-label="记下这笔上架真实数据"
          className="gap-1 px-2 text-size-caption"
        >
          {m.metricSaving ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              保存中…
            </>
          ) : (
            '记下这笔真实数据'
          )}
        </Button>
        <span className="text-size-badge leading-4 text-master-ink-faint">
          同一名称再记一次会覆盖成最新一笔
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
          上架数据暂时读不到 —— 这不是没记过；先点右上角刷新再试。
        </p>
      ) : null}
      {metricsReady ? (
        <div className="mt-2 rounded-md bg-master-soft px-2 py-1.5">
          <p className="text-size-badge leading-4 text-master-ink-subtle">
            {metricsSummaryText(metrics.data)}
          </p>
          {m.metricItems.length > 0 ? (
            <ul className="mt-1 space-y-1" aria-label="已记的上架真实数据">
              {m.metricItems.map((item) => (
                <li
                  key={item.name}
                  className="flex items-start justify-between gap-2 text-size-badge leading-4"
                >
                  <span className="min-w-0 text-master-ink">
                    <span className="block truncate font-medium">《{item.name}》</span>
                    <span className="block tabular-nums text-master-ink-subtle">
                      {`曝光 ${item.exposure} · 咨询 ${item.inquiries} · 成交 ${item.orders} · 收入 ¥${item.revenueYuan}${item.recordedAt ? ` · ${item.recordedAt.slice(0, 10)}` : ''}`}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="2xs"
                    type="button"
                    onClick={() => void m.deleteMetric(item.name)}
                    aria-label={`删掉《${item.name}》这条真实数据`}
                    className="shrink-0 px-1.5 text-size-badge text-master-ink-faint hover:text-master-ink"
                  >
                    删掉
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
            onClick={() => onAskMaster(buildMetricsPrompt(metrics.data, focusName))}
            aria-label="让总管按真实数据给下一步"
            className="mt-1 gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
          >
            <Sparkles className="h-3 w-3" aria-hidden />
            让总管按真实数据给下一步
          </Button>
        </div>
      ) : null}
    </li>
  )
}
