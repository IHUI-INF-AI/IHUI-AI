// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的沟通偏好抽屉（2026-12-11 补）。
 *
 * 三件事只改表达方式：回答长短、主动程度、怎么称呼你。
 * 与 Web 驾驶舱的 MasterPersonaSettings 同一份数据（user_preferences 的 master_profile 组），
 * 手机改完，桌面下一句就按新偏好说 —— 不是两端各存一份。
 *
 * 边界写在文案里：不碰固定人格、工具面与审批纪律；与固定规则冲突时以固定规则为准。
 * 保存失败不弹原生提示，错误留在表单上。
 */
import {
  useEffect,
  useState } from 'react'
import { Platform,
  ScrollView,
  Text,
  View } from 'react-native'
import { Check } from 'lucide-react-native'
import { 
  ICON_SIZES,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'
import type { MasterPersonaValue } from './master-screen-types'
import { EMPTY_PERSONA } from './use-master-persona'
import type { TFunction } from '../../types'
import { useMasterT } from './master-i18n'

import { CloseButton, Button, KeyboardAware, Input, OptionChip, Tappable } from '@ihui/ui-native'

const STYLE_OPTIONS: Array<{ value: 'brief' | 'detailed'; labelKey: string; hintKey: string }> = [
  { value: 'brief', labelKey: 'master.persona.style.brief', hintKey: 'master.persona.style.briefHint' },
  {
    value: 'detailed',
    labelKey: 'master.persona.style.detailed',
    hintKey: 'master.persona.style.detailedHint',
  },
]

const PROACTIVITY_OPTIONS: Array<{
  value: 'proactive' | 'passive'
  labelKey: string
  hintKey: string
}> = [
  {
    value: 'proactive',
    labelKey: 'master.persona.proactivity.proactive',
    hintKey: 'master.persona.proactivity.proactiveHint',
  },
  {
    value: 'passive',
    labelKey: 'master.persona.proactivity.passive',
    hintKey: 'master.persona.proactivity.passiveHint',
  },
]

function summaryOf(value: MasterPersonaValue, t: TFunction): string {
  const bits: string[] = []
  const style = STYLE_OPTIONS.find((item) => item.value === value.style)
  const proactivity = PROACTIVITY_OPTIONS.find((item) => item.value === value.proactivity)
  if (style) bits.push(t(style.labelKey))
  if (proactivity) bits.push(t(proactivity.labelKey))
  if (value.preferredName) {
    bits.push(t('master.persona.nameCall', { name: value.preferredName }))
  }
  return bits.length > 0 ? bits.join(' · ') : t('master.persona.defaultSummary')
}

export function MasterPersonaSheet({
  open,
  onClose,
  styles,
  tk,
  value,
  displayName = null,
  saving = false,
  error = '',
  onSave,
  onRenameDisplayName,
  titleLabel,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  value: MasterPersonaValue
  displayName?: string | null
  saving?: boolean
  error?: string
  onSave: (next: MasterPersonaValue) => Promise<boolean>
  onRenameDisplayName?: (next: string | null) => Promise<boolean>
  titleLabel?: string
}) {
  const t = useMasterT()
  const resolvedTitleLabel = titleLabel ?? t('master.persona.title')
  const [draft, setDraft] = useState<MasterPersonaValue>(value)
  const [draftName, setDraftName] = useState(displayName ?? '')

  // 每次打开都以宿主当前值为底稿：可能刚在 Web 端改过。
  useEffect(() => {
    if (open) {
      setDraft(value)
      setDraftName(displayName ?? '')
    }
  }, [open, value, displayName])

  if (!open) return null

  const submit = async (next: MasterPersonaValue, nameOverride?: string) => {
    if (saving) return
    let ok = await onSave(next)
    if (ok && onRenameDisplayName) {
      const wanted = (nameOverride ?? draftName).trim()
      if (wanted !== (displayName ?? '').trim()) {
        ok = await onRenameDisplayName(wanted || null)
      }
    }
    if (ok) onClose()
  }

  const chip = (active: boolean, label: string, onPress: () => void) => (
    <OptionChip
      key={label}
      selected={active}
      onPress={onPress}
      label={label}
      style={{
        minHeight: rnSpacing['3xl'],
        paddingHorizontal: rnSpacing.md,
        justifyContent: 'center',
        marginRight: rnSpacing.sm,
        marginBottom: rnSpacing.sm,
      }}
    />
  )

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.persona.closeA11y')}
      />
      {/* 输入框在卡片中部：不避让键盘，安卓小屏上保存按钮会被顶出可视区 */}
      <KeyboardAware behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{resolvedTitleLabel}</Text>
          <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>

        <Text style={styles.sheetHint}>
          {t('master.persona.current', { summary: summaryOf(value, t) })}
        </Text>

        <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
          {onRenameDisplayName ? (
            <>
              <Text style={styles.sheetHint}>{t('master.persona.displayNameLabel')}</Text>
              <Input
                value={draftName}
                onChangeText={setDraftName}
                maxLength={20}
                placeholder={t('master.persona.displayNamePlaceholder')}
                style={{ marginTop: rnSpacing['xs-loose'] }}
              />
            </>
          ) : null}

          <Text style={styles.sheetHint}>{t('master.persona.styleTitle')}</Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: rnSpacing['xs-loose'] }}
          >
            {STYLE_OPTIONS.map((option) =>
              chip(draft.style === option.value, t(option.labelKey), () =>
                setDraft((current) => ({
                  ...current,
                  style: current.style === option.value ? null : option.value,
                })),
              ),
            )}
          </View>
          {draft.style ? (
            <Text style={styles.sheetHint}>
              {draft.style
                ? t(STYLE_OPTIONS.find((item) => item.value === draft.style)?.hintKey ?? '')
                : null}
            </Text>
          ) : null}

          <Text style={[styles.sheetHint, { marginTop: rnSpacing['md-loose'] }]}>{t('master.persona.proactivityTitle')}</Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: rnSpacing['xs-loose'] }}
          >
            {PROACTIVITY_OPTIONS.map((option) =>
              chip(draft.proactivity === option.value, t(option.labelKey), () =>
                setDraft((current) => ({
                  ...current,
                  proactivity: current.proactivity === option.value ? null : option.value,
                })),
              ),
            )}
          </View>
          {draft.proactivity ? (
            <Text style={styles.sheetHint}>
              {draft.proactivity
                ? t(PROACTIVITY_OPTIONS.find((item) => item.value === draft.proactivity)?.hintKey ?? '')
                : null}
            </Text>
          ) : null}

          <Text style={[styles.sheetHint, { marginTop: rnSpacing['md-loose'] }]}>
            {t('master.persona.nameLabel')}
          </Text>
          <Input
            value={draft.preferredName ?? ''}
            onChangeText={(text) =>
              setDraft((current) => ({ ...current, preferredName: text || null }))
            }
           
           
            maxLength={12}
            placeholder={t('master.persona.namePlaceholder')}
        style={{ marginTop: rnSpacing['xs-loose'] }}
      />

          <Text style={[styles.sheetHint, { marginTop: rnSpacing.md }]}>
            {t('master.persona.footnote')}
          </Text>

          {error ? (
            <Text
              style={[styles.sheetHint, { color: tk.danger.deepText, marginTop: rnSpacing.sm }]}
            >
              {error}
            </Text>
          ) : null}

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              alignItems: 'center',
              marginTop: rnSpacing.lg,
              gap: rnSpacing.sm,
            }}
          >
            <Button
              variant="outline"
              size="default"
              onPress={() => {
                setDraft(EMPTY_PERSONA)
                setDraftName('')
                void submit(EMPTY_PERSONA, '')
              }}
              disabled={saving}
            >
              {t('master.persona.reset')}
            </Button>
            <Button
              variant="default"
              size="default"
              onPress={() => void submit(draft)}
              disabled={saving}
            >
              <Check size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
              <Text
                style={{
                  fontSize: rnType.bodySm.size,
                  lineHeight: rnType.bodySm.lineHeight,
                  color: tk.brand.ctaForeground,
                }}
              >
                {saving ? t('master.persona.saving') : t('master.persona.save')}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </KeyboardAware>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
