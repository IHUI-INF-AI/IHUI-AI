// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button, NativeSelect, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError } from '@ihui/shared/utils'
import { PluginAvatar, pluginAvatarUrlFromSource } from './plugin-avatar'

export interface InstalledPluginItem {
  name: string
  path: string
  enabled: boolean
  options: Record<string, unknown>
  source?: string
}

interface PresetSummary {
  id: string
  name: string
  group: string
  chars: number
}

interface PresetDetail extends PresetSummary {
  text: string
}

interface PluginInstalledRowProps {
  item: InstalledPluginItem
  busy: string
  actionError?: string
  onToggle: (name: string, enabled: boolean) => Promise<void>
  onSaveOptions: (name: string, options: Record<string, unknown>) => Promise<boolean>
  onUpdate: (name: string) => Promise<void>
  onUninstall: (name: string) => Promise<void>
}

const FIELD_CLASS =
  'w-full rounded-md border border-line-container bg-surface-inputBg px-2 py-1 font-mono text-caption text-foreground outline-none focus:outline-none focus:ring-2 focus:ring-line-focus'

export function PluginInstalledRow({
  item,
  busy,
  actionError,
  onToggle,
  onSaveOptions,
  onUpdate,
  onUninstall,
}: PluginInstalledRowProps) {
  const t = useTranslations('admin.pluginInstalledRow')
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState(() => JSON.stringify(item.options ?? {}, null, 2))
  const [err, setErr] = React.useState('')
  const [presets, setPresets] = React.useState<PresetSummary[]>([])
  const [presetsLoading, setPresetsLoading] = React.useState(false)
  const [presetId, setPresetId] = React.useState('')
  const [presetBusy, setPresetBusy] = React.useState(false)

  const loadPresets = React.useCallback(async () => {
    setPresetsLoading(true)
    try {
      const r = await fetchApi<{ items: PresetSummary[] }>(
        `/api/admin/relay/plugin-market/presets?name=${encodeURIComponent(item.name)}`,
      )
      if (r.success) setPresets(r.data.items)
    } catch {
      setPresets([])
    } finally {
      setPresetsLoading(false)
    }
  }, [item.name])

  const presetGroups = React.useMemo(() => {
    const map = new Map<string, PresetSummary[]>()
    for (const preset of presets) {
      const list = map.get(preset.group) ?? []
      list.push(preset)
      map.set(preset.group, list)
    }
    return Array.from(map.entries())
  }, [presets])

  /** 选预设：取回正文填入 system_prompt + preset_id，并自动勾上 enabled（选提示词即启用）。 */
  const choosePreset = async (id: string) => {
    setErr('')
    if (!id) {
      setPresetId('')
      try {
        const parsed = JSON.parse(draft) as unknown
        if (
          parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed) &&
          'preset_id' in parsed
        ) {
          const next = { ...(parsed as Record<string, unknown>) }
          delete next.preset_id
          setDraft(JSON.stringify(next, null, 2))
        }
      } catch {
        /* 草稿不是合法 JSON 时只清下拉选中 */
      }
      return
    }
    setPresetBusy(true)
    try {
      const r = await fetchApi<{ preset: PresetDetail }>(
        `/api/admin/relay/plugin-market/presets?name=${encodeURIComponent(item.name)}&id=${encodeURIComponent(id)}`,
      )
      if (!r.success) throw apiFailureToError(r)
      let base: Record<string, unknown> = item.options ?? {}
      try {
        const parsed = JSON.parse(draft) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          base = parsed as Record<string, unknown>
        }
      } catch {
        /* 草稿不是合法 JSON 时以已保存配置为底 */
      }
      const next = {
        ...base,
        system_prompt: r.data.preset.text,
        preset_id: r.data.preset.id,
        enabled: true,
      }
      setDraft(JSON.stringify(next, null, 2))
      setPresetId(r.data.preset.id)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setPresetBusy(false)
    }
  }

  const save = async () => {
    setErr('')
    let parsed: unknown
    try {
      parsed = JSON.parse(draft)
    } catch {
      setErr(t('invalidJson'))
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setErr(t('mustObject'))
      return
    }
    const ok = await onSaveOptions(item.name, parsed as Record<string, unknown>)
    if (ok) setEditing(false)
  }

  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-line-container bg-surface-muted px-2.5 py-2">
      <PluginAvatar
        name={item.name}
        avatarUrl={pluginAvatarUrlFromSource(item.source)}
        size="md"
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-label font-medium">
              <span>{item.name}</span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
                {item.enabled ? t('enabled') : t('disabled')}
              </span>
            </div>
            <code className="text-caption text-muted-foreground">{item.path}</code>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onToggle(item.name, !item.enabled)}
              disabled={busy === `toggle:${item.name}`}
            >
              {busy === `toggle:${item.name}`
                ? t('saving')
                : item.enabled
                  ? t('disable')
                  : t('enable')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDraft(JSON.stringify(item.options ?? {}, null, 2))
                setErr('')
                setPresetId(typeof item.options.preset_id === 'string' ? item.options.preset_id : '')
                if (!editing && presets.length === 0) void loadPresets()
                setEditing((v) => !v)
              }}
            >
              {editing ? t('collapse') : t('configure')}
            </Button>
            {item.source ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void onUpdate(item.name)}
                disabled={busy === `update:${item.name}`}
              >
                {busy === `update:${item.name}` ? t('updating') : t('update')}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onUninstall(item.name)}
              disabled={busy === `uninstall:${item.name}`}
            >
              {busy === `uninstall:${item.name}` ? t('uninstalling') : t('uninstall')}
            </Button>
          </div>
        </div>
        {editing ? (
          <div className="space-y-1.5">
            {presets.length > 0 ? (
              <div className="space-y-1">
                <div className="text-caption text-muted-foreground">{t('presetHelp')}</div>
                <NativeSelect
                  value={presetId}
                  disabled={presetBusy}
                  aria-label={t('presetAria', { name: item.name })}
                  onChange={(e) => void choosePreset(e.target.value)}
                >
                  <option value="">{t('manualOption')}</option>
                  {presetGroups.map(([group, list]) => (
                    <optgroup key={group} label={group}>
                      {list.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {t('presetOption', { name: preset.name, chars: preset.chars })}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </NativeSelect>
              </div>
            ) : presetsLoading ? (
              <p className="text-caption text-muted-foreground">{t('loadingPresets')}</p>
            ) : null}
            <Textarea
              rows={4}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              aria-label={`${item.name} options JSON`}
              className={FIELD_CLASS}
            />
            {err || actionError ? (
              <p className="text-label text-destructive">{err || actionError}</p>
            ) : null}
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() => void save()}
                disabled={busy === `options:${item.name}`}
              >
                {busy === `options:${item.name}` ? t('saving') : t('saveConfig')}
              </Button>
              <span className="text-caption text-muted-foreground">{t('saveHint')}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
