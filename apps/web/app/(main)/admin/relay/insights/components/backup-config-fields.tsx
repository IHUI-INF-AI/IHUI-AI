// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 加密备份远端配置字段（2026-12-21）：远端类型选择 + 口令 + 按类型动态渲染连接字段。 */
import { useTranslations } from 'next-intl'
import { Input, Label, NativeSelect } from '@ihui/ui-react'
import {
  BACKUP_PROVIDER_FIELDS,
  BACKUP_PROVIDER_LABEL_KEYS,
  type BackupProviderKey,
} from './backup-sync-config'

export function BackupConfigFields({
  provider,
  onProviderChange,
  passphrase,
  onPassphraseChange,
  config,
  onConfigChange,
}: {
  provider: BackupProviderKey
  onProviderChange: (provider: BackupProviderKey) => void
  passphrase: string
  onPassphraseChange: (value: string) => void
  config: Record<string, string>
  onConfigChange: (key: string, value: string) => void
}) {
  const t = useTranslations('admin.relayBackupForm')
  const fields = provider === 'none' ? [] : BACKUP_PROVIDER_FIELDS[provider]
  return (
    <div className="space-y-2">
      <div className="grid gap-2 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="backup-provider">{t('providerLabel')}</Label>
          <NativeSelect
            id="backup-provider"
            value={provider}
            onChange={(e) => onProviderChange(e.target.value as BackupProviderKey)}
            className="h-9 w-full rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
          >
            {(Object.keys(BACKUP_PROVIDER_LABEL_KEYS) as BackupProviderKey[]).map((p) => (
              <option key={p} value={p}>
                {t(BACKUP_PROVIDER_LABEL_KEYS[p])}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label htmlFor="backup-passphrase">{t('passphraseLabel')}</Label>
          <Input
            id="backup-passphrase"
            type="password"
            value={passphrase}
            onChange={(e) => onPassphraseChange(e.target.value)}
            placeholder={t('passphrasePlaceholder')}
            autoComplete="new-password"
          />
        </div>
      </div>
      {fields.length > 0 ? (
        <div className="grid gap-2 md:grid-cols-2">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <Label htmlFor={`backup-${f.key}`}>{t(f.labelKey)}</Label>
              <Input
                id={`backup-${f.key}`}
                type={f.secret ? 'password' : 'text'}
                value={config[f.key] ?? ''}
                placeholder={f.placeholder}
                onChange={(e) => onConfigChange(f.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
