// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Settings, X, FolderOpen, RotateCcw, Eraser, KeyRound } from 'lucide-react'
import { TapTarget, Button, Input, InputShell, NativeSelect, Switch } from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { SEARCH_ENGINE_OPTIONS } from '@/stores/work-panel'
import type { BrowserSettings, DockColorScheme } from '@/lib/tauri-bridge'
import { useDockDialogFocus } from './use-dock-dialog-focus'
import { DockSavedDataPanel } from './dock-saved-data-panel'

type Translate = (key: string, values?: Record<string, string | number>) => string

const IDLE_OPTIONS = [0, 60, 300, 900, 1800, 3600, 86400] as const

function ToggleRow({
  id,
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <label htmlFor={id} className="text-label font-medium text-foreground">
          {label}
        </label>
        <div className="mt-0.5 text-size-badge text-muted-foreground">{hint}</div>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}

export interface DockSettingsModalProps {
  settings: BrowserSettings
  t: Translate
  onSave: (patch: Partial<BrowserSettings>) => Promise<boolean>
  onPickDownloadDir: () => Promise<string | null>
  onRepair: () => void
  onClearSiteData: () => void
  onClearAutofill: () => void | Promise<void>
  onClearHistory: () => void
  onClearSitePermissions: () => void
  onClose: () => void
  /** 账号同步区(由工作区面板注入,弹层自身不直接依赖同步钩子)。 */
  syncSlot?: React.ReactNode
}

/** 浏览器设置：主页 / 搜索引擎 / 下载目录 / 标签与休眠上限 / 清理数据。 */
export function DockSettingsModal({
  settings,
  t,
  onSave,
  onPickDownloadDir,
  onRepair,
  onClearSiteData,
  onClearAutofill,
  onClearHistory,
  onClearSitePermissions,
  onClose,
  syncSlot,
}: DockSettingsModalProps) {
  const [homePage, setHomePage] = React.useState(settings.homePage)
  const [searchEngine, setSearchEngine] = React.useState(settings.searchEngine)
  const [downloadDir, setDownloadDir] = React.useState(settings.downloadDir)
  const [maxDockTabs, setMaxDockTabs] = React.useState(String(settings.maxDockTabs))
  const [maxTabs, setMaxTabs] = React.useState(String(settings.maxTabs))
  const [idleDiscardSecs, setIdleDiscardSecs] = React.useState(settings.idleDiscardSecs)
  const [blockAds, setBlockAds] = React.useState(settings.blockAds)
  const [autofillEnabled, setAutofillEnabled] = React.useState(settings.autofillEnabled)
  const [passwordSaveEnabled, setPasswordSaveEnabled] = React.useState(settings.passwordSaveEnabled)
  const [preferredColorScheme, setPreferredColorScheme] = React.useState<DockColorScheme>(
    settings.preferredColorScheme,
  )
  const [saving, setSaving] = React.useState(false)
  const [savedDataOpen, setSavedDataOpen] = React.useState(false)
  const [savedDataVersion, setSavedDataVersion] = React.useState(0)
  const panelRef = React.useRef<HTMLDivElement>(null)
  useDockDialogFocus(panelRef)

  React.useEffect(() => {
    setHomePage(settings.homePage)
    setSearchEngine(settings.searchEngine)
    setDownloadDir(settings.downloadDir)
    setMaxDockTabs(String(settings.maxDockTabs))
    setMaxTabs(String(settings.maxTabs))
    setIdleDiscardSecs(settings.idleDiscardSecs)
    setBlockAds(settings.blockAds)
    setAutofillEnabled(settings.autofillEnabled)
    setPasswordSaveEnabled(settings.passwordSaveEnabled)
    setPreferredColorScheme(settings.preferredColorScheme)
  }, [settings])

  const clampInt = (raw: string, min: number, max: number, fallback: number) => {
    const n = Number.parseInt(raw, 10)
    if (!Number.isFinite(n)) return fallback
    return Math.min(max, Math.max(min, n))
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    try {
      const ok = await onSave({
        homePage: homePage.trim(),
        searchEngine,
        downloadDir: downloadDir.trim(),
        maxDockTabs: clampInt(maxDockTabs, 1, 12, settings.maxDockTabs),
        maxTabs: clampInt(maxTabs, 2, 20, settings.maxTabs),
        idleDiscardSecs,
        blockAds,
        autofillEnabled,
        passwordSaveEnabled,
        preferredColorScheme,
      })
      if (ok) onClose()
    } finally {
      setSaving(false)
    }
  }

  const handlePickDir = async () => {
    const picked = await onPickDownloadDir()
    if (picked) setDownloadDir(picked)
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
    <TapTarget asChild><div
      className="absolute inset-0 z-[1200] flex items-start justify-center bg-black/25 p-4 pt-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('browserSettingsTitle')}
        data-testid="dock-settings-modal"
        className="flex max-h-[min(76vh,100%)] w-[min(640px,95%)] flex-col overflow-hidden rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2 text-label font-medium text-foreground">
            <Settings aria-hidden="true" className="h-4 w-4" />
            {t('browserSettingsTitle')}
          </div>
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            aria-label={t('browserSettingsClose')}
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="hover-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div>
            <label htmlFor="dock-set-home" className="text-label font-medium text-foreground">
              {t('settingsHomePage')}
            </label>
            <InputShell className="mt-1 h-8 rounded-md bg-background px-0">
              <Input
                id="dock-set-home"
                type="text"
                value={homePage}
                onChange={(e) => setHomePage(e.target.value)}
                placeholder="https://aizhs.top/"
                className="h-full px-3 py-0 text-label"
              />
            </InputShell>
            <div className="mt-1 text-size-badge text-muted-foreground">
              {t('settingsHomePageHint')}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="dock-set-engine" className="text-label font-medium text-foreground">
                {t('settingsSearchEngine')}
              </label>
              <NativeSelect
                id="dock-set-engine"
                className="mt-1 h-8 w-full rounded-md border border-line-container bg-background px-2 text-label focus-visible:border-line-focus focus-visible:outline-none"
                value={searchEngine}
                onChange={(e) => setSearchEngine(e.target.value)}
              >
                {SEARCH_ENGINE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label htmlFor="dock-set-idle" className="text-label font-medium text-foreground">
                {t('settingsIdleDiscard')}
              </label>
              <NativeSelect
                id="dock-set-idle"
                className="mt-1 h-8 w-full rounded-md border border-line-container bg-background px-2 text-label focus-visible:border-line-focus focus-visible:outline-none"
                value={String(idleDiscardSecs)}
                onChange={(e) => setIdleDiscardSecs(Number(e.target.value))}
              >
                {IDLE_OPTIONS.map((secs) => (
                  <option key={secs} value={secs}>
                    {secs === 0
                      ? t('settingsIdleOff')
                      : t('settingsIdleMinutes', { n: Math.round(secs / 60) })}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div>
            <label htmlFor="dock-set-color-scheme" className="text-label font-medium text-foreground">
              {t('settingsColorScheme')}
            </label>
            <NativeSelect
              id="dock-set-color-scheme"
              className="font-[weight:inherit] mt-1 h-8 w-full rounded-md border border-line-container bg-background px-2 text-label focus-visible:border-line-focus focus-visible:outline-none"
              value={preferredColorScheme}
              onChange={(e) => setPreferredColorScheme(e.target.value as DockColorScheme)}
            >
              <option value="system">{t('settingsColorSchemeSystem')}</option>
              <option value="light">{t('settingsColorSchemeLight')}</option>
              <option value="dark">{t('settingsColorSchemeDark')}</option>
            </NativeSelect>
            <div className="mt-1 text-size-badge text-muted-foreground">
              {t('settingsColorSchemeHint')}
            </div>
          </div>

          <div>
            <label htmlFor="dock-set-dir" className="text-label font-medium text-foreground">
              {t('settingsDownloadDir')}
            </label>
            <div className="mt-1 flex items-center gap-1.5">
              <InputShell className="h-8 min-w-0 flex-1 rounded-md bg-background px-0">
                <Input
                  id="dock-set-dir"
                  type="text"
                  value={downloadDir}
                  onChange={(e) => setDownloadDir(e.target.value)}
                  placeholder={t('settingsDownloadDirDefault')}
                  className="h-full px-3 py-0 text-label"
                />
              </InputShell>
              <Button
                type="button"
                size="sm"
                variant="tertiary"
                onClick={() => void handlePickDir()}
                className="shrink-0"
              >
                <FolderOpen aria-hidden="true" className="h-3.5 w-3.5" />
                {t('settingsChooseFolder')}
              </Button>
            </div>
          </div>

          <ToggleRow
            id="dock-set-block-ads"
            label={t('settingsBlockAds')}
            hint={t('settingsBlockAdsHint')}
            checked={blockAds}
            onCheckedChange={setBlockAds}
          />
          <ToggleRow
            id="dock-set-autofill"
            label={t('settingsAutofill')}
            hint={t('settingsAutofillHint')}
            checked={autofillEnabled}
            onCheckedChange={setAutofillEnabled}
          />
          <ToggleRow
            id="dock-set-password-save"
            label={t('settingsPasswordSave')}
            hint={t('settingsPasswordSaveHint')}
            checked={passwordSaveEnabled}
            onCheckedChange={setPasswordSaveEnabled}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="dock-set-dock-tabs" className="text-label font-medium text-foreground">
                {t('settingsMaxDockTabs')}
              </label>
              <InputShell className="mt-1 h-8 rounded-md bg-background px-0">
                <Input
                  id="dock-set-dock-tabs"
                  type="number"
                  min={1}
                  max={20}
                  value={maxDockTabs}
                  onChange={(e) => setMaxDockTabs(e.target.value)}
                  className="h-full px-3 py-0 text-label"
                />
              </InputShell>
            </div>
            <div>
              <label htmlFor="dock-set-tabs" className="text-label font-medium text-foreground">
                {t('settingsMaxTabs')}
              </label>
              <InputShell className="mt-1 h-8 rounded-md bg-background px-0">
                <Input
                  id="dock-set-tabs"
                  type="number"
                  min={2}
                  max={20}
                  value={maxTabs}
                  onChange={(e) => setMaxTabs(e.target.value)}
                  className="h-full px-3 py-0 text-label"
                />
              </InputShell>
            </div>
          </div>

          {syncSlot}

          <div className="pt-3">
            <div className="text-label font-medium text-foreground">{t('settingsDataTitle')}</div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="tertiary"
                onClick={onRepair}

              >
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                {t('settingsRepairPage')}
              </Button>
              <RowDeleteButton
                type="button"
                size="xs"
                variant="tertiary"
                tone="default"
                iconClassName="h-3.5 w-3.5"
                iconProps={{ 'aria-hidden': true }}
                onClick={onClearSiteData}
                className="gap-1"
              >
                {t('settingsClearSiteData')}
              </RowDeleteButton>
              <Button type="button" size="xs" variant="tertiary" onClick={onClearHistory}>
                {t('clearHistory')}
              </Button>
              <Button type="button" size="xs" variant="tertiary" onClick={onClearSitePermissions}>
                {t('settingsClearPermissions')}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="tertiary"
                onClick={() => {
                  void (async () => {
                    try {
                      await onClearAutofill()
                    } finally {
                      if (savedDataOpen) setSavedDataVersion((version) => version + 1)
                    }
                  })()
                }}

              >
                <Eraser aria-hidden="true" className="h-3.5 w-3.5" />
                {t('settingsClearAutofill')}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="tertiary"
                onClick={() => setSavedDataOpen((open) => !open)}

                aria-expanded={savedDataOpen}
                aria-controls="dock-saved-data-panel-host"
              >
                <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
                {t('settingsManageSavedData')}
              </Button>
            </div>
            {savedDataOpen ? (
              <div id="dock-saved-data-panel-host">
                <DockSavedDataPanel t={t} refreshToken={savedDataVersion} />
              </div>
            ) : null}
            <div className="mt-1 text-size-badge text-muted-foreground">
              {t('settingsRepairHint')}
            </div>
            <div className="mt-0.5 text-size-badge text-muted-foreground">
              {t('settingsClearSiteDataHint')}
            </div>
            <div className="mt-0.5 text-size-badge text-muted-foreground">
              {t('settingsClearAutofillHint')}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 px-4 py-3">
          <Button type="button" size="sm" variant="tertiary" onClick={onClose}>
            {t('browserSettingsClose')}
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={() => void handleSave()}>
            {saving ? t('settingsSaving') : t('settingsSave')}
          </Button>
        </div>
      </div>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
