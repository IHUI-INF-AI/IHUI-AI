// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 站点承载说明屏（App 原生）：把「哪个网页在 App 有原生屏、哪些不在 App 承载、为什么」逐条讲清。
 *
 * 数据源 `@ihui/shared/data/site-coverage`（逐条镜像台账 excluded 行，单测把两边键集与归类比对）。
 * 本屏只读不写：点任一条路径交系统浏览器打开对应网页（`onOpenWeb` 注入），让用户自己能对照。
 */
import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import {
  SITE_COVERAGE_EXCLUDED,
  SITE_COVERAGE_KINDS,
  SITE_COVERAGE_SUMMARY,
  type SiteCoverageKind,
} from '@ihui/shared/data/site-coverage'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { GlassPage } from '../../components/GlassPage'

export interface SiteCoverageScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 打开某条网页路径（系统浏览器） */
  onOpenWeb: (path: string) => void
}

/** admin 台账键不带前导斜杠，实际路径要补 `/admin/`；根页是 `(root)` */
export function webPathOf(web: string): string {
  if (web === '(root)') return '/'
  if (web === 'admin') return '/admin'
  if (web.startsWith('admin/')) return `/${web}`
  return `/${web}`
}

function groupByKind(): { kind: SiteCoverageKind; webs: string[] }[] {
  return SITE_COVERAGE_KINDS.map((kind) => ({
    kind,
    webs: SITE_COVERAGE_EXCLUDED.filter((i) => i.kind === kind).map((i) => i.web),
  })).filter((g) => g.webs.length > 0)
}

export function SiteCoverageScreen({
  t,
  colorScheme = 'light',
  onBack,
  onOpenWeb,
}: SiteCoverageScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const groups = useMemo(groupByKind, [])

  return (
    <GlassPage
      title={t('siteCoverage.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>{t('siteCoverage.intro')}</Text>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>
            {t('siteCoverage.summary', {
              total: SITE_COVERAGE_SUMMARY.total,
              native: SITE_COVERAGE_SUMMARY.native,
              desktop: SITE_COVERAGE_SUMMARY.desktop,
            })}
          </Text>
          <Text style={styles.summaryHint}>{t('siteCoverage.summaryHint')}</Text>
        </View>

        {groups.map((group) => (
          <View key={group.kind} style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>{t(`siteCoverage.kind.${group.kind}`)}</Text>
              <Text style={styles.cardCount}>{group.webs.length}</Text>
            </View>
            <Text style={styles.cardWhy}>{t(`siteCoverage.why.${group.kind}`)}</Text>
            {group.webs.map((web) => (
              <Tappable
                key={web}
                accessibilityLabel={t('siteCoverage.openA11y', { path: webPathOf(web) })}
                onPress={() => onOpenWeb(webPathOf(web))}
              >
                <Text style={styles.rowPath}>{webPathOf(web)}</Text>
              </Tappable>
            ))}
          </View>
        ))}

        <Text style={styles.footnote}>{t('siteCoverage.footnote')}</Text>
      </ScrollView>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    content: {
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.md,
    },
    intro: {
      fontSize: rnType.bodySm.fontSize,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    summaryCard: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.subtle,
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    summaryValue: {
      fontSize: rnType.body.fontSize,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    summaryHint: {
      fontSize: rnType.caption.fontSize,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.tertiary,
    },
    card: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.subtle,
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.label.fontSize,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardCount: {
      fontSize: rnType.badge.fontSize,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.tertiary,
    },
    cardWhy: {
      fontSize: rnType.caption.fontSize,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    rowPath: {
      fontSize: rnType.caption.fontSize,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      paddingVertical: rnSpacing['2xs'],
    },
    footnote: {
      fontSize: rnType.caption.fontSize,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.tertiary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
