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
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { PageShell } from '@ihui/rn-app'
import { Tappable } from '@ihui/ui-native'
import { openWebWithSso } from '../lib/open-web-sso'
import TabBar, { type TabBarKey } from '../components/TabBar'
import { tabBarScrollReserve } from '../components/TabBar.styles'
import { navigateTabBar } from '../navigation/tab-utils'
import { tokens as tk } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { WEB_BASE_URL } from '../lib/webview-portal-config'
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
 * —— 与 Web 公司大厅同一份数据源，改名不会一端漏改；详情与页面清单在系统浏览器打开，
 * 不把整站搬进 App。整个页面只用 tokens 上色，暗色下与其余四 tab 同档。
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

  /** 详情只在浏览器里看：公司页的 991 条路由目录是桌面信息架构，搬进手机没有收益。
   *  外链走 `openExternal`（R18 唯一出口）：返回 boolean、从不抛；失败提示由
   *  `BottomPops` 挂的全局处理器统一弹 `common.cannotOpenLink`。 */
  const openCompanyPortal = useCallback(() => {
    // 2026-12-13:落到 (float) 路由组的嵌入版 —— 只要公司内容,不套站点壳(MainShell 的
    // 侧栏/顶栏/移动底栏套进系统浏览器就是桌面信息架构,和手机端看到的是两份版式)。
    // `/company` 仍留给官网自己的公司大厅入口,两处共用同一个 CompanyOverview 组件。
    void openWebWithSso(`${WEB_BASE_URL}/company-float`)
  }, [])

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
          <View
            style={[
              styles.hero,
              {
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.subtle,
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <View style={styles.heroRow}>
              <Text style={[styles.heroNumber, { color: tk.text.primary }]}>
                {COMPANY_DEPARTMENT_META.length}
              </Text>
              <Text style={[styles.heroUnit, { color: tk.text.secondary }]}>大部门</Text>
            </View>
            <Text style={[styles.heroTitle, { color: tk.text.primary }]}>一条链路一个部门</Text>
            <Text style={[styles.heroDesc, { color: tk.text.secondary }]}>
              从经营决策到交付售后，每个部门各管一段业务，结果统一汇总到总经办。
            </Text>
          </View>

          <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>部门目录</Text>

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
                    borderWidth: StyleSheet.hairlineWidth,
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
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Text style={[styles.ctaText, { color: tk.text.primary }]}>全公司能力库</Text>
          </Tappable>

          <Tappable
            onPress={openCompanyPortal}
            accessibilityRole="button"
            accessibilityLabel="在浏览器打开完整公司页"
            style={[styles.cta, { backgroundColor: tk.brand.cta }]}
          >
            <Text style={[styles.ctaText, { color: tk.brand.ctaForeground }]}>
              在浏览器打开完整公司页
            </Text>
          </Tappable>

          <Text style={[styles.footnote, { color: tk.text.tertiary }]}>
            部门名、能力与页面清单和官网同一份数据源（@ihui/shared/data/company）。点部门进原生详情页；
            能力下的页面在系统浏览器打开。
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
  hero: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.lg,
    // 2026-12-15 真机 v125-company 实证:此前只有纵向内边距,大数字/标题/正文全部
    // 直接贴着卡片左右边缘(左缘与卡片边框重合),肉眼看像文字从卡里溢出来。
    paddingHorizontal: rnSpacing.lg,
  },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end' },
  heroNumber: {
    fontSize: rnType.displayLg.size,
    fontWeight: FONT_WEIGHTS.bold,
    fontVariant: ['tabular-nums'],
    lineHeight: rnType.displayLg.lineHeight,
  },
  heroUnit: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    marginLeft: rnSpacing['xs-loose'],
    marginBottom: 3,
  },
  heroTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    marginTop: rnSpacing.sm,
  },
  heroDesc: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    marginTop: rnSpacing['xs-loose'],
  },
  // 区段标题 2026-12-14 收口到唯一档 16/bold(与 34 个 feature 屏同源):原 15/600 是全端唯一的端壳偏移档。
  sectionTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    marginTop: rnSpacing.xl,
    marginBottom: rnSpacing['sm-loose'],
  },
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
    letterSpacing: 0.5,
  },
  cardName: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    marginTop: rnSpacing.xs,
  },
  cardSummary: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, marginTop: 5 },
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
