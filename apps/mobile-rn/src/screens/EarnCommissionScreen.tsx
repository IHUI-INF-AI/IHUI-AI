// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getCommissionRates, getOverview, type CommissionOverview } from '@ihui/api-client'
import { EarnCommissionScreen as SharedEarnCommissionScreen } from '@ihui/rn-app'
import { buildInviteRegisterUrl } from '@ihui/shared'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useHostPorts } from '../host/use-host-ports'
import type { RootStackParamList } from '../navigation/RootNavigator'

import { copyText } from '../lib/clipboard-copy'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

// 邀请链接统一用 @ihui/shared 的 buildInviteRegisterUrl 拼 /sso/register?inviteCode=
const INVITE_BASE_URL = 'https://www.aizhs.top'

function EarnCommissionScreen() {
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { onToast } = useHostPorts()
  const [overview, setOverview] = useState<CommissionOverview | null>(null)
  const [rates, setRates] = useState<{ level: string; rate: string }[]>([])

  const load = useCallback(async () => {
    const [res, ratesRes] = await Promise.all([getOverview(), getCommissionRates()])
    if (res.success) setOverview(res.data ?? null)
    // 分佣比例真值:失败只落 [] (共享屏渲染 earnCommission.rateEmpty),不补默认档位
    setRates(
      ratesRes.success
        ? Object.entries(ratesRes.data.rates ?? {}).map(([level, rate]) => ({
            level,
            rate: String(rate ?? ''),
          }))
        : [],
    )
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const onOpenVip = (): void => {
    // 对齐端内 Taro.showModal 的开通确认步:标题/正文/确认/取消四键同源,确认后才跳 VIP。
    appAlert(t('distribution.plan.openVipTitle'), t('distribution.plan.openVipContent'), [
      { text: t('distribution.plan.cancel'), style: 'cancel' },
      {
        text: t('distribution.plan.confirm'),
        onPress: () => navigation.navigate('Vip', { type: 'IntroducePopup' }),
      },
    ])
  }

  return (
    <View style={{ flex: 1 }}>
      <SharedEarnCommissionScreen
        t={t}
        onBack={() => navigation.goBack()}
        onRetry={() => void load()}
        overview={overview}
        onOpenVip={onOpenVip}
        rates={rates}
        inviteCode={overview?.inviteCode ?? ''}
        inviteUrl={
          overview?.inviteCode ? buildInviteRegisterUrl(overview.inviteCode, INVITE_BASE_URL) : ''
        }
        onCopyInvite={(url) => {
          copyText(url)
          onToast(t('earnCommission.copied'))
        }}
        colorScheme={resolvedTheme}
      />
    </View>
  )
}

export default EarnCommissionScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
