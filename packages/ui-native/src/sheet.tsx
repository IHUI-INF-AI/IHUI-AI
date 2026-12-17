// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from './rn'
import { AppModal } from './app-modal'
import { useAppColorScheme } from './color-scheme'
import { ELEVATION_STEPS, cn, rnDarkTokens, rnLightTokens } from '@ihui/design-tokens'
import { DIALOG_HEIGHT_RATIOS, type DialogHeightRatio } from './dialog-geometry'
import { useDialogMaxHeightStyle } from './use-dialog-height'
import { useReduceMotionEnabled } from './use-reduce-motion'
import {
  SHEET_ANIM_DURATION_MS,
  SHEET_CONTENT_GAP_PX,
  SHEET_PADDING_PX,
  SHEET_RADIUS_TIER,
} from '@ihui/shared/ui/sheet-spec'

// 平台专属项(不下沉 sheet-spec,逐条登记):拖拽手柄 / RN Modal 通道为 RN 专属;取值档一律取自 sheet-spec。
const RADIUS_CLASS: Record<typeof SHEET_RADIUS_TIER, { top: string; bottom: string }> = {
  xl: { top: 'rounded-t-xl', bottom: 'rounded-b-xl' },
}
const PADDING_CLASS: Record<number, string> = { 12: 'p-md' }
const CONTENT_GAP_CLASS: Record<number, string> = { 12: 'gap-md' }

export interface SheetProps {
  open: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
  side?: 'bottom' | 'top'
  /** 标题:给了才渲染标题栏(单一实现,免各调用方自画一行标题 + 关闭钮) */
  title?: string
  /** 标题栏右侧动作。ui-native 不依赖图标库,关闭钮由调用方注入(端内 `<X size={20}/>`) */
  headerAction?: ReactNode
  /** 内容是否包一层滚动容器(默认 true);内部自带 FlatList/ScrollView 的传 false 免叠两层 */
  scroll?: boolean
  /** 高度档,默认 extraTall。只封顶不钉高,短内容仍自适应 */
  heightRatio?: DialogHeightRatio
  /** 抓手条,默认仅贴底方向显示 */
  showHandle?: boolean
  /**
   * 内容是否加 12px 统一间距(默认 true)。
   * 紧凑列表(每行自带内边距)或字段自带下边距的表单传 false,免间距叠成 24。
   */
  contentGap?: boolean
}

const ANIM_DURATION = SHEET_ANIM_DURATION_MS
const SWIPE_THRESHOLD = 80

/**
 * RN Sheet — Radix Dialog 的移动端等价物。
 * 用 RN Modal + Animated slideUp + 遮罩层实现,支持点击遮罩或下拉关闭。
 * 2026-12-12:补标题栏 / 高度档 / 滚动容器 —— 此前这三件由每个调用方自抄,
 * 共享层 39 处自绘弹层因此各写一份。关闭钮走 headerAction,本包不引图标库。
 */
export function Sheet({
  open,
  onOpenChange,
  children,
  side = 'bottom',
  title,
  headerAction,
  scroll = true,
  heightRatio = DIALOG_HEIGHT_RATIOS.extraTall,
  showHandle,
  contentGap = true,
}: SheetProps) {
  // 旋转/分屏后窗口高度会变,隐藏位移必须取当次值
  const { height: screenHeight } = useWindowDimensions()
  const dark = useAppColorScheme() === 'dark'
  const tk = dark ? rnDarkTokens : rnLightTokens
  const maxHeightStyle = useDialogMaxHeightStyle(heightRatio)
  const handleVisible = showHandle ?? side === 'bottom'
  const [modalVisible, setModalVisible] = useState(false)
  const progress = useRef(new Animated.Value(0)).current
  const drag = useRef(new Animated.Value(0)).current
  // 系统开了「减弱动态效果」:抽屉直接开合,不播滑入/滑出
  const reduceMotion = useReduceMotionEnabled()

  useEffect(() => {
    if (open) {
      setModalVisible(true)
      if (reduceMotion) {
        progress.setValue(1)
        return
      }
      Animated.timing(progress, {
        toValue: 1,
        duration: ANIM_DURATION,
        useNativeDriver: true,
      }).start()
    } else if (modalVisible) {
      if (reduceMotion) {
        progress.setValue(0)
        setModalVisible(false)
        return
      }
      Animated.timing(progress, {
        toValue: 0,
        duration: ANIM_DURATION,
        useNativeDriver: true,
      }).start()
      const timer = setTimeout(() => setModalVisible(false), ANIM_DURATION)
      return () => clearTimeout(timer)
    }
  }, [open, progress, modalVisible, reduceMotion])

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => {
        if (side === 'bottom') return g.dy > 5
        return g.dy < -5
      },
      onPanResponderMove: (_, g) => {
        if (side === 'bottom' && g.dy > 0) drag.setValue(g.dy)
        if (side === 'top' && g.dy < 0) drag.setValue(-g.dy)
      },
      onPanResponderRelease: (_, g) => {
        const delta = side === 'bottom' ? g.dy : -g.dy
        if (delta > SWIPE_THRESHOLD) {
          onOpenChange?.(false)
        }
        Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start()
      },
    }),
  ).current

  const baseTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [side === 'bottom' ? screenHeight : -screenHeight, 0],
  })
  const dragTranslate = Animated.multiply(drag, side === 'bottom' ? 1 : -1)
  const translateY = Animated.add(baseTranslate, dragTranslate)

  const close = () => onOpenChange?.(false)

  return (
    <AppModal visible={modalVisible} variant="none" onRequestClose={close}>
      {/* pressable-exempt: 遮罩层,按压即关闭,不应带按压态反馈 */}
      <Pressable
        className="flex-1"
        style={{ backgroundColor: tk.overlay.modal }}
        onPress={close}
      >
        <Animated.View
          onStartShouldSetResponder={() => true}
          onResponderRelease={(e) => e.stopPropagation()}
          // 投影走 ELEVATION_STEPS:原生端 shadow-* 类的 var(--shadow-elevation-*) 无法解析,用类会静默失样式
          style={[{ transform: [{ translateY }] }, ELEVATION_STEPS.lg, maxHeightStyle]}
          className={cn(
            'absolute left-0 right-0 bg-card flex-col',
            contentGap && CONTENT_GAP_CLASS[SHEET_CONTENT_GAP_PX],
            PADDING_CLASS[SHEET_PADDING_PX],
            side === 'bottom'
              ? `bottom-0 ${RADIUS_CLASS[SHEET_RADIUS_TIER].top}`
              : `top-0 ${RADIUS_CLASS[SHEET_RADIUS_TIER].bottom}`,
          )}
        >
          {/* 拖拽手柄:双层结构(外层命中区 + 内层可见细线) */}
          {handleVisible ? (
            <View
              className="mb-4 items-center"
              hitSlop={{ top: 8, bottom: 8, left: 40, right: 40 }}
              {...panResponder.panHandlers}
            >
              <View className="h-1.5 w-10 rounded bg-stroke-default" />
            </View>
          ) : null}
          {title ? (
            <View className="mb-sm flex-row items-center justify-between gap-md">
              <Text className="flex-1 text-base font-semibold text-foreground" numberOfLines={1}>
                {title}
              </Text>
              {headerAction}
            </View>
          ) : null}
          {scroll ? (
            <ScrollView
              // 父级 maxHeight 已封顶:这里必须可收缩,否则超长内容把卡片撑出屏幕
              className="shrink"
              contentContainerClassName={contentGap ? 'gap-md' : undefined}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </Animated.View>
      </Pressable>
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
