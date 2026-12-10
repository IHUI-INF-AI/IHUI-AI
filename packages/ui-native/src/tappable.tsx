// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { forwardRef, useState } from 'react'
import { Pressable, type View } from './rn'
import type { PressableProps, StyleProp, ViewStyle } from 'react-native'

/**
 * 按下时的不透明度唯一档位。**必须与 `active:opacity-60` 及守门 273(H5)的 `PRESSED_OPACITY`
 * 同值** —— style 腿(本组件)、className 腿(NativeWind 变体)、`activeOpacity` 元素腿、
 * StyleSheet `xxxPressed` 表腿四条通道取两个数，就是"按压深浅"的第二份真相。
 * 0.5 以下在深色底上像"消失"，0.8 以上看不出来。
 */
const PRESSED_OPACITY = 0.6

/**
 * style 刻意取 `StyleProp<ViewStyle>` 而**不是** PressableProps['style']:后者允许函数形态,
 * 而函数形态正是 cssInterop 会吃掉的写法。类型层先拒绝,比运行时静默丢样式好。
 *
 * `pressedStyle` 给的是**该元素自己的设计档按压样式**(如 `textBtnPressed` 换背景色)。
 * 传了它就不再叠默认不透明度 —— 否则同一元素同时吃两套按压观感,而设计档本来就不是不透明度。
 */
type TappableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>
  pressedStyle?: StyleProp<ViewStyle>
}

/**
 * 触屏按压反馈的唯一口。
 *
 * 为什么不能用 `style={fn}`:本仓 babel 用 `importSource: react-native-css-interop`,
 * `wrap-jsx` **无条件**把注册表内组件(Pressable/TouchableOpacity/View/Text…)换成 interop 版。
 * interop 的 normalize config 对 `{className:'style'}` 会算出 `inlineProp='style'`,于是只要元素
 * 传了 style(与有没有 className 无关)就走 `collectInlineRules` ⇒ 非数组声明进 `applyRules` 的
 * else 分支 `assignToTarget(props, { ...declaration })`;而 `{ ...函数 }` === `{}` ⇒ 原 style
 * 被空对象盖掉 —— 后果不是"少个按压态",是**该元素整份内联样式消失**(守门 131 的真机定案同型)。
 *
 * 所以 pressed 态只能由组件内部持有,把 style 以**数组**形态交给原生 Pressable(数组是本仓
 * RN 侧的主流写法,interop 对它逐元素合并,值保留)。
 */
export const Tappable = forwardRef<View, TappableProps>(function Tappable(
  { style, pressedStyle, onPressIn, onPressOut, children, ...rest },
  ref,
) {
  const [pressed, setPressed] = useState(false)
  // 函数 children({({ pressed }) => ...})自己画按压态 —— 这时不能再叠本组件的 0.6,
  // 否则同一颗按钮吃两套淡出(观感偏深,且与设计档 pressedStyle 冲突)。pressed 交给
  // Pressable 原样回传给调用方,本组件的 useState 也随之停摆,省掉一次多余重渲染。
  const isFnChildren = typeof children === 'function'
  return (
    <Pressable
      {...rest}
      ref={ref}
      onPressIn={(e) => {
        if (!isFnChildren) setPressed(true)
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        if (!isFnChildren) setPressed(false)
        onPressOut?.(e)
      }}
      style={
        isFnChildren
          ? [style]
          : pressedStyle
            ? [style, pressed && pressedStyle]
            : [style, pressed && { opacity: PRESSED_OPACITY }]
      }
    >
      {children}
    </Pressable>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
