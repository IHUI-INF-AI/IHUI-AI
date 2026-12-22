// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * PresetCard — 外观预设(2026-11-15 v4)
 *
 * 内置预设与用户预设共用同一条应用路径:overrides → appearance-settings.update()。
 * 本卡片不缓存任何"当前预设"状态 —— 预设是动作,不是第二套配置。
 */

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { RotateCcw, Save, Sparkles } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { Button, Input } from '@ihui/ui-react'
import { useConfirm } from '@/hooks/use-confirm'
import { BUILT_IN_APPEARANCE_PRESETS } from '@/lib/appearance-presets'
import {
  getAppearanceConfig,
  type AppearanceConfig,
  useAppearanceStore,
} from '@/stores/appearance-settings'
import {
  CUSTOM_PRESET_LIMIT,
  PRESET_NAME_MAX,
  useAppearancePresetsStore,
} from '@/stores/appearance-presets'

import { SectionCard } from './controls'
import { Tooltip } from '@/components/feedback'

export function PresetCard() {
  const t = useTranslations('appearanceSettings')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const update = useAppearanceStore((state) => state.update)
  const resetAll = useAppearanceStore((state) => state.resetAll)
  const presets = useAppearancePresetsStore((state) => state.presets)
  const addPreset = useAppearancePresetsStore((state) => state.addPreset)
  const removePreset = useAppearancePresetsStore((state) => state.removePreset)
  const [name, setName] = React.useState('')

  const applyPreset = (label: string, overrides: Partial<AppearanceConfig>) => {
    update(overrides)
    toast.success(t('presetApplied', { name: label }))
  }

  const onSave = () => {
    const trimmed = name.trim()
    const id = trimmed ? addPreset(trimmed, getAppearanceConfig()) : null
    if (!id) {
      toast.error(t('presetSaveFailed'))
      return
    }
    setName('')
    toast.success(t('presetSaved', { name: trimmed.slice(0, PRESET_NAME_MAX) }))
  }

  return (
    <SectionCard
      icon={Sparkles}
      title={t('presetsTitle')}
      desc={t('presetsDesc')}
      testId="appearance-presets"
    >
      <div className="space-y-2">
        <span className="text-body font-medium">{t('presetsBuiltinTitle')}</span>
        <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
          {BUILT_IN_APPEARANCE_PRESETS.map((preset) => (
            <div key={preset.id} className="flex flex-col gap-1.5 rounded-md p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-body font-medium">{t(preset.nameKey)}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset(t(preset.nameKey), preset.overrides)}
                  data-testid={`appearance-preset-apply-${preset.id}`}
                >
                  {t('presetApply')}
                </Button>
              </div>
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t(preset.descKey)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-body font-medium">{t('presetsCustomTitle')}</span>
          <span className="text-size-caption text-muted-foreground">
            {t('presetsLimitHint', { count: CUSTOM_PRESET_LIMIT })}
          </span>
        </div>

        {presets.length === 0 ? (
          <p className="text-size-caption leading-snug text-muted-foreground">
            {t('presetsEmpty')}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {presets.map((preset) => (
              <li
                key={preset.id}
                className="flex items-center justify-between gap-2 rounded-md border border-line-container px-2.5 py-1.5"
              >
                <Tooltip content={preset.name}>
                  <span className="min-w-0 flex-1 truncate text-body">{preset.name}</span>
                </Tooltip>
                <span className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyPreset(preset.name, preset.overrides)}
                    data-testid={`appearance-preset-apply-custom-${preset.id}`}
                  >
                    {t('presetApply')}
                  </Button>
                  <RowDeleteButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`${t('presetDelete')} ${preset.name}`}
                    onClick={async () => {
                      const ok = await confirm({
                        title: `${t('presetDelete')} ${preset.name}`,
                        description: t('presetDeleteConfirm', { name: preset.name }),
                        variant: 'destructive',
                      })
                      if (!ok) return
                      removePreset(preset.id)
                      toast.success(t('presetDeleted'))
                    }}
                    data-testid={`appearance-preset-delete-${preset.id}`}
                    tone="default"
                    iconClassName="h-3.5 w-3.5"
                    iconProps={{ 'aria-hidden': 'true' }}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 min-[640px]:flex-row">
          <Input
            value={name}
            maxLength={PRESET_NAME_MAX}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onSave()
            }}
            placeholder={t('presetNamePlaceholder')}
            aria-label={t('presetNamePlaceholder')}
            data-testid="appearance-preset-name"
            className="min-[640px]:flex-1"
          />
          <Button
            type="button"
            variant="outline"
            onClick={onSave}
            data-testid="appearance-preset-save"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('presetSaveCurrent')}
          </Button>
        </div>
      </div>

      <div className="flex justify-end pt-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={async () => {
            const ok = await confirm({
              title: t('presetsRestoreDefault'),
              description: t('presetsRestoreConfirm'),
              variant: 'destructive',
            })
            if (!ok) return
            resetAll()
            toast.success(t('presetsRestored'))
          }}
          data-testid="appearance-preset-restore"
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {t('presetsRestoreDefault')}
        </Button>
      </div>
      <ConfirmDialogRenderer />
    </SectionCard>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
