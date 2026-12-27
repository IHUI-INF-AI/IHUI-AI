// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 加密备份与多电脑同步面板（2026-12-21，对标 Magpie backup & sync）。
 * 口令加密（PBKDF2 + AES-256-GCM）导出/导入路由组与隐藏 auto 组；
 * 远端支持 WebDAV / S3 / Azure Blob / GitHub，可手动上传、拉取还原、测连通，并设定自动备份周期。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileKey, Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent, Input, Label, Switch } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { useConfirm } from '@/hooks/use-confirm'
import { BackupActionButtons } from './backup-action-buttons'
import { BackupConfigFields } from './backup-config-fields'
import {
  BACKUP_SETTINGS_KEY,
  type BackupProviderKey,
  type BackupSettingsView,
} from './backup-sync-config'

export function BackupSyncPanel() {
  const t = useTranslations('admin.relayBackupSync')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [provider, setProvider] = React.useState<BackupProviderKey>('none')
  const [config, setConfig] = React.useState<Record<string, string>>({})
  const [autoBackup, setAutoBackup] = React.useState(false)
  const [interval, setIntervalMinutes] = React.useState('1440')
  const [passphrase, setPassphrase] = React.useState('')

  const q = useQuery({
    queryKey: BACKUP_SETTINGS_KEY,
    queryFn: async () => {
      const r = await fetchApi<BackupSettingsView>('/api/admin/relay/backup/settings')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  React.useEffect(() => {
    const data = q.data
    if (!data) return
    setProvider(data.provider)
    const next: Record<string, string> = {}
    for (const [k, v] of Object.entries(data.config ?? {})) {
      if (typeof v === 'string') next[k] = v
    }
    setConfig(next)
    setAutoBackup(data.autoBackup)
    setIntervalMinutes(String(data.intervalMinutes))
  }, [q.data])

  const saveMut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<BackupSettingsView>('/api/admin/relay/backup/settings', {
        method: 'PUT',
        body: JSON.stringify({
          provider,
          config: { ...config, ...(passphrase ? { passphrase } : {}) },
          autoBackup,
          intervalMinutes: Number(interval) || 1440,
        }),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('saved'))
      void qc.invalidateQueries({ queryKey: BACKUP_SETTINGS_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
  })

  const actionMut = useMutation({
    mutationFn: async (action: 'upload' | 'download' | 'test' | 'export') => {
      if (action === 'download') {
        const ok = await confirm({
          title: t('restoreTitle'),
          description: t('restoreDesc'),
        })
        if (!ok) return null
      }
      const body = JSON.stringify({ passphrase: passphrase.trim() || undefined, mode: 'merge' })
      const r = await fetchApi<Record<string, unknown>>(`/api/admin/relay/backup/${action}`, {
        method: 'POST',
        body,
      })
      if (!r.success) throw apiFailureToError(r)
      return { action, data: r.data }
    },
    onSuccess: (res) => {
      if (!res) return
      void qc.invalidateQueries({ queryKey: BACKUP_SETTINGS_KEY })
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'routing-groups-view'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'routing-groups-admin'] })
      if (res.action === 'test') {
        toast.success(
          res.data['hasBackup'] ? t('testHas') : t('testNoFile'),
        )
      } else if (res.action === 'upload') {
        toast.success(t('uploaded', { bytes: String(res.data['bytes'] ?? 0) }))
      } else if (res.action === 'download') {
        toast.success(res.data['remoteEmpty'] ? t('remoteEmpty') : t('downloaded'))
      } else if (res.action === 'export' && res.data['envelope']) {
        const blob = new Blob([JSON.stringify(res.data['envelope'], null, 2)], {
          type: 'application/json',
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = String(res.data['filename'] ?? 'ihui-relay-backup.enc.json')
        a.click()
        URL.revokeObjectURL(url)
        toast.success(
          t('exported', { checksum: String(res.data['checksum'] ?? '').slice(0, 12) }),
        )
      }
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('actionFailed')),
  })

  const importFile = async (file: File) => {
    try {
      const envelope = JSON.parse(await file.text()) as unknown
      if (!passphrase.trim()) {
        toast.error(t('passphraseRequired'))
        return
      }
      const r = await fetchApi<{
        routingGroups: { created: number; updated: number; skipped: string[] }
      }>('/api/admin/relay/backup/import', {
        method: 'POST',
        body: JSON.stringify({ envelope, passphrase: passphrase.trim(), mode: 'merge' }),
      })
      if (!r.success) throw apiFailureToError(r)
      const skipped = r.data.routingGroups.skipped.length
      toast.success(
        t('imported', { created: r.data.routingGroups.created, updated: r.data.routingGroups.updated }) + (skipped ? t('skippedSuffix', { count: skipped }) : ''),
      )
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'routing-groups-view'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'routing-groups-admin'] })
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('importFailed'))
    }
  }

  const busy = actionMut.isPending

  return (
    <div className="space-y-3">
      <ConfirmDialogRenderer />
      <div>
        <h2 className="flex items-center gap-2 text-body font-medium">
          <FileKey className="h-4 w-4" aria-hidden />
          {t('title')}
        </h2>
        <p className="text-label text-muted-foreground">
          {t('desc')}
        </p>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {q.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('loading')}
            </div>
          ) : q.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
          ) : (
            <div className="space-y-3">
              <BackupConfigFields
                provider={provider}
                onProviderChange={setProvider}
                passphrase={passphrase}
                onPassphraseChange={setPassphrase}
                config={config}
                onConfigChange={(key, value) => setConfig((prev) => ({ ...prev, [key]: value }))}
              />

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-label" htmlFor="backup-auto">
                  <Switch id="backup-auto" checked={autoBackup} onCheckedChange={setAutoBackup} />
                  {t('autoBackup')}
                </label>
                <div className="flex items-center gap-2 text-label">
                  <Label htmlFor="backup-interval">{t('interval')}</Label>
                  <Input
                    id="backup-interval"
                    value={interval}
                    onChange={(e) => setIntervalMinutes(e.target.value)}
                    className="w-24"
                    inputMode="numeric"
                  />
                </div>
                <Button size="sm" disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
                  {saveMut.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : null}
                  {t('save')}
                </Button>
              </div>

              <BackupActionButtons
                busy={busy}
                onExport={() => actionMut.mutate('export')}
                onTest={() => actionMut.mutate('test')}
                onUpload={() => actionMut.mutate('upload')}
                onDownload={() => actionMut.mutate('download')}
                onFile={(file) => void importFile(file)}
              />

              <div className="rounded-md bg-muted/40 p-2 text-label text-muted-foreground">
                {q.data?.lastSyncAt ? (
                  <>
                    {t('lastSync', { time: new Date(q.data.lastSyncAt).toLocaleString('zh-CN') })}
                    <span
                      className={
                        q.data.lastSyncStatus === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }
                    >
                      {q.data.lastSyncStatus === 'ok' ? t('ok') : t('fail')}
                    </span>
                    {q.data.lastSyncMessage ? ` · ${q.data.lastSyncMessage}` : ''}
                  </>
                ) : (
                  t('noRecords')
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}