// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 经营账本（mobile-rn 宿主，2026-12-17 立）。
 *
 * 屏体在 `@ihui/rn-app`（与 Web 驾驶舱经营账本面板共用同一份 `@ihui/shared/master` 判据）。
 * 本文件只做宿主的事：注入请求适配器、聚焦刷新与导航；页面上任何跳转都带上下文。
 */
import { useCallback } from 'react'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import {
  MasterLedgerScreen as SharedMasterLedgerScreen,
  useMasterLedgerRemote,
  type MasterRequest,
} from '@ihui/rn-app'

import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

const request: MasterRequest = (url, init) => fetchApi(url, init)

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function MasterLedgerScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { ledger, loading, refresh } = useMasterLedgerRemote(request)

  useFocusEffect(
    useCallback(() => {
      refresh()
    }, [refresh]),
  )

  return (
    <SharedMasterLedgerScreen
      colorScheme={resolvedTheme}
      ledger={ledger}
      loading={loading}
      onRefresh={refresh}
      onBack={() => navigation.goBack()}
      onAskMaster={(text) =>
        navigation.navigate('Master', { prefill: text, prefillToken: Date.now() })
      }
      onOpenExpand={() => navigation.navigate('MasterExpand')}
      onOpenMonetize={() => navigation.navigate('MasterMonetize')}
      testID="master-ledger-screen"
    />
  )
}

export default MasterLedgerScreen
