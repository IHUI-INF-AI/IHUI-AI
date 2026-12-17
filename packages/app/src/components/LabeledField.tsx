// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeMode } from '../theme/tokens'
import { TextField, type TextFieldProps } from './TextField'

export interface LabeledFieldProps extends Omit<TextFieldProps, 'colorScheme' | 'style'> {
  label: string
  colorScheme: AppThemeMode
  /** 外层容器追加样式(如 flex:1) */
  containerStyle?: StyleProp<ViewStyle>
  /** 输入框追加样式(只做尺寸/布局补充,描边与聚焦走 TextField 统一基座) */
  style?: StyleProp<TextStyle>
}

/**
 * 带标签的表单字段唯一实现:
 * 标签 + 共享 TextField(聚焦描边/输入框底色/圆角统一走同一基座),
 * 各屏不得再手写「label + TextInput/Input + 边框」第二套字段组件。
 */
export function LabeledField({
  label,
  colorScheme,
  containerStyle,
  style,
  multiline,
  placeholderTextColor,
  ...rest
}: LabeledFieldProps) {
  const tk = getTokens(colorScheme)
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={[styles.label, { color: tk.text.secondary }]}>{label}</Text>
      <TextField
        {...rest}
        multiline={multiline}
        colorScheme={colorScheme}
        placeholderTextColor={placeholderTextColor ?? tk.text.secondary}
        style={[
          styles.input,
          { backgroundColor: tk.surface.inputBg, color: tk.text.primary },
          multiline ? styles.textarea : null,
          style,
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: rnSpacing.xs,
  },
  label: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  input: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  textarea: {
    minHeight: 96,
    paddingTop: rnSpacing.sm,
    paddingBottom: rnSpacing.sm,
    textAlignVertical: 'top',
  },
})
