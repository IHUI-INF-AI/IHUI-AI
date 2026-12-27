// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { CheckCircle2, Cloud, RefreshCw } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Button, Switch } from '@ihui/ui-react'
import type { DockBrowserSyncController, DockSyncErrorCode } from '@/hooks/use-dock-browser-sync'

type Translate = (key: string, values?: Record<string, string | number>) => string

const ERROR_KEYS: Record<DockSyncErrorCode, string> = {
  not_desktop: 'settingsSyncErrDesktop',
  unauthorized: 'settingsSyncErrAuth',
  network: 'settingsSyncErrNetwork',
  conflict: 'settingsSyncErrConflict',
  apply_failed: 'settingsSyncErrApply',
  unknown: 'settingsSyncErrUnknown',
}

interface DockSyncPanelProps {
  t: Translate
  controller: DockBrowserSyncController
}

/** 设置弹层内的账号同步区：自动同步开关、立即同步按钮与状态提示。 */
export function DockSyncPanel({ t, controller }: DockSyncPanelProps) {
  const { state, errorCode, lastSyncedAt, enabled, setEnabled, syncNow } = controller
  const signedOut = state === 'signed_out'
  const syncing = state === 'syncing'
  const statusText = signedOut
    ? t('settingsSyncSignedOut')
    : syncing
      ? t('settingsSyncSyncing')
      : state === 'error'
        ? t(ERROR_KEYS[errorCode ?? 'unknown'])
        : state === 'synced' && lastSyncedAt
          ? t('settingsSyncSyncedAt', {
              time: new Intl.DateTimeFormat(undefined, {
                month: 'numeric',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(lastSyncedAt)),
            })
          : t('settingsSyncIdle')

  return (
    <div className="pt-3" data-testid="dock-sync-panel">
      <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
        <Cloud aria-hidden="true" className="h-3.5 w-3.5" />
        {t('settingsSyncTitle')}
      </div>
      <div className="mt-2 flex items-start justify-between gap-3">
        <div>
          <label htmlFor="dock-set-sync-enabled" className="text-label font-medium text-foreground">
            {t('settingsSyncEnabled')}
          </label>
          <div className="mt-0.5 text-size-badge text-muted-foreground">
            {t('settingsSyncEnabledHint')}
          </div>
        </div>
        <Switch
          id="dock-set-sync-enabled"
          checked={enabled}
          disabled={signedOut}
          onCheckedChange={setEnabled}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="2xs"
          variant="tertiary"
          disabled={signedOut || syncing}
          onClick={() => void syncNow()}
          className="gap-1"
        >
          <RefreshCw
            aria-hidden="true"
            className={syncing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
          />
          {syncing ? t('settingsSyncSyncing') : t('settingsSyncNow')}
        </Button>
        <span
          role="status"
          aria-live="polite"
          data-testid="dock-sync-status"
          className={
            state === 'error'
              ? 'flex items-center gap-1 text-size-badge text-destructive'
              : 'flex items-center gap-1 text-size-badge text-muted-foreground'
          }
        >
          {state === 'error' ? (
            <AlertCircle aria-hidden="true" className="h-3 w-3" />
          ) : state === 'synced' ? (
            <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
          ) : null}
          {statusText}
        </span>
      </div>
      <div className="mt-1 text-size-badge text-muted-foreground">{t('settingsSyncHint')}</div>
    </div>
  )
}
