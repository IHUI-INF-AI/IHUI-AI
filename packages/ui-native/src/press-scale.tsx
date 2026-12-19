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
 *
 * 唯一布局契约（2026-12-19 李总定规，全项目强制）：
 * - 本组件必须保持**单节点**：`Animated.createAnimatedComponent(Pressable)`，按压手势、
 *   动画 transform、布局与外观都在同一个节点上，**只有一个 `style` 入口**；
 * - 禁止恢复 `containerStyle`、禁止在外面再包一层只负责缩放/定位的容器（双节点）。
 *   旧双层结构里 `containerStyle` 只作用在外层 Animated.View（它只有一个子节点），
 *   `alignItems` / `justifyContent` / `gap` / `flexDirection` 等布局属性会被外层吞掉，
 *   内层 Pressable 被文字宽度撑开后，固定宽度的图标盒就会相对文字偏左；
 * - 宫格/图标+文字单元格：布局（含 `alignItems:'center'`、`gap`）和外观统一写 `style`，
 *   图标盒与文字必须在同一居中容器内，禁止用 `Text width:'100%' + textAlign:'center'`
 *   掩盖图标偏斜。
 * 守门：`scripts/check-rn-ui-single-source.mjs` R48 + `apps/mobile-rn/tests/press-scale-single-style.test.ts`。
 */
import { forwardRef, useRef } from 'react'
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from './rn'
import { triggerHaptic, type HapticKind } from './haptics'
import { rnMotionSpring } from '@ihui/design-tokens'
import { useReduceMotionEnabled } from './use-reduce-motion'

export interface PressScaleProps extends Omit<PressableProps, 'style'> {
  /**
   * 唯一的布局与外观入口：落在实际承载按压手势和子元素的同一个 AnimatedPressable 节点上。
   * 2026-12-19 起删除 `containerStyle`（双层 API 已移除），布局属性直接写在这里。
   */
  style?: StyleProp<ViewStyle>
  /** 按下时缩到的比例；默认 0.97（克制档） */
  scaleTo?: number
  /** 触发哪一档触感；传 null 关闭。默认 'light' */
  haptic?: HapticKind | null
  children?: React.ReactNode
}

type AnimatedPressableProps = PressScaleProps & { ref?: React.Ref<unknown> }
// 单节点：动画 transform 与内容布局共用同一个 Pressable 节点。
// 单测里的 react-native mock 可能没有 createAnimatedComponent；缺省时退回 Pressable，
// 生产端（RN / RN-Web）永远走 Animated.createAnimatedComponent。
const AnimatedPressable = (typeof (Animated as Partial<typeof Animated>).createAnimatedComponent ===
'function'
  ? Animated.createAnimatedComponent(Pressable)
  : Pressable) as unknown as React.ComponentType<AnimatedPressableProps>

export const PressScale = forwardRef<unknown, PressScaleProps>(function PressScale(
  { style, scaleTo = 0.97, haptic = 'light', onPressIn, onPressOut, children, ...rest },
  ref,
) {
  const scale = useRef(new Animated.Value(1)).current
  // 系统开了「减弱动态效果」时不播缩放弹簧（触感保留，按压仍有反馈）
  const reduceMotion = useReduceMotionEnabled()

  return (
    <AnimatedPressable
      {...rest}
      ref={ref}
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
      style={[style, { transform: [{ scale }] }] as unknown as StyleProp<ViewStyle>}
    >
      {children}
    </AnimatedPressable>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
