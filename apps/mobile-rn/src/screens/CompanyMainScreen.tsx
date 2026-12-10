// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useRef } from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { BlurTargetView } from '@/platform/blur'
import TabBar, { type TabBarKey } from '../components/TabBar'
import { WEB_BASE_URL } from '../lib/webview-portal-config'
import { WebViewScreen } from './WebViewScreen'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * 「公司」一级入口（2026-12-09 李总定稿）。
 *
 * 不另做一份部门/能力副本：直接承载真实 Web `/company` 页，SSO 会话由 WebViewScreen
 * 统一打通。这样 RN 与 Web 看到的是同一份 10 部门 / 100 能力 / 559 页面目录，
 * 不存在“手机端另一套公司数据”漂移。
 *
 * 2026-12-10 真机定谳两处缺口的收口：
 *  - 补 TabBar：它和其他四个主 Tab 一样挂 `docked` 胶囊，进公司页后仍可切 Tab；
 *    此前只有裸 WebView，底部胶囊消失，用户无法离开。
 *  - 传 fixedBackToTab="AiMain"：栈里没有上一页时返回键切回 AI应用，
 *    否则 H5 站内下钻先退一站、根页再回主 Tab（配合 WebViewScreen 的判据）。
 */
export function CompanyMainScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const blurTargetRef = useRef<View | null>(null)

  const handleTabChange = useCallback(
    (key: TabBarKey) => {
      switch (key) {
        case 'home':
          navigation.navigate('Main', { screen: 'HomeMain' } as never)
          break
        case 'news':
          navigation.navigate('Main', { screen: 'NewsMain' } as never)
          break
        case 'mine':
          navigation.navigate('Main', { screen: 'ProfileMain' } as never)
          break
        case 'aiShop':
          navigation.navigate('Main', { screen: 'AiMain' } as never)
          break
        case 'company':
        default:
          break
      }
    },
    [navigation],
  )

  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
        <WebViewScreen
          fixedUrl={`${WEB_BASE_URL}/company`}
          fixedTitle="我的公司"
          fixedBackToTab="AiMain"
        />
      </BlurTargetView>
      <TabBar activeTab="company" onChange={handleTabChange} blurTarget={blurTargetRef} docked />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
