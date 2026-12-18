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

import { useEffect, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { TapTarget } from '@ihui/ui-react'

import { describeMasterError } from './master-error-text'
import { MasterButton } from './master-button'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import {
  MODEL_TIER_OPTIONS,
  normalizeModelTier,
  type MasterModelTier,
} from './master-persona-options'

export type { MasterModelTier } from './master-persona-options'
export type MasterStyle = 'brief' | 'detailed'
export type MasterProactivity = 'proactive' | 'passive'

export interface MasterPersonaValue {
  style: MasterStyle | null
  proactivity: MasterProactivity | null
  preferredName: string | null
  /**
   * 模型档位（2026-12-14）。null / 'auto' = 不表态，走部署默认。
   * 它不进提示词：只决定「这次用哪条腿」，改的是一次调用的参数，不是说话方式。
   */
  modelTier: MasterModelTier | null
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
}

type PersonaT = (key: string, values?: Record<string, string | number>) => string

const STYLE_OPTIONS: Array<{ value: MasterStyle; labelKey: string; hintKey: string }> = [
  { value: 'brief', labelKey: 'styleBrief', hintKey: 'styleBriefHint' },
  { value: 'detailed', labelKey: 'styleDetailed', hintKey: 'styleDetailedHint' },
]

const PROACTIVITY_OPTIONS: Array<{ value: MasterProactivity; labelKey: string; hintKey: string }> =
  [
    { value: 'proactive', labelKey: 'proactive', hintKey: 'proactiveHint' },
    { value: 'passive', labelKey: 'passive', hintKey: 'passiveHint' },
  ]

/** 模型档位标签与说明的本地化键（选项本身仍读共享层，两端同一份值）。 */
const TIER_KEYS: Record<string, { labelKey: string; hintKey: string }> = {
  auto: { labelKey: 'tierAuto', hintKey: 'tierAutoHint' },
  strong: { labelKey: 'tierStrong', hintKey: 'tierStrongHint' },
  fast: { labelKey: 'tierFast', hintKey: 'tierFastHint' },
}

function summaryOf(value: MasterPersonaValue, t: PersonaT): string {
  const bits: string[] = []
  const style = STYLE_OPTIONS.find((item) => item.value === value.style)
  const proactivity = PROACTIVITY_OPTIONS.find((item) => item.value === value.proactivity)
  const tier = MODEL_TIER_OPTIONS.find((item) => item.value === value.modelTier)
  if (style) bits.push(t(style.labelKey))
  if (proactivity) bits.push(t(proactivity.labelKey))
  // 自动也要说出来：用户看不到「自动」，就会以为档位设置没生效。
  if (tier) bits.push(tier.value === 'auto' ? t('autoTier') : t(TIER_KEYS[tier.value]?.labelKey ?? 'autoTier'))
  if (value.preferredName) bits.push(t('callName', { name: value.preferredName }))
  return bits.length > 0 ? bits.join(' · ') : t('defaultSummary')
}

export function MasterPersonaSettings({
  value,
  onSave,
  defaultOpen = false,
}: MasterPersonaSettingsProps) {
  const t = useTranslations('masterPersona')
  const [open, setOpen] = useState(defaultOpen)
  const [draft, setDraft] = useState<MasterPersonaValue>(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
      await onSave(draft)
      setNotice(t('savedNotice'))
      setOpen(false)
    } catch (err) {
      setError(describeMasterError(err, t('saveFailed')))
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
      setNotice(t('resetNotice'))
      setOpen(false)
    } catch (err) {
      setError(describeMasterError(err, t('resetFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-4 mb-2 rounded-md bg-master-canvas">
      <TapTarget
        type="button"
        onClick={() => setOpen((current) => !current)}
        data-testid="master-persona-toggle"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft"
        aria-expanded={open}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-master-gold" aria-hidden />
        <span className="min-w-0 flex-1 truncate">
          {t('summaryLabel', { summary: summaryOf(value, t) })}
        </span>
        {notice ? <span className="text-size-badge text-master-green">{notice}</span> : null}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-master-ink-faint transition ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </TapTarget>

      {open ? (
        <div className="space-y-3 px-3 pb-3">
          <div>
            <p className="mb-1.5 text-size-caption text-master-ink-faint">{t('styleLabel')}</p>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_OPTIONS.map((option) => {
                const active = draft.style === option.value
                return (
                  <MasterButton
                    key={option.value}
                    tone={active ? 'goldLine' : 'line3'}
                    size="caption"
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
                {t(STYLE_OPTIONS.find((item) => item.value === draft.style)?.hintKey ?? 'styleBriefHint')}
              </p>
            ) : null}
          </div>

          <div>
            <p className="mb-1.5 text-size-caption text-master-ink-faint">{t('proactivityLabel')}</p>
            <div className="flex flex-wrap gap-1.5">
              {PROACTIVITY_OPTIONS.map((option) => {
                const active = draft.proactivity === option.value
                return (
                  <MasterButton
                    key={option.value}
                    tone={active ? 'goldLine' : 'line3'}
                    size="caption"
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
                {t(PROACTIVITY_OPTIONS.find((item) => item.value === draft.proactivity)?.hintKey ?? 'proactiveHint')}
              </p>
            ) : null}
          </div>

          <div>
            <p className="mb-1 text-size-caption text-master-ink-faint">{t('modelTierLabel')}</p>
            <p className="mb-1.5 text-size-badge text-master-ink-faint">{t('modelTierHint')}</p>
            <div className="flex flex-wrap gap-1.5">
              {MODEL_TIER_OPTIONS.map((option) => {
                const active = normalizeModelTier(draft.modelTier) === option.value
                return (
                  <MasterButton
                    key={option.value}
                    tone={active ? 'goldLine' : 'line3'}
                    size="caption"
                    onClick={() => toggleModelTier(option.value)}
                    className="px-2.5 py-1"
                  >
                    {t(TIER_KEYS[option.value]?.labelKey ?? 'tierAuto')}
                  </MasterButton>
                )
              })}
            </div>
            <p className="mt-1 text-size-badge text-master-ink-faint">
              {t(TIER_KEYS[normalizeModelTier(draft.modelTier)]?.hintKey ?? 'tierAutoHint')}
            </p>
          </div>

          <div>
            <label
              className="mb-1.5 block text-size-caption text-master-ink-faint"
              htmlFor="master-preferred-name"
            >
              {t('preferredNameLabel')}
            </label>
            <input
              id="master-preferred-name"
              value={draft.preferredName ?? ''}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  preferredName: event.target.value || null,
                }))
              }
              maxLength={12}
              placeholder={t('preferredNamePlaceholder')}
              className={`h-8 w-full rounded-md border border-stroke-default bg-master-surface px-2.5 text-size-caption text-master-ink ${MASTER_FOCUS_RING}`}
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
              {t('reset')}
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
              {saving ? t('saving') : t('save')}
            </MasterButton>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default MasterPersonaSettings
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
