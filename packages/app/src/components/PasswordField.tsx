// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PasswordField — RN / 小程序共享屏的密码输入框唯一实现（2026-11-30 统一）。
 *
 * 背景：Web 端已经把所有密码框收敛到 `@ihui/ui-react` 的 PasswordInput；
 * 移动端此前分散在 LoginScreen / ApiSettings / ChangePwd / LlmSettings /
 * Register / Settings / LoginPopUp / SecurityCenter 八处，有的没有眼睛，
 * 有的用“显示/隐藏”文字，有的只有登录页有图标。这里把眼睛、密文切换、
 * 无障碍标签、受控/非受控状态收在一处，各屏只传文案与样式。
 *
 * 交互约定：
 *  - 眼睛按钮在输入框内部右侧，点击只切 `secureTextEntry`，不改输入值；
 *  - `visible` 受控时由调用方驱动，否则内部自管；`onVisibleChange` 两态都回调；
 *  - `showLabel` / `hideLabel` 由调用方注入 i18n，组件内不写死中文；
 *  - 输入框右侧预留 44dp，避免文字压到眼睛；
 *  - `editable === false` 时切换按钮同步禁用。
 */

import { useState, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { Eye, EyeOff } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

import { getTokens } from '../theme/tokens'
import { TextField, type TextFieldProps } from './TextField'

import { Button } from '@ihui/ui-native'
interface PasswordFieldProps extends Omit<TextFieldProps, 'secureTextEntry' | 'style'> {
  /** 密文态按钮的无障碍名称（必填，调用方注入 i18n） */
  showLabel: string
  /** 明文态按钮的无障碍名称（必填，调用方注入 i18n） */
  hideLabel: string
  /** 受控可见状态；传入后内部不再自管 */
  visible?: boolean
  /** 非受控初始是否明文 */
  defaultVisible?: boolean
  /** 可见状态变化回调 */
  onVisibleChange?: (visible: boolean) => void
  /** 输入框样式（右侧内边距由本组件追加） */
  style?: TextFieldProps['style']
  /** 外层容器样式（如 flex:1 / 背景 / 圆角） */
  containerStyle?: StyleProp<ViewStyle>
  /** 眼睛按钮附加样式 */
  eyeStyle?: StyleProp<ViewStyle>
  /** 眼睛按钮 testID（同屏多框时便于分别定位） */
  toggleTestID?: string
  /** 明文态图标（默认 EyeOff）；登录页可注入宿主既有图标 */
  visibleIcon?: ReactNode
  /** 密文态图标（默认 Eye）；登录页可注入宿主既有图标 */
  hiddenIcon?: ReactNode
}

const styles = StyleSheet.create({
  container: { position: 'relative', justifyContent: 'center' },
  eye: {
    position: 'absolute',
    right: rnSpacing.md,
    top: rnSpacing.none,
    bottom: rnSpacing.none,
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.xs,
  },
  input: { paddingRight: rnSpacing['4xl'] + rnSpacing.xs },
})

export function PasswordField({
  colorScheme,
  showLabel,
  hideLabel,
  visible: visibleProp,
  defaultVisible = false,
  onVisibleChange,
  style,
  containerStyle,
  eyeStyle,
  toggleTestID,
  visibleIcon,
  hiddenIcon,
  editable = true,
  ...props
}: PasswordFieldProps) {
  const [uncontrolledVisible, setUncontrolledVisible] = useState(defaultVisible)
  const visible = visibleProp ?? uncontrolledVisible
  const tk = getTokens(colorScheme)

  const toggle = () => {
    const next = !visible
    if (visibleProp === undefined) setUncontrolledVisible(next)
    onVisibleChange?.(next)
  }

  return (
    <View style={[styles.container, containerStyle]}>
      <TextField
        {...props}
        colorScheme={colorScheme}
        editable={editable}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        style={[style, styles.input]}
      />
      <View style={[styles.eye, eyeStyle]}>
        <Button
          variant="icon-muted"
          size="icon-3xs"
          accessibilityLabel={visible ? hideLabel : showLabel}
          disabled={!editable}
          hitSlop={8}
          onPress={toggle}
          testID={toggleTestID}
        >
          {visible
            ? (visibleIcon ?? <EyeOff size={ICON_SIZES.sm} color={tk.text.medium} />)
            : (hiddenIcon ?? <Eye size={ICON_SIZES.sm} color={tk.text.medium} />)}
        </Button>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
