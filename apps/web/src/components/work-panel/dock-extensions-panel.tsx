// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { AppWindow, FolderPlus, Puzzle, Settings } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Switch, Tooltip } from '@ihui/ui-react'
import {
  addDockedBrowserExtension,
  getDockedBrowserExtensions,
  openDockedBrowserExtensionPage,
  pickDirectory,
  removeDockedBrowserExtension,
  setDockedBrowserExtensionEnabled,
  type DockExtensionInfo,
} from '@/lib/tauri-bridge'
import { notifyDockExtensionsChanged } from './dock-extension-events'

type Translate = (key: string, values?: Record<string, string | number>) => string

interface DockExtensionsPanelProps {
  t: Translate
  onCountChange?: (count: number) => void
}

/** 停靠浏览器的 Chromium 扩展管理：从本地文件夹导入、启用/停用与移除。 */
export function DockExtensionsPanel({ t, onCountChange }: DockExtensionsPanelProps) {
  const [items, setItems] = React.useState<DockExtensionInfo[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [importing, setImporting] = React.useState(false)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [openingKey, setOpeningKey] = React.useState<string | null>(null)

  const refresh = React.useCallback(async () => {
    setLoading(true)
    const res = await getDockedBrowserExtensions()
    setLoading(false)
    if (res.error) {
      setError(res.error)
      setItems([])
      onCountChange?.(0)
      return
    }
    setError(null)
    setItems(res.items)
    onCountChange?.(res.items.length)
  }, [onCountChange])

  React.useEffect(() => {
    void refresh()
  }, [refresh])

  const handleImport = async () => {
    if (importing || busyId) return
    const folder = await pickDirectory()
    if (!folder) return
    setImporting(true)
    const res = await addDockedBrowserExtension(folder)
    setImporting(false)
    if (res.error) {
      toast.error(t('extensionsAddFailed', { error: res.error }))
      return
    }
    const name = res.info?.name || folder
    toast.success(t('extensionsAdded', { name }))
    notifyDockExtensionsChanged()
    await refresh()
  }

  const handleToggle = async (ext: DockExtensionInfo, enabled: boolean) => {
    if (busyId || importing) return
    setBusyId(ext.id)
    const err = await setDockedBrowserExtensionEnabled(ext.id, enabled)
    setBusyId(null)
    if (err) {
      toast.error(t('extensionsToggleFailed', { error: err }))
      return
    }
    setItems((prev) => prev.map((item) => (item.id === ext.id ? { ...item, enabled } : item)))
    notifyDockExtensionsChanged()
    toast.success(
      t(enabled ? 'extensionsEnabledToast' : 'extensionsDisabledToast', { name: ext.name }),
    )
  }

  const handleRemove = async (ext: DockExtensionInfo) => {
    if (busyId || importing) return
    setBusyId(ext.id)
    const err = await removeDockedBrowserExtension(ext.id)
    setBusyId(null)
    if (err) {
      toast.error(t('extensionsRemoveFailed', { error: err }))
      return
    }
    toast.success(t('extensionsRemovedToast', { name: ext.name }))
    notifyDockExtensionsChanged()
    await refresh()
  }

  const handleOpenPage = async (ext: DockExtensionInfo, kind: 'popup' | 'options') => {
    if (busyId || importing || openingKey) return
    const key = `${ext.id}:${kind}`
    setOpeningKey(key)
    const err = await openDockedBrowserExtensionPage(ext.id, kind)
    setOpeningKey(null)
    if (err) toast.error(t('extensionsOpenPageFailed', { error: err }))
  }

  const disabled = importing || busyId !== null || openingKey !== null

  return (
    <div className="space-y-2" data-testid="dock-extensions-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
            <Puzzle aria-hidden="true" className="h-3.5 w-3.5" />
            {t('extensionsHeading')}
          </div>
          <div className="mt-0.5 text-size-caption leading-relaxed text-muted-foreground">
            {t('extensionsHint')}
          </div>
        </div>
        <Button
          type="button"
          size="2xs"
          variant="tertiary"
          className="shrink-0 gap-1"
          disabled={disabled}
          onClick={() => void handleImport()}
        >
          <FolderPlus aria-hidden="true" className="h-3.5 w-3.5" />
          {importing ? t('extensionsImporting') : t('extensionsImport')}
        </Button>
      </div>

      {loading ? (
        <div className="px-2 py-8 text-center text-label text-muted-foreground">
          {t('extensionsLoading')}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-2 px-2 py-6 text-center">
          <div className="text-label text-danger">{t('extensionsLoadFailed', { error })}</div>
          <Button type="button" size="2xs" variant="tertiary" onClick={() => void refresh()}>
            {t('extensionsRetry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="px-2 py-8 text-center text-label text-muted-foreground">
          {t('extensionsEmpty')}
        </div>
      ) : (
        <div className="space-y-0.5">
          {items.map((ext) => {
            const rowBusy = busyId === ext.id
            return (
              <div
                key={ext.id}
                className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted/40"
              >
                <div
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
                >
                  {ext.iconDataUrl ? (
                    <img
                      src={ext.iconDataUrl}
                      alt=""
                      className="h-4 w-4 rounded-xs object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <Puzzle className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-label font-medium text-foreground">{ext.name}</div>
                  <div
                    className="truncate text-size-badge text-muted-foreground"
                    data-tooltip={ext.id}
                  >
                    {t('extensionsId', { id: ext.id })}
                  </div>
                </div>
                {ext.popupPath ? (
                  <Tooltip content={t('extensionsOpenPopup')}>
                    <span className="inline-flex">
                      <Button
                        type="button"
                        size="icon-2xs"
                        variant="icon-muted"
                        disabled={disabled || rowBusy || !ext.enabled}
                        aria-label={`${t('extensionsOpenPopup')}: ${ext.name}`}
                        onClick={() => void handleOpenPage(ext, 'popup')}
                      >
                        <AppWindow aria-hidden="true" className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  </Tooltip>
                ) : null}
                {ext.optionsPath ? (
                  <Tooltip content={t('extensionsOpenOptions')}>
                    <span className="inline-flex">
                      <Button
                        type="button"
                        size="icon-2xs"
                        variant="icon-muted"
                        disabled={disabled || rowBusy || !ext.enabled}
                        aria-label={`${t('extensionsOpenOptions')}: ${ext.name}`}
                        onClick={() => void handleOpenPage(ext, 'options')}
                      >
                        <Settings aria-hidden="true" className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  </Tooltip>
                ) : null}
                <span
                  className={
                    ext.enabled
                      ? 'shrink-0 text-size-badge text-foreground'
                      : 'shrink-0 text-size-badge text-muted-foreground'
                  }
                >
                  {ext.enabled ? t('extensionsStatusEnabled') : t('extensionsStatusDisabled')}
                </span>
                <Switch
                  size="sm"
                  checked={ext.enabled}
                  disabled={disabled || rowBusy}
                  aria-label={`${t('extensionsToggleAria')}: ${ext.name}`}
                  onCheckedChange={(checked) => void handleToggle(ext, Boolean(checked))}
                />
                <RowDeleteButton
                  type="button"
                  size="icon-2xs"
                  variant="icon-muted"
                  disabled={disabled || rowBusy}
                  aria-label={`${t('extensionsRemoveAria')}: ${ext.name}`}
                  onClick={() => void handleRemove(ext)}
                  tone="default"
                  iconClassName="h-3.5 w-3.5"
                  iconProps={{ 'aria-hidden': 'true' }}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
