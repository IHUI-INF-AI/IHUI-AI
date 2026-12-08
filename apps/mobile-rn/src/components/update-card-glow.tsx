// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 更新卡后面的紫辉光层（OTA / APK 共用）。
 *
 * 2026-12-01 抽出的原因：两卡之前各画一层静态阴影，只有 OTA 自己偷偷呼吸，
 * 下载/安装时看起来像“卡死了”。现在辉光层统一由本组件负责：
 *  - 静止态：满强度、不缩放；
 *  - 下载/安装过程：按 UPDATE_PROMPT.halo.pulse 做 3.6 秒一循环的微弱呼吸；
 *  - 只动透明度和 1% 缩放，不改变阴影模糊半径，低端机也不会因为重绘阴影掉帧。
 */
import * as React from 'react'
import { Animated, Easing, StyleSheet } from 'react-native'
import { UPDATE_PROMPT } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { AI_INPUT_GLOW_SHADOW } from '../theme/ai-input-glow'

export function UpdateCardGlow({
  top,
  height,
  active,
}: {
  top: number
  height: number
  active: boolean
}): React.JSX.Element {
  const pulse = UPDATE_PROMPT.halo.pulse
  const opacity = React.useRef(new Animated.Value(active ? pulse.minOpacity : 1)).current
  const scale = React.useRef(new Animated.Value(active ? pulse.minScale : 1)).current

  React.useEffect(() => {
    if (!active) {
      opacity.setValue(1)
      scale.setValue(1)
      return
    }
    opacity.setValue(pulse.minOpacity)
    scale.setValue(pulse.minScale)
    const half = pulse.periodMs / 2
    const breathe = (toOpacity: number, toScale: number) =>
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: toOpacity,
          duration: half,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: toScale,
          duration: half,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    const loop = Animated.loop(
      Animated.sequence([
        breathe(pulse.maxOpacity, pulse.maxScale),
        breathe(pulse.minOpacity, pulse.minScale),
      ]),
    )
    loop.start()
    return () => {
      loop.stop()
      opacity.setValue(1)
      scale.setValue(1)
    }
  }, [
    active,
    opacity,
    scale,
    pulse.minOpacity,
    pulse.maxOpacity,
    pulse.minScale,
    pulse.maxScale,
    pulse.periodMs,
  ])

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.glow,
        {
          top,
          height,
          opacity,
          transform: [{ scale }],
        },
      ]}
    />
  )
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    left: UPDATE_PROMPT.mobile.side,
    right: UPDATE_PROMPT.mobile.side,
    borderRadius: UPDATE_PROMPT.card.radius,
    backgroundColor: tokens.surface.card,
    boxShadow: AI_INPUT_GLOW_SHADOW,
    zIndex: 1,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
