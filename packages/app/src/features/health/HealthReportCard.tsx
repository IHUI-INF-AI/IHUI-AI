// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// AI 健康 · 自动生成的 AI 健康报告卡（复用 @ihui/ui-native Card / Badge / OptionChip 与既有样式档）。

import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Badge, Card, OptionChip } from '@ihui/ui-native'
import {
  HEALTH_METRIC_BY_KEY,
  type HealthMetricStatus,
  type HealthReport,
} from '@ihui/shared/health'
import { formatLocalDateTime } from '@ihui/shared/utils/date-utils'
import { Section } from '../../components/Section'
import { EmptyState } from '../../components/ScreenStates'
import type { AppThemeMode } from '../../theme/tokens'
import type { HealthStyles } from './health-styles'

interface HealthReportCardProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  locale: string
  colorScheme?: AppThemeMode
  reports: HealthReport[]
}

function statusLabel(t: HealthReportCardProps['t'], status: HealthMetricStatus): string {
  if (status === 'high') return t('health.reportStatusHigh')
  if (status === 'low') return t('health.reportStatusLow')
  if (status === 'normal') return t('health.reportStatusNormal')
  return ''
}

function statusVariant(status: HealthMetricStatus): 'destructive' | 'secondary' | 'outline' {
  if (status === 'high') return 'destructive'
  if (status === 'low') return 'secondary'
  return 'outline'
}

export function HealthReportCard({
  t,
  styles,
  locale,
  colorScheme = 'light',
  reports,
}: HealthReportCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const latestId = reports[0]?.id ?? null

  useEffect(() => {
    setSelectedId(null)
  }, [latestId])

  const active = reports.find((report) => report.id === selectedId) ?? reports[0] ?? null

  return (
    <Card style={styles.card} testID="health-report-card">
      <View style={styles.rowBetween}>
        <Text style={styles.subtitle}>{t('health.reportTitle')}</Text>
        {active ? (
          <Text style={styles.muted}>{formatLocalDateTime(active.createdAt, locale)}</Text>
        ) : null}
      </View>

      {!active ? (
        <EmptyState bare title={t('health.reportEmpty')} colorScheme={colorScheme} barePadding="sm" />
      ) : (
        <>
          <View style={styles.wrap}>
            <Badge
              label={t(active.kind === 'ai' ? 'health.reportKindAi' : 'health.reportKindLocal')}
              variant={active.kind === 'ai' ? 'default' : 'secondary'}
            />
            {active.structureName ? (
              <Badge
                label={`${t('health.reportStructure')} · ${active.structureName}`}
                variant="outline"
              />
            ) : null}
          </View>

          <Section colorScheme={colorScheme} style={styles.reportSection}>
            <Text style={styles.reportHeading}>{t('health.reportQuestion')}</Text>
            <Text style={styles.bodyText}>{active.question}</Text>
          </Section>

          {active.deep ? (
            <>
              <Section colorScheme={colorScheme} style={styles.reportSection}>
                <Text style={styles.reportHeading}>{t('health.reportAssessment')}</Text>
                <Text style={styles.bodyText}>{active.deep.summary}</Text>
              </Section>

              {active.deep.patternAnalysis.length ? (
                <Section colorScheme={colorScheme} style={styles.reportSection}>
                  <Text style={styles.reportHeading}>{t('health.reportPattern')}</Text>
                  {active.deep.patternAnalysis.map((item, index) => (
                    <Text key={`${index}-${item}`} style={styles.bodyText}>
                      · {item}
                    </Text>
                  ))}
                </Section>
              ) : null}

              {active.deep.possibleDirections.length ? (
                <Section colorScheme={colorScheme} style={styles.reportSection}>
                  <Text style={styles.reportHeading}>{t('health.reportDirections')}</Text>
                  {active.deep.possibleDirections.map((item, index) => (
                    <Text key={`${index}-${item.detail}`} style={styles.bodyText}>
                      {index + 1}. {item.title ? `【${item.title}】` : ''}
                      {item.detail}
                    </Text>
                  ))}
                </Section>
              ) : null}

              {active.deep.redFlags.length ? (
                <Section colorScheme={colorScheme} style={styles.reportSection}>
                  <Text style={styles.reportHeading}>{t('health.reportRedFlags')}</Text>
                  {active.deep.redFlags.map((flag, index) => (
                    <Text key={`${index}-${flag}`} style={styles.reportWarning}>
                      · {flag}
                    </Text>
                  ))}
                </Section>
              ) : null}

              {active.deep.actionPlan.length ? (
                <Section colorScheme={colorScheme} style={styles.reportSection}>
                  <Text style={styles.reportHeading}>{t('health.reportActionPlan')}</Text>
                  {active.deep.actionPlan.map((item, index) => (
                    <Text key={`${index}-${item.detail}`} style={styles.bodyText}>
                      {index + 1}. {item.title ? `【${item.title}】` : ''}
                      {item.detail}
                    </Text>
                  ))}
                </Section>
              ) : null}

              {active.deep.informationGaps.length ? (
                <Section colorScheme={colorScheme} style={styles.reportSection}>
                  <Text style={styles.reportHeading}>{t('health.reportInfoGaps')}</Text>
                  {active.deep.informationGaps.map((gap, index) => (
                    <Text key={`${index}-${gap}`} style={styles.muted}>
                      · {gap}
                    </Text>
                  ))}
                </Section>
              ) : null}

              {active.deep.doctorQuestions.length ? (
                <Section colorScheme={colorScheme} style={styles.reportSection}>
                  <Text style={styles.reportHeading}>{t('health.reportDoctorQuestions')}</Text>
                  {active.deep.doctorQuestions.map((q, index) => (
                    <Text key={`${index}-${q}`} style={styles.bodyText}>
                      {index + 1}. {q}
                    </Text>
                  ))}
                </Section>
              ) : null}
            </>
          ) : (
            <Section colorScheme={colorScheme} style={styles.reportSection}>
              <Text style={styles.reportHeading}>{t('health.reportAssessment')}</Text>
              <Text style={styles.bodyText}>{active.answer}</Text>
            </Section>
          )}

          <Section colorScheme={colorScheme} style={styles.reportSection}>
            <Text style={styles.reportHeading}>{t('health.reportFocus')}</Text>
            {active.alerts.length ? (
              active.alerts.map((alert, index) => (
                <Text key={`${index}-${alert}`} style={styles.reportWarning}>
                  · {alert}
                </Text>
              ))
            ) : (
              <Text style={styles.muted}>{t('health.reportNoFocus')}</Text>
            )}
          </Section>

          <Section colorScheme={colorScheme} style={styles.reportSection}>
            <Text style={styles.reportHeading}>{t('health.reportSymptoms')}</Text>
            {active.symptoms.length ? (
              active.symptoms.map((item, index) => (
                <View key={`${index}-${item.measuredAt}`} style={styles.reportSection}>
                  <Text style={styles.bodyText}>{item.text}</Text>
                  <Text style={styles.muted}>{formatLocalDateTime(item.measuredAt, locale)}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.muted}>{t('health.reportNoSymptoms')}</Text>
            )}
          </Section>

          {active.metrics.length ? (
            <Section colorScheme={colorScheme} surface="muted" style={styles.reportSection}>
              <Text style={styles.reportHeading}>{t('health.reportMetrics')}</Text>
              <View style={styles.reportMetricGrid}>
                {active.metrics.map((metric) => {
                  const def = HEALTH_METRIC_BY_KEY[metric.metric]
                  const label = statusLabel(t, metric.status)
                  return (
                    <View key={metric.metric} style={styles.reportMetricCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.muted}>{def?.zhName ?? metric.metric}</Text>
                        {label ? (
                          <Badge label={label} variant={statusVariant(metric.status)} />
                        ) : null}
                      </View>
                      <Text style={styles.metricValue}>
                        {metric.value}
                        {metric.unit || def?.unit || ''}
                      </Text>
                    </View>
                  )
                })}
              </View>
            </Section>
          ) : null}

          {active.profileNotes.length ? (
            <Section colorScheme={colorScheme} style={styles.reportSection}>
              <Text style={styles.reportHeading}>{t('health.reportProfile')}</Text>
              {active.profileNotes.map((note, index) => (
                <Text key={`${index}-${note}`} style={styles.muted}>
                  {note}
                </Text>
              ))}
            </Section>
          ) : null}

          {!active.deep ? (
            <Section colorScheme={colorScheme} style={styles.reportSection}>
              <Text style={styles.reportHeading}>{t('health.reportAdvice')}</Text>
              {active.advice.map((tip, index) => (
                <Text key={`${index}-${tip}`} style={styles.bodyText}>
                  · {tip}
                </Text>
              ))}
            </Section>
          ) : null}

          <Text style={styles.reportDisclaimer}>{t('health.reportDisclaimer')}</Text>

          {reports.length > 1 ? (
            <Section colorScheme={colorScheme} style={styles.reportHistory}>
              <Text style={styles.reportHeading}>{t('health.reportHistory')}</Text>
              <View style={styles.wrap}>
                {reports.slice(0, 8).map((report) => (
                  <OptionChip
                    key={report.id}
                    label={formatLocalDateTime(report.createdAt, locale)}
                    selected={report.id === active.id}
                    onPress={() => setSelectedId(report.id)}
                    variant="soft"
                    role="radio"
                  />
                ))}
              </View>
            </Section>
          ) : null}
        </>
      )}
    </Card>
  )
}
