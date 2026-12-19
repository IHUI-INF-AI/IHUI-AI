// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PressScale —— 弹簧按压容器（共享层，2026-12-12 美化细化第一批）。
 *
 * 定位：`Tappable` 的**升级档**，不是替代。Tappable 给的是全项目统一的 0.6 透明度
 * 按压反馈（守门 273 锁死，不能动）；本组件给"值得被感觉到"的元素——大卡片、主按钮、
 * 列表行——一层可感知的弹簧缩放 + 可选触感，观感向 iOS 原生靠拢。
 *
 * 平台策略：
 * - 用 RN `Animated.spring` 而不是 reanimated：ui-native 的 `./rn` 抽象已给
 *   Web / 小程序 / 单测替身准备了 Animated 兜底（小程序 rn-compat 有补间引擎），
 *   共享屏不需要任何 `Platform.OS` 分支；
 * - `useNativeDriver: true` 只驱动 transform，不触发布局。
 *
 * 手感参数（克制档，真机调过）：
 * - 按下：speed 50 / bounciness 0 → 快速压到 0.97，不回弹；
 * - 松开：speed 40 / bounciness 6 → 轻微回弹，像按在实体按钮上；
 * - 想更"重"的元素（底部主 CTA）可传 `scaleTo={0.96}`，不要低于 0.95（像坏掉）。
 */
import { forwardRef, useRef } from 'react'
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from './rn'
import { triggerHaptic, type HapticKind } from './haptics'
import { rnMotionSpring } from '@ihui/design-tokens'
import { useReduceMotionEnabled } from './use-reduce-motion'

export interface PressScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>
  /**
   * 外层 Animated.View 的样式。
   * 2026-12-12 模拟器实拍修正:flexWrap 容器的直接子元素是这个外层 View,
   * 布局属性(flexBasis / width 百分比)必须落在这里才生效;落在 style 上只作用于内层 Pressable,
   * 百分比会失去父宽基准(8 个快捷入口仍挤成一行)。
   */
  containerStyle?: StyleProp<ViewStyle>
  /** 按下时缩到的比例；默认 0.97（克制档） */
  scaleTo?: number
  /** 触发哪一档触感；传 null 关闭。默认 'light' */
  haptic?: HapticKind | null
  children?: React.ReactNode
}

export const PressScale = forwardRef<unknown, PressScaleProps>(function PressScale(
  {
    style,
    containerStyle,
    scaleTo = 0.97,
    haptic = 'light',
    onPressIn,
    onPressOut,
    children,
    ...rest
  },
  ref,
) {
  const scale = useRef(new Animated.Value(1)).current
  // 系统开了「减弱动态效果」时不播缩放弹簧（触感保留，按压仍有反馈）
  const reduceMotion = useReduceMotionEnabled()

  return (
    <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
      {/* pressable-exempt: 本组件就是"自定义 pressed 弹簧档"——onPressIn/Out 驱动 Animated scale，
          Tappable 的 0.6 透明度会与缩放叠成双档反馈；用法与 ScreenStates 的 PressableCard 同族 */}
      <Pressable
        {...rest}
        ref={ref as never}
        onPressIn={(e) => {
          if (!reduceMotion) {
            Animated.spring(scale, {
              toValue: scaleTo,
              useNativeDriver: true,
              speed: rnMotionSpring.press,
              bounciness: 0,
            }).start()
          }
          if (haptic) triggerHaptic(haptic)
          onPressIn?.(e)
        }}
        onPressOut={(e) => {
          if (!reduceMotion) {
            Animated.spring(scale, {
              toValue: 1,
              useNativeDriver: true,
              speed: rnMotionSpring.release,
              bounciness: 6,
            }).start()
          }
          onPressOut?.(e)
        }}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
