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
import {
<<<<<<< 772316c1b119718b40ef33955fdcff751272a3e7
  ELEVATION_STEPS,
=======
>>>>>>> 27f2aaa57f2b55af5a33916dffd205f3483e6572
  STROKE_WIDTH,
  rnDarkTokens,
  rnLightTokens,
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
} from '@ihui/shared/ui/sheet-spec'

// 平台专属项(不下沉 sheet-spec,逐条登记):拖拽手柄 / RN Modal 通道为 RN 专属;
// 面板几何、圆角、内距、间距、字号一律走 design-tokens 数值(不走 className,见渲染处注释)。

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
}

const ANIM_DURATION = SHEET_ANIM_DURATION_MS
const SWIPE_THRESHOLD = 80
// 浮空卡片的垂直落点比例(几何比例,不是间距):贴顶 12 会像一条横条挂在页头,
// 上下都没呼吸;取视口高度的 18% 起步,视觉上才是一张"浮在页面中间的弹窗"。
const FLOATING_TOP_RATIO = 0.18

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
  overlay = 'dim',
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
<<<<<<< 772316c1b119718b40ef33955fdcff751272a3e7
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
=======
  // 贴哪条边:走 style(Animated.View 的 className 不着地,见渲染处注释)
  const anchorStyle = side === 'bottom' ? { bottom: 0 } : { top: 0 }
>>>>>>> 27f2aaa57f2b55af5a33916dffd205f3483e6572

  return (
    <AppModal visible={modalVisible} variant="none" onRequestClose={close}>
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
          style={[
            { position: 'absolute', left: 0, right: 0, transform: [{ translateY }] },
            anchorStyle,
            maxHeightStyle,
          ]}
        >
          <View
            // 面板外观一律走 style:packages/ui-native 的 className 在 web 端不落地(实测面板拿到
<<<<<<< 772316c1b119718b40ef33955fdcff751272a3e7
            // 零背景零内距,内容直接摊在页面上)。投影同样走 ELEVATION_STEPS,原生端 shadow-* 类
            // 里的 var(--shadow-elevation-*) 无法解析。
            style={[
              {
                backgroundColor: tk.surface.card,
                padding: SHEET_PADDING_PX,
                ...(floating
                  ? {
                      borderTopLeftRadius: rnRadiusFor.panel,
                      borderTopRightRadius: rnRadiusFor.panel,
                      borderBottomLeftRadius: rnRadiusFor.panel,
                      borderBottomRightRadius: rnRadiusFor.panel,
                    }
                  : side === 'bottom'
                    ? {
                        borderTopLeftRadius: rnRadiusFor.panel,
                        borderTopRightRadius: rnRadiusFor.panel,
                      }
                    : {
                        borderBottomLeftRadius: rnRadiusFor.panel,
                        borderBottomRightRadius: rnRadiusFor.panel,
                      }),
                flexDirection: 'column',
                gap: contentGap ? SHEET_CONTENT_GAP_PX : 0,
                // 浮空卡片与页底常同色,投影之外再给 1px 浮层描边(L3 浮层档),边界才立得住
                ...(floating
                  ? { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.default }
                  : null),
              },
              ELEVATION_STEPS.lg,
            ]}
=======
            // 零背景零内距,内容直接摊在页面上)。表面走「纯色面 + 中性描边」零投影口径,与 ModalPanel
            // 一致:模态 Sheet 悬在遮罩上,靠遮罩压暗 + 描边分层已足够;投影门禁 rn-shadow-scope
            // 禁止静息/模态面板挂投影(贴边面板的阴影也会被自身边界裁掉)。
            style={{
              backgroundColor: tk.surface.card,
              borderWidth: STROKE_WIDTH.base,
              borderColor: tk.stroke.default,
              padding: SHEET_PADDING_PX,
              ...(side === 'bottom'
                ? {
                    borderTopLeftRadius: rnRadiusFor.panel,
                    borderTopRightRadius: rnRadiusFor.panel,
                  }
                : {
                    borderBottomLeftRadius: rnRadiusFor.panel,
                    borderBottomRightRadius: rnRadiusFor.panel,
                  }),
              flexDirection: 'column',
              gap: contentGap ? SHEET_CONTENT_GAP_PX : 0,
            }}
>>>>>>> 27f2aaa57f2b55af5a33916dffd205f3483e6572
          >
            {/* 拖拽手柄:双层结构(外层命中区 + 内层可见细线) */}
            {handleVisible ? (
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
                    backgroundColor: tk.stroke.default,
                  }}
                />
              </View>
            ) : null}
            {title ? (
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
                style={{ flexShrink: 1 }}
                contentContainerStyle={contentGap ? { gap: SHEET_CONTENT_GAP_PX } : undefined}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            ) : (
              children
            )}
          </View>
        </Animated.View>
      </View>
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
