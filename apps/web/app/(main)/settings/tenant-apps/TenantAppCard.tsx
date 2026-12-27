// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Save } from 'lucide-react'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { SOURCE_KEYS, type PlatformMeta, type TenantApp } from './types'

interface Props {
  app: TenantApp
  meta: PlatformMeta
  busy: boolean
  secret: string
  onPatch: (patch: Partial<TenantApp>) => void
  onSecretChange: (value: string) => void
  onSave: () => void
  onRemove: () => void
}

export default function TenantAppCard({
  app,
  meta,
  busy,
  secret,
  onPatch,
  onSecretChange,
  onSave,
  onRemove,
}: Props) {
  const t = useTranslations('tenantApps')
  const label = t(meta.labelKey)
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-body">
          <span>{label}</span>
          <span className="text-label font-normal text-muted-foreground">
            {SOURCE_KEYS[app.source] ? t(SOURCE_KEYS[app.source]) : app.source}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Input
          value={app.appId}
          onChange={(e) => onPatch({ appId: e.target.value })}
          placeholder={meta.appIdLabel}
          aria-label={`${label} ${meta.appIdLabel}`}
        />
        <PasswordInput
          value={secret}
          onChange={(e) => onSecretChange(e.target.value)}
          placeholder={
            app.configured
              ? t('configuredPlaceholder', { mask: app.appSecretMasked })
              : 'App Secret'
          }
          aria-label={`${label} App Secret`}
        />
        {meta.extra.map((field) => {
          const fieldLabel = t(field.labelKey)
          return (
            <Input
              key={field.key}
              value={app.extra[field.key] ?? ''}
              onChange={(e) => onPatch({ extra: { ...app.extra, [field.key]: e.target.value } })}
              placeholder={fieldLabel}
              aria-label={`${label} ${fieldLabel}`}
            />
          )
        })}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button size="sm" onClick={onSave} disabled={busy}>
            {busy ? <Loading iconOnly size="md" className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span>{t('save')}</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => onPatch({ enabled: !app.enabled })}>
            <span>{app.enabled ? t('disable') : t('enable')}</span>
          </Button>
          {app.source === 'tenant' && (
            <RowDeleteButton
              size="sm"
              variant="outline"
              onClick={onRemove}
              disabled={busy}
              tone="default"
              iconClassName="h-4 w-4"
            >
              <span>{t('delete')}</span>
            </RowDeleteButton>
          )}
          <span className="text-label text-muted-foreground">
            {app.configured
              ? app.enabled
                ? t('enabledStatus')
                : t('disabledStatus')
              : t('unconfigured')}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
