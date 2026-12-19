// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, type ReactNode } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { cardSurface } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import {
  NEWS_REPORT_KIND_LABELS,
  type NewsReportItem,
  type NewsReportKind,
} from '@ihui/shared/news'
import { useNewsReport } from '@ihui/shared/hooks/use-news-intelligence'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

const KINDS: NewsReportKind[] = ['daily', 'weekly', 'monthly']

function ReportItemCard({
  item,
  t,
  styles,
}: {
  item: NewsReportItem
  t: TFunction
  styles: ReturnType<typeof createStyles>
}) {
  const url = item.originalUrl || item.aihotUrl
  return (
    <Pressable
      disabled={!url}
      onPress={() => {
        if (url) void Linking.openURL(url).catch(() => undefined)
      }}
      style={styles.itemCard}
    >
      <Text style={styles.itemTitle}>{item.title}</Text>
      {item.summary ? (
        <Text style={styles.itemSummary} numberOfLines={3}>
          {item.summary}
        </Text>
      ) : null}
      {item.sourceName ? <Text style={styles.itemSource}>{item.sourceName}</Text> : null}
      {url ? (
        <Text style={styles.itemLink} onPress={() => void Linking.openURL(url).catch(() => undefined)}>
          {t('newsDesk.readOriginal')}
        </Text>
      ) : null}
    </Pressable>
  )
}

export function NewsDailyBoard({
  t,
  colorScheme = 'light',
  header,
}: {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [kind, setKind] = useState<NewsReportKind>('daily')
  const { data, isLoading, error } = useNewsReport(kind)
  const report = data.report

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {header}
      <View style={styles.kindTabs}>
        {KINDS.map((item) => {
          const active = kind === item
          return (
            <Pressable
              key={item}
              onPress={() => setKind(item)}
              style={[styles.kindTab, active ? styles.kindTabActive : null]}
            >
              <Text style={[styles.kindText, active ? styles.kindTextActive : null]}>
                {NEWS_REPORT_KIND_LABELS[item]}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {isLoading && !report ? (
        <Text style={styles.stateText}>{t('newsDesk.loadingReport')}</Text>
      ) : error && !report ? (
        <Text style={styles.stateText}>{error}</Text>
      ) : !report ? (
        <Text style={styles.stateText}>{t('newsDesk.reportEmpty')}</Text>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.period}>{report.period}</Text>
            <Text style={styles.headline}>{report.leadTitle || report.headline || report.period}</Text>
            {report.leadParagraph || report.overview ? (
              <Text style={styles.paragraph}>{report.leadParagraph || report.overview}</Text>
            ) : null}
          </View>
          {report.highlights.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('newsDesk.highlights')}</Text>
              {report.highlights.map((item, idx) => (
                <ReportItemCard
                  key={`h-${idx}-${item.title}`}
                  item={item}
                  t={t}
                  styles={styles}
                />
              ))}
            </View>
          ) : null}
          {report.sections.map((section, sIdx) => (
            <View key={`s-${sIdx}-${section.label}`} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.label}</Text>
              {section.items.map((item, idx) => (
                <ReportItemCard
                  key={`s-${sIdx}-${idx}-${item.title}`}
                  item={item}
                  t={t}
                  styles={styles}
                />
              ))}
            </View>
          ))}
          {report.flashes.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('newsDesk.flashes')}</Text>
              {report.flashes.map((item, idx) => (
                <View key={`f-${idx}-${item.title}`} style={styles.itemCard}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {item.summary ? <Text style={styles.itemSummary}>{item.summary}</Text> : null}
                  {item.sourceName ? <Text style={styles.itemSource}>{item.sourceName}</Text> : null}
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    content: {
      gap: rnSpacing.sm,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing['3xl'],
    },
    kindTabs: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      padding: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    kindTab: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
    },
    kindTabActive: {
      backgroundColor: tk.surface.card,
    },
    kindText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    kindTextActive: {
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    stateText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
      paddingVertical: rnSpacing.md,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    period: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    headline: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    paragraph: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    section: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    sectionTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    itemCard: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    itemTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    itemSummary: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    itemSource: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    itemLink: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
