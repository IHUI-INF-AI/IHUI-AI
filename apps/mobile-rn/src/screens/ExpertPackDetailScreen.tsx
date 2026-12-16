// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RouteProp } from '@react-navigation/native'

import {
  ECOSYSTEM_HUB_HREF,
  ECOSYSTEM_MARKETS,
  type EcosystemMarketKey,
} from '@ihui/shared/data/ecosystem'
import { ExpertPackDetailScreen as SharedExpertPackDetailScreen } from '@ihui/rn-app'
import { openWebWithSso } from '../lib/open-web-sso'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useEcosystemCounts } from '../hooks/useEcosystemCounts'
import { WEB_BASE_URL } from '../lib/webview-portal-config'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type DetailRoute = RouteProp<RootStackParamList, 'ExpertPackDetail'>

/**
 * RN 端「专家包详情」薄壳 —— 承载 web `/ecosystem/expert-packs/[slug]`。
 *
 * 未知 slug 由共享屏渲染「未找到该专家包 + 查看全部专家包」，不静默回落到第一个包
 * （web 侧 `findExpertPack` 同一判据）。
 */
export function ExpertPackDetailScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<DetailRoute>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const counts = useEcosystemCounts()

  const openMarket = (key: EcosystemMarketKey) => {
    const market = ECOSYSTEM_MARKETS[key]
    if (market.rnRoute) {
      switch (market.rnRoute) {
        case 'AiSkill':
          navigation.navigate('AiSkill')
          return
        case 'McpStore':
          navigation.navigate('McpStore')
          return
        case 'CapabilityMarket':
          navigation.navigate('CapabilityMarket')
          return
        case 'SkillMarketList':
          navigation.navigate('SkillMarketList')
          return
        case 'Connectors':
          navigation.navigate('Connectors')
          return
        default:
          break
      }
    }
    void openWebWithSso(`${WEB_BASE_URL}${market.webHref}`)
  }

  return (
    <SharedExpertPackDetailScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      slug={route.params?.slug ?? ''}
      counts={counts}
      onOpenMarket={openMarket}
      onOpenPackList={() => navigation.navigate('ExpertPacks')}
      onOpenHub={() => {
        void openWebWithSso(`${WEB_BASE_URL}${ECOSYSTEM_HUB_HREF}`)
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
