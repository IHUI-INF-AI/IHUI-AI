// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toFriendlyOr } from '@ihui/shared/utils'
import { useTt } from '@/i18n'
import { useState, useCallback } from 'react'
import { View, Text } from '@tarojs/components'
import {
  requestPayment,
  type WechatPayParams,
  type AlipayPayParams,
  type PayResult,
} from '@/platform/pay'
import './PayPopup.css'
import { Button } from '@ihui/ui-native'

/**
 * 支付按钮变体(对齐历史项目 pay_btn.vue 的 5 类型语义)
 * - default  默认 - 普通支付按钮(对齐 ConfirmPurchasePopUp .pay-button 蓝色渐变)
 * - vip      VIP 专属 - 金色渐变(对齐 VipPayConfirm 金色 / pay_btn .discount #8B91FF)
 * - discount 折扣 - 红色促销(对齐 ConfirmPurchasePopUp .benefit-item.highlight #ff5722)
 * - subscription 订阅 - 品牌主色(对齐 brand token,黑/白自适应)
 * - gift     礼物 - 粉色(对齐 chart-6 #ec4899)
 */
type PayButtonType = 'default' | 'vip' | 'discount' | 'subscription' | 'gift'

export interface PayInfo {
  payType?: number
  payCrowd?: number
  amount?: number
  isVip?: number
  title?: string
  /** 商品权益列表(对齐原项目 product-desc.benefit-item) */
  benefits?: string[]
  /** 高亮权益(对齐原项目 .benefit-item.highlight) */
  highlightBenefit?: string
  /** 原价/划线价(对齐原项目 price-original,line-through) */
  originalPrice?: number
}

interface PayPopupProps {
  visible?: boolean
  pay?: PayInfo
  /** 按钮变体:控制底部"立即支付"按钮颜色风格 */
  payButtonType?: PayButtonType
  /** 支付参数(微信 JSAPI / 支付宝),传入后点击按钮触发 JSAPI 流程;不传则走旧 onPay 回调 */
  payParams?: WechatPayParams | AlipayPayParams
  /** 支付方式(用于 UI 显示与支付方式选择) */
  paymentMethod?: 'wechat' | 'alipay'
  onClose?: () => void
  /** 旧回调:无 payParams 时点击按钮触发(向后兼容) */
  onPay?: () => void
  /** JSAPI 支付成功回调 */
  onPaySuccess?: (result: PayResult) => void
  /** JSAPI 支付失败/取消回调(err === 'cancel' 表示用户取消) */
  onPayError?: (err: unknown) => void
  /** 支付方式切换回调 */
  onMethodChange?: (method: 'wechat' | 'alipay') => void
}

const BUTTON_VARIANT_CLASS: Record<PayButtonType, string> = {
  default: 'pp-pay-button--default',
  vip: 'pp-pay-button--vip',
  discount: 'pp-pay-button--discount',
  subscription: 'pp-pay-button--subscription',
  gift: 'pp-pay-button--gift',
}

export default function PayPopup({
  visible = false,
  pay = {},
  payButtonType = 'default',
  payParams,
  paymentMethod = 'wechat',
  onClose,
  onPay,
  onPaySuccess,
  onPayError,
  onMethodChange,
}: PayPopupProps) {
  const tt = useTt()

  // loading/error 状态(对齐原项目 isLoading + 错误处理)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string>('')

  /**
   * 微信 JSAPI 支付流程(对齐原项目 ConfirmPurchasePopUp.callWxPay):
   * 1. 点击按钮 → 触发 requestPayment(payParams)
   * 2. requestPayment 内部已封装:Taro.showLoading + Taro.requestPayment + 用户友好错误提示
   * 3. 成功 → onPaySuccess;失败 → onPayError + 按钮下方错误文本
   * 4. 用户取消(err === 'cancel')不显示错误文本(避免"失败"误导)
   */
  const handlePay = useCallback(async () => {
    if (!payParams) {
      onPay?.()
      return
    }
    if (isLoading) return
    setIsLoading(true)
    setErrorMsg('')
    try {
      const result = await requestPayment(payParams)
      onPaySuccess?.(result)
    } catch (err) {
      if (err !== 'cancel') {
        const message = toFriendlyOr(err, tt('pay.payFailed', '支付失败,请重试'))
        setErrorMsg(message)
      }
      onPayError?.(err)
    } finally {
      setIsLoading(false)
    }
  }, [payParams, isLoading, onPay, onPaySuccess, onPayError, tt])

  if (!visible) return null

  const {
    payType = 0,
    payCrowd = 0,
    amount = 0,
    isVip = 0,
    title,
    benefits,
    highlightBenefit,
    originalPrice,
  } = pay
  const isFree = payType === 0
  const isLimitFree = payType === 1 && payCrowd === 0
  const isVipFree = payCrowd === 1 && isVip > 0
  const isPaid = !isFree && !isLimitFree && !isVipFree
  const displayAmount = (amount / 100).toFixed(2)
  const displayOriginal = originalPrice ? (originalPrice / 100).toFixed(2) : ''

  const btnVariantClass = BUTTON_VARIANT_CLASS[payButtonType] ?? BUTTON_VARIANT_CLASS.default

  return (
    <View className="fixed inset-none z-[2000] flex items-end" onClick={onClose}>
      <View className="absolute inset-none bg-[var(--color-black-50)]" />
      <View
        className="relative bg-card ui-card rounded-t-lg w-full px-2xl pb-2xl pt-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题区 */}
        <View className="flex items-center justify-between mb-lg">
          <Text className="text-title font-medium text-foreground">
            {title || tt('pay.purchaseContent', '购买内容')}
          </Text>
          <Button
            size="auto"
            variant="ghost"
            style={{ padding: 0 }}
            className="text-body text-muted-foreground"
            hoverClass="opacity-60"
            onClick={onClose}
          >
            <Text>{tt('common.close', '关闭')}</Text>
          </Button>
        </View>

        {/* 价格区(对齐原项目 product-price:¥符号 + 大号金额 + 划线原价) */}
        <View className="mb-lg">
          {isFree ? (
            <Text className="text-display font-bold text-primary">{tt('common.free', '免费')}</Text>
          ) : isLimitFree ? (
            <Text className="text-display font-bold text-warning">
              {tt('pay.limitedFree', '限时免费')}
            </Text>
          ) : isVipFree ? (
            <Text className="text-display font-bold text-warning">
              {tt('pay.memberFree', '会员免费')}
            </Text>
          ) : (
            <View className="flex items-baseline">
              <Text className="text-subtitle leading-[56rpx] font-bold text-destructive">¥</Text>
              <Text className="text-display font-bold text-destructive">{displayAmount}</Text>
              {displayOriginal && (
                <Text className="text-body text-muted-foreground line-through ml-sm">
                  ¥{displayOriginal}
                </Text>
              )}
            </View>
          )}
        </View>

        {/* 权益列表(对齐原项目 product-desc.benefit-item) */}
        {benefits && benefits.length > 0 && (
          <View className="pp-benefits mb-lg">
            {benefits.map((b, i) => (
              <Text key={i} className="pp-benefit-item">
                {b}
              </Text>
            ))}
            {highlightBenefit && (
              <Text className="pp-benefit-item pp-benefit-item--highlight">{highlightBenefit}</Text>
            )}
          </View>
        )}

        {/* 支付方式选择(对齐原项目 payment-options:微信支付选项) */}
        {isPaid && (
          <View className="mb-lg">
            <Text className="block text-body text-foreground mb-sm">
              {tt('pay.paymentMethod', '支付方式')}
            </Text>
            <View className="flex space-x-md">
              <Button
                size="auto"
                variant="ghost"
                style={{ paddingLeft: 0, paddingRight: 0 }}
                className={`flex-1 flex items-center justify-center py-md rounded-md border-2 ${
                  paymentMethod === 'wechat'
                    ? 'border-line-selected bg-primary/10'
                    : 'border-line-container'
                }`}
                onClick={() => onMethodChange?.('wechat')}
                hoverClass="opacity-60"
              >
                <Text className="text-body text-foreground">{tt('pay.wechat', '微信支付')}</Text>
              </Button>
              <Button
                size="auto"
                variant="ghost"
                style={{ paddingLeft: 0, paddingRight: 0 }}
                className={`flex-1 flex items-center justify-center py-md rounded-md border-2 ${
                  paymentMethod === 'alipay'
                    ? 'border-line-selected bg-primary/10'
                    : 'border-line-container'
                }`}
                onClick={() => onMethodChange?.('alipay')}
                hoverClass="opacity-60"
              >
                <Text className="text-body text-foreground">{tt('pay.alipay', '支付宝')}</Text>
              </Button>
            </View>
          </View>
        )}

        {/* 错误提示(对齐"用户友好错误提示"约束) */}
        {errorMsg && (
          <View className="mb-md">
            <Text className="text-label text-destructive">{errorMsg}</Text>
          </View>
        )}

        {/* 按钮区(对齐原项目 button-area.pay-button,支持 5 类型变体) */}
        <View className="flex space-x-md">
          {!isFree && !isLimitFree && !isPaid && (
            <Button
              size="auto"
              variant="ghost"
              style={{ paddingLeft: 0, paddingRight: 0 }}
              className="flex-1 py-md rounded-md border border-line-selected bg-[var(--color-muted)] text-center"
              onClick={onPay}
              hoverClass="opacity-60"
            >
              <Text className="text-body text-warning">{tt('pay.memberFree', '会员免费')}</Text>
            </Button>
          )}
          {isPaid && (
            <Button
              size="auto"
              variant="ghost"
              style={{ paddingLeft: 0, paddingRight: 0 }}
              className={`flex-1 py-md rounded-md text-center pp-pay-button ${btnVariantClass} ${
                isLoading ? 'pp-pay-button--loading' : ''
              }`}
              onClick={handlePay}
              hoverClass="opacity-60"
            >
              <Text className="text-body text-[var(--color-surface-light)] font-medium">
                {isLoading
                  ? tt('pay.paying', '支付中...')
                  : `${tt('pay.buyNow', '立即支付')} ¥${displayAmount}`}
              </Text>
            </Button>
          )}
        </View>

        {/* 协议链接(对齐原项目 agreement:点击立即支付表示同意《用户协议》) */}
        {isPaid && (
          <View className="mt-md text-center">
            <Text className="text-label text-muted-foreground">
              {tt('pay.agreementPrefix', '点击立即支付,表示同意')}
            </Text>
            <Text className="text-label text-[var(--color-link)] ml-xs">
              {tt('pay.userAgreement', '《用户协议》')}
            </Text>
          </View>
        )}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
