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

export interface BackupFieldDef {
  key: string
  label: string
  placeholder?: string
  secret?: boolean
}

export const BACKUP_SETTINGS_KEY = ['admin', 'relay', 'backup-settings'] as const

export const BACKUP_PROVIDER_LABELS: Record<BackupProviderKey, string> = {
  none: '不配置远端（仅本地文件导出/导入）',
  webdav: 'WebDAV',
  s3: 'Amazon S3 / 兼容 S3',
  azure: 'Azure Blob（SAS）',
  github: 'GitHub 仓库文件',
}

export const BACKUP_PROVIDER_FIELDS: Record<
  Exclude<BackupProviderKey, 'none'>,
  BackupFieldDef[]
> = {
  webdav: [
    { key: 'url', label: '服务地址', placeholder: 'https://dav.example.com/backups' },
    { key: 'username', label: '用户名' },
    { key: 'password', label: '密码', secret: true },
    { key: 'path', label: '文件路径', placeholder: 'ihui-relay-backup.enc.json' },
  ],
  s3: [
    { key: 'endpoint', label: 'Endpoint', placeholder: 'https://s3.amazonaws.com' },
    { key: 'region', label: 'Region', placeholder: 'us-east-1' },
    { key: 'bucket', label: 'Bucket' },
    { key: 'key', label: '对象 Key', placeholder: 'ihui-relay-backup.enc.json' },
    { key: 'accessKeyId', label: 'Access Key ID' },
    { key: 'secretAccessKey', label: 'Secret Access Key', secret: true },
  ],
  azure: [
    { key: 'account', label: '存储账号' },
    { key: 'container', label: '容器名' },
    { key: 'blob', label: 'Blob 文件名', placeholder: 'ihui-relay-backup.enc.json' },
    { key: 'sasToken', label: 'SAS Token', secret: true },
  ],
  github: [
    { key: 'owner', label: 'Owner' },
    { key: 'repo', label: 'Repo' },
    { key: 'path', label: '文件路径', placeholder: 'relay/ihui-relay-backup.enc.json' },
    { key: 'branch', label: '分支（可空）', placeholder: 'main' },
    { key: 'token', label: '访问令牌', secret: true },
  ],
}
