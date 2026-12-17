// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { COMPANY_DEPARTMENT_META } from '@ihui/shared/constants'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  ICON_SIZES,
  rnControlHeight,
  rnCssDark,
  rnCssLight,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { BrandHero, PageShell, SectionHeader } from '@ihui/rn-app'
import { Tappable } from '@ihui/ui-native'
import { Building2 } from 'lucide-react-native'
import TabBar, { type TabBarKey } from '../components/TabBar'
import { tabBarScrollReserve } from '../components/TabBar.styles'
import { navigateTabBar } from '../navigation/tab-utils'
import { tokens as tk } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * 「公司」一级入口（2026-12-13 改原生屏，取代 WebView 承载）。
 *
 * 为什么不再嵌 Web `/company`（三轮取值定谳，证据在验收文档第 18 节）：
 *  1. Web 端鉴权是后端下发的 **httpOnly cookie**（`apps/web/src/lib/cookie-utils.ts`：
 *     `setAuthCookie` 已是空操作，前端 JS 读不到也写不了），而 RN 的登录态在 AsyncStorage。
 *     两个仓库不通 ⇒ WebView 里永远是「正在验证登录状态…」，公司页对用户=不可用。
 *  2. 站点壳（侧栏图标条 / TagsView）与 App 的玻璃顶栏、胶囊底栏叠成双重导航，
 *     压制成 CSS 隐藏只能盖住已知 DOM，盖不住后续新增。
 *  3. Android 13+ 的玻璃取样层按 RenderNode 取子树，子树根是 WebView（硬 SurfaceView）
 *     时整屏不参与合成（白屏/黑屏两态都出现过）。
 *
 * 现在的形态：部门目录取自 `@ihui/shared/constants` 的 `COMPANY_DEPARTMENT_META`
 * —— 与 Web 公司大厅同一份数据源，改名不会一端漏改；部门详情、能力页面全部在 App
 * 原生屏打开（2026-12-16 起不再提供网页整页兜底入口）。整个页面只用
 * tokens 上色，暗色下与其余四 tab 同档。
 */
export function CompanyMainScreen(): React.JSX.Element {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const { resolvedTheme } = useTheme()
  // 底栏让位改现读(2026-12-15):此前 styles.content 写死 paddingBottom:108,真机上
  // 最后一行部门卡仍被悬浮胶囊栏压掉半截(机型安全区更大时 108 不够)。
  // 统一走 TabBar.styles 的唯一出口,按机型安全区 + 字身比例现算。
  const insets = useSafeAreaInsets()

  const handleTabChange = useCallback(
    (key: TabBarKey) => {
      navigateTabBar(navigation, key, 'company')
    },
    [navigation],
  )

  return (
    <View style={[styles.root, { backgroundColor: tk.surface.bg }]}>
      {/* 玻璃取样只铺页底色：TabBar 需要知道"背后是什么颜色"才磨得匀，
          而取样层里放任何内容都会有被整层吞掉的风险（历史三种白/黑屏都是这么来的）。 */}
      <View style={StyleSheet.absoluteFill} />

      <PageShell style={styles.page} title="我的公司" colorScheme={resolvedTheme}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: tabBarScrollReserve(insets.bottom) },
          ]}
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
        >
          <BrandHero
            eyebrow="IHUI AI · COMPANY"
            metric={{ value: String(COMPANY_DEPARTMENT_META.length), label: '大部门' }}
            title="一条链路一个部门"
            subtitle="从经营决策到交付售后，每个部门各管一段业务，结果统一汇总到总经办。"
            icon={
              <Building2
                size={ICON_SIZES['2xl']}
                color={resolvedTheme === 'dark' ? rnCssDark.masterGold : rnCssLight.masterGold}
              />
            }
            colorScheme={resolvedTheme}
            testID="company-hero"
          />

          <SectionHeader
            accent
            title="部门目录"
            colorScheme={resolvedTheme}
            style={styles.sectionHeader}
          />

          <View style={styles.grid}>
            {COMPANY_DEPARTMENT_META.map((department, index) => (
              <Tappable
                key={department.id}
                onPress={() => navigation.navigate('CompanyDepartment', { deptId: department.id })}
                accessibilityRole="button"
                accessibilityLabel={`${department.name}：查看部门能力与页面`}
                style={[
                  styles.card,
                  {
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                    borderWidth: STROKE_WIDTH.hairline,
                  },
                ]}
              >
                <Text style={[styles.cardIndex, { color: tk.text.tertiary }]}>
                  {String(index + 1).padStart(2, '0')}
                </Text>
                <Text style={[styles.cardName, { color: tk.text.primary }]} numberOfLines={1}>
                  {department.name}
                </Text>
                <Text style={[styles.cardSummary, { color: tk.text.secondary }]} numberOfLines={3}>
                  {department.cardSummary}
                </Text>
              </Tappable>
            ))}
          </View>

          <Tappable
            onPress={() => navigation.navigate('CompanyCapabilities')}
            accessibilityRole="button"
            accessibilityLabel="打开全公司能力库：按部门、能力、页面名或路径检索"
            style={[
              styles.cta,
              {
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
                borderWidth: STROKE_WIDTH.hairline,
              },
            ]}
          >
            <Text style={[styles.ctaText, { color: tk.text.primary }]}>全公司能力库</Text>
          </Tappable>

          <Text style={[styles.footnote, { color: tk.text.tertiary }]}>
            部门名、能力与页面清单和官网同一份数据源（@ihui/shared/data/company）。点部门进原生详情页；
            能力下的页面全部在 App 内原生打开。
          </Text>
        </ScrollView>
      </PageShell>

      <TabBar activeTab="company" onChange={handleTabChange} docked />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1, backgroundColor: 'transparent' },
  // paddingBottom 要给胶囊底栏让位：TabBar docked 在文档流里,但它浮在页底。
  // 2026-12-15 起不再写死 108 —— 由调用处用 tabBarScrollReserve(insets.bottom) 现算,
  // 与 AgentScreen / CommunityMainScreen 同源;写死值在大安全区机型上会压住末行。
  content: { paddingTop: rnSpacingFor.pagePadTop },
  sectionHeader: { marginTop: rnSpacing.xl, marginBottom: rnSpacing['sm-loose'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: {
    width: '48.6%',
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing['sm-loose'],
    paddingBottom: rnSpacing.md,
    marginBottom: rnSpacing['sm-loose'],
    // 行内两张卡由自身内容定高,摘要长短不一时会一行齐一行不齐;定一个下限让同排等形。
    minHeight: 116,
  },
  // 小数像素档 2026-12-14 收编到 token 整数档(全端仅此屏 5 处):10.5→badge(10) / 14.5→strong(15) / 11.5→label(12)。
  cardIndex: {
    fontSize: rnType.badge.size,
    fontWeight: FONT_WEIGHTS.semibold,
    fontVariant: ['tabular-nums'],
    letterSpacing: TYPE_TRACKING.label,
  },
  cardName: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    marginTop: rnSpacing.xs,
  },
  cardSummary: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    marginTop: rnSpacing['xs-loose'],
  },
  cta: {
    marginTop: rnSpacing.sm,
    // 主按钮档取 touch(44):无障碍最小边,不写裸数(门 331 CONTROL_HEIGHT_TOKEN)
    height: rnControlHeight.touch,
    borderRadius: rnRadiusFor.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  footnote: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    marginTop: rnSpacing.md,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
