// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { Input, Label, Switch } from '@ihui/ui-react'
import type { OtelSettings } from './observability-types'

interface ObservabilityFieldsProps {
  form: OtelSettings
  onPatch: (next: Partial<OtelSettings>) => void
}

export function ObservabilityFields({ form, onPatch }: ObservabilityFieldsProps) {
  const t = useTranslations('admin.relayObservabilityFields')
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="otel-endpoint">
            {t('endpointLabel')}
          </Label>
          <Input
            id="otel-endpoint"
            value={form.endpoint}
            onChange={(e) => onPatch({ endpoint: e.target.value })}
            placeholder="http://localhost:4318"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="otel-headers">{t('headersLabel')}</Label>
          <textarea
            id="otel-headers"
            value={form.headers}
            onChange={(e) => onPatch({ headers: e.target.value })}
            placeholder="Authorization=Bearer%20token"
            rows={2}
            className="w-full rounded-md bg-background px-2 py-1.5 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          />
        </div>
      </div>

      <div className="grid gap-2 text-label md:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>{t('enable')}</span>
          <Switch
            checked={form.enabled}
            onCheckedChange={(on) => onPatch({ enabled: on })}
            aria-label={t('enableAria')}
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>{t('metrics')}</span>
          <Switch
            checked={form.metrics}
            onCheckedChange={(on) => onPatch({ metrics: on })}
            aria-label={t('metricsAria')}
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>{t('sessions')}</span>
          <Switch
            checked={form.sessions}
            onCheckedChange={(on) => onPatch({ sessions: on })}
            aria-label={t('sessionsAria')}
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2">
          <span>{t('bodies')}</span>
          <Switch
            checked={form.bodies}
            onCheckedChange={(on) => onPatch({ bodies: on })}
            aria-label={t('bodiesAria')}
          />
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xs bg-muted/40 p-2 md:col-span-2">
          <span>{t('whole')}</span>
          <Switch
            checked={form.bodiesWhole}
            onCheckedChange={(on) => onPatch({ bodiesWhole: on })}
            disabled={!form.bodies}
            aria-label={t('wholeAria')}
          />
        </div>
      </div>
    </>
  )
}