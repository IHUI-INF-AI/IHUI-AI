// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Animated, Pressable, Text, View, type ViewStyle } from './rn'
import { AppModal } from './app-modal'
import { ELEVATION_STEPS, cn, type RnElevation } from '@ihui/design-tokens'
import { Tappable } from './tappable'
import { useReduceMotionEnabled } from './use-reduce-motion'
import {
  TOOLTIP_GAP_PX,
  TOOLTIP_LINE_HEIGHT_PX,
  TOOLTIP_MOTION_DURATION_MS,
  TOOLTIP_MOTION_TRAVEL_PX,
  TOOLTIP_PADDING_X_PX,
  TOOLTIP_PADDING_Y_PX,
  TOOLTIP_RADIUS_TIER,
  TOOLTIP_SHADOW_TIER,
  TOOLTIP_TEXT_TIER,
} from '@ihui/shared/ui/tooltip-spec'

/**
 * 平台专属项(不下沉 tooltip-spec,两端允许不同形,逐条登记):
 *  - `MAX_WIDTH`:本端单端档,web 端没有对应槽位(属产品定档,spec 头注已登记待裁);
 *  - 进出场时长/位移/缩放与 web 同源(`TOOLTIP_MOTION_*`:200ms、4px、95%→100%),只是承载换成 Animated;
 *  - `delayLongPress={300}` 长按触发:移动端无 hover 通道,web 是 hover/focus(规则6 机制差,不下沉);
 *  - `Modal` + `measureInWindow` 自绘定位:本端的定位承载,web 走 Radix Popper 的 `sideOffset` prop;
 *  - `border border-line-container`:nativewind 不继承 web tokens 的边框默认色,须显式给边框色类;
 *  - 无 `z-popover` / `overflow-hidden` / Arrow:本端没有 z-index 通道、不经父容器裁剪、无箭头件;
 *  - 字色落内层 Text:View 不着字色(web 落在 Content 根);
 *  - 类名字面量:必须留在本文件 —— nativewind 只扫本包源,spec 文件不在扫描面内,拼串产不出规则。
 *  ⇒ 取值档一律取自 tooltip-spec,本文件只做"档 → 本端承载类 / 样式"的映射。
 */
const RADIUS_CLASS: Record<typeof TOOLTIP_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 12: 'px-md' }
const PADDING_Y_CLASS: Record<number, string> = { 6: 'py-xs-loose' }
const TEXT_CLASS: Record<typeof TOOLTIP_TEXT_TIER, string> = { xs: 'text-label' }
const SHADOW_CLASS: Record<typeof TOOLTIP_SHADOW_TIER, string> = { none: 'shadow-none' }
/**
 * 原生端 `shadow-elevation-*` 类里的 `var(--shadow-elevation-*)` 无法解析(NativeWind 的
 * parseBoxShadowValue 判 valid=false,类照旧在、样式为零) ⇒ 同一档再投影成 RN 四元组合并进 style,
 * 类名保留给能解析 CSS 变量的渲染面(web),两端都不会静默失样式。
 */
const SHADOW_ELEVATION: Record<string, RnElevation> = {
  'shadow-none': ELEVATION_STEPS.none,
}

export interface TooltipProps {
  children: ReactNode
  content: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
}

const ANIM_DURATION = TOOLTIP_MOTION_DURATION_MS
const MAX_WIDTH = 240

interface TriggerRect {
  x: number
  y: number
  width: number
  height: number
}

interface ContentSize {
  width: number
  height: number
}

/**
 * RN Tooltip — 长按触发(RN 移动端无 hover)。
 * 用 RN Modal + Animated fadeIn 实现,根据 trigger 元素的 measureInWindow 进行 side 定位。
 */
export function Tooltip({ children, content, side = 'top' }: TooltipProps) {
  const [visible, setVisible] = useState(false)
  const [rect, setRect] = useState<TriggerRect | null>(null)
  const [contentSize, setContentSize] = useState<ContentSize | null>(null)
  const progress = useRef(new Animated.Value(0)).current
  const triggerRef = useRef<View>(null)
  // 系统开了「减弱动态效果」:气泡直接显示,不播淡入补间
  const reduceMotion = useReduceMotionEnabled()

  const show = useCallback(() => {
    // 显式标注形参:RN 宿主下由 RN 的类型给,小程序宿主下 `View` 来自 @tarojs/components,
    // 其 measureInWindow 回调未定型 ⇒ 隐式 any(TS7006)。显式写死两端都成立。
    triggerRef.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
      setRect({ x, y, width, height })
      setVisible(true)
    })
  }, [])

  const hide = useCallback(() => setVisible(false), [])

  useEffect(() => {
    if (visible) {
      if (reduceMotion) {
        progress.setValue(1)
        return
      }
      Animated.timing(progress, {
        toValue: 1,
        duration: ANIM_DURATION,
        useNativeDriver: true,
      }).start()
    } else {
      progress.setValue(0)
    }
  }, [visible, progress, reduceMotion])

  const shadowClass = SHADOW_CLASS[TOOLTIP_SHADOW_TIER]

  // 与 web 同源:沿气泡出现方向从 4px 外滑入 + 95%→100% 微缩放,仅用 opacity/transform 走原生驱动。
  const signedTravel =
    side === 'top' || side === 'left' ? TOOLTIP_MOTION_TRAVEL_PX : -TOOLTIP_MOTION_TRAVEL_PX
  const travel = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [signedTravel, 0],
  })
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] })
  const transform =
    side === 'left' || side === 'right'
      ? [{ translateX: travel }, { scale }]
      : [{ translateY: travel }, { scale }]

  const computePosition = (): ViewStyle => {
    if (!rect || !contentSize) return { opacity: 0 }
    const { x, y, width, height } = rect
    const { width: cw, height: ch } = contentSize
    switch (side) {
      case 'top':
        return { left: x + width / 2 - cw / 2, top: y - ch - TOOLTIP_GAP_PX }
      case 'bottom':
        return { left: x + width / 2 - cw / 2, top: y + height + TOOLTIP_GAP_PX }
      case 'left':
        return { left: x - cw - TOOLTIP_GAP_PX, top: y + height / 2 - ch / 2 }
      case 'right':
        return { left: x + width + TOOLTIP_GAP_PX, top: y + height / 2 - ch / 2 }
    }
  }

  return (
    <>
      <Tappable ref={triggerRef} onLongPress={show} delayLongPress={300}>
        {children}
      </Tappable>
      <AppModal visible={visible} variant="none" onRequestClose={hide}>
        {/* pressable-exempt: 遮罩层,按压即隐藏,不应带按压态反馈 */}
        {/* pressable-exempt: 点外部关闭的透明捕获层,与遮罩同类 */}
        <Pressable className="flex-1" onPress={hide}>
          <Animated.View
            pointerEvents="none"
            onLayout={(e: { nativeEvent: { layout: { width: number; height: number } } }) =>
              setContentSize({
                width: e.nativeEvent.layout.width,
                height: e.nativeEvent.layout.height,
              })
            }
            style={[
              { position: 'absolute', opacity: progress, maxWidth: MAX_WIDTH, transform },
              computePosition(),
            ]}
          >
            <View
              style={SHADOW_ELEVATION[shadowClass]}
              className={cn(
                'border border-line-container bg-popover',
                RADIUS_CLASS[TOOLTIP_RADIUS_TIER],
                PADDING_X_CLASS[TOOLTIP_PADDING_X_PX],
                PADDING_Y_CLASS[TOOLTIP_PADDING_Y_PX],
                shadowClass,
              )}
            >
              <Text
                className={cn(TEXT_CLASS[TOOLTIP_TEXT_TIER], 'text-popover-foreground')}
                style={{ lineHeight: TOOLTIP_LINE_HEIGHT_PX }}
                numberOfLines={2}
              >
                {content}
              </Text>
            </View>
          </Animated.View>
        </Pressable>
      </AppModal>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
