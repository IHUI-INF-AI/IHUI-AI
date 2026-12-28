// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 纸飞机发送键动效唯一实现（Web 走 globals.css .ihui-send-action；RN 走本 hook）。
 * 交互：输入就绪弹入、按下压制倾斜、松手回弹、点击发射回位；系统减弱动态效果时全部关闭。
 * 2026-12-28 统一纠偏：只做绕自身中心的 scale / rotate，禁止任何横向/纵向位移，
 * 避免 16px 纸飞机在紧凑按钮里被顶到右上角显得偏心（Web 同步同口径）。
 * 时长/弹簧只取 @ihui/design-tokens 的 rnMotionSpring，不在端内另写常量。
 */
import { useCallback, useEffect, useRef } from 'react'
import { Animated } from './rn'
import { rnMotionSpring } from '@ihui/design-tokens'
import { useReduceMotionEnabled } from './use-reduce-motion'

export function useSendPlaneMotion(ready: boolean) {
  const reduceMotion = useReduceMotionEnabled()
  const scale = useRef(new Animated.Value(1)).current
  const rotate = useRef(new Animated.Value(0)).current

  const settle = useCallback(
    (bounciness: number) => {
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          speed: rnMotionSpring.release,
          bounciness,
          useNativeDriver: true,
        }),
        Animated.spring(rotate, {
          toValue: 0,
          speed: rnMotionSpring.release,
          bounciness,
          useNativeDriver: true,
        }),
      ]).start()
    },
    [scale, rotate],
  )

  const pressIn = useCallback(() => {
    if (reduceMotion) return
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.88,
        speed: rnMotionSpring.press,
        bounciness: 0,
        useNativeDriver: true,
      }),
      Animated.spring(rotate, {
        toValue: -8,
        speed: rnMotionSpring.press,
        bounciness: 0,
        useNativeDriver: true,
      }),
    ]).start()
  }, [reduceMotion, scale, rotate])

  const pressOut = useCallback(() => {
    if (reduceMotion) return
    settle(6)
  }, [reduceMotion, settle])

  const launch = useCallback(() => {
    if (reduceMotion) return
    scale.setValue(0.82)
    rotate.setValue(-12)
    settle(8)
  }, [reduceMotion, scale, rotate, settle])

  useEffect(() => {
    if (reduceMotion || !ready) return
    scale.setValue(0.84)
    rotate.setValue(8)
    settle(9)
  }, [ready, reduceMotion, scale, rotate, settle])

  const rotateDeg = rotate.interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] })
  return {
    style: { transform: [{ scale }, { rotate: rotateDeg }] },
    pressIn,
    pressOut,
    launch,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
