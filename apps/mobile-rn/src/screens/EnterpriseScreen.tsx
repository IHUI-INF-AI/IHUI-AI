// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'

import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { PageShell, getTokens } from '@ihui/rn-app'
import { Tappable } from '@ihui/ui-native'

import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 企业服务介绍（承载 web `/enterprise`）。
 *
 * 2026-12-15：此前公司能力库点「企业服务」直接甩系统浏览器。web 侧那张长页的价值是
 * 「让人看懂能拿到什么 → 留咨询」；前者手机端能讲清，后者已有原生 CustomerService，
 * 所以这里只做介绍与入口，不复刻轮播、倒计时与价格数字 ——
 * 价格随报价策略变，硬编码在屏里就成了第二真相源。
 */
const MODULES: readonly { tag: string; title: string; desc: string }[] = [
  {
    tag: '协作',
    title: '全团队共用一套智能体',
    desc: '成员按角色分配可见范围，知识库、提示词与工具链统一维护，换人不换大脑。',
  },
  {
    tag: '接入',
    title: '私有化与专线接入',
    desc: '模型与数据留在自己的环境，公网只走加密通道；内网系统按需对接。',
  },
  {
    tag: '定制',
    title: '按业务流程定制',
    desc: '把审批、工单、报表这些真实流程做成可调用的工具，交付能跑起来的智能体。',
  },
]

const BENEFITS: readonly string[] = [
  '专属顾问对接，需求当天有回应',
  '按团队规模与用量报价，不做一刀切套餐',
  '部署在独立服务器或私有环境，不与公共池混用',
]

export function EnterpriseScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = getTokens(resolvedTheme)
  const body = {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tk.text.primary,
  }
  const caption = {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tk.text.secondary,
  }
  const card = {
    backgroundColor: tk.surface.card,
    borderColor: tk.stroke.subtle,
  }

  return (
    <PageShell title="企业服务" onBack={() => navigation.goBack()} colorScheme={resolvedTheme}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.card, card]}>
          <Text style={{ ...caption, color: tk.brand.DEFAULT, fontWeight: FONT_WEIGHTS.medium }}>
            企业服务 · 私有化与定制
          </Text>
          <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold, fontSize: rnType.title.size }}>
            把 AI 能力搬进你自己的组织里
          </Text>
          <Text style={caption}>
            面向有数据边界、有多角色协作、有既有系统的团队：模型可以用自己的，流程按你的业务来，
            交付的是能跑起来的智能体，而不是又一套账号。
          </Text>
        </View>

        <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>能拿到什么</Text>
        {MODULES.map((item) => (
          <View key={item.title} style={[styles.card, card]}>
            <Text style={{ ...caption, color: tk.brand.DEFAULT }}>{item.tag}</Text>
            <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>{item.title}</Text>
            <Text style={caption}>{item.desc}</Text>
          </View>
        ))}

        <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>合作方式</Text>
        <View style={[styles.card, card]}>
          {BENEFITS.map((line) => (
            <View key={line} style={styles.bulletRow}>
              <Text style={[styles.bullet, { color: tk.brand.DEFAULT }]}>·</Text>
              <Text style={[caption, styles.bulletText]}>{line}</Text>
            </View>
          ))}
          <Text style={caption}>
            报价与服务范围按实际需求确认，页面不写死数字 —— 价格随时在变，写死在屏里只会误导。
          </Text>
        </View>

        <Tappable
          onPress={() => navigation.navigate('CustomerService')}
          accessibilityRole="button"
          accessibilityLabel="咨询企业服务"
          style={[
            styles.cta,
            { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
          ]}
        >
          <Text style={[styles.ctaText, { color: tk.brand.ctaForeground }]}>咨询企业服务</Text>
        </Tappable>
        <Text style={[caption, styles.center]}>
          也可以在公司能力库的「客户服务」里留言，同一条工单链路。
        </Text>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, gap: rnSpacing.xs, padding: rnSpacing.md },
  bulletRow: { flexDirection: 'row', gap: rnSpacing.xs },
  bullet: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
  bulletText: { flex: 1 },
  cta: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    paddingVertical: rnSpacing.sm,
  },
  ctaText: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold },
  center: { textAlign: 'center' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
