// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { rnControlHeight, rnSpacing, rnType, FONT_WEIGHTS, rnRadiusFor } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useState } from 'react'
import { Check } from 'lucide-react-native'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import BottomPops from './BottomPops'
import { Loading, Tappable } from '@ihui/ui-native'
import { useI18n } from '../i18n'
import { formatYuanAmount } from '@ihui/shared/utils/format'

/**
 * HandPlatePops 通用底部弹层(hand-plate-pups 复刻) + 会员购买模式(mobile-rn 端)
 *
 * 2026-12-12 收编:此前本件是**第二套完整的底部弹层主机** —— 自写 AppModal + 遮罩 +
 * 抓手条 + 300ms 滑入/下滑 + PanResponder 下拉关闭 + 高度/底距处理,与 BottomPops 逐行重复
 * (两件的动画时长、抓手尺寸、拖拽阈值完全同值)。现整件委托 BottomPops:
 * 遮罩、抓手、滑入下滑、下拉关闭、键盘避让、高度封顶全部由底座一条出口提供;
 * 件内只保留「会员购买内容」这一层业务 UI。
 * 视觉差异:标题由居中改为底座统一的左对齐标题栏(带关闭 X),与全端底部弹层同脸。
 *
 * purchase 模式:传入 HandPlatePurchaseConfig 后渲染 产品名/价格/权益/支付方式/协议/支付按钮,
 * 替代 children;不传则照旧渲染 children。
 */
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

const RADIO_SIZE = 18
const CHECKBOX_SIZE = 16

/** 默认微信支付单选(会员购买模式) */
const DEFAULT_PAYMENT_METHODS: HandPlatePaymentMethod[] = [
  { id: 'wxpay', name: 'purchase.wechat', icon: '微' },
]

export function HandPlatePops({
  visible,
  onClose,
  children,
  title,
  purchase,
  onPay,
}: HandPlatePopsProps) {
  const { t } = useI18n()
  const [internalPayMethod, setInternalPayMethod] = useState<string | null>(null)
  const [internalAgreed, setInternalAgreed] = useState(false)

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

  return (
    <BottomPops visible={visible} onClose={onClose} title={effectiveTitle}>
      {purchase ? (
        <View style={styles.purchaseWrap}>
          <Text style={styles.purchaseName} numberOfLines={2}>
            {purchase.productName}
          </Text>
          <View style={styles.purchasePriceRow}>
            <Text style={styles.purchaseSymbol}>¥</Text>
            <Text style={styles.purchasePrice}>{formatYuanAmount(purchase.price)}</Text>
            {purchase.originalPrice && purchase.originalPrice > purchase.price ? (
              <Text style={styles.purchaseOriginal}>
                ¥{formatYuanAmount(purchase.originalPrice)}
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
            style={[styles.purchasePayBtn, payDisabled ? styles.purchasePayBtnDisabled : null]}
            onPress={handlePay}
            disabled={payDisabled}
            accessibilityRole="button"
            accessibilityLabel={purchase.payText ?? t('purchase.payNow')}
          >
            {purchase.loading ? (
              <Loading size={20} color={tokens.brand.ctaForeground} />
            ) : (
              <Text style={styles.purchasePayBtnText}>
                {purchase.payText ?? `${t('purchase.payNow')} ¥${formatYuanAmount(purchase.price)}`}
              </Text>
            )}
          </Tappable>
        </View>
      ) : (
        children
      )}
    </BottomPops>
  )
}

const styles = StyleSheet.create({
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
    borderRadius: rnRadiusFor.card,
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
    borderRadius: rnRadiusFor.popover,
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
    borderRadius: rnRadiusFor.full,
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
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    borderColor: tokens.border.medium,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  checkboxChecked: {
    backgroundColor: tokens.success.DEFAULT,
    borderColor: tokens.success.DEFAULT,
  } as ViewStyle,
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
    borderRadius: rnRadiusFor.control,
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
