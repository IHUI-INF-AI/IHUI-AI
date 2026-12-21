// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

// 健康板块 · AI 健康报告卡：直接复用全站 Card / Button 体系，不新增独立视觉规范。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FileText, TriangleAlert } from 'lucide-react'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Section,
  SelectableChip,
  StatCard,
  StatGrid,
} from '@ihui/ui-react'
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

function metricVariant(status: HealthMetricStatus): 'default' | 'danger' | 'warning' {
  if (status === 'high') return 'danger'
  if (status === 'low') return 'warning'
  return 'default'
}

/** 报告内分区统一使用全站 Section + CardTitle，不另立标题/容器样式。 */
function ReportSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Section aria-label={title} className="gap-1.5">
      <CardTitle className="text-label font-medium text-muted-foreground">{title}</CardTitle>
      {children}
    </Section>
  )
}

export function HealthReportCard({ reports }: HealthReportCardProps) {
  const t = useTranslations('healthPage')
  const statusLabel = (status: string) =>
    status === 'normal'
      ? t('status.normal')
      : status === 'low'
        ? t('status.low')
        : status === 'high'
          ? t('status.high')
          : t('status.unknown')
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

            {active.deep ? (
              <>
                <ReportSection title={t('reportAssessment')}>
                  <p className="font-[weight:inherit] whitespace-pre-wrap text-label leading-5 text-foreground">
                    {active.deep.summary}
                  </p>
                </ReportSection>

                {active.deep.patternAnalysis.length ? (
                  <ReportSection title={t('reportPattern')}>
                    <ul className="list-disc space-y-1 pl-4">
                      {active.deep.patternAnalysis.map((item, i) => (
                        <li
                          key={i}
                          className="font-[weight:inherit] text-label leading-5 text-foreground"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </ReportSection>
                ) : null}

                {active.deep.possibleDirections.length ? (
                  <ReportSection title={t('reportDirections')}>
                    <ul className="space-y-1.5">
                      {active.deep.possibleDirections.map((item, i) => (
                        <li
                          key={i}
                          className="font-[weight:inherit] text-label leading-5 text-foreground"
                        >
                          {item.title ? <span className="font-medium">{item.title}：</span> : null}
                          {item.detail}
                        </li>
                      ))}
                    </ul>
                  </ReportSection>
                ) : null}

                {active.deep.redFlags.length ? (
                  <ReportSection title={t('reportRedFlags')}>
                    <div className="flex items-start gap-1.5 rounded-lg bg-warning/10 px-3 py-2 text-label leading-5 text-warning">
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      <ul className="space-y-1">
                        {active.deep.redFlags.map((flag, i) => (
                          <li key={i} className="font-[weight:inherit]">
                            {flag}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </ReportSection>
                ) : null}

                {active.deep.actionPlan.length ? (
                  <ReportSection title={t('reportActionPlan')}>
                    <ol className="list-decimal space-y-1.5 pl-4">
                      {active.deep.actionPlan.map((item, i) => (
                        <li
                          key={i}
                          className="font-[weight:inherit] text-label leading-5 text-foreground"
                        >
                          {item.title ? <span className="font-medium">{item.title}：</span> : null}
                          {item.detail}
                        </li>
                      ))}
                    </ol>
                  </ReportSection>
                ) : null}

                {active.deep.informationGaps.length ? (
                  <ReportSection title={t('reportInfoGaps')}>
                    <ul className="space-y-1">
                      {active.deep.informationGaps.map((gap, i) => (
                        <li
                          key={i}
                          className="font-[weight:inherit] text-label leading-5 text-muted-foreground"
                        >
                          · {gap}
                        </li>
                      ))}
                    </ul>
                  </ReportSection>
                ) : null}

                {active.deep.doctorQuestions.length ? (
                  <ReportSection title={t('reportDoctorQuestions')}>
                    <ol className="list-decimal space-y-1 pl-4">
                      {active.deep.doctorQuestions.map((q, i) => (
                        <li
                          key={i}
                          className="font-[weight:inherit] text-label leading-5 text-foreground"
                        >
                          {q}
                        </li>
                      ))}
                    </ol>
                  </ReportSection>
                ) : null}
              </>
            ) : (
              <ReportSection title={t('reportAssessment')}>
                <p className="font-[weight:inherit] whitespace-pre-wrap text-label leading-5 text-foreground">
                  {active.answer}
                </p>
              </ReportSection>
            )}

            <ReportSection title={t('reportFocus')}>
              {active.alerts.length ? (
                <div className="flex items-start gap-1.5 rounded-lg bg-warning/10 px-3 py-2 text-label leading-5 text-warning">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <ul className="space-y-1">
                    {active.alerts.map((alert, i) => (
                      <li key={i} className="font-[weight:inherit]">
                        {alert}
                      </li>
                    ))}
                  </ul>
                </div>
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
              <Section surface="muted" aria-label={t('reportMetrics')} className="gap-2">
                <CardTitle className="text-label font-medium text-muted-foreground">
                  {t('reportMetrics')}
                </CardTitle>
                <StatGrid cols={2}>
                  {active.metrics.map((metric) => {
                    const def = HEALTH_METRIC_BY_KEY[metric.metric]
                    return (
                      <StatCard
                        key={metric.metric}
                        variant={metricVariant(metric.status)}
                        label={
                          <span className="flex w-full items-center justify-between gap-1">
                            <span className="font-[weight:inherit]">
                              {def?.zhName ?? metric.metric}
                            </span>
                            {metric.status !== 'unknown' ? (
                              <Badge variant={statusVariant(metric.status)}>
                                {statusLabel(metric.status)}
                              </Badge>
                            ) : null}
                          </span>
                        }
                        value={metric.value}
                        hint={metric.unit || def?.unit || ''}
                      />
                    )
                  })}
                </StatGrid>
              </Section>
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

            {!active.deep ? (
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
            ) : null}

            <CardDescription className="font-[weight:inherit] rounded-lg bg-muted/40 px-3 py-2 text-label leading-5">
              {t('reportDisclaimer')}
            </CardDescription>

            {reports.length > 1 ? (
              <div className="space-y-1.5 pt-3">
                <CardTitle className="text-label font-medium text-muted-foreground">
                  {t('reportHistory')}
                </CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  {reports.slice(0, 8).map((report) => (
                    <SelectableChip
                      key={report.id}
                      size="sm"
                      variant="outline"
                      selected={report.id === active.id}
                      onClick={() => setSelectedId(report.id)}
                    >
                      {formatTime(report.createdAt)}
                    </SelectableChip>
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
