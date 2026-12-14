// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ABOUT_ENTRY_IDS } from '@ihui/shared/constants'
import { AboutScreen as SharedAboutScreen } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * RN 端「关于我们」薄壳 —— 渲染全部委托共享屏
 * `packages/app/src/features/about/AboutScreen.tsx`,本文件只管平台侧:
 * 导航落点、取词、主题,以及把跨端共用的入口身份(`ABOUT_ENTRY_IDS`)映射到本端在册屏。
 *
 * 此前本屏自带一份实现(约 239 行),而共享层躺着一版没人渲染的旧「应用信息六行表」,
 * 小程序端又抄第三份分段表 ⇒ 同一屏三处对账,「两端一模一样」没有任何一层能判。
 * 本次把富版提升为真相源,端内实现与分段数据表(aboutPageSections.ts)一并删除。
 *
 * 入口集合按 `ABOUT_ENTRY_IDS` 的顺序渲染;本端 10 条全部有在册屏 + 在册取词键。
 */
const LABEL_KEY: Record<(typeof ABOUT_ENTRY_IDS)[number], string> = {
  agreement: 'menu.agreement',
  privacy: 'menu.privacy',
  appPermission: 'menu.appPermission',
  usageRules: 'menu.usageRules',
  businessLicense: 'menu.businessLicense',
  icpRecord: 'menu.icpRecord',
  modelRecord: 'menu.modelRecord',
  apiSettings: 'menu.apiSettings',
  help: 'help.title',
  contact: 'customerService.title',
}

export function AboutScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { onNavigate, onToast } = useHostPorts()

  const openPortal = useCallback(() => {
    onNavigate('DeveloperSettings')
  }, [onNavigate])

  /**
   * 入口 id → 本端跳转。逐条具名调用(而不是 `navigate(ROUTE[id])`):
   * 路由名联合体会让 @react-navigation 的泛型重载匹配不上,而 `as never` 这类强转
   * 会把「屏改名」从编译期错误降级成运行时白屏。
   */
  const goTo: Record<(typeof ABOUT_ENTRY_IDS)[number], () => void> = {
    agreement: () => onNavigate('Agreement'),
    privacy: () => onNavigate('Privacy'),
    appPermission: () => onNavigate('AppPermission'),
    usageRules: () => onNavigate('UsageRules'),
    businessLicense: () => onNavigate('BusinessLicense'),
    icpRecord: () => onNavigate('IcpRecord'),
    modelRecord: () => onNavigate('ModelRecord'),
    apiSettings: () => onNavigate('ApiSettings'),
    help: () => onNavigate('Help'),
    contact: () => onNavigate('CustomerService'),
  }

  const entries = ABOUT_ENTRY_IDS.map((id) => ({
    id,
    label: t(LABEL_KEY[id]),
    onPress: goTo[id],
  }))

  /**
   * 官网营销页入口(2026-12-14):web `/products` `/services` `/sponsor` `/resources/affiliates`
   * 四页在 App 端都有原生屏(RootNavigator 的 Products/Services/Sponsor/Affiliates),
   * 关于页是"官网介绍"的自然落点,App 用户不必先跳浏览器。标签复用各页自己的标题词条。
   */
  const marketingEntries = [
    {
      id: 'products',
      label: t('products.heroTitle'),
      onPress: () => onNavigate('Products'),
    },
    {
      id: 'services',
      label: t('services.hero.title'),
      onPress: () => onNavigate('Services'),
    },
    {
      id: 'sponsor',
      label: t('sponsor.heroTitle'),
      onPress: () => onNavigate('Sponsor'),
    },
    {
      id: 'affiliates',
      label: t('affiliates.heroTitle'),
      onPress: () => onNavigate('Affiliates'),
    },
    // 2026-12-14 第二批：免费开始用 AI / 订阅简报 / Beta 内测 / 专家包，四屏同属"官网栏目"。
    {
      id: 'free-ai',
      label: t('freeAi.heroTitle'),
      onPress: () => onNavigate('FreeAi'),
    },
    {
      id: 'newsletter',
      label: t('newsletter.hero.title'),
      onPress: () => onNavigate('Newsletter'),
    },
    {
      id: 'play-beta',
      label: t('playBeta.hero.title'),
      onPress: () => onNavigate('PlayBeta'),
    },
    {
      id: 'expert-packs',
      label: t('ecosystem.bundlesSection'),
      onPress: () => onNavigate('ExpertPacks'),
    },
    // 2026-12-14 第三批：下载中心（桌面版/扩展/CLI 安装包直链，读 /downloads.json 运行期出口）。
    {
      id: 'download-hub',
      label: t('nav.downloadTitle'),
      onPress: () => onNavigate('DownloadHub'),
    },
    // 2026-12-14 第四批：OpenClaw 网关介绍页（对齐 web /models/openclaw）。
    {
      id: 'openclaw',
      label: t('models.openclaw.title'),
      onPress: () => onNavigate('OpenClaw'),
    },
    // 2026-12-14 第五批：生成式 UI 审计导出包公开验签（对齐 web /gen-ui-audit-verify）。
    {
      id: 'gen-ui-audit-verify',
      label: t('genUiVerify.title'),
      onPress: () => onNavigate('GenUiAuditVerify'),
    },
    // 2026-12-14 第六批：站点承载说明（哪些网页有原生屏、哪些只在桌面端）。
    {
      id: 'site-coverage',
      label: t('siteCoverage.title'),
      onPress: () => onNavigate('SiteCoverage'),
    },
  ]

  return (
    <SharedAboutScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      onRegister={() => onNavigate('Register')}
      onOpenPortal={openPortal}
      entries={entries}
      marketingEntries={marketingEntries}
      onNavigate={onNavigate}
      onToast={onToast}
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
