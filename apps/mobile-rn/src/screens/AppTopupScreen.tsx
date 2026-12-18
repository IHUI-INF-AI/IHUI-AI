// © 2026 IHUI AI (智汇AI) · 版权所有者: 李
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import {} from 'react-native'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useI18n } from '../i18n'
import { AppTopupScreen as SharedAppTopupScreen, TOPUP_TIERS } from '@ihui/rn-app'
import { fetchApi } from '@ihui/api-client'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useWechatPayment } from '../hooks/useWechatPayment'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '@ihui/shared/utils/format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const AMOUNT_OPTIONS = [
  { id: 'a1', amount: 9900, label: '¥99' },
  { id: 'a2', amount: 19900, label: '¥199' },
  { id: 'a3', amount: 49900, label: '¥499' },
  { id: 'a4', amount: 99900, label: '¥999' },
]

const PAY_METHODS = [
  { id: 'wechat', labelKey: 'purchase.wechat' },
  { id: 'alipay', labelKey: 'login.platformAlipay' },
]

export default function AppTopupScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const { user } = useAuth()

  // 当前用户档位:identityType(操盘手=trader)优先,其次 isVip(0/1);数据源补齐 identityType 后操盘手档位即可高亮
  const userTier: 'normal' | 'vip' | 'trader' =
    user?.identityType === 'trader' ? 'trader' : user?.isVip === 1 ? 'vip' : 'normal'

  const [selectedId, setSelectedId] = useState(AMOUNT_OPTIONS[0]?.id ?? '')
  const [customAmount, setCustomAmount] = useState('')
  const [payMethod, setPayMethod] = useState<string>(PAY_METHODS[0]?.id ?? '')
  const payMethodItems = PAY_METHODS.map((m) => ({ id: m.id, label: t(m.labelKey) }))
  const [balance, setBalance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [introVisible, setIntroVisible] = useState(true)

  const loadBalance = useCallback(async () => {
    try {
      const res = await fetchApi<{ availableCents?: number }>('/api/zhihui-value/account')
      if (res.success && res.data) {
        setBalance(res.data.availableCents ?? 0)
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void loadBalance()
  }, [loadBalance])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await loadBalance()
    setRefreshing(false)
  }, [loadBalance])

  // 最近一次提交的充值金额(分),供支付成功跳转 TopupSuccess 展示
  const lastAmountRef = useRef(0)

  // 真实微信 APP 支付链:检查安装→创建订单→调起支付→查询状态(对齐 VipScreen 范式)
  const { paying, pay } = useWechatPayment({
    orderType: 2, // 充值订单,对齐后端 orderType 枚举
    onSuccess: async (outTradeNo) => {
      await loadBalance()
      navigation.replace('TopupSuccess', {
        amount: lastAmountRef.current,
        orderId: outTradeNo,
      })
    },
    onFail: (reason) => {
      navigation.navigate('TopupFail', { reason })
    },
  })

  const onSubmit = useCallback(() => {
    const selected = AMOUNT_OPTIONS.find((o) => o.id === selectedId)
    // 浮点钱雷:9.9*100=990.0000000000002(Number 直乘把分算成小数,进 createPayment 的 amount
    // 语义=分整数)。与 CartScreen L138 同法 Math.round 归分;NaN/0/负由下面判据兜住。
    const amount = selected ? selected.amount : Math.round(Number(customAmount) * 100)
    if (!amount || amount <= 0) {
      return
    }
    if (paying) {
      return
    }
    if (payMethod !== 'wechat') {
      appAlert(t('home.pubTip'), t('pay.alipayNotOpen'))
      return
    }
    lastAmountRef.current = amount
    void pay(amount, `充值 ${formatPrice(amount)} 元`)
  }, [selectedId, customAmount, payMethod, paying, pay, t])

  const onCloseIntro = useCallback(() => {
    setIntroVisible(false)
  }, [])

  return (
    <SharedAppTopupScreen
      t={t}
      selectedId={selectedId}
      customAmount={customAmount}
      payMethod={payMethod}
      balance={balance}
      refreshing={refreshing}
      introVisible={introVisible}
      userTier={userTier}
      amountOptions={AMOUNT_OPTIONS}
      payMethods={payMethodItems}
      onSelectAmount={setSelectedId}
      onCustomAmountChange={setCustomAmount}
      onSelectPayMethod={setPayMethod}
      onRefresh={onRefresh}
      onSubmit={onSubmit}
      onCloseIntro={onCloseIntro}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
      user={user ? { avatar: user.avatar, nickname: user.nickname } : undefined}
      rateTiers={TOPUP_TIERS}
      submitting={paying}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
