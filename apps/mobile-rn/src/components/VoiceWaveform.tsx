// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * VoiceWaveform — 录音中的实时声波绘制组件（RN 单源）。
 *
 * 为什么独立成组件：InputArea 里原先用 30 根等宽条各自跑慢速循环，节奏生硬、
 * 与说话音量无关、宽得占满整行。重构后只保留 7 根居中波形条：
 * - 单一时钟驱动相位偏移，形成连续流动的波形，起停不抖动；
 * - 传入实时音量 `level`（0..1 的 Animated.Value）时，波形高度随说话强弱变化；
 *   不传时按稳定的呼吸幅度展示，兼容尚未接入音量的宿主；
 * - 高度按正弦包络取中间高、两端低，颜色走主题墨档，不引入额外颜色。
 *
 * 音量值走 Animated.Value 而非 React state：录音期间每秒更新约 10 次，
 * 不触发宿主屏（总管页）整屏重渲染，只驱动原生层缩放动画。
 */
import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'

export type VoiceWaveformLevel = Animated.Value

export interface VoiceWaveformProps {
  /** 是否播放动画（默认 true；组件卸载时会自动停止） */
  active?: boolean
  /** 实时音量 0..1（可选；由录音 hook 的 Animated.Value 驱动，不走 React 状态） */
  level?: VoiceWaveformLevel
  /** 波形颜色（默认主题主墨色） */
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
        useNativeDriver: true,
      }),
    )
    clock.setValue(0)
    loop.start()
    return () => {
      loop.stop()
      clock.setValue(0)
    }
  }, [active, clock])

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
              backgroundColor: color ?? tokens.text.primary,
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
