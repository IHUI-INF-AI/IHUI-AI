// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * ConfirmPurchasePopUp 确认购买弹窗(mobile-rn 端)
 *
 * 对齐历史项目 ConfirmPurchasePopUp(会员购买支付弹窗):
 * - Modal 居中弹窗,透明背景 + 通用遮罩(SOLID_MODAL_SCRIM,2026-12-12 玻璃回退)
 * - 卡片:maxWidth 320,圆角 12,内边距 24/20,surface.card 浅灰底
 * - 顶部:48×48 圆形图标(success.lighter 背景 + 居中 ✓,success.DEFAULT 颜色)
 * - 标题:18/600/text.primary,居中,marginTop 16
 * - 商品信息行:surface.muted 圆角 8 容器 + 商品图(emoji)+ 名/价(可带划线原价)
 * - 权益列表(benefits):"✓ 权益" 逐条,最后一条高亮(brandAccent.deep 灰蓝,对齐原版 highlight)
 * - 支付方式(paymentMethods):单选 radio,微信支付默认选中,可切换(onPayMethodChange)
 * - 用户协议(agreementText):勾选框 + 文案,未勾选时禁用支付按钮(onAgreeChange)
 * - 按钮行:取消(描边) + 支付/确认(success.DEFAULT 底;会员模式文案 "立即支付 ¥X")
 * - 支付流程:微信支付(createPayOrder→微信支付→checkOrderStatus→updateUserVipStatus)
 *   依赖后端 + 微信支付 SDK,以 onPay 回调预留,待接后端/微信支付,不引入新原生依赖
 * - 浅色优雅风,无渐变无霓虹,系统字体
 */
import { currentRnTheme, tokens } from '../theme/active-tokens'
import type { AppIcon } from '@ihui/types'
import { useState } from 'react'
import { Check, ShoppingCart } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { AppModal } from './common/AppModal'

import { ELEVATION_STEPS, FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { modalGlassSurface, modalScrim, modalSheen } from '../theme/modal-surface'
import { useI18n } from '../i18n'
import { Loading, Tappable } from '@ihui/ui-native'
import { formatYuanAmount, formatYuanCny } from '@ihui/shared/utils/format'
export interface ConfirmPurchaseProduct {
  name: string
  price: number
  /** 商品图标:emoji 字符串或 lucide 图标组件 */
  icon?: AppIcon | string
  /** 原价(划线价,可选,对齐 Uniapp price-original) */
  originalPrice?: number
}

export interface ConfirmPaymentMethod {
  id: string
  name: string
  /** 支付图标区文字(如微信 "微"),默认取 name 首字 */
  icon?: string
}

export interface ConfirmPurchasePopUpProps {
  visible: boolean
  title: string
  message: string
  product: ConfirmPurchaseProduct
  onCancel: () => void
  onConfirm: () => void
  loading?: boolean
  cancelText?: string
  confirmText?: string
  /** 权益列表(对齐 Uniapp benefit-item "✓ 无限AI文案生成" 等,最后一条高亮) */
  benefits?: string[]
  /** 支付方式名(兼容旧用法,单选项静态展示) */
  paymentMethod?: string
  /** 支付方式列表(单选 radio,默认 [{id:'wxpay',name:'微信支付',icon:'微'}]) */
  paymentMethods?: ConfirmPaymentMethod[]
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
  /** 完整支付回调(createPayOrder→微信支付→checkOrderStatus→updateUserVipStatus),待接后端/微信支付 */
  onPay?: () => void
}

const CARD_MAX_WIDTH = 320
const CARD_PADDING_HORIZONTAL = rnSpacing['2xl']
const CARD_PADDING_VERTICAL = 20

const ICON_BG_SIZE = 48

const TITLE_FONT_SIZE = rnType.subtitle.size
const PRODUCT_NAME_FONT_SIZE = rnType.strong.size
const PRODUCT_PRICE_FONT_SIZE = rnType.bodySm.size
const MESSAGE_FONT_SIZE = rnType.bodySm.size

const PRODUCT_ROW_PADDING = 12
const PRODUCT_THUMB_SIZE = 48
const PRODUCT_THUMB_EMOJI_SIZE = 24

const BUTTON_HEIGHT = 40
const BUTTON_FONT_SIZE = rnType.body.size

const RADIO_SIZE = 18
const CHECKBOX_SIZE = 16

/**
 * 会员金色 #FFD700(任务约定可用)。权益高亮沿用 brandAccent.deep 灰蓝,
 * 更贴近原版 highlight 色 #ff5722;如改纯金可替换为 tokens.vip.gold。
 */
const DEFAULT_PAYMENT_METHODS: ConfirmPaymentMethod[] = [
  { id: 'wxpay', name: 'purchase.wechat', icon: '微' },
]

export function ConfirmPurchasePopUp({
  visible,
  title,
  message,
  product,
  onCancel,
  onConfirm,
  loading = false,
  cancelText,
  confirmText,
  benefits,
  paymentMethod,
  paymentMethods,
  payMethod,
  onPayMethodChange,
  agreementText,
  agreed,
  onAgreeChange,
  onAgreementPress,
  onPay,
}: ConfirmPurchasePopUpProps) {
  const { t } = useI18n()
  const cancelLabel = cancelText ?? t('common.cancel')
  const confirmLabel = confirmText ?? t('common.confirm')
  const [internalPayMethod, setInternalPayMethod] = useState<string | null>(null)
  const [internalAgreed, setInternalAgreed] = useState(false)

  const payOptions: ConfirmPaymentMethod[] =
    paymentMethods && paymentMethods.length > 0
      ? paymentMethods
      : paymentMethod
        ? [{ id: 'wxpay', name: paymentMethod, icon: '微' }]
        : DEFAULT_PAYMENT_METHODS

  // 仅当调用方显式传入支付方式时才渲染支付方式区,保证旧用法(纯确认框)不被破坏
  const hasPaymentOptions = paymentMethods !== undefined || paymentMethod !== undefined
  const firstPayOption = payOptions.length > 0 ? payOptions[0] : undefined
  const selectedPayMethod = payMethod ?? internalPayMethod ?? firstPayOption?.id
  const hasAgreement = Boolean(agreementText)
  const isAgreed = agreed ?? internalAgreed
  const isMembership = Boolean(
    (benefits && benefits.length > 0) || hasPaymentOptions || hasAgreement,
  )
  const payDisabled = loading || (hasAgreement && !isAgreed)
  const payButtonLabel = isMembership
    ? product.price === 0
      ? t('purchase.payNow')
      : t('confirm.payFmt', { v: formatYuanAmount(product.price) })
    : confirmLabel

  const selectPayMethod = (methodId: string) => {
    if (payMethod === undefined) setInternalPayMethod(methodId)
    onPayMethodChange?.(methodId)
  }

  const toggleAgree = () => {
    const next = !isAgreed
    if (agreed === undefined) setInternalAgreed(next)
    onAgreeChange?.(next)
  }

  const handlePay = () => {
    if (payDisabled) return
    if (onPay) onPay()
    else onConfirm()
  }

  // 玻璃面按当前明暗现算(模块常量会在 import 时冻死亮色档)
  const dark = currentRnTheme() === 'dark'
  const sheen = modalSheen(dark)
  return (
    <AppModal sameWindow visible={visible} variant="fade" onRequestClose={onCancel}>
      <View style={[styles.backdrop, { backgroundColor: modalScrim(dark) }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={loading ? undefined : onCancel}
          accessibilityLabel={t('purchaseNotice.closeA11y')}
        />
        <View style={[styles.card, modalGlassSurface(dark)]}>
          {/* 受光层:顶部内高光 + 底部暗边,读「玻璃厚度」 */}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: rnRadiusFor.panel,
                borderTopWidth: 1,
                borderTopColor: sheen.top,
                borderBottomWidth: 1,
                borderBottomColor: sheen.bottom,
              },
            ]}
          />
          <View style={styles.iconWrap}>
            <Check size={28} color={tokens.success.deepText} />
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>

          <View style={styles.productRow}>
            <View style={styles.productThumb}>
              {typeof product.icon === 'string' ? (
                <Text style={styles.productThumbEmoji} allowFontScaling={false}>
                  {product.icon}
                </Text>
              ) : product.icon ? (
                <product.icon size={24} color={tokens.text.secondary} />
              ) : (
                <ShoppingCart size={24} color={tokens.text.secondary} />
              )}
            </View>
            <View style={styles.productInfo}>
              <Text style={styles.productName} numberOfLines={1}>
                {product.name}
              </Text>
              <View style={styles.productPriceRow}>
                <Text style={styles.productPrice} numberOfLines={1}>
                  {formatYuanCny(product.price)}
                </Text>
                {product.originalPrice && product.originalPrice > product.price ? (
                  <Text style={styles.productPriceOriginal} numberOfLines={1}>
                    {formatYuanCny(product.originalPrice)}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <Text style={styles.message}>{message}</Text>

          {/* 权益列表(对齐 Uniapp product-desc benefit-item ✓ 权益,最后一条高亮) */}
          {benefits && benefits.length > 0 ? (
            <View style={styles.benefitsWrap}>
              {benefits.map((b, i) => {
                const isLast = i === benefits.length - 1
                return (
                  <View key={`${b}-${i}`} style={styles.benefitItem}>
                    <Check size={14} color={tokens.success.deep} />
                    <Text style={[styles.benefitText, isLast ? styles.benefitTextHighlight : null]}>
                      {b}
                    </Text>
                  </View>
                )
              })}
            </View>
          ) : null}

          {/* 支付方式(对齐 Uniapp payment-options,单选 radio,微信支付) */}
          {hasPaymentOptions ? (
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>{t('payment.method')}</Text>
              {payOptions.map((m) => {
                const active = m.id === selectedPayMethod
                return (
                  <Tappable
                    key={m.id}
                    style={[styles.paymentOption, active ? styles.paymentOptionActive : null]}
                    onPress={() => selectPayMethod(m.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <View style={styles.paymentIcon}>
                      <Text style={styles.paymentIconText} allowFontScaling={false}>
                        {m.icon ?? m.name.charAt(0)}
                      </Text>
                    </View>
                    <Text style={styles.paymentName}>{m.name}</Text>
                    <View style={[styles.radio, active ? styles.radioActive : null]}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                  </Tappable>
                )
              })}
            </View>
          ) : null}

          <View style={styles.buttonRow}>
            {/* 按压态不得写成「函数形态 style」挂在 Pressable 上:Pressable 注册过 cssInterop,
                interop 对非数组声明执行「展开函数」得到空对象 ⇒ 整份内联 style 静默消失
                (守门 131 那一型)。外框拿盒与布局,面层只拿 pressed。
                这一处的按压态是背景色,所以圆角必须与外框同档,否则按压底色会露出方角。 */}
            <Tappable
              style={styles.cancelButton}
              onPress={onCancel}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.buttonFace,
                    pressed && !loading ? styles.cancelButtonPressed : null,
                  ]}
                >
                  <Text style={styles.cancelButtonText}>{cancelLabel}</Text>
                </View>
              )}
            </Tappable>
            <Tappable
              style={[styles.confirmButton, payDisabled ? styles.confirmButtonDisabled : null]}
              onPress={handlePay}
              disabled={payDisabled}
              accessibilityRole="button"
              accessibilityLabel={payButtonLabel}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.buttonFace,
                    pressed && !payDisabled ? styles.confirmButtonPressed : null,
                  ]}
                >
                  {loading ? (
                    <Loading size={20} color={tokens.surface.light} />
                  ) : (
                    <Text style={styles.confirmButtonText}>{payButtonLabel}</Text>
                  )}
                </View>
              )}
            </Tappable>
          </View>

          {/* 协议区(对齐 Uniapp agreement "点击立即支付，表示同意《用户协议》",勾选后启用支付) */}
          {hasAgreement ? (
            <View style={styles.agreementRow}>
              <Tappable
                style={[
                  styles.agreementCheckbox,
                  isAgreed ? styles.agreementCheckboxChecked : null,
                ]}
                onPress={toggleAgree}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isAgreed }}
                accessibilityLabel={agreementText}
              >
                {isAgreed ? <Check size={11} color={tokens.surface.light} /> : null}
              </Tappable>
              <Tappable
                style={styles.agreementTextWrap}
                onPress={onAgreementPress}
                disabled={!onAgreementPress}
              >
                <Text style={styles.agreementText}>{agreementText}</Text>
              </Tappable>
            </View>
          ) : null}
        </View>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing['2xl'],
  } as ViewStyle,
  card: {
    width: '100%',
    maxWidth: CARD_MAX_WIDTH,
    overflow: 'hidden',
    ...ELEVATION_STEPS.lg,
    paddingHorizontal: CARD_PADDING_HORIZONTAL,
    paddingVertical: CARD_PADDING_VERTICAL,
    alignItems: 'center',
  } as ViewStyle,
  iconWrap: {
    width: ICON_BG_SIZE,
    height: ICON_BG_SIZE,
    borderRadius: rnRadius['2xl'],
    backgroundColor: tokens.success.lighter,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  title: {
    marginTop: rnSpacing.lg,
    fontSize: TITLE_FONT_SIZE,
    lineHeight: TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    textAlign: 'center',
  } as TextStyle,
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    padding: PRODUCT_ROW_PADDING,
    marginTop: rnSpacing.lg,
  } as ViewStyle,
  productThumb: {
    width: PRODUCT_THUMB_SIZE,
    height: PRODUCT_THUMB_SIZE,
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  productThumbEmoji: {
    fontSize: PRODUCT_THUMB_EMOJI_SIZE,
    lineHeight: PRODUCT_THUMB_EMOJI_SIZE + 2,
    textAlign: 'center',
  } as TextStyle,
  productInfo: {
    flex: 1,
    marginLeft: rnSpacing.md,
  } as ViewStyle,
  productName: {
    fontSize: PRODUCT_NAME_FONT_SIZE,
    lineHeight: PRODUCT_NAME_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  productPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: rnSpacing['2xs'],
    gap: rnSpacing.sm,
  } as ViewStyle,
  productPrice: {
    fontSize: PRODUCT_PRICE_FONT_SIZE,
    lineHeight: PRODUCT_PRICE_FONT_SIZE + 4,
    color: tokens.success.deepText,
    fontWeight: FONT_WEIGHTS.medium,
  } as TextStyle,
  productPriceOriginal: {
    fontSize: rnType.caption.size,
    lineHeight: 15,
    color: tokens.text.medium,
    textDecorationLine: 'line-through',
  } as TextStyle,
  message: {
    width: '100%',
    marginTop: rnSpacing.md,
    fontSize: MESSAGE_FONT_SIZE,
    lineHeight: MESSAGE_FONT_SIZE + 6,
    color: tokens.text.secondary,
    textAlign: 'center',
  } as TextStyle,
  benefitsWrap: {
    width: '100%',
    marginTop: rnSpacing.md,
    gap: rnSpacing.xs,
    alignItems: 'flex-start',
  } as ViewStyle,
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
    width: '100%',
  } as ViewStyle,
  benefitText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.secondary,
  } as TextStyle,
  benefitTextHighlight: {
    color: tokens.brandAccent.deep,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  paymentRow: {
    width: '100%',
    marginTop: rnSpacing.md,
  } as ViewStyle,
  paymentLabel: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
    marginBottom: rnSpacing['xs-loose'],
  } as TextStyle,
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    borderWidth: 1,
    borderColor: 'transparent',
  } as ViewStyle,
  paymentOptionActive: {
    backgroundColor: tokens.success.lighter,
    borderColor: tokens.success.DEFAULT,
  } as ViewStyle,
  paymentIcon: {
    width: 24,
    height: 24,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.success.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  paymentIconText: {
    fontSize: rnType.label.size,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.bold,
  } as TextStyle,
  paymentName: {
    flex: 1,
    marginLeft: rnSpacing['sm-loose'],
    fontSize: rnType.bodySm.size,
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
    borderRadius: rnRadiusFor.full,
    backgroundColor: tokens.success.DEFAULT,
  } as ViewStyle,
  agreementRow: {
    width: '100%',
    marginTop: rnSpacing['sm-loose'],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['xs-loose'],
  } as ViewStyle,
  agreementCheckbox: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderRadius: rnRadius.md,
    borderWidth: 1,
    borderColor: tokens.border.medium,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  agreementCheckboxChecked: {
    backgroundColor: tokens.success.DEFAULT,
    borderColor: tokens.success.DEFAULT,
  } as ViewStyle,
  agreementTextWrap: {
    flexShrink: 1,
  } as ViewStyle,
  agreementText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.medium,
  } as TextStyle,
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    marginTop: rnSpacing.xl,
    gap: rnSpacing.md,
  } as ViewStyle,
  // 面层:撑满外框内容盒 + 与两枚按钮同档的圆角(按压态是背景色,必须画在被圆角裁出的盒上)。
  buttonFace: {
    width: '100%',
    height: '100%',
    borderRadius: rnRadiusFor.card,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  cancelButton: {
    flex: 1,
    height: BUTTON_HEIGHT,
    borderRadius: rnRadius.md,
    borderWidth: 1,
    borderColor: tokens.border.light,
    backgroundColor: tokens.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  cancelButtonPressed: {
    backgroundColor: tokens.surface.muted,
  } as ViewStyle,
  cancelButtonText: {
    fontSize: BUTTON_FONT_SIZE,
    lineHeight: BUTTON_FONT_SIZE + 2,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.medium,
  } as TextStyle,
  confirmButton: {
    flex: 1,
    height: BUTTON_HEIGHT,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.success.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  confirmButtonPressed: {
    backgroundColor: tokens.success.deep,
  } as ViewStyle,
  confirmButtonDisabled: {
    opacity: 0.6,
  } as ViewStyle,
  confirmButtonText: {
    fontSize: BUTTON_FONT_SIZE,
    lineHeight: BUTTON_FONT_SIZE + 2,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
})

export default ConfirmPurchasePopUp
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
