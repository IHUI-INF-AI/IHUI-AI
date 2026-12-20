// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

// 健康板块 · AI 健康报告卡：直接复用全站 Card / Button 体系，不新增独立视觉规范。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FileText } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import {
  HEALTH_METRIC_BY_KEY,
  type HealthMetricStatus,
  type HealthReport,
} from '@ihui/shared/health'

interface HealthReportCardProps {
  reports: HealthReport[]
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ')
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function statusVariant(status: HealthMetricStatus): 'destructive' | 'secondary' | 'outline' {
  if (status === 'high') return 'destructive'
  if (status === 'low') return 'secondary'
  return 'outline'
}

function ReportSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="font-[weight:inherit] text-label font-medium text-foreground">{title}</h3>
      {children}
    </section>
  )
}

export function HealthReportCard({ reports }: HealthReportCardProps) {
  const t = useTranslations('healthPage')
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const latestId = reports[0]?.id ?? null

  React.useEffect(() => {
    setSelectedId(null)
  }, [latestId])

  const active = reports.find((r) => r.id === selectedId) ?? reports[0] ?? null

  return (
    <Card data-testid="health-report-card">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" aria-hidden />
          <CardTitle className="text-base">{t('reportTitle')}</CardTitle>
        </div>
        {active ? (
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {formatTime(active.createdAt)}
          </span>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {!active ? (
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {t('reportEmpty')}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={active.kind === 'ai' ? 'default' : 'secondary'}>
                {t(active.kind === 'ai' ? 'reportKindAi' : 'reportKindLocal')}
              </Badge>
              {active.structureName ? (
                <Badge variant="outline">
                  {t('reportStructure')}：{active.structureName}
                </Badge>
              ) : null}
            </div>

            <ReportSection title={t('reportQuestion')}>
              <p className="font-[weight:inherit] whitespace-pre-wrap text-label leading-5 text-foreground">
                {active.question}
              </p>
            </ReportSection>

            <ReportSection title={t('reportAssessment')}>
              <p className="font-[weight:inherit] whitespace-pre-wrap text-label leading-5 text-foreground">
                {active.answer}
              </p>
            </ReportSection>

            <ReportSection title={t('reportFocus')}>
              {active.alerts.length ? (
                <ul className="space-y-1">
                  {active.alerts.map((alert, i) => (
                    <li
                      key={i}
                      className="font-[weight:inherit] rounded-md bg-warning/10 px-2 py-1 text-label text-warning"
                    >
                      {alert}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('reportNoFocus')}
                </p>
              )}
            </ReportSection>

            <ReportSection title={t('reportSymptoms')}>
              {active.symptoms.length ? (
                <ul className="space-y-1">
                  {active.symptoms.map((item, i) => (
                    <li
                      key={i}
                      className="font-[weight:inherit] text-label leading-5 text-foreground"
                    >
                      {item.text}
                      <span className="ml-1.5 text-[11px] text-muted-foreground">
                        {formatTime(item.measuredAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('reportNoSymptoms')}
                </p>
              )}
            </ReportSection>

            {active.metrics.length ? (
              <ReportSection title={t('reportMetrics')}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {active.metrics.map((metric) => {
                    const def = HEALTH_METRIC_BY_KEY[metric.metric]
                    return (
                      <div key={metric.metric} className="rounded-md bg-muted/40 p-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-[weight:inherit] text-[11px] text-muted-foreground">
                            {def?.zhName ?? metric.metric}
                          </span>
                          {metric.status !== 'unknown' ? (
                            <Badge variant={statusVariant(metric.status)}>
                              {t(`status.${metric.status}`)}
                            </Badge>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-body font-semibold text-foreground">
                          {metric.value}
                          {metric.unit || def?.unit || ''}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ReportSection>
            ) : null}

            {active.profileNotes.length ? (
              <ReportSection title={t('reportProfile')}>
                <ul className="space-y-0.5">
                  {active.profileNotes.map((note, i) => (
                    <li
                      key={i}
                      className="font-[weight:inherit] text-label leading-5 text-muted-foreground"
                    >
                      {note}
                    </li>
                  ))}
                </ul>
              </ReportSection>
            ) : null}

            <ReportSection title={t('reportAdvice')}>
              <ul className="list-disc space-y-1 pl-4">
                {active.advice.map((tip, i) => (
                  <li
                    key={i}
                    className="font-[weight:inherit] text-label leading-5 text-foreground"
                  >
                    {tip}
                  </li>
                ))}
              </ul>
            </ReportSection>

            <p className="font-[weight:inherit] rounded-md bg-muted/40 px-2.5 py-1.5 text-[11px] leading-4 text-muted-foreground">
              {t('reportDisclaimer')}
            </p>

            {reports.length > 1 ? (
              <div className="space-y-1.5 border-t border-line-divider pt-3">
                <h3 className="font-[weight:inherit] text-label font-medium text-foreground">
                  {t('reportHistory')}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {reports.slice(0, 8).map((report) => (
                    <Button
                      key={report.id}
                      size="xs"
                      variant={report.id === active.id ? 'default' : 'outline'}
                      onClick={() => setSelectedId(report.id)}
                    >
                      {formatTime(report.createdAt)}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
