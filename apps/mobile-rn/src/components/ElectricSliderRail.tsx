// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电流滑轨(移动端) —— 对齐 Web `ihui-electric-rail` 2026-12-22 定档视觉:
 * 24px 蓝色电流轨道 + 斜纹/顶部高光 + 两束扫光 + 流动电弧 + 发光节点 + 白蓝滑块。
 * 推理强度轴与上下文窗口轴共用这一份实现,禁止各端各写一条紫色静态条。
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { STROKE_WIDTH, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { ELECTRIC_RAIL_PALETTE } from '@ihui/shared/ui/electric-rail-spec'

export const ELECTRIC_TRACK_HEIGHT = 32
const RAIL_HEIGHT = 24
const KNOB_SIZE = 28
const KNOB_INSET = KNOB_SIZE / 2
const NODE_SIZE = 8
const NODE_INSET = NODE_SIZE / 2
const HIT_AREA_WIDTH = 36
const HIT_AREA_INSET = HIT_AREA_WIDTH / 2
const GLOSS_TOP = 3

/** 与 Web 完全同形的三段电弧路径(viewBox 360×24,preserveAspectRatio=none 横向拉伸) */
const ARC_BASE =
  'M0 12 L28 12 L35 8.5 L41 15 L48 9.5 L55 12 L88 12 L95 9 L101 15.5 L108 8 L115 12 L148 12 L154 10 L160 15 L167 8.5 L174 12 L204 12 L210 9 L217 15.5 L224 8.5 L231 12 L264 12 L271 8 L278 15 L285 10 L291 12 L322 12 L329 8.5 L336 15 L343 9.5 L350 12 L360 12'
const ARC_A =
  'M0 12 L28 12 L35 8.5 L41 15 L48 9.5 L55 12 L88 12 L95 9 L101 15.5 L108 8 L115 12 L148 12 L154 10 L160 15 L167 8.5 L174 12 L204 12 L210 9 L217 15.5 L224 8.5 L231 12 L264 12 L271 8 L278 15 L285 10 L291 12 L322 12 L329 8.5 L336 15 L343 9.5 L350 12 L360 12'
const ARC_B =
  'M0 11.5 L20 11.5 L27 13.5 L34 7.5 L42 15.5 L49 10 L56 12 L82 12 L90 9.5 L97 14.5 L104 9 L111 12 L138 12 L146 8.5 L153 15 L160 10 L167 12 L196 12 L203 13.5 L210 8 L218 15 L226 10.5 L233 12 L259 12 L266 9 L273 15.5 L280 8.5 L287 12 L316 12 L323 10 L330 14 L337 8.5 L344 12 L360 12'

const AnimatedPath = Animated.createAnimatedComponent(Path)

export interface ElectricSliderRailProps<T extends string | number> {
  tiers: readonly T[]
  /** 当前已选档;不传表示自动/未选 */
  selectedValue?: T
  /** 滑块应停在第几档;null 表示不画滑块 */
  knobIndex: number | null
  disabled?: boolean
  labelOf: (tier: T) => string
  onChange?: (next: T | undefined) => void
  testID?: string
  knobTestID?: string
  tierTestIDPrefix: string
  style?: StyleProp<ViewStyle>
}

export function ElectricSliderRail<T extends string | number>({
  tiers,
  selectedValue,
  knobIndex,
  disabled = false,
  labelOf,
  onChange,
  testID,
  knobTestID,
  tierTestIDPrefix,
  style,
}: ElectricSliderRailProps<T>): React.ReactElement {
  const [railWidth, setRailWidth] = useState(0)
  const gid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const sweepA = useRef(new Animated.Value(0)).current
  const sweepB = useRef(new Animated.Value(0.37)).current
  const arcA = useRef(new Animated.Value(0)).current
  const arcB = useRef(new Animated.Value(0.35)).current
  const knobX = useRef(new Animated.Value(0)).current
  const knobInitialized = useRef(false)

  const onLayout = (event: LayoutChangeEvent): void => {
    const next = Math.round(event.nativeEvent.layout.width)
    setRailWidth((prev) => (Math.abs(prev - next) > 1 ? next : prev))
  }

  const innerWidth = Math.max(0, railWidth - KNOB_SIZE)
  const percentOf = (index: number): number =>
    tiers.length > 1 ? (index / (tiers.length - 1)) * 100 : 100

  const sweepAWidth = railWidth / 3
  const sweepBWidth = railWidth / 5
  const sweepATranslate = useMemo(
    () =>
      sweepA.interpolate({
        inputRange: [0, 1],
        outputRange: [-1.6 * sweepAWidth, 4.3 * sweepAWidth],
      }),
    [sweepA, sweepAWidth],
  )
  const sweepBTranslate = useMemo(
    () =>
      sweepB.interpolate({
        inputRange: [0, 1],
        outputRange: [-1.6 * sweepBWidth, 4.3 * sweepBWidth],
      }),
    [sweepB, sweepBWidth],
  )
  const arcADash = useMemo(
    () => arcA.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }),
    [arcA],
  )
  const arcBDash = useMemo(
    () => arcB.interpolate({ inputRange: [0, 1], outputRange: [0, -25] }),
    [arcB],
  )

  useEffect(() => {
    if (railWidth <= 0) return
    sweepA.setValue(0)
    sweepB.setValue(0.37)
    arcA.setValue(0)
    arcB.setValue(0.35)
    const animations = [
      Animated.loop(
        Animated.timing(sweepA, {
          toValue: 1,
          duration: 2200,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
      Animated.loop(
        Animated.timing(sweepB, {
          toValue: 1,
          duration: 3400,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
      Animated.loop(
        Animated.timing(arcA, {
          toValue: 1,
          duration: 1800,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
      ),
      Animated.loop(
        Animated.timing(arcB, {
          toValue: 1,
          duration: 1150,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
      ),
    ]
    animations.forEach((animation) => animation.start())
    return () => animations.forEach((animation) => animation.stop())
  }, [railWidth, sweepA, sweepB, arcA, arcB])

  const knobTarget =
    railWidth > 0 && knobIndex !== null
      ? (percentOf(knobIndex) / 100) * innerWidth - KNOB_SIZE / 2
      : null

  useEffect(() => {
    if (knobTarget === null) return
    if (!knobInitialized.current) {
      knobX.setValue(knobTarget)
      knobInitialized.current = true
      return
    }
    Animated.timing(knobX, {
      toValue: knobTarget,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [knobTarget, knobX])

  const stripeLines = useMemo(() => {
    const lines: number[] = []
    for (let x = -20; x < 380; x += 11) lines.push(x)
    return lines
  }, [])

  return (
    <View
      style={[styles.track, disabled ? styles.trackDim : null, style]}
      onLayout={onLayout}
      testID={testID}
    >
      <View pointerEvents="none" style={styles.railArea}>
        <View style={styles.railShadow}>
          <View style={styles.railClip}>
            <Svg width="100%" height="100%" viewBox="0 0 360 24" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id={`base-${gid}`} x1="0" y1="0" x2="1" y2="0">
                  {ELECTRIC_RAIL_PALETTE.baseStops.map((stop) => (
                    <Stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
                  ))}
                </LinearGradient>
                <LinearGradient id={`sheen-${gid}`} x1="0" y1="0" x2="0" y2="1">
                  {ELECTRIC_RAIL_PALETTE.sheenStops.map((stop) => (
                    <Stop
                      key={stop.offset}
                      offset={stop.offset}
                      stopColor={stop.color}
                      stopOpacity={stop.opacity}
                    />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect width="360" height="24" fill={`url(#base-${gid})`} />
              {stripeLines.map((x) => (
                <Path
                  key={x}
                  d={`M${x} 0 L${x + 12} 24`}
                  stroke={ELECTRIC_RAIL_PALETTE.stripe}
                  strokeWidth={1}
                />
              ))}
              <Rect width="360" height="24" fill={`url(#sheen-${gid})`} />
              <Path
                d={ARC_BASE}
                fill="none"
                stroke={ELECTRIC_RAIL_PALETTE.arcBase}
                strokeWidth={0.9}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <AnimatedPath
                d={ARC_A}
                fill="none"
                stroke={ELECTRIC_RAIL_PALETTE.arcAGlow}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={[14, 36]}
                strokeDashoffset={arcADash as unknown as number}
              />
              <AnimatedPath
                d={ARC_A}
                fill="none"
                stroke={ELECTRIC_RAIL_PALETTE.arcACore}
                strokeWidth={1.35}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={[14, 36]}
                strokeDashoffset={arcADash as unknown as number}
              />
              <AnimatedPath
                d={ARC_B}
                fill="none"
                stroke={ELECTRIC_RAIL_PALETTE.arcBGlow}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={[5, 20]}
                strokeDashoffset={arcBDash as unknown as number}
              />
              <AnimatedPath
                d={ARC_B}
                fill="none"
                stroke={ELECTRIC_RAIL_PALETTE.arcBCore}
                strokeWidth={1}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={[5, 20]}
                strokeDashoffset={arcBDash as unknown as number}
              />
            </Svg>
            <View style={styles.gloss} />
            {railWidth > 0 ? (
              <>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.sweep,
                    { width: sweepAWidth, transform: [{ translateX: sweepATranslate }] },
                  ]}
                >
                  <Svg width="100%" height="100%" viewBox="0 0 100 24" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id={`sweep-a-${gid}`} x1="0" y1="0" x2="1" y2="0">
                        {ELECTRIC_RAIL_PALETTE.sweepStops.map((stop) => (
                          <Stop
                            key={stop.offset}
                            offset={stop.offset}
                            stopColor={stop.color}
                            stopOpacity={stop.opacity}
                          />
                        ))}
                      </LinearGradient>
                    </Defs>
                    <Rect width="100" height="24" fill={`url(#sweep-a-${gid})`} />
                  </Svg>
                </Animated.View>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.sweep,
                    styles.sweepSlow,
                    { width: sweepBWidth, transform: [{ translateX: sweepBTranslate }] },
                  ]}
                >
                  <Svg width="100%" height="100%" viewBox="0 0 100 24" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id={`sweep-b-${gid}`} x1="0" y1="0" x2="1" y2="0">
                        {ELECTRIC_RAIL_PALETTE.sweepStops.map((stop) => (
                          <Stop
                            key={stop.offset}
                            offset={stop.offset}
                            stopColor={stop.color}
                            stopOpacity={stop.opacity}
                          />
                        ))}
                      </LinearGradient>
                    </Defs>
                    <Rect width="100" height="24" fill={`url(#sweep-b-${gid})`} />
                  </Svg>
                </Animated.View>
              </>
            ) : null}
          </View>
        </View>
      </View>

      <View pointerEvents="box-none" style={styles.coordArea}>
        {tiers.map((tier, index) =>
          index === 0 || index === tiers.length - 1 ? null : (
            <View
              key={`node-${String(tier)}`}
              pointerEvents="none"
              style={[styles.node, { left: `${percentOf(index)}%` }]}
            />
          ),
        )}
        {knobIndex !== null ? (
          <Animated.View
            pointerEvents="none"
            testID={knobTestID}
            style={[styles.knob, { transform: [{ translateX: knobX }] }]}
          >
            <View style={styles.knobShine} />
          </Animated.View>
        ) : null}
        {tiers.map((tier, index) => {
          const active = selectedValue === tier
          return (
            <Button
              key={String(tier)}
              variant="ghost"
              size="mini"
              accessibilityRole="radio"
              accessibilityLabel={labelOf(tier)}
              accessibilityState={{ checked: active, disabled }}
              disabled={disabled}
              onPress={() => onChange?.(active ? undefined : tier)}
              style={[styles.hitArea, { left: `${percentOf(index)}%` }]}
              testID={`${tierTestIDPrefix}${String(tier)}`}
            />
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  track: {
    height: ELECTRIC_TRACK_HEIGHT,
    justifyContent: 'center',
  },
  trackDim: {
    opacity: 0.6,
  },
  railArea: {
    position: 'absolute',
    left: KNOB_INSET,
    right: KNOB_INSET,
    top: rnSpacing.none,
    bottom: rnSpacing.none,
    justifyContent: 'center',
  },
  railShadow: {
    height: RAIL_HEIGHT,
    borderRadius: rnRadiusFor.chip,
    shadowColor: ELECTRIC_RAIL_PALETTE.railShadow,
    // 豁免类别：电气导轨品牌立体效果光,不是层级投影
    shadowOpacity: 0.34,
    shadowRadius: 8,
    shadowOffset: { width: rnSpacing.none, height: rnSpacing['2xs'] },
    elevation: 3,
  },
  railClip: {
    flex: 1,
    borderRadius: rnRadiusFor.chip,
    overflow: 'hidden',
    borderWidth: STROKE_WIDTH.base,
    borderColor: ELECTRIC_RAIL_PALETTE.railBorder, // stroke-exempt: 电气轨道彩色装饰描边
    backgroundColor: ELECTRIC_RAIL_PALETTE.railSurface,
  },
  gloss: {
    position: 'absolute',
    left: rnSpacing['xs-loose'],
    right: rnSpacing['xs-loose'],
    top: GLOSS_TOP,
    height: STROKE_WIDTH.base,
    borderRadius: rnRadiusFor.tiny,
    backgroundColor: ELECTRIC_RAIL_PALETTE.gloss,
  },
  sweep: {
    position: 'absolute',
    top: rnSpacing.none,
    bottom: rnSpacing.none,
    left: rnSpacing.none,
  },
  sweepSlow: {
    opacity: 0.68,
  },
  coordArea: {
    position: 'absolute',
    left: KNOB_INSET,
    right: KNOB_INSET,
    top: rnSpacing.none,
    bottom: rnSpacing.none,
  },
  node: {
    position: 'absolute',
    top: ELECTRIC_TRACK_HEIGHT / 2 - NODE_INSET,
    width: NODE_SIZE,
    height: NODE_SIZE,
    marginLeft: -NODE_INSET,
    borderRadius: NODE_INSET,
    backgroundColor: ELECTRIC_RAIL_PALETTE.nodeFill,
    borderWidth: STROKE_WIDTH.base,
    borderColor: ELECTRIC_RAIL_PALETTE.nodeBorder, // stroke-exempt: 电气滑轨节点装饰描边
    shadowColor: ELECTRIC_RAIL_PALETTE.nodeShadow,
    // 豁免类别：电气滑轨节点效果光,不是层级投影
    shadowOpacity: 0.9,
    shadowRadius: 3,
    shadowOffset: { width: rnSpacing.none, height: rnSpacing.none },
    elevation: 2,
  },
  knob: {
    position: 'absolute',
    top: ELECTRIC_TRACK_HEIGHT / 2 - KNOB_SIZE / 2,
    left: rnSpacing.none,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: rnRadiusFor.card,
    backgroundColor: ELECTRIC_RAIL_PALETTE.knobFill,
    borderWidth: STROKE_WIDTH.base,
    borderColor: ELECTRIC_RAIL_PALETTE.knobBorder, // stroke-exempt: 电气滑轨旋钮装饰描边
    shadowColor: ELECTRIC_RAIL_PALETTE.knobShadow,
    // 豁免类别：电气滑轨旋钮效果光,不是层级投影
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: rnSpacing.none, height: rnSpacing['2xs'] },
    elevation: 6,
  },
  knobShine: {
    position: 'absolute',
    left: rnSpacing['2xs'],
    right: rnSpacing['2xs'],
    top: rnSpacing['2xs'],
    height: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.card - 1,
    backgroundColor: ELECTRIC_RAIL_PALETTE.knobShine,
  },
  hitArea: {
    position: 'absolute',
    top: rnSpacing.none,
    width: HIT_AREA_WIDTH,
    height: ELECTRIC_TRACK_HEIGHT,
    marginLeft: -HIT_AREA_INSET,
  },
})

export default ElectricSliderRail
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
