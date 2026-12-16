// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { ECOSYSTEM_MARKETS, type EcosystemMarketKey } from '@ihui/shared/data/ecosystem'
import { ExpertPacksScreen as SharedExpertPacksScreen } from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useEcosystemCounts } from '../hooks/useEcosystemCounts'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * RN 端「专家包列表」薄壳 —— 承载 web `/ecosystem/expert-packs`。
 *
 * 包与市场结构读 `@ihui/shared/data/ecosystem`（与 web 同一份）；计数由
 * `useEcosystemCounts` 经 `@ihui/api-client` 现取（三态）。
 *
 * 市场跳转:共享数据里每个市场都登记了 `rnRoute`,端内**全部走原生屏**
 * （技能/MCP/能力/Skill 市场/连接器在 App 里都是原生屏）;未登记时端内提示，
 * 不再回落系统浏览器。
 */
export function ExpertPacksScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const counts = useEcosystemCounts()

  const openMarket = (key: EcosystemMarketKey) => {
    const market = ECOSYSTEM_MARKETS[key]
    if (market.rnRoute) {
      // 路由名来自共享数据(字符串),与 RootStackParamList 的键一一对应;
      // 这里用 switch 收窄,避免把任意字符串塞给 navigate 造成运行期找不到路由。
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
    appAlert(t('common.error'), t('company.pageNotAvailable'))
  }

  return (
    <SharedExpertPacksScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      counts={counts}
      onOpenPack={(slug) => navigation.navigate('ExpertPackDetail', { slug })}
      onOpenMarket={openMarket}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
