// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useI18n } from '../i18n'

/**
 * HandPlatePops 手柄式底部弹出层 (mobile-rn 端)
 *
 * 参考历史 Uniapp hand-plate-pups/index.vue(浅色版会员购买支付弹窗)的弹层结构,
  * 按任务要求实现「手柄式底部弹出层」,
  并在保留 children 抽屉能力的前提下新增「会员购买」模式:
 * - 从底部弹出的内容卡片,
  顶部有圆角(12px,
  borderTopLeftRadius/borderTopRightRadius,
  AGENTS §4)
 * - 顶部手柄条(grab handle):36×4 圆角短条,
  可拖拽下拉关闭
 * - 标题栏(可选 title):居中标题(会员购买模式默认 "会员购买")
 * - 内容区:默认渲染 children(ScrollView 可滚动);传入 purchase 后渲染会员购买内容
 * - PanResponder 实现下拉关闭:在手柄 + 标题栏区域拖拽,
  下拉超过阈值(80px)触发 onClose
 * - 玻璃统一遮罩 GLASS_MODAL_SCRIM,
  点击遮罩关闭
 * - 动画:translateY 屏幕高度 → 0,
  300ms ease-in-out;关闭保留下滑动画再卸载
 *
 * 会员购买模式(purchase)与 ConfirmPurchasePopUp 的差异:
 * - 原版 hand-plate-pups 为「浅色版」会员购买弹窗(浅灰底 + 黑描边按钮),
  ConfirmPurchasePopUp 为深色版
 * - 本组件复用底部抽屉容器,
  产品名/价格/划线原价/权益(5条)/微信支付单选/协议勾选/支付按钮同源
 * - 支付流程:微信支付(createPayOrder→微信支付→checkOrderStatus→updateUserVipStatus)
 *   依赖后端 + 微信支付 SDK,
  以 onPay 回调预留,
  待接后端/微信支付,
  不引入新原生依赖
 *
 * 浅色优雅风,
  无渐变 / 无霓虹,
  系统字体。禁用 rounded-full,
  禁用分割线。
 *
 * 平台特有:依赖 RN Modal/Animated/PanResponder/useSafeAreaInsets,
  不适合共享。
 */
import { tokens } from '../theme/active-tokens'
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react-native'
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  type PanResponderInstance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { GLASS_MODAL_SCRIM, GLASS_SHEET_SURFACE } from '../theme/glass-bar-surface'
import { GlassSheen } from './GlassSheen'
import { Loading, Tappable } from '@ihui/ui-native'

export interface HandPlatePaymentMethod {
  id: string
  name: string
  /** 支付图标区文字(如微信 "微"),默认取 name 首字 */
  icon?: string
}

/** 会员购买模式配置(对齐原版 hand-plate-pups 的会员购买内容) */
export interface HandPlatePurchaseConfig {
  /** 产品名(对齐 Uniapp "AI智汇社 VIP会员") */
  productName: string
  /** 产品图标(emoji,可选) */
  icon?: string
  /** 现价(元) */
  price: number
  /** 原价(划线价,可选) */
  originalPrice?: number
  /** 权益列表(5 条,最后一条高亮) */
  benefits?: string[]
  /** 支付方式列表(单选 radio,默认 [{id:'wxpay',name:'微信支付',icon:'微'}]) */
  paymentMethods?: HandPlatePaymentMethod[]
  /** 当前选中支付方式(受控;不传则内部维护,默认第一项) */
  payMethod?: string
  /** 支付方式切换回调 */
  onPayMethodChange?: (methodId: string) => void
  /** 协议文案(对齐 Uniapp "点击立即支付，表示同意《用户协议》") */
  agreementText?: string
  /** 是否已同意协议(受控;不传则内部维护,默认 false) */
  agreed?: boolean
  /** 协议勾选切换回调 */
  onAgreeChange?: (agreed: boolean) => void
  /** 协议链接点击回调(对齐 Uniapp openAgreement) */
  onAgreementPress?: () => void
  /** 支付按钮文案(默认 "立即支付 ¥X") */
  payText?: string
  /** 支付进行中 */
  loading?: boolean
}

export interface HandPlatePopsProps {
  visible: boolean
  onClose: () => void
  children?: React.ReactNode
  title?: string
  /** 会员购买模式:传入后渲染购买内容(产品/价格/权益/支付按钮),替代 children */
  purchase?: HandPlatePurchaseConfig
  /** 完整支付回调(createPayOrder→微信支付→checkOrderStatus→updateUserVipStatus),待接后端/微信支付 */
  onPay?: () => void
}

const ANIM_DURATION_MS = 300
const DRAG_CLOSE_THRESHOLD = 80 // 下拉超过此阈值触发关闭

const HANDLE_WIDTH = 36
const HANDLE_HEIGHT = 4
const HANDLE_AREA_PADDING_V = 12
const HEADER_PADDING_H = rnSpacing.xl
const HEADER_PADDING_V = 8
const TITLE_FONT_SIZE = rnType.title.size
const TITLE_SPACER_WIDTH = 24 // 标题左右各放一个等宽占位,保证居中
const CONTENT_PADDING_H = rnSpacing.xl
const CONTENT_PADDING_B = 16

const RADIO_SIZE = 18
const CHECKBOX_SIZE = 16

/** 默认微信支付单选(会员购买模式) */
const DEFAULT_PAYMENT_METHODS: HandPlatePaymentMethod[] = [
  { id: 'wxpay', name: 'purchase.wechat', icon: '微' },
]

function formatYuan(price: number): string {
  if (!Number.isFinite(price)) return '0'
  return price % 1 === 0 ? String(price) : price.toFixed(2)
}

export function HandPlatePops({
  visible,
  onClose,
  children,
  title,
  purchase,
  onPay,
}: HandPlatePopsProps) {
  const { t } = useI18n()
  const insets = useSafeAreaInsets()
  // 屏幕旋转/分屏后窗口高度会变(app.json orientation 已放开为 default),
  // 隐藏位移取当次窗口高度,PanResponder 闭包通过 ref 读最新值。
  const { height: windowHeight } = useWindowDimensions()
  const hiddenOffsetRef = useRef(windowHeight)
  hiddenOffsetRef.current = windowHeight
  const [rendered, setRendered] = useState(visible)
  const [internalPayMethod, setInternalPayMethod] = useState<string | null>(null)
  const [internalAgreed, setInternalAgreed] = useState(false)
  const translateY = useRef(new Animated.Value(windowHeight)).current
  const maskOpacity = useRef(new Animated.Value(0)).current
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // 打开 / 关闭动画
  useEffect(() => {
    if (visible) {
      setRendered(true)
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(maskOpacity, {
          toValue: 1,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start()
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: hiddenOffsetRef.current,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(maskOpacity, {
          toValue: 0,
          duration: ANIM_DURATION_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start(() => setRendered(false))
    }
  }, [visible, rendered, translateY, maskOpacity])

  // 手柄 + 标题栏区域:可拖拽下拉关闭
  const grabPanResponder = useRef<PanResponderInstance>(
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
              useNativeDriver: true,
            }),
            Animated.timing(maskOpacity, {
              toValue: 0,
              duration: ANIM_DURATION_MS,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ]).start(() => {
            setRendered(false)
            onCloseRef.current()
          })
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 80,
            friction: 10,
          }).start()
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start()
      },
    }),
  ).current

  const handleClose = () => {
    onCloseRef.current()
  }

  if (!rendered) return null

  // ---- 会员购买模式派生状态 ----
  const payOptions: HandPlatePaymentMethod[] =
    purchase?.paymentMethods && purchase.paymentMethods.length > 0
      ? purchase.paymentMethods
      : DEFAULT_PAYMENT_METHODS
  const selectedPayMethod =
    purchase?.payMethod ??
    internalPayMethod ??
    (payOptions.length > 0 ? payOptions[0]?.id : undefined)
  const hasAgreement = Boolean(purchase?.agreementText)
  const isAgreed = purchase?.agreed ?? internalAgreed
  const payDisabled = (purchase?.loading ?? false) || (hasAgreement && !isAgreed)

  const selectPayMethod = (methodId: string) => {
    if (purchase?.payMethod === undefined) setInternalPayMethod(methodId)
    purchase?.onPayMethodChange?.(methodId)
  }

  const toggleAgree = () => {
    const next = !isAgreed
    if (purchase?.agreed === undefined) setInternalAgreed(next)
    purchase?.onAgreeChange?.(next)
  }

  const handlePay = () => {
    if (payDisabled) return
    onPay?.()
  }

  const effectiveTitle = title ?? (purchase ? t('hand.memberPurchase') : undefined)
  const hasTitle = effectiveTitle !== undefined && effectiveTitle.length > 0

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        {/* 半透明遮罩(点击关闭) */}
        <Animated.View pointerEvents="auto" style={[styles.mask, { opacity: maskOpacity }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleClose}
            accessibilityLabel={t('common.closeOverlay')}
          />
        </Animated.View>

        {/* 底部内容卡片(手柄式) */}
        <Animated.View
          style={[styles.sheet, { transform: [{ translateY }] }, { paddingBottom: insets.bottom }]}
        >
          {/* 2026-12-09 液态玻璃统一:受光层(受光边/柔光/色散/底暗边)铺在玻璃底上 */}
          <GlassSheen variant="sheet" />
          {/* 抓取区:手柄条 + 标题栏(可拖拽下拉关闭) */}
          <View style={styles.grabZone} {...grabPanResponder.panHandlers}>
            {/* 手柄条(grab handle) */}
            <View style={styles.handleArea}>
              <View style={styles.handle} />
            </View>
            {/* 标题栏 */}
            {hasTitle ? (
              <View style={styles.header}>
                <View style={styles.titleSpacer} />
                <Text style={styles.title} numberOfLines={1}>
                  {effectiveTitle}
                </Text>
                <View style={styles.titleSpacer} />
              </View>
            ) : null}
          </View>

          {/* 内容区:会员购买模式渲染购买内容,否则渲染 children */}
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentInner}
            showsVerticalScrollIndicator={false}
          >
            {purchase ? (
              <View style={styles.purchaseWrap}>
                <Text style={styles.purchaseName} numberOfLines={2}>
                  {purchase.productName}
                </Text>
                <View style={styles.purchasePriceRow}>
                  <Text style={styles.purchaseSymbol}>¥</Text>
                  <Text style={styles.purchasePrice}>{formatYuan(purchase.price)}</Text>
                  {purchase.originalPrice && purchase.originalPrice > purchase.price ? (
                    <Text style={styles.purchaseOriginal}>
                      ¥{formatYuan(purchase.originalPrice)}
                    </Text>
                  ) : null}
                </View>

                {purchase.benefits && purchase.benefits.length > 0 ? (
                  <View style={styles.purchaseBenefits}>
                    {purchase.benefits.map((b, i) => (
                      <Text
                        key={`${b}-${i}`}
                        style={
                          i === purchase.benefits!.length - 1
                            ? styles.purchaseBenefitHighlight
                            : styles.purchaseBenefit
                        }
                      >
                        <Check size={14} color={tokens.success.deepText} /> {b}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.purchasePayment}>
                  <Text style={styles.purchasePaymentTitle}>{t('payment.method')}</Text>
                  {payOptions.map((m) => {
                    const active = m.id === selectedPayMethod
                    return (
                      <Tappable
                        key={m.id}
                        style={[
                          styles.purchasePaymentOption,
                          active ? styles.purchasePaymentOptionActive : null,
                        ]}
                        onPress={() => selectPayMethod(m.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                      >
                        <View style={styles.purchasePaymentIcon}>
                          <Text style={styles.purchasePaymentIconText} allowFontScaling={false}>
                            {m.icon ?? m.name.charAt(0)}
                          </Text>
                        </View>
                        <Text style={styles.purchasePaymentName}>{m.name}</Text>
                        <View style={[styles.radio, active ? styles.radioActive : null]}>
                          {active ? <View style={styles.radioDot} /> : null}
                        </View>
                      </Tappable>
                    )
                  })}
                </View>

                {hasAgreement ? (
                  <View style={styles.purchaseAgreement}>
                    <Tappable
                      style={[styles.checkbox, isAgreed ? styles.checkboxChecked : null]}
                      onPress={toggleAgree}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isAgreed }}
                      accessibilityLabel={purchase.agreementText}
                    >
                      {isAgreed ? <Check size={11} color={tokens.surface.light} /> : null}
                    </Tappable>
                    <Tappable
                      style={styles.purchaseAgreementTextWrap}
                      onPress={purchase.onAgreementPress}
                      disabled={!purchase.onAgreementPress}
                    >
                      <Text style={styles.purchaseAgreementText}>{purchase.agreementText}</Text>
                    </Tappable>
                  </View>
                ) : null}

                <Tappable
                  style={[
                    styles.purchasePayBtn,
                    payDisabled ? styles.purchasePayBtnDisabled : null,
                  ]}
                  onPress={handlePay}
                  disabled={payDisabled}
                  accessibilityRole="button"
                  accessibilityLabel={purchase.payText ?? t('purchase.payNow')}
                >
                  {purchase.loading ? (
                    <Loading size={20} color={tokens.brand.ctaForeground} />
                  ) : (
                    <Text style={styles.purchasePayBtnText}>
                      {purchase.payText ?? `${t('purchase.payNow')} ¥${formatYuan(purchase.price)}`}
                    </Text>
                  )}
                </Tappable>
              </View>
            ) : (
              children
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  } as ViewStyle,
  mask: {
    ...StyleSheet.absoluteFill,
    backgroundColor: GLASS_MODAL_SCRIM,
  } as ViewStyle,
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    // 2026-12-09 统一玻璃弹层(底部 sheet)
    ...GLASS_SHEET_SURFACE,
  } as ViewStyle,
  grabZone: {
    paddingTop: HANDLE_AREA_PADDING_V,
  } as ViewStyle,
  handleArea: {
    alignItems: 'center',
    paddingBottom: HANDLE_AREA_PADDING_V,
  } as ViewStyle,
  handle: {
    width: HANDLE_WIDTH,
    height: HANDLE_HEIGHT,
    borderRadius: rnRadius.xs,
    backgroundColor: tokens.border.medium,
  } as ViewStyle,
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: HEADER_PADDING_H,
    paddingVertical: HEADER_PADDING_V,
  } as ViewStyle,
  titleSpacer: {
    width: TITLE_SPACER_WIDTH,
  } as ViewStyle,
  title: {
    flex: 1,
    fontSize: TITLE_FONT_SIZE,
    lineHeight: TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    textAlign: 'center',
  } as TextStyle,
  content: {
    flexGrow: 0,
  } as ViewStyle,
  contentInner: {
    paddingHorizontal: CONTENT_PADDING_H,
    paddingBottom: CONTENT_PADDING_B,
  } as ViewStyle,
  // ---- 会员购买模式 ----
  purchaseWrap: {
    paddingVertical: rnSpacing.sm,
    gap: rnSpacing.md,
  } as ViewStyle,
  purchaseName: {
    fontSize: rnType.title.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    textAlign: 'center',
  } as TextStyle,
  purchasePriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: rnSpacing.xs,
  } as ViewStyle,
  purchaseSymbol: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.success.deepText,
  } as TextStyle,
  purchasePrice: {
    fontSize: rnType.heading.size,
    lineHeight: rnType.heading.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.success.deepText,
  } as TextStyle,
  purchaseOriginal: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.medium,
    textDecorationLine: 'line-through',
  } as TextStyle,
  purchaseBenefits: {
    gap: rnSpacing.xs,
  } as ViewStyle,
  purchaseBenefit: {
    fontSize: rnType.body.size,
    lineHeight: rnType.strong.lineHeight,
    color: tokens.text.secondary,
  } as TextStyle,
  purchaseBenefitHighlight: {
    fontSize: rnType.body.size,
    lineHeight: rnType.strong.lineHeight,
    color: tokens.brandAccent.deep,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  purchasePayment: {
    gap: rnSpacing['xs-loose'],
  } as ViewStyle,
  purchasePaymentTitle: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  } as TextStyle,
  purchasePaymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.lg,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    borderWidth: 1,
    borderColor: 'transparent',
  } as ViewStyle,
  purchasePaymentOptionActive: {
    backgroundColor: tokens.success.lighter,
    borderColor: tokens.success.DEFAULT,
  } as ViewStyle,
  purchasePaymentIcon: {
    width: 24,
    height: 24,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.success.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  purchasePaymentIconText: {
    fontSize: rnType.label.size,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.bold,
  } as TextStyle,
  purchasePaymentName: {
    flex: 1,
    marginLeft: rnSpacing['sm-loose'],
    fontSize: rnType.body.size,
    color: tokens.text.primary,
  } as TextStyle,
  radio: {
    width: RADIO_SIZE,
    height: RADIO_SIZE,
    borderRadius: RADIO_SIZE / 2,
    borderWidth: 1.5,
    borderColor: tokens.border.medium,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  radioActive: {
    borderColor: tokens.success.DEFAULT,
  } as ViewStyle,
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 10 / 2,
    backgroundColor: tokens.success.DEFAULT,
  } as ViewStyle,
  purchaseAgreement: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['xs-loose'],
  } as ViewStyle,
  checkbox: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderRadius: rnRadius.md,
    borderWidth: 1,
    borderColor: tokens.border.medium,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  checkboxChecked: {
    backgroundColor: tokens.success.DEFAULT,
    borderColor: tokens.success.DEFAULT,
  } as ViewStyle,
  checkboxMark: {
    fontSize: rnType.caption.size,
    lineHeight: 13,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.bold,
  } as TextStyle,
  purchaseAgreementTextWrap: {
    flexShrink: 1,
  } as ViewStyle,
  purchaseAgreementText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.secondary,
  } as TextStyle,
  purchasePayBtn: {
    height: rnControlHeight.touch,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: rnSpacing.sm,
  } as ViewStyle,
  purchasePayBtnDisabled: {
    opacity: 0.6,
  } as ViewStyle,
  purchasePayBtnText: {
    fontSize: rnType.title.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  } as TextStyle,
})

export default HandPlatePops
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
