// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 沟通偏好设置卡（2026-12-09 立，M-11）。
 *
 * 三件事只改表达方式：回答长短、主动程度、怎么称呼用户。
 * 与改名卡同一块身份区，默认收起，摘要一行；改完保存即写
 * `user_preferences(group='master_profile')`，下一轮对话生效。
 *
 * 边界：这里不碰 master.md 的固定人格、工具面和审批纪律 —— 后端拼提示词时
 * 也会在偏好段首声明「与固定规则冲突时，以固定规则为准」。
 */
'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, SlidersHorizontal } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { TapTarget, Input } from '@ihui/ui-react'

import { describeMasterError } from './master-error-text'
import { MasterButton } from './master-button'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import {
  EMPTY_MASTER_TIER_MODEL_MAP,
  MODEL_TIER_OPTIONS,
  normalizeModelTier,
  type MasterModelTier,
  type MasterTierModelMap,
} from './master-persona-options'

type MasterStyle = 'brief' | 'detailed'
type MasterProactivity = 'proactive' | 'passive'

export interface MasterPersonaValue {
  style: MasterStyle | null
  proactivity: MasterProactivity | null
  preferredName: string | null
  /**
   * 模型档位（2026-12-14）。null / 'auto' = 不表态，走部署默认。
   * 它不进提示词：只决定「这次用哪条腿」，改的是一次调用的参数，不是说话方式。
   */
  modelTier: MasterModelTier | null
  /** 各档位单独指定的模型；null = 跟随部署默认。 */
  modelTierModels?: MasterTierModelMap
}

interface MasterPersonaSettingsProps {
  value: MasterPersonaValue
  onSave: (patch: MasterPersonaValue) => Promise<MasterPersonaValue>
  /** 放进弹层时直接展开（默认是身份卡下的收起摘要） */
  defaultOpen?: boolean
}

const EMPTY_PERSONA: MasterPersonaValue = {
  style: null,
  proactivity: null,
  preferredName: null,
  modelTier: null,
  modelTierModels: { ...EMPTY_MASTER_TIER_MODEL_MAP },
}

const STYLE_OPTIONS = [
  { value: 'brief', labelKey: 'personaStyleBrief', hintKey: 'personaStyleBriefHint' },
  { value: 'detailed', labelKey: 'personaStyleDetailed', hintKey: 'personaStyleDetailedHint' },
] as const

const PROACTIVITY_OPTIONS = [
  { value: 'proactive', labelKey: 'personaProactive', hintKey: 'personaProactiveHint' },
  { value: 'passive', labelKey: 'personaPassive', hintKey: 'personaPassiveHint' },
] as const

type PersonaTranslator = ReturnType<typeof useTranslations<'masterCockpit'>>

function summaryOf(value: MasterPersonaValue, t: PersonaTranslator): string {
  const bits: string[] = []
  const style = STYLE_OPTIONS.find((item) => item.value === value.style)
  const proactivity = PROACTIVITY_OPTIONS.find((item) => item.value === value.proactivity)
  const tier = MODEL_TIER_OPTIONS.find((item) => item.value === value.modelTier)
  if (style) bits.push(t(style.labelKey))
  if (proactivity) bits.push(t(proactivity.labelKey))
  // 自动也要说出来：用户看不到「自动」，就会以为档位设置没生效。
  if (tier) bits.push(tier.value === 'auto' ? t('personaAutoTier') : tier.label)
  if (value.preferredName) bits.push(t('personaCall', { name: value.preferredName }))
  return bits.length > 0 ? bits.join(' · ') : t('personaDefault')
}

export function MasterPersonaSettings({
  value,
  onSave,
  defaultOpen = false,
}: MasterPersonaSettingsProps) {
  const t = useTranslations('masterCockpit')
  const [open, setOpen] = useState(defaultOpen)
  const [draft, setDraft] = useState<MasterPersonaValue>(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // 保存/恢复默认后卡片会收起，保存钮随之卸载；把焦点交回摘要开关，键盘用户不丢位置。
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) setDraft(value)
  }, [open, value])

  const toggleStyle = (next: MasterStyle) =>
    setDraft((current) => ({ ...current, style: current.style === next ? null : next }))
  const toggleProactivity = (next: MasterProactivity) =>
    setDraft((current) => ({
      ...current,
      proactivity: current.proactivity === next ? null : next,
    }))
  const toggleModelTier = (next: MasterModelTier) =>
    setDraft((current) => ({
      ...current,
      // 再点同一档 = 回到默认；'auto' 本身就是默认，等同清空。
      modelTier: current.modelTier === next || next === 'auto' ? null : next,
    }))

  async function save() {
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await onSave({
        ...value,
        style: draft.style,
        proactivity: draft.proactivity,
        preferredName: draft.preferredName,
        modelTier: draft.modelTier,
        // 设置弹层不改各档位模型；以父级最新值为准，避免保存其它偏好时把别处刚设的档位模型回滚。
        modelTierModels: value.modelTierModels,
      })
      setNotice(t('personaSaved'))
      setOpen(false)
      toggleRef.current?.focus()
    } catch (err) {
      setError(describeMasterError(err, t('personaSaveFailed')))
    } finally {
      setSaving(false)
    }
  }

  /** 「恢复默认」是一个动作，不是先把表单填空再让你点一次保存。 */
  async function resetAll() {
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await onSave(EMPTY_PERSONA)
      setDraft(EMPTY_PERSONA)
      setNotice(t('personaResetDone'))
      setOpen(false)
      toggleRef.current?.focus()
    } catch (err) {
      setError(describeMasterError(err, t('personaResetFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-4 mb-2 rounded-md border border-line-divider bg-master-canvas">
      <TapTarget
        ref={toggleRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        data-testid="master-persona-toggle"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft"
        aria-expanded={open}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-master-gold" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{t('personaSummary', { summary: summaryOf(value, t) })}</span>
        {notice ? (
          <span role="status" className="text-size-badge text-master-green">
            {notice}
          </span>
        ) : null}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-master-ink-faint transition ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </TapTarget>

      {open ? (
        <div className="space-y-3 px-3 pb-3">
          <div>
            <p className="mb-1.5 text-size-caption text-master-ink-faint">{t('personaStyleLabel')}</p>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_OPTIONS.map((option) => {
                const active = draft.style === option.value
                return (
                  <MasterButton
                    key={option.value}
                    tone={active ? 'goldLine' : 'line3'}
                    size="caption"
                    aria-pressed={active}
                    onClick={() => toggleStyle(option.value)}
                    className="px-2.5 py-1"
                  >
                    {t(option.labelKey)}
                  </MasterButton>
                )
              })}
            </div>
            {/* 说明不靠原生 title（鼠标悬停才看得到、触屏没有）：选中后直接写在下面 */}
            {draft.style ? (
              <p className="mt-1 text-size-badge text-master-ink-faint">
                {t(STYLE_OPTIONS.find((item) => item.value === draft.style)?.hintKey ?? 'personaStyleBriefHint')}
              </p>
            ) : null}
          </div>

          <div>
            <p className="mb-1.5 text-size-caption text-master-ink-faint">{t('personaProactivityLabel')}</p>
            <div className="flex flex-wrap gap-1.5">
              {PROACTIVITY_OPTIONS.map((option) => {
                const active = draft.proactivity === option.value
                return (
                  <MasterButton
                    key={option.value}
                    tone={active ? 'goldLine' : 'line3'}
                    size="caption"
                    aria-pressed={active}
                    onClick={() => toggleProactivity(option.value)}
                    className="px-2.5 py-1"
                  >
                    {t(option.labelKey)}
                  </MasterButton>
                )
              })}
            </div>
            {draft.proactivity ? (
              <p className="mt-1 text-size-badge text-master-ink-faint">
                {t(PROACTIVITY_OPTIONS.find((item) => item.value === draft.proactivity)?.hintKey ?? 'personaProactiveHint')}
              </p>
            ) : null}
          </div>

          <div>
            <p className="mb-1 text-size-caption text-master-ink-faint">{t('personaModelLabel')}</p>
            <p className="mb-1.5 text-size-badge text-master-ink-faint">
              {t('personaModelHint')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MODEL_TIER_OPTIONS.map((option) => {
                const active = normalizeModelTier(draft.modelTier) === option.value
                return (
                  <MasterButton
                    key={option.value}
                    tone={active ? 'goldLine' : 'line3'}
                    size="caption"
                    aria-pressed={active}
                    onClick={() => toggleModelTier(option.value)}
                    className="px-2.5 py-1"
                  >
                    {option.label}
                  </MasterButton>
                )
              })}
            </div>
            <p className="mt-1 text-size-badge text-master-ink-faint">
              {
                MODEL_TIER_OPTIONS.find(
                  (item) => item.value === normalizeModelTier(draft.modelTier),
                )?.hint
              }
            </p>
          </div>

          <div>
            <label
              className="mb-1.5 block text-size-caption text-master-ink-faint"
              htmlFor="master-preferred-name"
            >
              {t('personaNameLabel')}
            </label>
            <Input
              id="master-preferred-name"
              value={draft.preferredName ?? ''}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  preferredName: event.target.value || null,
                }))
              }
              maxLength={12}
              placeholder={t('personaNamePlaceholder')}
              className={`h-8 w-full rounded-md border border-line-container bg-master-surface px-2.5 text-size-caption text-master-ink ${MASTER_FOCUS_RING} focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
            />
          </div>

          {error ? <MasterInlineNotice tone="error">{error}</MasterInlineNotice> : null}

          <div className="flex justify-end gap-2">
            <MasterButton
              tone="line3"
              size="caption"
              type="button"
              onClick={() => void resetAll()}
              disabled={saving}
              className="py-1 disabled:opacity-60"
            >
              {t('personaReset')}
            </MasterButton>
            <MasterButton
              tone="goldLine"
              size="caption"
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="px-3 py-1 font-medium text-master-gold disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
              {saving ? t('personaSaving') : t('personaSave')}
            </MasterButton>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default MasterPersonaSettings
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠