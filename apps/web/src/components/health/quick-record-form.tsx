// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDateTimeLocalInput } from '@/lib/format'

// 健康板块 · 快速录入一条健康指标（手动记录，写入 /api/health/records）。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Input, Loading, Button, NativeSelect } from '@ihui/ui-react'
import { createHealthRecord } from '@ihui/api-client'
import { HEALTH_METRICS, HEALTH_METRIC_BY_KEY, type HealthMetricKey } from '@ihui/shared/health'

interface QuickRecordFormProps {
  onCreated: () => void
}

function nowLocalInput(): string {
  return formatDateTimeLocalInput(new Date())
}

const FIELD_CLASS =
  'h-8 w-full rounded-md border border-line-container bg-background px-2 text-xs text-foreground shadow-none outline-none focus:border-line-focus focus-visible:outline-none'

export function QuickRecordForm({ onCreated }: QuickRecordFormProps) {
  const t = useTranslations('healthPage')
  const [metric, setMetric] = React.useState<HealthMetricKey>('blood_glucose')
  const [value, setValue] = React.useState('')
  const [text, setText] = React.useState('')
  const [measuredAt, setMeasuredAt] = React.useState(nowLocalInput)
  const [note, setNote] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState('')
  const def = HEALTH_METRIC_BY_KEY[metric]

  const submit = async () => {
    setError('')
    if (def.text) {
      if (!text.trim()) {
        setError(t('recordFailed'))
        return
      }
    } else if (!value.trim() || !Number.isFinite(Number(value))) {
      setError(t('recordFailed'))
      return
    }
    setSaving(true)
    try {
      const res = await createHealthRecord({
        metric,
        value: def.text ? null : Number(value),
        valueText: def.text ? text.trim() : null,
        measuredAt: measuredAt ? new Date(measuredAt).toISOString() : new Date().toISOString(),
        note: note.trim() || null,
      })
      if (!res.success) {
        setError(res.error || t('recordFailed'))
        return
      }
      toast.success(t('recordSaved'))
      setValue('')
      setText('')
      setNote('')
      onCreated()
    } catch (e) {
      setError(toFriendlyOr(e, t('recordFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <NativeSelect
          aria-label={t('metricLabel')}
          value={metric}
          onChange={(e) => setMetric(e.target.value as HealthMetricKey)}
          className={FIELD_CLASS}
        >
          {HEALTH_METRICS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.zhName}
              {m.unit ? `（${m.unit}）` : ''}
            </option>
          ))}
        </NativeSelect>
        {def.text ? (
          <Input
            aria-label={t('valueLabel')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={def.placeholder ?? t('valueLabel')}
            className={`${FIELD_CLASS} col-span-3`}
          />
        ) : (
          <input
            aria-label={t('valueLabel')}
            type="number"
            step={def.step ?? 'any'}
            min={def.min ?? undefined}
            max={def.max ?? undefined}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={`${t('valueLabel')}${def.unit ? `（${def.unit}）` : ''}`}
            className={FIELD_CLASS}
          />
        )}
        {def.text ? null : (
          <>
            <input
              aria-label={t('timeLabel')}
              type="datetime-local"
              value={measuredAt}
              onChange={(e) => setMeasuredAt(e.target.value)}
              className={FIELD_CLASS}
            />
            <Input
              aria-label={t('noteLabel')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('notePlaceholder')}
              className={FIELD_CLASS}
            />
          </>
        )}
      </div>
      {def.text ? (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <input
            aria-label={t('timeLabel')}
            type="datetime-local"
            value={measuredAt}
            onChange={(e) => setMeasuredAt(e.target.value)}
            className={FIELD_CLASS}
          />
          <Input
            aria-label={t('noteLabel')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('notePlaceholder')}
            className={`${FIELD_CLASS} col-span-3`}
          />
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <span className="font-[weight:inherit] text-label text-destructive">{error}</span>
        <Button size="sm" disabled={saving} onClick={() => void submit()}>
          {saving ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          {saving ? t('saving') : t('saveRecord')}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
