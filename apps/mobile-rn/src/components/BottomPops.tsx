// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BottomPops 底部弹出层 (mobile-rn 端)
 *
 * 1:1 复刻历史 Uniapp bottom-pops/index.vue:
 * - 底部锚定弹出层,遮罩取通用档 SOLID_MODAL_SCRIM(2026-12-12 玻璃回退),点击遮罩关闭
 * - 内容卡片:顶部圆角 12(borderTopLeftRadius/borderTopRightRadius,AGENTS §4 圆角守门)
 * - 抓手条(36×4 muted 圆条):给下拉关闭手势可见 affordance(2026-10-19 增)
 * - 顶部标题栏(item-center):paddingHorizontal 20 / paddingVertical 15,flex-row space-between
 *   - 标题:fontWeight bold,fontSize 17,color text.primary
 *   - 关闭按钮:lucide X 图标(glyphMd 档),text.tertiary 颜色
 * - 内容区:可定制 children(center/bottom slot 合并为 children)
 * - 动画:translateY(100%) → 0,300ms ease-in-out(对齐 .vue transform 0.3s)
 *   - 关闭时保留 300ms 下滑动画后再卸载(对齐 .vue close() 的 setTimeout 300ms)
 *
 * 浅色优雅风,无渐变 / 无霓虹,系统字体。禁用 rounded-full,禁用分割线。
 *
 * 平台特有:依赖 RN Modal/Animated/useSafeAreaInsets,不适合共享。
 */
import { currentRnTheme, tokens } from '../theme/active-tokens'
import { useEffect, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  PanResponder,
  type PanResponderInstance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { AppModal } from './common/AppModal'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import { useI18n, tGlobal } from '../i18n'

import {
  rnControlHeight,
  rnGeometry,
  rnRadius,
  rnSpacing,
  FONT_WEIGHTS,
  rnType,
  ELEVATION_STEPS,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { modalScrim, modalSheen, sheetSurface } from '../theme/modal-surface'
import { DIALOG_HEIGHT_RATIOS, type DialogHeightRatio } from '../lib/dialog-geometry'
import { useDialogMaxHeightStyle } from '../lib/use-dialog-height'
import {
  Button,
  KeyboardAware,
  Tappable,
  setOpenAppSettingsFailureHandler,
  setOpenExternalFailureHandler,
} from '@ihui/ui-native'

export interface BottomPopsProps {
  visible: boolean
  onClose: () => void
  children: React.ReactNode
  title?: string
  /** 内容区高度,默认 'auto'(随内容撑开)。传数字则内容区固定高度可滚动。 */
  height?: number
  /**
   * 是否由底座包一层 ScrollView 承载 children,默认 true。
   * 自带滚动容器(或固定分栏)的调用方传 false:底座只给一个受高度封顶的 View,
   * 避免两层 ScrollView 抢手势(Yoga 也不会给内层算出 viewport)。
   */
  scroll?: boolean
  /**
   * 高度档比例,取 DIALOG_HEIGHT_RATIOS 的具名档值(默认 tall .8)。
   * 调用方有既定视觉比例时按档传入,不得写裸小数(门 128 核具名常量)。
   */
  heightRatio?: DialogHeightRatio
  /**
   * 是否渲染底座标题栏(抓手 + 标题 + 关闭 X),默认 true。
   * 自己画标题的营销/介绍类弹层传 false:遮罩、300ms 滑入、高度封顶、键盘避让仍由底座统一提供。
   */
  showHeader?: boolean
  /**
   * 标题右侧动作(关闭钮左侧),如业务表单的「提交中/已批准」状态徽标。
   * 不传则标题右只剩关闭钮;与 ListDialog 的同名参数语义一致。
   */
  headerAction?: React.ReactNode
}

const ANIM_DURATION_MS = 300
const DRAG_CLOSE_THRESHOLD = 80 // 下拉超过此阈值触发关闭

const HEADER_PADDING_H = rnSpacing.xl
const HEADER_PADDING_V = 15
const TITLE_FONT_SIZE = rnType.titleLg.size
const CLOSE_BUTTON_SIZE = 32
const CONTENT_PADDING_H = rnSpacing.xl
const CONTENT_PADDING_B = 16

export function BottomPops({
  visible,
  onClose,
  children,
  title,
  height,
  scroll = true,
  heightRatio,
  showHeader = true,
  headerAction,
}: BottomPopsProps) {
  const { t } = useI18n()
  const insets = useSafeAreaInsets()
  // 屏幕旋转/分屏后窗口高度会变(app.json orientation 已放开为 default):
  // 隐藏位移取当次窗口高度,PanResponder 闭包通过 ref 读最新值(对齐 HandPlatePops)。
  const { height: windowHeight } = useWindowDimensions()
  const hiddenOffsetRef = useRef(windowHeight)
  hiddenOffsetRef.current = windowHeight
  // 承载件唯一的滚动容器必须封顶:sheet 是 absolute 且由子树撑高,ScrollView 若
  // 不拿数值上限,Yoga 测不出 viewport,长内容 / 字体放大 / 键盘弹起会裁掉底部 CTA。
  const sheetHeightStyle = useDialogMaxHeightStyle(heightRatio ?? DIALOG_HEIGHT_RATIOS.tall)
  const sheetMaxHeight = Math.min(
    sheetHeightStyle?.maxHeight ?? windowHeight,
    Math.max(0, windowHeight - insets.top - insets.bottom),
  )
  const [rendered, setRendered] = useState(visible)
  const translateY = useRef(new Animated.Value(windowHeight)).current
  const maskOpacity = useRef(new Animated.Value(0)).current
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // 打开 / 关闭动画(对齐 .vue watch isShow + showPopup)
  useEffect(() => {
    if (visible) {
      setRendered(true)
      // 下一帧触发滑入(.vue 用 $nextTick + setTimeout 20ms)
      // 2026-12-11 真机缺陷修复:translateY 曾用 useNativeDriver:true —— 原生层驱动
      // transform 时不会把新的布局位置回写给 hit-test,sheet 滑到 0 之后触摸命中盒
      // 仍停在屏外,面板里的「拍照/相册/X」点下去全部穿透到下层 window(实测:点相册
      // 落到 TabBar 的「社区」、点 X 落到「我的」)。改为 JS 驱动,命中盒随动画同步。
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(maskOpacity, {
          toValue: 1,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]).start()
    } else if (rendered) {
      // 关闭:先播 300ms 下滑动画再卸载(对齐 .vue close() setTimeout 300ms)
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: hiddenOffsetRef.current,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(maskOpacity, {
          toValue: 0,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]).start(() => setRendered(false))
    }
  }, [visible, rendered, translateY, maskOpacity])

  // 遮罩 / 标题栏下拉关闭(增强交互,对齐现代底部弹出层体验)
  const headerPanResponder = useRef<PanResponderInstance>(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 5 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_e, g) => {
        translateY.setValue(Math.max(0, g.dy))
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dy > DRAG_CLOSE_THRESHOLD) {
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: hiddenOffsetRef.current,
              duration: ANIM_DURATION_MS,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: false,
            }),
            Animated.timing(maskOpacity, {
              toValue: 0,
              duration: ANIM_DURATION_MS,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: false,
            }),
          ]).start(() => {
            setRendered(false)
            onCloseRef.current()
          })
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: false,
            tension: 80,
            friction: 10,
          }).start()
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: false,
        }).start()
      },
    }),
  ).current

  const handleClose = () => {
    onCloseRef.current()
  }

  if (!rendered) return null

  const contentHeightStyle: { height: number } | undefined =
    height !== undefined ? { height } : undefined
  // 玻璃面按当前明暗现算(模块常量会冻死亮色档),与顶栏/底栏同一套 glass 令牌
  const dark = currentRnTheme() === 'dark'
  const sheen = modalSheen(dark)

  return (
    <AppModal sameWindow visible={rendered} variant="none" onRequestClose={handleClose}>
      {/* 键盘避让住在这一层:本件的 root 即 Modal 内唯一满屏容器,换成 KeyboardAvoidingView
          是改动面最小的加法(RN Modal 是独立原生窗,挂在 Modal 外的避让对它不生效)。
          此前弹层里任何 autoFocus 输入框都被键盘整个盖住 —— 而本件是全端底部弹层的唯一承载件。
          Android 交 adjustResize,与端内既有 7 处 KAV 同一写法。 */}
      <KeyboardAware style={styles.root}>
        {/* 半透明遮罩(点击关闭) */}
        <Animated.View
          pointerEvents="auto"
          style={[styles.mask, { backgroundColor: modalScrim(dark), opacity: maskOpacity }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleClose}
            accessibilityLabel={t('common.closeOverlay')}
          />
        </Animated.View>

        {/* 底部内容卡片 */}
        <Animated.View
          style={[
            styles.sheet,
            sheetSurface(dark),
            { transform: [{ translateY }] },
            { paddingBottom: insets.bottom },
          ]}
        >
          {/* 受光层:顶部内高光 + 底部暗边,读「玻璃厚度」;取 glass.highlight 单一源 */}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                borderTopWidth: 1,
                borderTopColor: sheen.top,
                borderBottomWidth: 1,
                borderBottomColor: sheen.bottom,
              },
            ]}
          />
          {/* 标题栏(item-center:space-between,标题 + 关闭按钮)。
              抓手条在标题行上方,给 headerPanResponder 的下拉关闭手势一个可见 affordance
              (此前手势存在但零视觉暗示);pointerEvents none 让触摸直落拖拽层。
              showHeader=false 的件(自己画标题的营销/介绍弹层)整块不渲染,遮罩/滑入/封顶照旧。 */}
          {showHeader ? (
            <View {...headerPanResponder.panHandlers}>
              <View style={styles.grabber} pointerEvents="none" />
              <View style={styles.header}>
                <Text style={styles.title} numberOfLines={1}>
                  {title ?? ''}
                </Text>
                <View style={styles.headerRight}>
                  {headerAction}
                  {/* 守门 131 那一型:函数形态 style 落在 Pressable 上会被 cssInterop 展开成空对象,
                    整份内联样式静默消失。closeButton 只有定尺寸与居中(无底色/描边/圆角,即无绘制),
                    故布局档以静态对象形态留在外层,只把按压态 opacity 下移到子 View 数组形态。 */}
                  <Tappable
                    style={styles.closeButton}
                    onPress={handleClose}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.close')}
                  >
                    {({ pressed }) => (
                      <View style={pressed ? styles.closeButtonPressed : null}>
                        <X size={rnGeometry.glyphMd} color={tokens.text.secondary} />
                      </View>
                    )}
                  </Tappable>
                </View>
              </View>
            </View>
          ) : null}

          {/* 内容区(center + bottom slot 合并为 children)。
              keyboardShouldPersistTaps 是必须的:RN 默认 'never' ⇒ 键盘弹起后第一下点击只收键盘、
              不触发按钮,而本层承载的是调用方传进来的 children(里面有没有输入框看不见),按构造就得让点透。 */}
          {scroll ? (
            <ScrollView
              style={[contentHeightStyle, { maxHeight: sheetMaxHeight }]}
              contentContainerStyle={styles.contentInner}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            // 自带滚动容器的件:底座只给受高度封顶的 View,内层自己滚
            // (两层 ScrollView 会抢手势,Yoga 也不会给内层算出 viewport)。
            <View style={[contentHeightStyle, { maxHeight: sheetMaxHeight }]}>{children}</View>
          )}
        </Animated.View>
      </KeyboardAware>
    </AppModal>
  )
}

// ─────────────────────────────────────────────────────────────
// AppConfirm: shared confirm sheet (replaces native Alert.alert; AGENTS §4 forbids native prompt windows).
// Imperative appAlert(title, message?, buttons?) mirrors the RN Alert.alert signature,
// reusing this file's BottomPops (inherits the grabber + branded overlay) — zero behavior change, visual unification only.
// A single <AppConfirmHost/> mounts at the App.tsx root; any caller anywhere can invoke appAlert to pop it.
// Button semantics align with RN: style 'destructive' -> danger color, 'cancel' -> secondary, others -> primary.
// ─────────────────────────────────────────────────────────────
export type AppConfirmButton = {
  text: string
  onPress?: () => void
  style?: 'default' | 'cancel' | 'destructive'
}

type AppConfirmSpec = {
  title: string
  message?: string
  buttons?: AppConfirmButton[]
}

let confirmSpec: AppConfirmSpec | null = null
let confirmListeners: Array<() => void> = []

function emitConfirm(): void {
  for (const listener of confirmListeners) listener()
}

/** Imperative confirm sheet aligned to RN Alert.alert(title, message?, buttons?) — appAlert. */
export function appAlert(title: string, message?: string, buttons?: AppConfirmButton[]): void {
  confirmSpec = {
    title,
    message,
    buttons: buttons && buttons.length > 0 ? buttons : undefined,
  }
  emitConfirm()
}

/**
 * 外链打不开的全局兜底(2026-12-11,R18)。
 *
 * 为什么注册在这里:`packages/app` 的共享屏调 `openExternal(url)` 时不传文案(共享层
 * 不该知道端用的是什么提示栈),由端注册一处默认兜底。本文件是 `appAlert` 的家,
 * 注册点贴着实现放,改提示栈只动这一处。
 * 文案走 `tGlobal`(组件树外翻译),随用户语言变。
 *
 * 为什么放在 AppConfirmHost 挂载期而不是模块顶层:模块级副作用会让**每个**
 * `vi.mock('@ihui/ui-native')` 的套件都被迫给 `setOpenExternalFailureHandler` 补键,
 * 哪怕它根本不渲染提示栈。挂载期注册语义也更准 —— "提示栈就绪后才接管兜底",
 * 宿主没挂时 openExternal 保持静默(= 改造前行为,不倒退)。
 */
export function AppConfirmHost() {
  const [spec, setSpec] = useState<AppConfirmSpec | null>(confirmSpec)
  // 2026-12-11 真机缺陷(「弹层里再弹提示 → 按钮点不动」的通用根因):
  // Android 上每个 RN Modal 各占一个独立 Window,层级按创建顺序排 ——
  // 业务 Modal(隐私政策/抽屉/底部弹层)先打开时,本确认层后开也拿不到最上层
  // Window(实测:隐私政策页点「不同意」弹出的提示可从卡片下缘看到,但触摸被
  // 上层 Modal 的遮罩吃掉,只有系统返回键有效)。每次唤醒换一次 key 强制重建
  // Modal,使本层永远成为「最新创建」的 Window,从而压在任何已打开弹层之上。
  const [seq, setSeq] = useState(0)
  // 提示栈就绪 ⇒ 接管外链 / 系统设置页失败的全局兜底;卸载时摘掉,回到"共享屏自己传文案"的语义。
  useEffect(() => {
    setOpenExternalFailureHandler(() => appAlert(tGlobal('common.cannotOpenLink')))
    setOpenAppSettingsFailureHandler(() => appAlert(tGlobal('common.cannotOpenSettings')))
    return () => {
      setOpenExternalFailureHandler(null)
      setOpenAppSettingsFailureHandler(null)
    }
  }, [])
  useEffect(() => {
    const listener = (): void => {
      setSpec(confirmSpec)
      setSeq((s) => s + 1)
    }
    confirmListeners.push(listener)
    return () => {
      confirmListeners = confirmListeners.filter((l) => l !== listener)
    }
  }, [])

  const close = (): void => {
    confirmSpec = null
    emitConfirm()
  }

  const { t } = useI18n()
  const btns = spec?.buttons ?? [{ text: t('common.confirm') }]

  const handlePress = (btn: AppConfirmButton): void => {
    close()
    btn.onPress?.()
  }

  return (
    <BottomPops key={seq} visible={spec !== null} onClose={close} title={spec?.title ?? ''}>
      {spec?.message ? <Text style={styles.confirmMessage}>{spec.message}</Text> : null}
      <View style={styles.confirmActions}>
        {btns.map((btn, i) => {
          const isDanger = btn.style === 'destructive'
          const isCancel = btn.style === 'cancel'
          const isCommit =
            !isDanger && !isCancel && /提交|确定|保存|购买|登录|开通|确认|支付/.test(btn.text)
          if (isCommit) {
            return (
              <Button
                key={i}
                style={{ flex: 1 }}
                onPress={() => handlePress(btn)}
                accessibilityLabel={btn.text}
              >
                {btn.text}
              </Button>
            )
          }
          return (
            <Tappable
              key={i}
              style={[
                styles.confirmBtn,
                isDanger
                  ? styles.confirmBtnDanger
                  : isCancel
                    ? styles.confirmBtnCancel
                    : styles.confirmBtnPrimary,
              ]}
              onPress={() => handlePress(btn)}
              accessibilityRole="button"
              accessibilityLabel={btn.text}
            >
              {({ pressed }) => (
                <View style={pressed ? styles.pressDim : null}>
                  <Text
                    style={
                      isDanger
                        ? styles.confirmBtnDangerText
                        : isCancel
                          ? styles.confirmBtnCancelText
                          : styles.confirmBtnPrimaryText
                    }
                  >
                    {btn.text}
                  </Text>
                </View>
              )}
            </Tappable>
          )
        })}
      </View>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    // H5/Taro 的 RN Modal 宿主会把内容层 shrink-wrap:本件只有 absolute 的 sheet 子节点,
    // 不给根层显式宽度时 sheet 的 left:0/right:0 会落到 0 宽(标题 x=195、w=0,视觉整层消失)。
    // 原生端 100% 即屏幕宽,布局语义不变;H5 端才真正把 sheet 撑回满宽。
    width: '100%',
    justifyContent: 'flex-end',
  } as ViewStyle,
  mask: {
    ...StyleSheet.absoluteFill,
    // 遮罩色按明暗现算(overlay.modal),见 render 里的 modalScrim —— 不写死模块常量
  } as ViewStyle,
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
    ...ELEVATION_STEPS.lg,
  } as ViewStyle,
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: HEADER_PADDING_H,
    paddingVertical: HEADER_PADDING_V,
  } as ViewStyle,
  // 下拉抓手:36×4 圆条,muted 灰压在 card 白底上刚好可见;宽度取 tapBox 档
  grabber: {
    alignSelf: 'center',
    width: rnGeometry.tapBox,
    height: 4,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
    marginTop: rnSpacing['sm-loose'],
  } as ViewStyle,
  title: {
    flex: 1,
    fontSize: TITLE_FONT_SIZE,
    lineHeight: TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  } as TextStyle,
  closeButton: {
    width: CLOSE_BUTTON_SIZE,
    height: CLOSE_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    flexShrink: 0,
  } as ViewStyle,
  closeButtonPressed: {
    opacity: 0.6,
  } as ViewStyle,
  pressDim: {
    opacity: 0.6,
  } as ViewStyle,
  contentInner: {
    paddingHorizontal: CONTENT_PADDING_H,
    paddingBottom: CONTENT_PADDING_B,
  } as ViewStyle,
  // ── AppConfirm 确认弹层(共享,替代原生 Alert) ──
  confirmMessage: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.size + 6,
    color: tokens.text.secondary,
    paddingTop: rnSpacing.xs,
    paddingBottom: rnSpacing.xl,
  } as TextStyle,
  confirmActions: {
    flexDirection: 'row',
    gap: rnSpacing.md,
  } as ViewStyle,
  confirmBtn: {
    flex: 1,
    // 确认/取消统一走控件高度 touch 档 44,不再写 48。
    height: rnControlHeight.touch,
    // 角色=control ⇒ 必须取 sm 档(RADIUS_ROLES.control→sm,门 150);这里原来取 lg,
    // 是"按元素大就配大圆角"的直觉 —— 两端各按直觉选档时,门 77(档位表)和门 150(角色档)
    // 互相指认、无人看守,这一型就是本门立项的立因。
    borderRadius: rnRadiusFor.control,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  confirmBtnCancel: {
    backgroundColor: tokens.surface.muted,
  } as ViewStyle,
  confirmBtnCancelText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  confirmBtnPrimary: {
    backgroundColor: tokens.brand.cta,
  } as ViewStyle,
  confirmBtnPrimaryText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  } as TextStyle,
  confirmBtnDanger: {
    backgroundColor: tokens.error.bg,
  } as ViewStyle,
  confirmBtnDangerText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.error.onBg,
  } as TextStyle,
})

/**
 * 弹层动作按钮的唯一档位出口。
 *
 * 立因:屏内往 BottomPops 里放按钮时,此前只能照抄 AppConfirm 的档或自己手搓一份
 * (提现 2FA 面板搓出的是第三色源:一枚已废弃的紫靛档底 + 写死的前景 ——
 * 深色主题下 CTA 底翻成纯白,写死的前景与它同值,按钮文字直接隐形)。
 * 一份档、两处消费;屏内不得再自定 height / borderRadius / 底色。
 */
export const sheetButton = {
  base: styles.confirmBtn,
  row: styles.confirmActions,
  primary: styles.confirmBtnPrimary,
  primaryText: styles.confirmBtnPrimaryText,
  cancel: styles.confirmBtnCancel,
  cancelText: styles.confirmBtnCancelText,
  danger: styles.confirmBtnDanger,
  dangerText: styles.confirmBtnDangerText,
  pressDim: styles.pressDim,
} as const

export default BottomPops
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
