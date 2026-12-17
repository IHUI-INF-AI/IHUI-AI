// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FadeSlideIn —— 列表/卡片入场动效（共享层，2026-12-12 美化细化第一批）。
 *
 * 用法：把要入场的块包一层，`delay` 按 index 递增做 stagger（建议 35-55ms/项，
 * 一屏最多延迟到 300ms，再长会让用户等动画）。
 *
 * 平台策略：RN `Animated.timing`（小程序 rn-compat 有补间引擎、Web 走
 * react-native-web），不依赖 reanimated，也不需要 `Platform.OS` 分支。
 *
 * 手感：位移 10px + 淡入 260ms cubic-out 是克制档——快了像闪一下，慢了像卡。
 * 只驱动 opacity/transform，不触发布局；卸载时 stop，不泄漏动画。
 */
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, type StyleProp, type ViewStyle } from 'react-native'

export interface FadeSlideInProps {
  children: React.ReactNode
  /** 入场延迟（ms），配合 index 做 stagger */
  delay?: number
  /** 位移起点（px），默认 10 */
  offsetY?: number
  /** 时长（ms），默认 260 */
  duration?: number
  style?: StyleProp<ViewStyle>
  /** 传 false 可跳过动画（例如用户开了"减少动态效果"） */
  enabled?: boolean
}

/**
 * 跟随系统「减弱动态效果」开关：开启时入场动画自动跳过、直接落地终态。
 * 系统/兼容层不提供该能力时静默按 false 处理，不抛错。
 */
function useReduceMotionEnabled(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    let alive = true
    try {
      AccessibilityInfo?.isReduceMotionEnabled?.()
        ?.then((on: boolean) => { if (alive) setReduced(Boolean(on)) })
        ?.catch(() => {})
      const sub = AccessibilityInfo?.addEventListener?.('reduceMotionChanged', (on: boolean) => setReduced(Boolean(on)))
      return () => {
        alive = false
        sub?.remove?.()
      }
    } catch {
      return undefined
    }
  }, [])
  return reduced
}

export function FadeSlideIn({
  children,
  delay = 0,
  offsetY = 10,
  duration = 260,
  style,
  enabled = true,
}: FadeSlideInProps) {
  // 系统开了「减弱动态效果」就自动不播动画，调用方无需逐处传 enabled
  const reduceMotion = useReduceMotionEnabled()
  const active = enabled && !reduceMotion
  const v = useRef(new Animated.Value(active ? 0 : 1)).current

  useEffect(() => {
    if (!active) {
      v.setValue(1)
      return
    }
    const anim = Animated.timing(v, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    anim.start()
    return () => anim.stop()
  }, [v, delay, duration, active])

  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [offsetY, 0] })

  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
