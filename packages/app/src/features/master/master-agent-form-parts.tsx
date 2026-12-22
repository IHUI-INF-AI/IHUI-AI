// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { AGENT_ROLE_VALUES, masterRoleLabel } from '@ihui/shared'
import { Input, OptionChip } from '@ihui/ui-native'
import { FONT_WEIGHTS } from '@ihui/design-tokens'
import type { createMasterStyles } from './master-styles'
import type { getTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

type MasterStyles = ReturnType<typeof createMasterStyles>
type MasterTokens = ReturnType<typeof getTokens>

/** 新建与编辑智能体共用的选项芯片配色。 */
export function masterAgentChipPalette(tk: MasterTokens) {
  return {
    activeBg: tk.brand.cta,
    activeBorder: tk.line.selected,
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: tk.line.container,
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
}

/** 新建与编辑智能体共用的滚动表单壳。 */
export function MasterAgentFormScroll({
  styles,
  children,
}: {
  styles: MasterStyles
  children: ReactNode
}) {
  return (
    <ScrollView
      style={styles.editorScroll}
      contentContainerStyle={styles.editorContent}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  )
}

/** 新建与编辑智能体共用的一行文本输入(带可见聚焦反馈)。 */
export function MasterAgentInputField({
  field,
  label,
  value,
  onChangeText,
  focusedField,
  setFocusedField,
  styles,
  tk,
  placeholder,
  accessibilityLabel,
  variant = 'default',
  multiline = false,
  autoCapitalize,
  keyboardType,
}: {
  field: string
  label: string
  value: string
  onChangeText: (text: string) => void
  focusedField: string | null
  setFocusedField: (value: string | null) => void
  styles: MasterStyles
  tk: MasterTokens
  placeholder: string
  accessibilityLabel: string
  variant?: 'default' | 'prompt' | 'list'
  multiline?: boolean
  autoCapitalize?: 'none'
  keyboardType?: 'number-pad' | 'decimal-pad'
}) {
  const extraStyle =
    variant === 'prompt'
      ? styles.editorPromptInput
      : variant === 'list'
        ? styles.editorListInput
        : null
  return (
    <>
      <Text style={styles.editorLabel}>{label}</Text>
      <Input
        plain
        style={[
          styles.editorInput,
          extraStyle,
          focusedField === field ? styles.inputFocused : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocusedField(field)}
        onBlur={() => setFocusedField(null)}
        placeholder={placeholder}
        placeholderTextColor={tk.text.secondary}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : undefined}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        accessibilityLabel={accessibilityLabel}
      />
    </>
  )
}

/** 新建与编辑智能体共用的角色单选芯片组。 */
export function MasterAgentRoleChips({
  role,
  onSelect,
  label,
  styles,
  tk,
}: {
  role: string
  onSelect: (value: string) => void
  label: string
  styles: MasterStyles
  tk: MasterTokens
}) {
  const t = useMasterT()
  const chipPalette = masterAgentChipPalette(tk)
  return (
    <>
      <Text style={styles.editorLabel}>{label}</Text>
      <View style={styles.editorChipRow}>
        {AGENT_ROLE_VALUES.map((value) => {
          const selected = role === value
          return (
            <OptionChip
              key={value}
              selected={selected}
              role="radio"
              onPress={() => onSelect(value)}
              accessibilityLabel={t('master.role.a11y', { role: masterRoleLabel(value) })}
              label={masterRoleLabel(value)}
              variant="outline"
              palette={chipPalette}
              style={styles.editorChip}
              textStyle={styles.editorChipText}
            />
          )
        })}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
