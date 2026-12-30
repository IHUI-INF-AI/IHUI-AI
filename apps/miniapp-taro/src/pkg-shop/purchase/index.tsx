// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 购买中心 · 充值（小程序原生宿主，对齐 RN `PurchaseScreen.tsx` 的充值 Tab）。
 * 金额口径全部走 `@ihui/shared/utils/topup`（与 Web/RN 同一份，单位元/分只在那里转换）；
 * 微信/支付宝分别走小程序 JSAPI 下单与支付能力，不再让钱包“充值”跳到空路由。
 */
import { useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'
import { FocusInput as Input } from '@/components/FocusField'
import { Button as SharedButton } from '@ihui/ui-native'

import {
  TOPUP_DEFAULT_YUAN,
  TOPUP_MAX_YUAN,
  TOPUP_MIN_YUAN,
  TOPUP_QUICK_AMOUNTS,
} from '@ihui/shared/constants/topup'
import {
  isValidTopupAmount,
  parseTopupAmount,
  sanitizeTopupAmountInput,
  type TopupPayMethod,
} from '@ihui/shared/utils/topup'

import { createAlipayMiniappPayment, wechatPay } from '@/api'
import { requestAliPayment, requestWxPayment, type AnyPayParams } from '@/utils/pay'
import ThemeRoot from '@/components/ThemeRoot'
import { useTt } from '@/i18n'
import { onToast } from '@/host/on-toast'

import './index.css'

interface WechatPayCreateResp {
  outTradeNo?: string
  mock?: boolean
  timestamp?: string
  nonceStr?: string
  package?: string
  signType?: string
  paySign?: string
}

export default function PurchasePage() {
  const tt = useTt()
  const [amountText, setAmountText] = useState(String(TOPUP_DEFAULT_YUAN))
  const [method, setMethod] = useState<TopupPayMethod>('wechat')
  const [paying, setPaying] = useState(false)
  const [done, setDone] = useState('')
  const lockRef = useRef(false)

  const onTopup = async () => {
    if (lockRef.current) return
    const amount = parseTopupAmount(amountText)
    if (!isValidTopupAmount(amount)) {
      onToast(
        tt('purchase.amountRange', `请输入 ${TOPUP_MIN_YUAN}–${TOPUP_MAX_YUAN} 之间的整数金额`, {
          min: TOPUP_MIN_YUAN,
          max: TOPUP_MAX_YUAN,
        }),
        { kind: 'error' },
      )
      return
    }
    lockRef.current = true
    setPaying(true)
    setDone('')
    try {
      const desc = tt('purchase.topupDescription', '充值智汇值')
      if (method === 'wechat') {
        const res = (await wechatPay({
          amount: Math.round(amount * 100),
          orderType: '2',
          description: desc,
        })) as WechatPayCreateResp
        if (res?.mock) {
          setDone(tt('purchase.mockPaid', '已提交充值（当前未配置真实支付渠道）'))
          return
        }
        if (!res?.paySign || !res.timestamp || !res.nonceStr || !res.package) {
          throw new Error(tt('purchase.channelUnavailable', '支付参数缺失，请稍后重试'))
        }
        await requestWxPayment({
          timeStamp: res.timestamp,
          nonceStr: res.nonceStr,
          package: res.package,
          signType: res.signType ?? 'RSA',
          paySign: res.paySign,
        } as AnyPayParams)
      } else {
        const res = await createAlipayMiniappPayment({
          amount,
          orderType: 2,
          subject: desc,
        })
        if (res?.mock || !res?.tradeNo) {
          throw new Error(tt('purchase.channelUnavailable', '支付参数缺失，请稍后重试'))
        }
        await requestAliPayment({ tradeNO: res.tradeNo } as AnyPayParams)
      }
      setDone(tt('purchase.topupSuccess', `已成功充值 ¥${amount}`, { amount }))
    } catch (e) {
      const message = e instanceof Error && e.message ? e.message : ''
      if (message && !/cancel|取消/i.test(message)) {
        onToast(message, { kind: 'error' })
      }
    } finally {
      lockRef.current = false
      setPaying(false)
    }
  }

  return (
    <ThemeRoot>
      <ScrollView className="purchase-page" scrollY>
        <View className="purchase-body">
          <Text className="purchase-subtitle">
            {tt('purchase.subtitle', '充值智汇值，用于订阅、算力与各项 AI 服务')}
          </Text>

          <View className="purchase-card">
            <Text className="purchase-label">{tt('purchase.amount', '充值金额（元）')}</Text>
            <Input
              className="purchase-input"
              type="number"
              value={amountText}
              placeholder={`${TOPUP_MIN_YUAN}–${TOPUP_MAX_YUAN}`}
              onInput={(e) => setAmountText(sanitizeTopupAmountInput(e.detail.value))}
            />
            <View className="purchase-quick-row">
              {TOPUP_QUICK_AMOUNTS.map((v) => (
                <SharedButton
                  size="auto"
                  variant="bare"
                  hoverClass="opacity-60"
                  key={v}
                  className={`purchase-quick${parseTopupAmount(amountText) === v ? ' active' : ''}`}
                  onClick={() => setAmountText(String(v))}
                >
                  ¥{v}
                </SharedButton>
              ))}
            </View>
          </View>

          <View className="purchase-card">
            <Text className="purchase-label">{tt('purchase.payMethod', '支付方式')}</Text>
            <View className="purchase-methods">
              {(['wechat', 'alipay'] as const).map((m) => (
                <SharedButton
                  size="auto"
                  variant="bare"
                  hoverClass="opacity-60"
                  key={m}
                  className={`purchase-method${method === m ? ' active' : ''}`}
                  onClick={() => setMethod(m)}
                >
                  {m === 'wechat'
                    ? tt('purchase.wechat', '微信支付')
                    : tt('purchase.alipay', '支付宝')}
                </SharedButton>
              ))}
            </View>
          </View>

          <Text className="purchase-note">
            {tt('purchase.topupNote', '充值即时到账；如遇支付成功未到账，请稍候刷新或联系客服。')}
          </Text>

          {done ? <Text className="purchase-done">{done}</Text> : null}

          <SharedButton
            size="auto"
            variant="bare"
            hoverClass="opacity-60"
            className="purchase-primary"
            disabled={paying}
            loading={paying}
            onClick={() => void onTopup()}
          >
            {paying ? tt('purchase.paying', '支付中…') : tt('purchase.goTopup', '立即充值')}
          </SharedButton>

          <SharedButton
            size="auto"
            variant="bare"
            hoverClass="opacity-60"
            className="purchase-secondary"
            onClick={() => void Taro.navigateTo({ url: '/pkg-ai/developer/index' })}
          >
            {tt('purchase.subscribeEntry', '开通开发者订阅')}
          </SharedButton>
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
