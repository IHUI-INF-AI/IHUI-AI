// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 加密备份与多电脑同步面板的配置常量（2026-12-21）。 */

export type BackupProviderKey = 'none' | 'webdav' | 's3' | 'azure' | 'github'

export interface BackupSettingsView {
  provider: BackupProviderKey
  config: Record<string, unknown>
  autoBackup: boolean
  intervalMinutes: number
  lastSyncAt: string | null
  lastSyncStatus: string | null
  lastSyncMessage: string | null
}

interface BackupFieldDef {
  key: string
  labelKey: string
  placeholder?: string
  secret?: boolean
}

export const BACKUP_SETTINGS_KEY = ['admin', 'relay', 'backup-settings'] as const

export const BACKUP_PROVIDER_LABEL_KEYS: Record<BackupProviderKey, string> = {
  none: 'providerNone',
  webdav: 'providerWebdav',
  s3: 'providerS3',
  azure: 'providerAzure',
  github: 'providerGithub',
}

export const BACKUP_PROVIDER_FIELDS: Record<
  Exclude<BackupProviderKey, 'none'>,
  BackupFieldDef[]
> = {
  webdav: [
    { key: 'url', labelKey: 'fWebdavUrl', placeholder: 'https://dav.example.com/backups' },
    { key: 'username', labelKey: 'fUsername' },
    { key: 'password', labelKey: 'fPassword', secret: true },
    { key: 'path', labelKey: 'fPath', placeholder: 'ihui-relay-backup.enc.json' },
  ],
  s3: [
    { key: 'endpoint', labelKey: 'fEndpoint', placeholder: 'https://s3.amazonaws.com' },
    { key: 'region', labelKey: 'fRegion', placeholder: 'us-east-1' },
    { key: 'bucket', labelKey: 'fBucket' },
    { key: 'key', labelKey: 'fObjectKey', placeholder: 'ihui-relay-backup.enc.json' },
    { key: 'accessKeyId', labelKey: 'fAccessKeyId' },
    { key: 'secretAccessKey', labelKey: 'fSecretAccessKey', secret: true },
  ],
  azure: [
    { key: 'account', labelKey: 'fAccount' },
    { key: 'container', labelKey: 'fContainer' },
    { key: 'blob', labelKey: 'fBlob', placeholder: 'ihui-relay-backup.enc.json' },
    { key: 'sasToken', labelKey: 'fSasToken', secret: true },
  ],
  github: [
    { key: 'owner', labelKey: 'fOwner' },
    { key: 'repo', labelKey: 'fRepo' },
    { key: 'path', labelKey: 'fPath', placeholder: 'relay/ihui-relay-backup.enc.json' },
    { key: 'branch', labelKey: 'fBranch', placeholder: 'main' },
    { key: 'token', labelKey: 'fToken', secret: true },
  ],
}