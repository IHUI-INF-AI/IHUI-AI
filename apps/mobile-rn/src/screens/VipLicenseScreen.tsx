// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * VipLicenseScreen — 授权与使用范围说明（原生）。
 *
 * 与 Web `/vip/license` 同文：免费/付费可做什么、任何版本禁止什么、退款与发票入口。
 * 静态条款页，不取业务数据，不走 WebView。
 */

import { useMemo } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { BrandHero, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface LicenseSection {
  title: string
  bullets: string[]
}

const SECTIONS: LicenseSection[] = [
  {
    title: '免费版：个人学习与非商业使用',
    bullets: [
      '可以：自己学习、试用、做个人账号的非营利展示。',
      '不可以：把产出直接卖给客户、用于收费代运营、或作为付费产品的一部分。',
      '需要商用：升级任意付费订阅即可，不必额外签合同。',
    ],
  },
  {
    title: '付费订阅：订阅期内可商用',
    bullets: [
      '创作者版 / 专业版 / 企业版：订阅有效期内授予商业使用权。',
      '可商用范围：自己运营的账号、为客户代运营的项目、对外接单交付的内容。',
      '已交付的内容：订阅到期后仍可继续使用，不因停订而失效。',
      '内容代做包：交付成品使用权归客户，IHUI 仅保留匿名案例展示权。',
    ],
  },
  {
    title: '任何版本都禁止',
    bullets: [
      '转售、出租、共享账号，或把模型能力包装成自己的产品再卖。',
      '批量爬取、绕过限额、攻击服务，或用于违法与侵权内容。',
      '用 AI 产出冒充真人经历、资质或新闻事实对外发布。',
    ],
  },
]

export function VipLicenseScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  return (
    <PageShell
      title="授权与使用范围"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="授权与使用范围"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.lead, { color: tk.text.primary }]}>
          这份说明回答一个具体问题：您用 IHUI AI 产出的内容，能不能拿去赚钱。
        </Text>
        <Text style={[styles.meta, { color: tk.text.secondary }]}>最后更新：2026-12-14</Text>

        {SECTIONS.map((section) => (
          <View
            key={section.title}
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{section.title}</Text>
            {section.bullets.map((line) => (
              <Text key={line} style={[styles.bullet, { color: tk.text.secondary }]}>
                · {line}
              </Text>
            ))}
          </View>
        ))}

        <View
          style={[
            styles.card,
            {
              borderWidth: STROKE_WIDTH.base,
              backgroundColor: tk.surface.card,
              borderColor: tk.stroke.default,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>退款与发票</Text>
          <Text style={[styles.bullet, { color: tk.text.secondary }]}>
            退款规则见「退款说明」；需要发票请用下单手机号联系客服，按实付金额开具。
          </Text>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            AI 产出需要您自行核对事实与合规；因未核对造成的损失由使用者承担。
          </Text>
        </View>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  bullet: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  meta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
