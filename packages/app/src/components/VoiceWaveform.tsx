// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * VoiceWaveform — 录音中的实时声波绘制组件（跨端唯一实现）。
 *
 * 2026-12-18 从 apps/mobile-rn 上收到共享层：总管输入卡已收成跨端唯一组件
 * （Web 经 react-native-web 承载），录音态波形必须跟着同一份代码，不能在共享
 * 组件里再抄一份。视觉规则不变：7 根居中波形条、单时钟驱动相位、随实时音量
 * `level`（Animated.Value）缩放、颜色取主题主墨色。
 */
import { useEffect, useMemo, useRef } from 'react'
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { getRnTokens, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'

export type VoiceWaveformLevel = Animated.Value

export interface VoiceWaveformProps {
  /** 是否播放动画（默认 true；组件卸载时会自动停止） */
  active?: boolean
  /** 实时音量 0..1（可选；由录音 hook 的 Animated.Value 驱动，不走 React 状态） */
  level?: VoiceWaveformLevel
  /** 波形颜色（默认亮色主题主墨色；宿主应按当前主题传色） */
  color?: string
  style?: StyleProp<ViewStyle>
}

const BAR_COUNT = 7
const SAMPLE_COUNT = 17
const CYCLE_MS = 1600
const WAVE_HEIGHT = rnSpacing['3xl']
const BAR_WIDTH = rnSpacing.xs
const BAR_GAP = rnSpacing.xs
/** 相邻波形条的相位差（弧度），让波峰从左向右缓慢流动 */
const PHASE_STEP = 0.32

export function VoiceWaveform({ active = true, level, color, style }: VoiceWaveformProps) {
  const clock = useRef(new Animated.Value(0)).current
  // react-native-web 不支持原生驱动，显式关掉避免开发态告警；原生端保持 true。
  const useNativeDriver = Platform.OS !== 'web'

  useEffect(() => {
    if (!active) {
      clock.stopAnimation()
      clock.setValue(0)
      return
    }
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: 1,
        duration: CYCLE_MS,
        easing: Easing.linear,
        useNativeDriver,
      }),
    )
    clock.setValue(0)
    loop.start()
    return () => {
      loop.stop()
      clock.setValue(0)
    }
  }, [active, clock, useNativeDriver])

  const bars = useMemo(() => {
    const inputRange = Array.from({ length: SAMPLE_COUNT }, (_, k) => k / (SAMPLE_COUNT - 1))
    const amplitude = level
      ? level.interpolate({
          inputRange: [0, 1],
          outputRange: [0.55, 1],
          extrapolate: 'clamp',
        })
      : null
    return Array.from({ length: BAR_COUNT }, (_, index) => {
      const t = index / (BAR_COUNT - 1)
      const envelope = 0.42 + 0.58 * Math.sin(Math.PI * t)
      const phase = index * PHASE_STEP
      const waveScale = clock.interpolate({
        inputRange,
        outputRange: inputRange.map(
          (s) => 0.5 + 0.5 * ((Math.sin(2 * Math.PI * (s + phase)) + 1) / 2),
        ),
      })
      const scaleY = amplitude
        ? Animated.multiply(waveScale, amplitude)
        : Animated.multiply(waveScale, 0.82)
      return { baseHeight: WAVE_HEIGHT * envelope, scaleY }
    })
  }, [clock, level])

  const ink = color ?? getRnTokens('light').text.primary

  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.wave, style]}
    >
      {bars.map((bar, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            {
              height: bar.baseHeight,
              backgroundColor: ink,
              transform: [{ scaleY: bar.scaleY }],
            },
          ]}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wave: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: WAVE_HEIGHT,
    gap: BAR_GAP,
  },
  bar: {
    width: BAR_WIDTH,
    borderRadius: rnRadiusFor.tiny,
  },
})
