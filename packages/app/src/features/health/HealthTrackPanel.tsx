// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · 指标跟踪面板：异常提示、最新指标、手动记录、最近记录（设备同步数据同一汇总口径）。

import { toFriendlyOr } from '@ihui/shared/utils'
import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { Input, OptionChip } from '@ihui/ui-native'
import { createHealthRecord, deleteHealthRecord, type HealthOverviewResult } from '@ihui/api-client'
import { HEALTH_METRICS, HEALTH_METRIC_BY_KEY, type HealthMetricKey } from '@ihui/shared/health'
import { formatLocalDateTime } from '@ihui/shared/utils/date-utils'
import type { OnToast } from '@ihui/types'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
import { EmptyState } from '../../components/ScreenStates'
import { useAppColorScheme } from '../../theme/color-scheme'
import type { DeviceHealthNative } from './health-device-sync'
import { HealthDeviceSyncPanel } from './HealthDeviceSyncPanel'
import type { HealthStyles } from './health-styles'

interface HealthTrackPanelProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  locale: string
  overview: HealthOverviewResult
  deviceHealthNative?: DeviceHealthNative | null
  onReload: () => Promise<void>
  onToast?: OnToast
  onConfirm?: (title: string, message: string, confirmText: string) => Promise<boolean>
}

function recordText(
  metric: string,
  value: number | null,
  valueText: string | null,
  unit: string,
): string {
  const def = HEALTH_METRIC_BY_KEY[metric as HealthMetricKey]
  if (def?.text || value === null) return valueText ?? ''
  return `${value}${unit || def?.unit || ''}`
}

export function HealthTrackPanel({
  t,
  styles,
  locale,
  overview,
  deviceHealthNative,
  onReload,
  onToast,
  onConfirm,
}: HealthTrackPanelProps) {
  const colorScheme = useAppColorScheme()
  const [metric, setMetric] = useState<HealthMetricKey>('weight')
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [toastError, setToastError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const def = HEALTH_METRIC_BY_KEY[metric]
  const latestMetrics = useMemo(
    () => overview.summary.metrics.filter((m) => m.latest !== null),
    [overview.summary.metrics],
  )
  const recentRecords = useMemo(
    () =>
      [...overview.records]
        .sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime())
        .slice(0, 12),
    [overview.records],
  )

  const handleSave = async () => {
    const trimmed = value.trim()
    if (!trimmed) {
      setFieldError(t('health.valueRequired'))
      return
    }
    let payloadValue: number | null = null
    if (!def.text) {
      const num = Number(trimmed.replace(',', '.'))
      if (!Number.isFinite(num)) {
        setFieldError(t('health.valueInvalid'))
        return
      }
      payloadValue = num
    }
    setSaving(true)
    setFieldError(null)
    setToastError(null)
    try {
      const res = await createHealthRecord({
        metric,
        value: payloadValue,
        valueText: def.text ? trimmed : null,
        measuredAt: new Date().toISOString(),
        source: 'manual',
      })
      if (!res.success) {
        setToastError(res.error || t('health.saveFail'))
        return
      }
      setValue('')
      onToast?.(t('health.saveSuccess'))
      await onReload()
    } catch (err) {
      setToastError(toFriendlyOr(err, t('health.saveFail')))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (onConfirm) {
      const ok = await onConfirm(
        t('health.deleteConfirmTitle'),
        t('health.deleteConfirmBody'),
        t('health.delete'),
      )
      if (!ok) return
    }
    setDeletingId(id)
    setToastError(null)
    try {
      const res = await deleteHealthRecord(id)
      if (!res.success) {
        setToastError(res.error || t('health.deleteFail'))
        return
      }
      await onReload()
    } catch (err) {
      setToastError(toFriendlyOr(err, t('health.deleteFail')))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.subtitle}>{t('health.alertsTitle')}</Text>
      {overview.summary.alerts.length === 0 ? (
        <Text style={styles.muted}>{t('health.noAlerts')}</Text>
      ) : (
        overview.summary.alerts.map((a) => (
          <Text key={`${a.metric}-${a.text}`} style={styles.bodyText}>
            {`· ${a.text}`}
          </Text>
        ))
      )}

      <Text style={styles.subtitle}>{t('health.metricsTitle')}</Text>
      {latestMetrics.length === 0 ? (
        <EmptyState bare title={t('health.emptyTrack')} colorScheme={colorScheme} barePadding="sm" />
      ) : (
        latestMetrics.map((m) => {
          const mdef = HEALTH_METRIC_BY_KEY[m.metric as HealthMetricKey]
          const latest = m.latest
          if (!latest) return null
          return (
            <View key={m.metric} style={styles.recordRow}>
              <View style={styles.spacer}>
                <Text style={styles.bodyText}>{mdef?.zhName ?? m.metric}</Text>
                <Text style={styles.muted}>{formatLocalDateTime(latest.measuredAt, locale)}</Text>
              </View>
              <Text style={mdef?.text || latest.value === null ? styles.metricTextValue : styles.metricValue}>
                {recordText(m.metric, latest.value, latest.valueText, latest.unit)}
              </Text>
            </View>
          )
        })
      )}

      <Text style={styles.subtitle}>{t('health.addTitle')}</Text>
      <View style={styles.wrap}>
        {HEALTH_METRICS.map((item) => (
          <OptionChip
            key={item.key}
            label={item.zhName}
            selected={item.key === metric}
            onPress={() => {
              setMetric(item.key)
              setValue('')
              setFieldError(null)
            }}
            variant="soft"
            role="radio"
          />
        ))}
      </View>
      <Input
        style={styles.input}
        value={value}
        onChangeText={(text: string) => {
          setValue(text)
          setFieldError(null)
        }}
        placeholder={def.placeholder ?? t('health.valuePlaceholder', { unit: def.unit })}
        keyboardType={def.text ? 'default' : 'decimal-pad'}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <FieldError colorScheme={colorScheme} message={fieldError} />
      <OptionChip
        label={saving ? t('health.saving') : t('health.save')}
        selected
        onPress={() => {
          if (!saving) void handleSave()
        }}
        role="button"
      />

      <Text style={styles.subtitle}>{t('health.recordsTitle')}</Text>
      {recentRecords.length === 0 ? (
        <EmptyState bare title={t('health.emptyTrack')} colorScheme={colorScheme} barePadding="sm" />
      ) : (
        recentRecords.map((r) => (
          <View key={r.id} style={styles.recordRow}>
            <View style={styles.spacer}>
              <Text style={styles.bodyText}>
                {HEALTH_METRIC_BY_KEY[r.metric as HealthMetricKey]?.zhName ?? r.metric} ·{' '}
                {recordText(r.metric, r.value, r.valueText, r.unit)}
              </Text>
              <Text style={styles.muted}>
                {formatLocalDateTime(r.measuredAt, locale)}
                {r.source === 'manual'
                  ? ` · ${t('health.sourceManual')}`
                  : r.source === 'ai_chat'
                    ? ` · ${t('health.sourceAiChat')}`
                    : ` · ${t('health.sourceDevice')}`}
              </Text>
            </View>
            <OptionChip
              label={deletingId === r.id ? '…' : t('health.delete')}
              onPress={() => {
                if (deletingId === null) void handleDelete(r.id)
              }}
              variant="outline"
            />
          </View>
        ))
      )}
      <HealthDeviceSyncPanel
        t={t}
        styles={styles}
        native={deviceHealthNative}
        onReload={onReload}
      />
      <ErrorToast message={toastError} />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠