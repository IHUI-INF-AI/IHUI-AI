// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * MoneyNumberText — 全项目金额数字动效的 RN 唯一实现（2026-12-24 李总定稿方案 A）。
 * Web 原生唯一实现在 `apps/web/src/components/common/MoneyNumberText.tsx`，两端共用同一份共享规范。
 *
 * - 首次进入：0 → 实际金额（约 0.8 秒缓出）；
 * - 金额变化：逐位纵向滚轮切换（约 0.6 秒缓出）+ 一次轻微金色高亮；
 * - 只有显式 `tone="money"`（余额/充值/奖励金额等涉钱场景）才允许金色高亮；
 *   默认 neutral，只滚数字不扫金；不接受外部传入任意高亮色，避免普通数字误用金色；
 * - 不翻牌；系统开启「减少动态效果」直接落位；动效规则/曲线/序列统一取
 *   `@ihui/shared/ui/money-number-spec`，禁止在业务页面另写第二套滚数字实现。
 */
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native'
import { useReduceMotionEnabled } from '@ihui/ui-native'
import {
  MONEY_NUMBER_SPEC,
  moneyNumberCanRollDigitByDigit,
  moneyNumberEaseOutCubic,
  moneyNumberHighlightEnabled,
  moneyNumberIsDigit,
  moneyNumberRollSequence,
  type MoneyNumberRollState,
  type MoneyNumberTone,
} from '@ihui/shared/ui/money-number-spec'
import { useAppColorScheme } from '../theme/color-scheme'
import { getTokens } from '../theme/tokens'

export interface MoneyNumberTextProps {
  /** 原始数值；undefined 表示尚未加载，显示占位符 */
  value?: number
  /** 最终值格式化 */
  format: (value: number | undefined) => string
  /** 数值滚动过程格式化 */
  formatCount: (value: number, target: number) => string
  textStyle: StyleProp<TextStyle>
  lineHeight: number
  baseColor: string
  /** 语义档：只有 money 才允许金色高亮；默认 neutral */
  tone?: MoneyNumberTone
  /** 启动屏是否已完全退场；false 时停在 0 起跑线，退场后再播入场滚动 */
  revealed?: boolean
}

interface RollingRowProps {
  roll: MoneyNumberRollState
  progress: Animated.Value
  color: Animated.AnimatedInterpolation<string>
  textStyle: StyleProp<TextStyle>
  lineHeight: number
}

function RollingRow({ roll, progress, color, textStyle, lineHeight }: RollingRowProps) {
  const fromChars = Array.from(roll.from)
  const toChars = Array.from(roll.to)
  return (
    <View style={[styles.row, { height: lineHeight }]} testID="money-number-roll">
      {toChars.map((ch, index) => {
        const prev = fromChars[index] ?? ch
        if (prev === ch || !moneyNumberIsDigit(prev) || !moneyNumberIsDigit(ch)) {
          return (
            <Animated.Text key={`${index}-${ch}`} style={[textStyle, { color }]}>
              {ch}
            </Animated.Text>
          )
        }
        const seq = moneyNumberRollSequence(Number(prev), Number(ch), roll.direction)
        const steps = seq.length - 1
        const digits = roll.direction === 1 ? seq : [...seq].reverse()
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: roll.direction === 1 ? [0, -steps * lineHeight] : [-steps * lineHeight, 0],
        })
        return (
          <View key={`${index}-${prev}-${ch}`} style={{ height: lineHeight, overflow: 'hidden' }}>
            <Animated.View style={{ transform: [{ translateY }] }}>
              {digits.map((digit, i) => (
                <Animated.Text
                  key={`${i}-${digit}`}
                  style={[textStyle, styles.digitCell, { height: lineHeight, lineHeight, color }]}
                >
                  {String(digit)}
                </Animated.Text>
              ))}
            </Animated.View>
          </View>
        )
      })}
    </View>
  )
}

export function MoneyNumberText({
  value,
  format,
  formatCount,
  textStyle,
  lineHeight,
  baseColor,
  tone = 'neutral',
  revealed = true,
}: MoneyNumberTextProps) {
  const formatRef = useRef(format)
  formatRef.current = format
  const formatCountRef = useRef(formatCount)
  formatCountRef.current = formatCount
  const reduceMotion = useReduceMotionEnabled()
  const scheme = useAppColorScheme()
  const highlightColor = getTokens(scheme === 'dark' ? 'dark' : 'light').vip.goldText
  const highlightEnabled = moneyNumberHighlightEnabled(tone)

  const [displayText, setDisplayText] = useState(() => {
    if (value === undefined || value <= 0) return format(value)
    return formatCount(0, value)
  })
  const [roll, setRoll] = useState<MoneyNumberRollState | null>(null)

  const settledValueRef = useRef<number | undefined>(undefined)
  const rollProgress = useRef(new Animated.Value(0)).current
  const tint = useRef(new Animated.Value(0)).current

  const animatedColor = tint.interpolate({
    inputRange: [0, 1],
    outputRange: [baseColor, highlightColor],
  })

  useEffect(() => {
    let cancelled = false
    let rafId: number | null = null
    let timerId: ReturnType<typeof setTimeout> | null = null
    let rollAnimation: Animated.CompositeAnimation | null = null
    let tintAnimation: Animated.CompositeAnimation | null = null

    const fmt = formatRef.current
    const fmtCount = formatCountRef.current
    const clearPending = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      if (timerId) {
        clearTimeout(timerId)
        timerId = null
      }
      rollAnimation?.stop()
      tintAnimation?.stop()
    }

    const startHighlight = () => {
      // 只有涉钱语义才允许金色高亮；neutral 只滚数字，tint 恒为 0（保持基色）
      if (!highlightEnabled) return
      tint.setValue(0)
      tintAnimation = Animated.sequence([
        Animated.timing(tint, {
          toValue: 1,
          duration: MONEY_NUMBER_SPEC.highlightInMs,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(tint, {
          toValue: 0,
          duration: MONEY_NUMBER_SPEC.highlightOutMs,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
      ])
      tintAnimation.start()
    }

    const runCountUp = (from: number, to: number, duration: number, highlight: boolean) => {
      setRoll(null)
      if (highlight) startHighlight()
      const startAt = Date.now()
      const unitBasis = Math.max(from, to)
      const scheduleNext = (fn: () => void) => {
        if (typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(fn)
        } else {
          timerId = setTimeout(fn, 16)
        }
      }
      const tick = () => {
        if (cancelled) return
        const progress = Math.min(1, (Date.now() - startAt) / duration)
        if (progress >= 1) {
          setDisplayText(fmt(to))
          settledValueRef.current = to
          return
        }
        setDisplayText(fmtCount(from + (to - from) * moneyNumberEaseOutCubic(progress), unitBasis))
        scheduleNext(tick)
      }
      setDisplayText(fmtCount(from, unitBasis))
      scheduleNext(tick)
    }

    const runRoll = (fromText: string, toText: string, direction: 1 | -1, nextValue: number) => {
      setRoll({ from: fromText, to: toText, direction })
      rollProgress.setValue(0)
      rollAnimation = Animated.timing(rollProgress, {
        toValue: 1,
        duration: MONEY_NUMBER_SPEC.rollMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      })
      rollAnimation.start()
      startHighlight()
      timerId = setTimeout(() => {
        if (cancelled) return
        setRoll(null)
        setDisplayText(toText)
        rollProgress.setValue(0)
        tint.setValue(0)
        settledValueRef.current = nextValue
      }, MONEY_NUMBER_SPEC.rollMs + 30)
    }

    if (reduceMotion || value === undefined || value <= 0) {
      clearPending()
      setRoll(null)
      setDisplayText(fmt(value))
      if (!reduceMotion) settledValueRef.current = value
    } else if (!revealed) {
      // 启动屏尚在遮挡：先停在 0 起跑线且不记 settled，等退场后释放入场滚动
      clearPending()
      setRoll(null)
      setDisplayText(fmtCount(0, value))
    } else {
      const settled = settledValueRef.current
      if (settled === undefined) {
        runCountUp(0, value, MONEY_NUMBER_SPEC.enterMs, false)
      } else if (value !== settled) {
        const fromText = fmt(settled)
        const toText = fmt(value)
        if (fromText === toText) {
          setRoll(null)
          setDisplayText(toText)
          settledValueRef.current = value
        } else if (moneyNumberCanRollDigitByDigit(fromText, toText)) {
          runRoll(fromText, toText, value > settled ? 1 : -1, value)
        } else {
          runCountUp(settled, value, MONEY_NUMBER_SPEC.rollMs, true)
        }
      }
    }

    return () => {
      cancelled = true
      clearPending()
    }
  }, [value, reduceMotion, revealed, rollProgress, tint, highlightEnabled])

  if (roll) {
    return (
      <RollingRow
        roll={roll}
        progress={rollProgress}
        color={animatedColor}
        textStyle={textStyle}
        lineHeight={lineHeight}
      />
    )
  }

  return (
    <Animated.Text style={[textStyle, { color: animatedColor }]} numberOfLines={1}>
      {displayText}
    </Animated.Text>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'nowrap',
  },
  digitCell: {
    textAlign: 'left',
  },
})
