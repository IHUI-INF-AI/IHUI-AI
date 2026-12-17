// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { ChevronDown } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import {
  ICON_SIZES,
  ELEVATION_STEPS,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  STROKE_WIDTH,
  rnType,
} from '@ihui/design-tokens'
import type { CategoryItem, ColorSchemeName } from './types'
import { AppModal, Tappable, useReduceMotionEnabled } from '@ihui/ui-native'
import { CategoryItemContent, categoryItemA11yLabel } from './category-bar-core'
import { renderRnCategoryIcon, rnCategoryPrimitives } from './rn-primitives'

/**
 * 统一分类菜单 —— 全仓唯一分类组件、唯一呈现(台账「RN 分类菜单统一收口」)。
 *
 * 唯一呈现 = 收起触发按钮 + 锚定下拉面板:
 *  - 触发器:恒高 32(control 档)、圆角 control、完整 field 描边;常驻回显「当前分类 + 计数 + chevron」。
 *    已经筛选(非首项)时描边取 stroke-selected 强调回显,不另加高亮块。
 *  - 面板:锚定触发器正下方(下方不足上翻)、圆角 panel、field 描边、菜单档内边距;
 *    选项为换行网格 chip(不横滑、不跳高),选中 chip 走 brand.cta + ctaForeground 黑白反转成对。
 *  - 遮罩点击 / Android 返回键 / 旋转 关闭;选中即收并回显。
 *
 * 无 variant / wrap / pinned / 横滑 任何第二形态;各屏不得手写分类 chip/胶囊/下拉,
 * 数据映射成 CategoryItem[] 后经本入口渲染。旧横滑条与旧下拉窗两个名字及其实现已整体删除,
 * 新接入一律 CategoryMenu。
 */
export interface CategoryMenuProps {
  /** 选项(必填) */
  items: readonly CategoryItem[]
  /** 当前选中 id(必填,可为 null 表示全未选) */
  selectedId: string | null
  /** 选中回调(必填,选中后自动收面板) */
  onSelect: (id: string) => void
  /** 配色(选填,默认 light) */
  colorScheme?: ColorSchemeName
  /** 只读禁用(选填):表单只读回显态,触发器仍渲染、按压不开面板 */
  disabled?: boolean
  /** 未选中时触发器占位文案(选填,由调用方传 i18n) */
  placeholder?: string
  /** 面板标题(选填,由调用方传 i18n) */
  panelTitle?: string
  /** 触发器无障碍标签(选填) */
  triggerA11yLabel?: string
  /** 遮罩无障碍标签(选填) */
  backdropA11yLabel?: string
  /** 面板最大高度(选填,默认 320) */
  panelMaxHeight?: number
  /** 受控开关(选填,外部触发点如顶栏图标使用) */
  visible?: boolean
  /** 受控开合回调(选填,与 visible 配套) */
  onVisibleChange?: (next: boolean) => void
  /** 只渲染面板不渲染触发器(选填,外部已有触发入口时置 true) */
  hideTrigger?: boolean
  /** 容器外层样式(选填) */
  style?: StyleProp<ViewStyle>
  /** 测试标识(选填) */
  testID?: string
}

export interface AnchorRect {
  x: number
  y: number
  width: number
  height: number
}

/** 面板统一内边距 / 选项间距 / 描边宽:容器贴合内容时共用同一份数值,避免面板一侧留白。 */
const PANEL_GAP = rnSpacing.sm
const PANEL_PADDING = rnSpacing.sm
/** 面板与触发器的垂直间距:取「相关元素间」档 12dp,恰好越过标准页头动作槽下方的 12dp 内距。 */
const PANEL_ANCHOR_GAP = rnSpacing.md
/** 少分类时用于测量前的临时面板宽度(与历史最小可读宽一致)。 */
const FALLBACK_PANEL_WIDTH = 240

/**
 * 面板内容宽度纯函数:所有 chip 单行排开所需的整宽 = 各 chip 实宽 + 间距 + 两侧内边距 + 两侧描边。
 * 由 CategoryMenu 在打开后按实际 chip 测量值计算,不再固定 240 导致面板右侧空一大块。
 */
export function computePanelContentWidth(chipWidths: readonly number[]): number | null {
  if (chipWidths.length === 0) return null
  const chipsTotal = chipWidths.reduce((sum, width) => sum + width, 0)
  return (
    chipsTotal + PANEL_GAP * (chipWidths.length - 1) + PANEL_PADDING * 2 + STROKE_WIDTH.base * 2
  )
}

/**
 * 面板最终宽度:少分类贴合内容且不窄于触发器;多分类(>8)放宽到屏宽内边距档;
 * 测量前回落历史最小可读宽,测量完成后一次收敛到实际内容宽。
 */
export function choosePanelWidth({
  itemCount,
  anchorWidth,
  measuredWidths,
  maxPanelWidth,
}: {
  itemCount: number
  anchorWidth: number
  measuredWidths: readonly number[] | null
  maxPanelWidth: number
}): number {
  if (itemCount > 8) return maxPanelWidth
  const contentWidth = measuredWidths ? computePanelContentWidth(measuredWidths) : null
  const preferred = Math.max(anchorWidth, contentWidth ?? FALLBACK_PANEL_WIDTH)
  return Math.min(maxPanelWidth, Math.ceil(preferred))
}

/**
 * 锚定面板的落位计算(纯函数,便于取证)。
 *
 * 下方空间够 ⇒ 贴在触发器下沿 `anchor.y + height + PANEL_ANCHOR_GAP`(12dp,越过页头动作槽下内距);
 * 下方放不下 ⇒ 上翻,且**用 `bottom` 贴住触发器上沿**,而不是 `top = y - maxHeight`。
 * 后者的 bug:maxHeight(320)远大于实际内容高度时(典型只有两三个选项),面板被顶到屏幕最上方 ——
 * 真机 1640×720 横屏实测「全部 ⌄」在 y=634,面板画到 y≈40,距离触发器 500+ px,锚定关系肉眼失效。
 * 水平方向:触发器在屏幕右半区时面板右缘对齐触发器右缘(不越过屏边),左半区时左缘对齐触发器左缘。
 */
export function computePanelStyle({
  anchor,
  screenWidth,
  screenHeight,
  panelWidth,
  panelMaxHeight,
}: {
  anchor: AnchorRect | null
  screenWidth: number
  screenHeight: number
  panelWidth: number
  panelMaxHeight: number
}): ViewStyle {
  const edge = 16
  if (!anchor) {
    return { top: 96, left: edge, width: screenWidth - edge * 2, maxHeight: panelMaxHeight }
  }
  const anchorRight = anchor.x + anchor.width
  const alignRight = anchor.x + anchor.width / 2 > screenWidth / 2
  const rawLeft = alignRight ? anchorRight - panelWidth : anchor.x
  const left = Math.min(Math.max(edge, rawLeft), screenWidth - edge - panelWidth)
  const below = screenHeight - (anchor.y + anchor.height) - 16
  const flip = below < 180 && anchor.y > 200
  if (flip) {
    // 上方空间不足时收缩高度,保证面板始终完整可见且不越过状态栏
    const maxHeight = Math.min(panelMaxHeight, Math.max(120, anchor.y - 12))
    return {
      bottom: screenHeight - anchor.y + PANEL_ANCHOR_GAP,
      left,
      width: panelWidth,
      maxHeight,
    }
  }
  return {
    top: anchor.y + anchor.height + PANEL_ANCHOR_GAP,
    left,
    width: panelWidth,
    maxHeight: panelMaxHeight,
  }
}

export function CategoryMenu({
  items,
  selectedId,
  onSelect,
  colorScheme = 'light',
  disabled = false,
  placeholder,
  panelTitle,
  triggerA11yLabel,
  backdropA11yLabel,
  panelMaxHeight = 320,
  visible,
  onVisibleChange,
  hideTrigger = false,
  style,
  testID,
}: CategoryMenuProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const { width: screenWidth, height: screenHeight } = useWindowDimensions()
  const triggerRef = useRef<View>(null)
  const [internalOpen, setInternalOpen] = useState(false)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const [measuredWidths, setMeasuredWidths] = useState<number[] | null>(null)
  const chipWidthsRef = useRef<Map<string, number>>(new Map())
  const itemsKey = items.map((item) => item.id).join('\u0001')
  // 关面板时保留 130ms 让淡出/缩放跑完再卸载(否则 Modal 立即消失会闪一片)
  const [rendered, setRendered] = useState(visible === true)
  const fade = useRef(new Animated.Value(0)).current
  const scale = useRef(new Animated.Value(0.96)).current
  const spin = useRef(new Animated.Value(0)).current
  // 系统开了「减弱动态效果」:面板直接开合,不播淡入/缩放/旋转补间
  const reduceMotion = useReduceMotionEnabled()

  const isControlled = visible !== undefined
  const open = isControlled ? visible : internalOpen
  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setInternalOpen(next)
      onVisibleChange?.(next)
    },
    [isControlled, onVisibleChange],
  )

  const selected = items.find((it) => it.id === selectedId) ?? null
  // 收起态必须永远回显一个真实分类名:未选中(或选中 id 已不在选项里)时回落到首项(「全部」),
  // 而不是留一个只剩箭头的空按钮。
  const displayItem = selected ?? items[0] ?? null
  const displayLabel = displayItem?.label ?? placeholder
  // 已激活 = 选中了非首项(首项约定为「全部」),触发器描边取强调回显
  const activated = selected !== null && items.length > 0 && selected.id !== items[0]?.id

  const openPanel = useCallback(() => {
    if (disabled) return
    if (hideTrigger) {
      setAnchor(null)
      setOpen(true)
      return
    }
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      const valid = Number.isFinite(x) && Number.isFinite(y) && width > 0 && height > 0
      setAnchor(valid ? { x, y, width, height } : null)
      setOpen(true)
    })
  }, [disabled, hideTrigger, setOpen])

  const closePanel = useCallback(() => setOpen(false), [setOpen])

  // 每次打开/选项变化重新量 chip 实宽,面板按内容贴合,不沿用上次分类的宽度。
  useEffect(() => {
    chipWidthsRef.current.clear()
    setMeasuredWidths(null)
  }, [open, itemsKey])

  const recordChipWidth = useCallback(
    (id: string, width: number) => {
      if (items.length === 0 || items.length > 8 || !(width > 0)) return
      chipWidthsRef.current.set(id, width)
      if (chipWidthsRef.current.size < items.length) return
      const widths = items.map((item) => chipWidthsRef.current.get(item.id) ?? 0)
      if (widths.some((value) => value <= 0)) return
      setMeasuredWidths((prev) =>
        prev &&
        prev.length === widths.length &&
        prev.every((value, index) => Math.abs(value - (widths[index] ?? 0)) < 0.5)
          ? prev
          : widths,
      )
    },
    [items],
  )

  useEffect(() => {
    if (open) {
      setRendered(true)
      return undefined
    }
    const t = setTimeout(() => setRendered(false), 130)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (reduceMotion) {
      fade.setValue(open ? 1 : 0)
      scale.setValue(open ? 1 : 0.96)
      spin.setValue(open ? 1 : 0)
      return
    }
    Animated.parallel([
      Animated.timing(fade, {
        toValue: open ? 1 : 0,
        duration: open ? 150 : 120,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: open ? 1 : 0.96,
        duration: open ? 150 : 120,
        useNativeDriver: true,
      }),
      Animated.spring(spin, {
        toValue: open ? 1 : 0,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
    ]).start()
  }, [open, fade, scale, spin, reduceMotion])

  useEffect(() => {
    if (!open) return undefined
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false)
      return true
    })
    return () => sub.remove()
  }, [open, setOpen])

  const dimsRef = useRef({ w: screenWidth, h: screenHeight })
  useEffect(() => {
    const prev = dimsRef.current
    if (prev.w !== screenWidth || prev.h !== screenHeight) {
      dimsRef.current = { w: screenWidth, h: screenHeight }
      setOpen(false)
    }
  }, [screenWidth, screenHeight, setOpen])

  // 面板真正锚定触发器:少分类按 chip 实测宽度贴合内容(不固定 240 留大片空白),
  // 多分类(>8)自动放宽到屏宽内边距档;测量前临时用最小可读宽兜底。
  const maxPanelWidth = screenWidth - 32
  const panelWidth = choosePanelWidth({
    itemCount: items.length,
    anchorWidth: anchor?.width ?? 0,
    measuredWidths,
    maxPanelWidth,
  })
  const panelStyle = computePanelStyle({
    anchor,
    screenWidth,
    screenHeight,
    panelWidth,
    panelMaxHeight,
  })

  const handleSelect = useCallback(
    (id: string) => {
      onSelect(id)
      setOpen(false)
    },
    [onSelect, setOpen],
  )

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] })

  return (
    <View style={style} testID={testID}>
      {hideTrigger ? null : (
        <Pressable
          onPress={openPanel}
          disabled={disabled}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: open, disabled }}
          accessibilityLabel={triggerA11yLabel ?? selected?.a11yLabel ?? displayLabel}
        >
          {({ pressed }) => (
            <View
              ref={triggerRef}
              collapsable={false}
              style={[
                styles.trigger,
                activated ? styles.triggerActivated : null,
                pressed && !disabled ? styles.triggerPressed : null,
                disabled ? styles.triggerDisabled : null,
              ]}
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[styles.triggerText, displayItem ? null : styles.triggerTextPlaceholder]}
              >
                {displayLabel}
              </Text>
              {typeof (selected ?? displayItem)?.count === 'number' ? (
                <View style={styles.countWrap}>
                  <Text style={styles.countText}>{(selected ?? displayItem)?.count}</Text>
                </View>
              ) : null}
              <Animated.View style={{ transform: [{ rotate }] }}>
                <ChevronDown
                  size={ICON_SIZES.sm}
                  color={activated ? tk.stroke.selected : tk.text.secondary}
                />
              </Animated.View>
            </View>
          )}
        </Pressable>
      )}
      <AppModal visible={rendered} variant="none" onRequestClose={closePanel}>
        <Animated.View style={[styles.backdrop, { opacity: fade }]}>
          <Tappable
            style={styles.backdropPress}
            onPress={closePanel}
            accessibilityRole="button"
            accessibilityLabel={backdropA11yLabel}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[styles.panel, panelStyle, { opacity: fade, transform: [{ scale }] }]}
        >
          <ScrollView
            accessibilityRole="menu"
            contentContainerStyle={styles.panelGrid}
            showsVerticalScrollIndicator={false}
          >
            {panelTitle ? (
              <Text accessibilityRole="header" style={styles.panelTitle}>
                {panelTitle}
              </Text>
            ) : null}
            {items.length === 0 ? (
              <View style={styles.collapsedPlaceholder} />
            ) : (
              items.map((item) => {
                const active = item.id === selectedId
                return (
                  <Pressable
                    key={item.id}
                    onLayout={(event) => recordChipWidth(item.id, event.nativeEvent.layout.width)}
                    onPress={() => handleSelect(item.id)}
                    accessibilityRole="menuitem"
                    accessibilityState={{ checked: active, selected: active }}
                    accessibilityLabel={categoryItemA11yLabel(item)}
                  >
                    {({ pressed }) => (
                      <View
                        style={[
                          styles.chip,
                          active ? styles.chipActive : null,
                          // 按压态只压非选中项:选中项的黑白反转底不能被灰底盖掉
                          pressed ? (active ? styles.chipActivePressed : styles.chipPressed) : null,
                        ]}
                      >
                        <CategoryItemContent
                          item={item}
                          active={active}
                          primitives={rnCategoryPrimitives}
                          renderIcon={renderRnCategoryIcon}
                          defaultIconSize={ICON_SIZES.sm}
                          iconColor={tk.text.secondary}
                          activeIconColor={tk.brand.ctaForeground}
                          textStyle={styles.chipText}
                          activeTextStyle={[styles.chipText, styles.chipTextActive]}
                          imageStyle={styles.chipImage}
                          trailing={
                            typeof item.count === 'number' ? (
                              <View
                                style={[styles.chipCount, active ? styles.chipCountActive : null]}
                              >
                                <Text
                                  style={[
                                    styles.chipCountText,
                                    active ? styles.chipCountTextActive : null,
                                  ]}
                                >
                                  {item.count}
                                </Text>
                              </View>
                            ) : null
                          }
                        />
                      </View>
                    )}
                  </Pressable>
                )
              })
            )}
          </ScrollView>
        </Animated.View>
      </AppModal>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // button-exempt: 分类菜单触发器：字段描边 + maxWidth 自适应
    trigger: {
      height: 32,
      alignSelf: 'flex-start',
      maxWidth: '100%',
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    triggerActivated: { borderColor: tk.stroke.selected },
    triggerPressed: { backgroundColor: tk.surface.muted },
    triggerDisabled: { opacity: 0.5 },
    triggerText: {
      flexShrink: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    triggerTextPlaceholder: { color: tk.text.medium, fontWeight: FONT_WEIGHTS.regular },
    countWrap: {
      height: 16,
      minWidth: 16,
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    countText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      lineHeight: rnType.badge.lineHeight,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
      color: tk.text.secondary,
    },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: tk.overlay.modal },
    backdropPress: { flex: 1 },
    panel: {
      position: 'absolute',
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
      overflow: 'hidden',
      // 浮层立体感:安卓靠 elevation,其余靠软阴影(不参与配色,只给层次)
      ...ELEVATION_STEPS.lg,
    },
    panelGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      padding: PANEL_PADDING,
      gap: PANEL_GAP,
    },
    panelTitle: {
      width: '100%',
      paddingHorizontal: rnSpacing.xs,
      paddingBottom: rnSpacing.xs,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    // 分类面板无条目时的等高撑块(高度 48),不承载任何空态文案,故不叫 empty*
    collapsedPlaceholder: { height: 48, width: '100%' },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      minHeight: rnControlHeight.compact,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.chip,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    chipActive: { backgroundColor: tk.brand.cta, borderColor: tk.stroke.selected },
    chipActivePressed: {
      backgroundColor: tk.brand.cta,
      borderColor: tk.stroke.selected,
      opacity: 0.6,
    },
    chipPressed: { backgroundColor: tk.surface.muted },
    chipText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    chipTextActive: { color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold },
    chipImage: { width: 14, height: 14 },
    chipCount: {
      height: 16,
      minWidth: 16,
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    chipCountActive: { backgroundColor: tk.brand.ctaForeground },
    chipCountText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      lineHeight: rnType.badge.lineHeight,
      fontVariant: ['tabular-nums'],
      color: tk.text.secondary,
    },
    chipCountTextActive: { color: tk.brand.cta },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
