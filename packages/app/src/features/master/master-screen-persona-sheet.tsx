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
import { useEffect, useState } from 'react'
import { Platform, ScrollView, Text, View } from 'react-native'
import { Check, X } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'
import type { MasterPersonaValue } from './master-screen-types'

import { Button, KeyboardAware, Input, Tappable } from '@ihui/ui-native'
const EMPTY_PERSONA: MasterPersonaValue = { style: null, proactivity: null, preferredName: null }

const STYLE_OPTIONS: Array<{ value: 'brief' | 'detailed'; label: string; hint: string }> = [
  { value: 'brief', label: '简短', hint: '先给结论，细节按需展开' },
  { value: 'detailed', label: '详细', hint: '把依据和步骤说清' },
]

const PROACTIVITY_OPTIONS: Array<{
  value: 'proactive' | 'passive'
  label: string
  hint: string
}> = [
  { value: 'proactive', label: '主动', hint: '小事直接做，做完回报' },
  { value: 'passive', label: '先问再做', hint: '每一步都等你点头' },
]

function summaryOf(value: MasterPersonaValue): string {
  const bits: string[] = []
  const style = STYLE_OPTIONS.find((item) => item.value === value.style)
  const proactivity = PROACTIVITY_OPTIONS.find((item) => item.value === value.proactivity)
  if (style) bits.push(style.label)
  if (proactivity) bits.push(proactivity.label)
  if (value.preferredName) bits.push(`称呼「${value.preferredName}」`)
  return bits.length > 0 ? bits.join(' · ') : '默认'
}

export function MasterPersonaSheet({
  open,
  onClose,
  styles,
  tk,
  value,
  saving = false,
  error = '',
  onSave,
  titleLabel = '沟通偏好',
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  value: MasterPersonaValue
  saving?: boolean
  error?: string
  onSave: (next: MasterPersonaValue) => Promise<boolean>
  titleLabel?: string
}) {
  const [draft, setDraft] = useState<MasterPersonaValue>(value)
  const [focused, setFocused] = useState(false)

  // 每次打开都以宿主当前值为底稿：可能刚在 Web 端改过。
  useEffect(() => {
    if (open) {
      setDraft(value)
    }
  }, [open, value])

  if (!open) return null

  const submit = async (next: MasterPersonaValue) => {
    if (saving) return
    const ok = await onSave(next)
    if (ok) onClose()
  }

  const chip = (active: boolean, label: string, onPress: () => void) => (
    <Tappable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{
        minHeight: 32,
        paddingHorizontal: rnSpacing.md,
        justifyContent: 'center',
        marginRight: rnSpacing.sm,
        marginBottom: rnSpacing.sm,
        borderRadius: rnRadiusFor.panel,
        borderWidth: 1,
        borderColor: active ? tk.brand.cta : tk.stroke.field,
        backgroundColor: active ? tk.brand.cta : tk.surface.card,
      }}
    >
      <Text
        style={{
          fontSize: rnType.bodySm.size,
          lineHeight: rnType.bodySm.lineHeight,
          color: active ? tk.brand.ctaForeground : tk.text.secondary,
        }}
      >
        {label}
      </Text>
    </Tappable>
  )

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭沟通偏好"
      />
      {/* 输入框在卡片中部：不避让键盘，安卓小屏上保存按钮会被顶出可视区 */}
      <KeyboardAware behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{titleLabel}</Text>
          <Tappable
            style={styles.headerAction}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭"
          >
            <X size={ICON_SIZES.md} color={tk.text.secondary} />
          </Tappable>
        </View>

        <Text style={styles.sheetHint}>{`当前：${summaryOf(value)}`}</Text>

        <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
          <Text style={styles.sheetHint}>回答长短</Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: rnSpacing['xs-loose'] }}
          >
            {STYLE_OPTIONS.map((option) =>
              chip(draft.style === option.value, option.label, () =>
                setDraft((current) => ({
                  ...current,
                  style: current.style === option.value ? null : option.value,
                })),
              ),
            )}
          </View>
          {draft.style ? (
            <Text style={styles.sheetHint}>
              {STYLE_OPTIONS.find((item) => item.value === draft.style)?.hint}
            </Text>
          ) : null}

          <Text style={[styles.sheetHint, { marginTop: rnSpacing['md-loose'] }]}>主动程度</Text>
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: rnSpacing['xs-loose'] }}
          >
            {PROACTIVITY_OPTIONS.map((option) =>
              chip(draft.proactivity === option.value, option.label, () =>
                setDraft((current) => ({
                  ...current,
                  proactivity: current.proactivity === option.value ? null : option.value,
                })),
              ),
            )}
          </View>
          {draft.proactivity ? (
            <Text style={styles.sheetHint}>
              {PROACTIVITY_OPTIONS.find((item) => item.value === draft.proactivity)?.hint}
            </Text>
          ) : null}

          <Text style={[styles.sheetHint, { marginTop: rnSpacing['md-loose'] }]}>
            怎么称呼你（留空按默认）
          </Text>
          <Input
            plain
            value={draft.preferredName ?? ''}
            onChangeText={(text) =>
              setDraft((current) => ({ ...current, preferredName: text || null }))
            }
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            maxLength={12}
            placeholder="例如：李总"
            placeholderTextColor={tk.text.secondary}
            style={{
              height: 36,
              marginTop: rnSpacing['xs-loose'],
              paddingHorizontal: rnSpacing['sm-loose'],
              borderRadius: rnRadiusFor.control,
              borderWidth: 1,
              borderColor: focused ? tk.stroke.focus : tk.stroke.field,
              backgroundColor: tk.surface.inputBg,
              color: tk.text.primary,
              fontSize: rnType.bodySm.size,
              lineHeight: rnType.bodySm.lineHeight,
            }}
          />

          <Text style={[styles.sheetHint, { marginTop: rnSpacing.md }]}>
            只改说话方式；固定人格、工具面和审批纪律不受影响。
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
            <Tappable
              onPress={() => {
                setDraft(EMPTY_PERSONA)
                void submit(EMPTY_PERSONA)
              }}
              disabled={saving}
              style={{
                minHeight: 34,
                paddingHorizontal: rnSpacing.md,
                justifyContent: 'center',
                borderRadius: rnRadiusFor.control,
                borderWidth: 1,
                borderColor: tk.stroke.field,
              }}
            >
              <Text
                style={{
                  fontSize: rnType.bodySm.size,
                  lineHeight: rnType.bodySm.lineHeight,
                  color: tk.text.secondary,
                }}
              >
                恢复默认
              </Text>
            </Tappable>
            <Button
              variant="default"
              onPress={() => void submit(draft)}
              disabled={saving}
              style={{
                minHeight: 34,
                paddingHorizontal: rnSpacing['md-loose'],
                flexDirection: 'row',
                alignItems: 'center',
                gap: rnSpacing.xs,
                justifyContent: 'center',
                borderRadius: rnRadiusFor.control,
                backgroundColor: tk.brand.cta,
              }}
            >
              <Check size={ICON_SIZES.sm} color={tk.brand.ctaForeground} />
              <Text
                style={{
                  fontSize: rnType.bodySm.size,
                  lineHeight: rnType.bodySm.lineHeight,
                  color: tk.brand.ctaForeground,
                }}
              >
                {saving ? '保存中…' : '保存'}
              </Text>
            </Button>
          </View>
        </ScrollView>
      </KeyboardAware>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
