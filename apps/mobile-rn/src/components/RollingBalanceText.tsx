// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * RollingBalanceText — 小方助手卡余额数字的「滚动入场 + 逐位滚轮刷新」动效。
 *
 * 2026-12-24 李总定稿方案 A:
 * - 首次进入: 0 滚动到实际余额(约 0.8 秒缓出);
 * - 余额变化: 每一位数字纵向滚轮切换(约 0.6 秒缓出),同时一次轻微金色高亮;
 * - 只换数字动效,不做翻牌;等宽数字(fontVariant: tabular-nums)防抖动;
 * - 系统开启「减少动态效果」时直接落位,不做动画;不新增第三方依赖,复用 RN Animated。
 */
import { useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native'
import { useLaunchRevealed } from '../context/LaunchRevealContext'

const ENTER_MS = 800
const ROLL_MS = 600
const HIGHLIGHT_IN_MS = 220
const HIGHLIGHT_OUT_MS = 380

type RollState = {
  from: string
  to: string
  direction: 1 | -1
}

export interface RollingBalanceTextProps {
  /** 原始余额;undefined 表示尚未加载,显示占位符 */
  value?: number
  /** 最终值格式化(与卡片原 formatTokenValue 同一函数) */
  format: (value: number | undefined) => string
  /** 滚动过程格式化:target>=10000 时按「万」一位小数滚动,避免 0→5000→1.5万 跳变 */
  formatCount: (value: number, target: number) => string
  textStyle: StyleProp<TextStyle>
  lineHeight: number
  baseColor: string
  highlightColor: string
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t))
  return 1 - (1 - clamped) ** 3
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

/** 生成从 old 滚到 next 的数字序列(进位/退位按 0-9 环形);方向与余额增减一致。 */
function rollSequence(from: number, to: number, direction: 1 | -1): number[] {
  const seq = [from]
  let cur = from
  for (let guard = 0; guard < 10 && cur !== to; guard += 1) {
    cur = (cur + direction + 10) % 10
    seq.push(cur)
  }
  return seq
}

function canRollDigitByDigit(from: string, to: string): boolean {
  const a = Array.from(from)
  const b = Array.from(to)
  if (a.length !== b.length) return false
  return a.every((ch, i) => {
    const next = b[i]
    if (next === undefined) return false
    return ch === next || (isDigit(ch) && isDigit(next))
  })
}

interface RollingRowProps {
  roll: RollState
  progress: Animated.Value
  color: Animated.AnimatedInterpolation<string>
  textStyle: StyleProp<TextStyle>
  lineHeight: number
}

function RollingRow({ roll, progress, color, textStyle, lineHeight }: RollingRowProps) {
  const fromChars = Array.from(roll.from)
  const toChars = Array.from(roll.to)
  return (
    <View style={[styles.row, { height: lineHeight }]} testID="ia-balance-roll">
      {toChars.map((ch, index) => {
        const prev = fromChars[index] ?? ch
        if (prev === ch || !isDigit(prev) || !isDigit(ch)) {
          return (
            <Animated.Text key={`${index}-${ch}`} style={[textStyle, { color }]}>
              {ch}
            </Animated.Text>
          )
        }
        const seq = rollSequence(Number(prev), Number(ch), roll.direction)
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

export default function RollingBalanceText({
  value,
  format,
  formatCount,
  textStyle,
  lineHeight,
  baseColor,
  highlightColor,
}: RollingBalanceTextProps) {
  const formatRef = useRef(format)
  formatRef.current = format
  const formatCountRef = useRef(formatCount)
  formatCountRef.current = formatCount
  // 冷启动时本卡在品牌启动屏下预热,等启动屏完全退场后再播 0→余额入场滚动
  const launchRevealed = useLaunchRevealed()

  const [reduceMotion, setReduceMotion] = useState(false)
  const [displayText, setDisplayText] = useState(() => {
    if (value === undefined || value <= 0) return format(value)
    return formatCount(0, value)
  })
  const [roll, setRoll] = useState<RollState | null>(null)

  const settledValueRef = useRef<number | undefined>(undefined)
  const rollProgress = useRef(new Animated.Value(0)).current
  const tint = useRef(new Animated.Value(0)).current

  const animatedColor = tint.interpolate({
    inputRange: [0, 1],
    outputRange: [baseColor, highlightColor],
  })

  useEffect(() => {
    const info = AccessibilityInfo as typeof AccessibilityInfo | undefined
    if (!info?.isReduceMotionEnabled) return
    let active = true
    info
      .isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(Boolean(enabled))
      })
      .catch(() => {})
    const subscription = info.addEventListener?.('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled))
    })
    return () => {
      active = false
      subscription?.remove?.()
    }
  }, [])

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
      tint.setValue(0)
      tintAnimation = Animated.sequence([
        Animated.timing(tint, {
          toValue: 1,
          duration: HIGHLIGHT_IN_MS,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(tint, {
          toValue: 0,
          duration: HIGHLIGHT_OUT_MS,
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
      const tick = () => {
        if (cancelled) return
        const progress = Math.min(1, (Date.now() - startAt) / duration)
        if (progress >= 1) {
          setDisplayText(fmt(to))
          settledValueRef.current = to
          return
        }
        setDisplayText(fmtCount(from + (to - from) * easeOutCubic(progress), unitBasis))
        scheduleNext(tick)
      }
      const scheduleNext = (fn: () => void) => {
        if (typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(fn)
        } else {
          timerId = setTimeout(fn, 16)
        }
      }
      setDisplayText(fmtCount(from, unitBasis))
      scheduleNext(tick)
    }

    const runRoll = (fromText: string, toText: string, direction: 1 | -1, nextValue: number) => {
      setRoll({ from: fromText, to: toText, direction })
      rollProgress.setValue(0)
      rollAnimation = Animated.timing(rollProgress, {
        toValue: 1,
        duration: ROLL_MS,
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
      }, ROLL_MS + 30)
    }

    if (reduceMotion || value === undefined || value <= 0) {
      clearPending()
      setRoll(null)
      setDisplayText(fmt(value))
      if (!reduceMotion) settledValueRef.current = value
    } else if (!launchRevealed) {
      // 启动屏尚在遮挡:先停在 0 起跑线且不记 settled,等退场后释放入场滚动
      clearPending()
      setRoll(null)
      setDisplayText(fmtCount(0, value))
    } else {
      const settled = settledValueRef.current
      if (settled === undefined) {
        runCountUp(0, value, ENTER_MS, false)
      } else if (value !== settled) {
        const fromText = fmt(settled)
        const toText = fmt(value)
        if (fromText === toText) {
          setRoll(null)
          setDisplayText(toText)
          settledValueRef.current = value
        } else if (canRollDigitByDigit(fromText, toText)) {
          runRoll(fromText, toText, value > settled ? 1 : -1, value)
        } else {
          runCountUp(settled, value, ROLL_MS, true)
        }
      }
    }

    return () => {
      cancelled = true
      clearPending()
    }
  }, [value, reduceMotion, launchRevealed, rollProgress, tint])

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
