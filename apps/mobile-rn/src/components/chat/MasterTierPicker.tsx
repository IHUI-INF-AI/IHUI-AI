// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 总管模型档位选择器（2026-12-18）：
 * 对齐 Web 的 MasterTierPicker：同一个 `/api/master/profile` 的 modelTier，
 * 同一份选项/文案（@ihui/shared/master-persona-options），触发钮长成 Web 工具条里
 * 那一枚「仪表图标 + 自动档/快档/强档 + 下拉箭头」的无边框 32 高 chip。
 */
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Check, ChevronDown, Gauge } from 'lucide-react-native'
import {
  ICON_SIZES,
  rnCssDark,
  rnCssLight,
  rnGeometry,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnTypeFor,
  STROKE_WIDTH,
} from '@ihui/design-tokens'
import { useTheme } from '../../context/ThemeContext'
import {
  MODEL_TIER_OPTIONS,
  modelTierLabel,
  normalizeModelTier,
  type MasterModelTier,
} from '@ihui/shared'
import { AppModal } from '../common/AppModal'
import { tokens } from '../../theme/active-tokens'
import { Tappable } from '@ihui/ui-native'

export interface MasterTierPickerProps {
  value: MasterModelTier | null
  saving?: boolean
  disabled?: boolean
  onSelect: (next: MasterModelTier | null) => void | Promise<unknown>
}

export function MasterTierPicker({
  value,
  saving = false,
  disabled = false,
  onSelect,
}: MasterTierPickerProps) {
  const [open, setOpen] = useState(false)
  const { resolvedTheme } = useTheme()
  const masterPalette = resolvedTheme === 'dark' ? rnCssDark : rnCssLight
  const tier = normalizeModelTier(value)
  const blocked = disabled || saving

  const choose = (next: MasterModelTier): void => {
    setOpen(false)
    if (blocked || next === tier) return
    void onSelect(next === 'auto' ? null : next)
  }

  return (
    <>
      <Tappable
        style={[
          styles.trigger,
          {
            backgroundColor: masterPalette.masterSurface,
            borderColor: tokens.stroke.subtle,
          },
        ]}
        onPress={() => {
          if (!blocked) setOpen((current) => !current)
        }}
        accessibilityRole="button"
        accessibilityLabel={`模型档位：${modelTierLabel(tier)}，点击切换`}
        accessibilityState={{ selected: tier !== 'auto', disabled: blocked }}
      >
        <Gauge size={ICON_SIZES.sm} color={masterPalette.masterGold} />
        <Text
          style={[styles.triggerText, { color: masterPalette.masterInkMuted }]}
          numberOfLines={1}
        >
          {modelTierLabel(tier)}
        </Text>
        <ChevronDown size={ICON_SIZES.xs} color={masterPalette.masterInkFaint} />
      </Tappable>

      <AppModal visible={open} variant="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Tappable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            accessibilityLabel="关闭模型档位选择"
          />
          <View style={styles.sheet}>
            <Text style={styles.sheetHint}>
              模型档位 · 总管和它派出去的智能体都按这一档跑，不改说话风格
            </Text>
            <View style={styles.optionList}>
              {MODEL_TIER_OPTIONS.map((option) => {
                const active = tier === option.value
                return (
                  <Tappable
                    key={option.value}
                    style={[
                      styles.option,
                      active ? { backgroundColor: masterPalette.masterGoldSoft } : null,
                    ]}
                    onPress={() => choose(option.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <View style={styles.optionTitleRow}>
                      <Text
                        style={[
                          styles.optionTitle,
                          active ? { color: masterPalette.masterGold } : null,
                        ]}
                      >
                        {option.label}
                      </Text>
                      {active ? (
                        <Check size={ICON_SIZES.xs} color={masterPalette.masterGold} />
                      ) : null}
                    </View>
                    <Text style={styles.optionHint}>{option.hint}</Text>
                  </Tappable>
                )
              })}
            </View>
          </View>
        </View>
      </AppModal>
    </>
  )
}

const styles = StyleSheet.create({
  trigger: {
    height: rnGeometry.controlBox,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
  },
  triggerText: {
    ...rnTypeFor.label,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: tokens.overlay.modal,
  },
  sheet: {
    backgroundColor: tokens.surface.card,
    borderTopLeftRadius: rnRadiusFor.panel,
    borderTopRightRadius: rnRadiusFor.panel,
    paddingHorizontal: rnSpacing.lg,
    paddingTop: rnSpacing.lg,
    paddingBottom: rnSpacing['2xl'],
    gap: rnSpacing.sm,
  },
  sheetHint: {
    ...rnType.caption,
    color: tokens.text.secondary,
  },
  optionList: {
    gap: rnSpacing.xs,
  },
  option: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
    gap: rnSpacing['2xs'],
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  optionTitle: {
    ...rnTypeFor.label,
    color: tokens.text.primary,
  },
  optionHint: {
    ...rnType.caption,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
