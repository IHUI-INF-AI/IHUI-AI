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
// StyleSheet 未进 ./rn 的转发白名单(与 share-button.tsx 同写法):真身 RN 与移动端测试替身都导出它
import { StyleSheet } from 'react-native'
import { AppModal } from './app-modal'
import { KeyboardAware } from './keyboard-aware'
import { CloseButton } from './close-button'
import { Tappable } from './tappable'
import { useAppColorScheme } from './color-scheme'
import {
  ELEVATION_STEPS,
  FONT_WEIGHTS,
  getRnTokens,
  rnGeometry,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { DIALOG_HEIGHT_RATIOS, type DialogHeightRatio } from './dialog-geometry'
import { useDialogMaxHeightStyle } from './use-dialog-height'
import { useReduceMotionEnabled } from './use-reduce-motion'
import {
  SHEET_ANIM_DURATION_MS,
  SHEET_CONTENT_GAP_PX,
  SHEET_PADDING_PX,
  SHEET_RADIUS_TIER,
} from '@ihui/shared/ui/sheet-spec'

/** 圆角档 → RN 数值:与 Web 端 RADIUS_CLASS 同法,档位唯一源取 sheet-spec 的 SHEET_RADIUS_TIER。 */
const SHEET_RADIUS_BY_TIER: Record<typeof SHEET_RADIUS_TIER, number> = {
  xl: rnRadiusFor.panel,
}

// 平台专属项(不下沉 sheet-spec,逐条登记):拖拽手柄 / RN Modal 通道为 RN 专属;
// 面板几何、圆角、内距、间距、字号一律走 design-tokens 数值(不走 className,见渲染处注释)。

/**
 * 两种外观谱系(同一套 Modal/动画/遮罩/手势/限高内核,只换外壳量度):
 *  - 'sheet':共享 Sheet 默认形态(面板统一内距 + 间距,可选顶部/浮空小卡)。
 *  - 'pops' :端内历史 BottomPops 形态(面板零内距;抓手 36×4 + 标题栏 20/16 + 17 粗体标题 +
 *             右侧关闭钮;内容区自持 20 横向内距;固定 footer 槽;面板描边不投影)。
 *    apps/mobile-rn 的 BottomPops 自 2026-12-23 起是本布局的薄适配层 —— 全端底部弹层
 *    只有这一份实现(Modal 宿主 / JS 驱动滑入 / 遮罩淡入 / 下拉关闭 / 键盘避让 / 安全区)。
 */
export type SheetLayout = 'sheet' | 'pops'

export interface SheetProps {
  open: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
  side?: 'bottom' | 'top'
  /** 外观谱系,默认 'sheet';'pops' 仅供端内 BottomPops 适配层使用,业务调用方不要直接选 */
  layout?: SheetLayout
  /** 标题:给了才渲染标题栏(单一实现,免各调用方自画一行标题 + 关闭钮) */
  title?: string
  /** 标题栏右侧动作。ui-native 不依赖图标库,关闭钮由调用方注入(端内 `<X size={20}/>`);pops 布局内置关闭钮 */
  headerAction?: ReactNode
  /** pops 布局:是否渲染标题栏(抓手 + 标题 + 关闭钮),默认 true */
  showHeader?: boolean
  /** pops 布局:标题栏右侧内置关闭钮(默认 false) */
  closeButton?: boolean
  /** 关闭钮无障碍名称(closeButton=true 时必填,由调用方传本地化文案) */
  closeLabel?: string
  /** 遮罩无障碍名称(可选,pops 布局透传给遮罩按压层) */
  overlayLabel?: string
  /** 内容是否包一层滚动容器(默认 true);内部自带 FlatList/ScrollView 的传 false 免叠两层 */
  scroll?: boolean
  /** 高度档,默认 extraTall。只封顶不钉高,短内容仍自适应 */
  heightRatio?: DialogHeightRatio
  /** pops 布局:内容区固定高度(逻辑 px),给定则内容区可滚动 */
  contentHeight?: number
  /** pops 布局:内容区数值上限(由适配层按窗口高与安全区算出);给定时面板不再套高度档 */
  contentMaxHeight?: number
  /** pops 布局:面板底部安全区内距(适配层传 insets.bottom) */
  bottomInset?: number
  /** pops 布局:固定底栏动作区(滚动内容之后、安全区之上,不随内容滚动) */
  footer?: ReactNode
  /** 抓手条,默认仅贴底方向显示(sheet 布局) */
  showHandle?: boolean
  /**
   * 遮罩档,默认 dim(半透明压暗)。
   * none = 透明遮罩:仍整屏可点关闭,但不压暗背后页面 —— 顶部搜索面板要用这一档,
   * 面板滑下时下方列表还要能被看清(边输边看过滤结果),压暗就等于把它挡住了。
   */
  overlay?: 'dim' | 'none'
  /**
   * 内容是否加 12px 统一间距(默认 true)。
   * 紧凑列表(每行自带内边距)或字段自带下边距的表单传 false,免间距叠成 24。
   */
  contentGap?: boolean
  /**
   * 浮空卡片档(2026-12-18 李总定档):给一个宽度,面板就收成一张水平居中、
   * 四角圆角、离顶部留呼吸的小卡片;不给则维持贴边通栏。
   * 宽度内部再按视口夹一层(左右各留 SHEET_FLOAT_MARGIN),小屏不会溢出。
   * 顶部搜索面板用这一档:要的是"从上面滑下来的独立小弹窗",不是横跨整屏的通栏。
   */
  floatingWidth?: number
  /**
   * 明暗档(可选):调用方已解析出当前档位时传进来,面板与它自己的输入井就不会一深一浅。
   * Web 的 next-themes 走 <html class="dark">,与 RN 的 prefers-color-scheme 不一定同步,
   * 靠这个入口对齐(不传则沿 Context / 系统色档)。
   */
  colorScheme?: 'light' | 'dark'
}

const ANIM_DURATION = SHEET_ANIM_DURATION_MS
const SWIPE_THRESHOLD = 80
// 浮空卡片的内距比通栏面板更从容一档(16):它是独立小弹窗,四周都要留出呼吸
const SHEET_FLOAT_PADDING_PX = rnSpacing.lg
// 浮空卡片的垂直落点比例(几何比例,不是间距):取视口高度的 8%,卡片靠近页头但仍有呼吸,
// 不像 18% 那样掉到页面中段(李总 2026-12-18 定档:太低了)。
const FLOATING_TOP_RATIO = 0.08

/** pops 布局外壳量度(与端内 BottomPops 历史形态逐值一致,2026-12-23 收编时原样搬入) */
const POPS_GRABBER_HEIGHT = 4
const POPS_TITLE_LINE_GAP = 4
const POPS_FOOTER_PADDING_TOP = rnSpacing.sm

const POPS_STYLES = StyleSheet.create({
  root: {
    flex: 1,
    // H5/Taro 的 RN Modal 宿主会把内容层 shrink-wrap:本件只有 absolute 的 sheet 子节点,
    // 不给根层显式宽度时 sheet 的 left:0/right:0 会落到 0 宽(标题 x=195、w=0,视觉整层消失)。
    // 原生端 100% 即屏幕宽,布局语义不变;H5 端才真正把 sheet 撑回满宽。
    width: '100%',
    justifyContent: 'flex-end',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rnSpacing.xl,
    paddingVertical: rnSpacing.lg,
  },
  // 下拉抓手:36×4 圆条,muted 灰压在 card 白底上刚好可见;宽度取 tapBox 档
  grabber: {
    alignSelf: 'center',
    width: rnGeometry.tapBox,
    height: POPS_GRABBER_HEIGHT,
    borderRadius: rnRadius.md,
    marginTop: rnSpacing['sm-loose'],
  },
  title: {
    flex: 1,
    fontSize: rnType.titleLg.size,
    lineHeight: rnType.titleLg.size + POPS_TITLE_LINE_GAP,
    fontWeight: FONT_WEIGHTS.bold,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    flexShrink: 0,
  },
  contentInner: {
    paddingHorizontal: rnSpacing.xl,
    paddingBottom: rnSpacing.lg,
  },
  /** 固定底栏动作区:与内容区同水平内距,不随 ScrollView 滚动 */
  footer: {
    paddingHorizontal: rnSpacing.xl,
    paddingBottom: rnSpacing.lg,
    paddingTop: POPS_FOOTER_PADDING_TOP,
  },
})

/**
 * RN Sheet — Radix Dialog 的移动端等价物。
 * 用 RN Modal + Animated slideUp + 遮罩层实现,支持点击遮罩或下拉关闭。
 * 2026-12-12:补标题栏 / 高度档 / 滚动容器 —— 此前这三件由每个调用方自抄,
 * 共享层 39 处自绘弹层因此各写一份。关闭钮走 headerAction,本包不引图标库。
 * 2026-12-23:layout='pops' 收编端内 BottomPops(全端底部弹层只剩这一份实现)。
 */
export function Sheet({
  open,
  onOpenChange,
  children,
  side = 'bottom',
  layout = 'sheet',
  title,
  headerAction,
  showHeader = true,
  closeButton = false,
  closeLabel,
  overlayLabel,
  scroll = true,
  heightRatio = DIALOG_HEIGHT_RATIOS.extraTall,
  contentHeight,
  contentMaxHeight,
  bottomInset = 0,
  footer,
  showHandle,
  overlay = 'dim',
  contentGap = true,
  floatingWidth: floatingWidthProp,
  colorScheme,
}: SheetProps) {
  const pops = layout === 'pops'
  // 旋转/分屏后窗口尺寸会变,隐藏位移与浮空居中位置都必须取当次值
  const { height: screenHeight, width: screenWidth } = useWindowDimensions()
  const appScheme = useAppColorScheme()
  const dark = (colorScheme ?? appScheme) === 'dark'
  // 2026-12-23:走 getRnTokens(与 mobile-rn active-tokens 同一份皮肤叠加),皮肤生效时
  // 弹层不再停在基准色上 —— 此前直接取 rnLightTokens/rnDarkTokens 会在换肤后与其他界面分裂。
  const tk = getRnTokens(dark ? 'dark' : 'light')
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
        // 2026-12-23 对齐 mobile-rn BottomPops 真机定案:transform 必须 JS 驱动 ——
        // 原生驱动只更新原生层,不回写 hit-test 命中盒,面板滑到 0 后点击仍落屏外。
        useNativeDriver: false,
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
        useNativeDriver: false,
      }).start()
      const timer = setTimeout(() => setModalVisible(false), ANIM_DURATION)
      return () => clearTimeout(timer)
    }
  }, [open, progress, modalVisible, reduceMotion])

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => {
        if (side === 'bottom') return g.dy > 5 && Math.abs(g.dy) > Math.abs(g.dx)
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
        Animated.spring(drag, { toValue: 0, useNativeDriver: false, tension: 80, friction: 10 }).start()
      },
      onPanResponderTerminate: () => {
        Animated.spring(drag, { toValue: 0, useNativeDriver: false }).start()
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
  // 浮空卡片:宽度由调用方给,内部按视口夹一层,并水平居中
  const floatWidth = floatingWidthProp
    ? Math.min(floatingWidthProp, screenWidth - rnSpacing.lg * 2)
    : 0
  const floating = floatWidth > 0
  // 贴哪条边/怎么摆:走 style(Animated.View 的 className 不着地,见渲染处注释)
  const anchorStyle = floating
    ? {
        top: Math.round(screenHeight * FLOATING_TOP_RATIO),
        left: (screenWidth - floatWidth) / 2,
        width: floatWidth,
      }
    : side === 'bottom'
      ? { bottom: 0, left: 0, right: 0 }
      : { top: 0, left: 0, right: 0 }

  // ── pops 布局(pops 适配层传入 contentMaxHeight 时,面板不套高度档,只封内容区) ──
  const popsDim = contentMaxHeight !== undefined
  const popsContentSizeStyle =
    contentHeight !== undefined || contentMaxHeight !== undefined
      ? {
          ...(contentHeight !== undefined ? { height: contentHeight } : null),
          ...(contentMaxHeight !== undefined ? { maxHeight: contentMaxHeight } : null),
        }
      : null
  const popsMaskColor = overlay === 'none' ? 'transparent' : tk.overlay.modal
  const popsHeader = pops ? (
    <View {...panResponder.panHandlers}>
      <View
        style={[POPS_STYLES.grabber, { backgroundColor: tk.surface.muted }]}
        pointerEvents="none"
      />
      <View style={POPS_STYLES.header}>
        <Text style={[POPS_STYLES.title, { color: tk.text.primary }]} numberOfLines={1}>
          {title ?? ''}
        </Text>
        <View style={POPS_STYLES.headerRight}>
          {headerAction}
          {closeButton ? (
            <CloseButton onPress={close} hitSlop={8} accessibilityLabel={closeLabel ?? ''} />
          ) : null}
        </View>
      </View>
    </View>
  ) : null

  const sheetPanel = (
    <>
      {/* 拖拽手柄:双层结构(外层命中区 + 内层可见细线) */}
      {!pops && handleVisible ? (
        <View
          style={{ marginBottom: rnSpacing.lg, alignItems: 'center' }}
          hitSlop={{ top: 8, bottom: 8, left: 40, right: 40 }}
          {...panResponder.panHandlers}
        >
          <View
            style={{
              height: rnSpacing['xs-loose'],
              width: 40,
              borderRadius: rnRadiusFor.tiny,
              backgroundColor: tk.line.container,
            }}
          />
        </View>
      ) : null}
      {!pops && title ? (
        <View
          style={{
            marginBottom: rnSpacing.sm,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: SHEET_CONTENT_GAP_PX,
          }}
        >
          <Text
            style={{
              flex: 1,
              fontSize: rnType.title.fontSize,
              lineHeight: rnType.title.lineHeight,
              fontWeight: rnType.title.fontWeight,
              color: tk.text.primary,
            }}
            numberOfLines={1}
          >
            {title}
          </Text>
          {headerAction}
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          // 父级 maxHeight 已封顶:这里必须可收缩,否则超长内容把卡片撑出屏幕
          style={pops ? [popsContentSizeStyle, { flexShrink: 1 }] : { flexShrink: 1 }}
          contentContainerStyle={
            pops
              ? POPS_STYLES.contentInner
              : contentGap
                ? { gap: SHEET_CONTENT_GAP_PX }
                : undefined
          }
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : pops ? (
        // 自带滚动容器的件:底座只给受高度封顶的 View,内层自己滚
        // (两层 ScrollView 会抢手势,Yoga 也不会给内层算出 viewport)。
        <View style={popsContentSizeStyle}>{children}</View>
      ) : (
        children
      )}
      {pops && footer ? <View style={POPS_STYLES.footer}>{footer}</View> : null}
    </>
  )

  const popsBody = (
    <>
      {/* 半透明遮罩(点击关闭);遮罩随 progress 淡入淡出,与面板滑入同一时长 */}
      <Animated.View
        pointerEvents="auto"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: popsMaskColor, opacity: progress },
        ]}
      >
        <Tappable
          feedback={false}
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityLabel={overlayLabel}
        />
      </Animated.View>
      {/* 底部内容卡片:不透明卡面 + 上沿圆角 + 1px 中性描边(不投影),底部让出安全区 */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            overflow: 'hidden',
            backgroundColor: tk.surface.card,
            borderTopLeftRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
            borderTopRightRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
            borderWidth: 1,
            borderColor: tk.line.container,
            paddingBottom: bottomInset,
            transform: [{ translateY }],
          },
        ]}
      >
        {showHeader ? popsHeader : null}
        {sheetPanel}
      </Animated.View>
    </>
  )

  // pops 布局沿端内旧语义:关闭动画播完即整层不渲(初始 visible=false 时也不挂任何节点)
  if (pops && !open && !modalVisible) return null

  return (
    <AppModal
      visible={modalVisible}
      variant="none"
      sameWindow={pops}
      onRequestClose={close}
    >
      {pops ? (
        // 键盘避让必须住在 Modal 内部并包住内容:RN Modal 是独立原生窗,挂在外面的避让对弹层输入框无效
        <KeyboardAware style={POPS_STYLES.root}>{popsBody}</KeyboardAware>
      ) : (
        <View
          // 外层铺满用绝对定位:AppModal 的内容容器不是 flex 列,flex-1 子项会塌成 0 高(2026-12-18 实测)
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          {/*
            遮罩与面板做兄弟,而不是把面板包在遮罩里:react-native-web 上 Pressable 的 onClick
            会吃住子元素的点击冒泡,面板里点一下输入框/按钮就会把面板立刻关掉(2026-12-18 实测)。
            兄弟结构下点面板外仍是关闭,点面板内不再误关。
          */}
          {/* pressable-exempt: 遮罩层,按压即关闭,不应带按压态反馈 */}
          <Pressable
            // 铺满用绝对定位而不是 flex-1:AppModal 内层包装是 auto 高,flex-1 子项会塌成 0 高、
            // 整块区域点不到(2026-12-18 实测 elementFromPoint 落在空包装上)。绝对定位贴相对定位的整屏父级。
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: overlay === 'none' ? 'transparent' : tk.overlay.modal,
            }}
            onPress={close}
          />
          <Animated.View
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => e.stopPropagation()}
            // 几何一律走 style:Animated.View 上的 className 在本仓不吃(NativeWind 未给它注册 cssInterop,
            // 2026-12-18 实测面板拿到 0 几何,退化成文档流里一条,遮罩高度跟着塌成内容高)
            // 左右贴边由 anchorStyle 统一给(通栏 0/0,浮空卡片给具体 left+width)
            style={[
              { position: 'absolute', transform: [{ translateY }] },
              anchorStyle,
              popsDim ? undefined : maxHeightStyle,
            ]}
          >
            <View
              // 面板外观一律走 style:packages/ui-native 的 className 在 web 端不落地(实测面板拿到
              // 零背景零内距,内容直接摊在页面上)。投影同样走 ELEVATION_STEPS,原生端 shadow-* 类
              // 里的 var(--shadow-elevation-*) 无法解析。
              style={[
                {
                  backgroundColor: tk.surface.card,
                  padding: floating ? SHEET_FLOAT_PADDING_PX : SHEET_PADDING_PX,
                  ...(floating
                    ? {
                        borderTopLeftRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                        borderTopRightRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                        borderBottomLeftRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                        borderBottomRightRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                      }
                    : side === 'bottom'
                      ? {
                          borderTopLeftRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                          borderTopRightRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                        }
                      : {
                          borderBottomLeftRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                          borderBottomRightRadius: SHEET_RADIUS_BY_TIER[SHEET_RADIUS_TIER],
                        }),
                  flexDirection: 'column',
                  gap: contentGap ? SHEET_CONTENT_GAP_PX : 0,
                  // 浮空卡片不再画描边:外围已有压暗遮罩,卡片靠白底+投影立住;
                  // 再描一圈就是「里一圈外一圈」
                },
                ELEVATION_STEPS.lg,
              ]}
            >
              {sheetPanel}
            </View>
          </Animated.View>
        </View>
      )}
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
