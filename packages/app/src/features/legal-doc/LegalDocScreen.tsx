// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { LegalDocSection, LegalDocScreenProps } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { cardSurface } from '@ihui/ui-native'

/** 法律文档/Props 类型 re-export(单一来源 @ihui/types) */
export type { LegalDocSection, LegalDocScreenProps }

/** 标签组(web legal/supported-regions 的地区/支付/语言 chip 列表承载,Wave1 2026-10-26 扩展)。 */
export interface LegalDocTagGroup {
  title: string
  intro?: string
  tags: string[]
  /** 受限类标签走 danger token 档(对齐 web border-stroke-danger/bg-destructive/5)。 */
  danger?: boolean
}

/**
 * 扩展 props(Wave1 2026-10-26,legal 域四文档承载用;对 privacy/agreement 既有调用零破坏):
 * - subtitle/updatedAt 改可选;新增 updatedAtText(整串直显,web 端 lastUpdated 已含「最后更新:」标签,避免双标签);
 * - intro:正文前导语卡;groups:标签组卡(sections 可为空数组);
 * - headerless:宿主(如 LegalDocsHubScreen)自绘页头时跳过内部 header,标题降级为文首卡标题。
 */
export interface LegalDocScreenPropsEx extends Omit<LegalDocScreenProps, 'subtitle' | 'updatedAt'> {
  subtitle?: string
  updatedAt?: string
  updatedAtText?: string
  intro?: string
  groups?: LegalDocTagGroup[]
  headerless?: boolean
  /**
   * 正文是否由本屏内部滚动。手机端(React Native / 小程序)默认 true:视口固定,
   * 文档在屏内滚动。桌面 Web 宿主必须传 false —— 桌面文档要参与页面级自然滚动,
   * 内层 ScrollView 在高度 auto 的父容器里会塌成 0 高(RN Web 的 ScrollView 是
   * overflow:auto 的 flex 子项,没有确定高度就不出内容)。false 时改用普通 View,
   * 高度随内容增长,由宿主页面滚动。
   */
  scrollable?: boolean
}

/**
 * 法律文档共享屏 — 通用静态页(隐私政策/用户协议/Cookie 政策等)
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ 副标题卡片(updatedAt)+ sections 列表。
 * 平台特定(导航)由 wrapper 通过 props 注入。
 */
export function LegalDocScreen({
  t,
  title,
  subtitle,
  updatedAt,
  updatedAtText,
  intro,
  sections,
  groups,
  onBack,
  colorScheme = 'light',
  headerless = false,
  scrollable = true,
}: LegalDocScreenPropsEx) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const hasMetaCard = Boolean(subtitle || updatedAt || updatedAtText || (headerless && title))

  const body = (
    <>
      {hasMetaCard && (
        <View style={styles.card}>
          {headerless && <Text style={styles.docTitle}>{title}</Text>}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {updatedAtText ? (
            <Text style={styles.updatedAt}>{updatedAtText}</Text>
          ) : updatedAt ? (
            <Text style={styles.updatedAt}>
              {t('legalDoc.updatedAt')}: {updatedAt}
            </Text>
          ) : null}
        </View>
      )}
      {intro ? (
        <View style={styles.card}>
          <Text style={styles.introText}>{intro}</Text>
        </View>
      ) : null}
      {sections.map((section: LegalDocSection) => (
        <View key={section.title} style={styles.card}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <Text style={styles.sectionBody}>{section.body}</Text>
        </View>
      ))}
      {groups?.map((group: LegalDocTagGroup) => (
        <View key={group.title} style={styles.card}>
          <Text style={styles.sectionTitle}>{group.title}</Text>
          {group.intro ? <Text style={styles.groupIntro}>{group.intro}</Text> : null}
          <View style={styles.chipRow}>
            {group.tags.map((tag) => (
              <View key={tag} style={[styles.chip, group.danger ? styles.chipDanger : null]}>
                <Text style={[styles.chipText, group.danger ? styles.chipTextDanger : null]}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </>
  )

  return (
    <PageShell
      style={styles.container}
      header={
        !headerless ? (
          <PageShell.Header>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{title}</Text>
          </PageShell.Header>
        ) : null
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('legalDoc.updatedAt')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="legal-doc-hero"
      />
      {scrollable ? (
        <ScrollView contentContainerStyle={styles.body}>{body}</ScrollView>
      ) : (
        <View style={styles.body}>{body}</View>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing['md-loose'],
      marginBottom: rnSpacingFor.cardGap,
    },
    subtitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    updatedAt: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sectionBody: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    docTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    introText: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.body.lineHeight,
    },
    groupIntro: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.lineHeight,
    },
    chipRow: {
      marginTop: rnSpacing['sm-loose'],
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    chip: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.chip,
      borderWidth: STROKE_WIDTH.hairline,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
    },
    chipText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    chipDanger: {
      borderColor: tk.stroke.danger,
      backgroundColor: tk.danger.light,
    },
    chipTextDanger: { color: tk.danger.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
