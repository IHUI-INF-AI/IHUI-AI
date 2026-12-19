// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, buttonForeground, cardSurface, openExternal, Tappable } from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import {
  NEWS_REPORT_KIND_LABELS,
  newsReportToMarkdown,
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
    <Tappable
      disabled={!url}
      onPress={() => {
        if (url) void openExternal(url)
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
        <Text style={styles.itemLink} onPress={() => void openExternal(url)}>
          {t('newsDesk.readOriginal')}
        </Text>
      ) : null}
    </Tappable>
  )
}

export function NewsDailyBoard({
  t,
  colorScheme = 'light',
  header,
  onCopyReport,
}: {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  /** 复制全文(由宿主注入剪贴板能力;不传则不显示复制按钮) */
  onCopyReport?: (markdown: string) => boolean | void | Promise<boolean | void>
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [kind, setKind] = useState<NewsReportKind>('daily')
  const [period, setPeriod] = useState<string | undefined>(undefined)
  const [copied, setCopied] = useState(false)
  const { data, isLoading, error } = useNewsReport(kind, period)
  const report = data.report
  const archive = data.archive ?? []

  const handleCopy = async () => {
    if (!report || !onCopyReport) return
    const ok = await onCopyReport(newsReportToMarkdown(report))
    if (ok === false) return
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {header}
      <View style={styles.kindTabs}>
        {KINDS.map((item) => {
          const active = kind === item
          return (
            <Tappable
              key={item}
              onPress={() => {
                setKind(item)
                setPeriod(undefined)
                setCopied(false)
              }}
              style={[styles.kindTab, active ? styles.kindTabActive : null]}
            >
              <Text style={[styles.kindText, active ? styles.kindTextActive : null]}>
                {NEWS_REPORT_KIND_LABELS[item]}
              </Text>
            </Tappable>
          )
        })}
      </View>

      <View style={styles.toolbar}>
        <Text style={styles.toolbarTitle}>{t('newsDesk.archive')}</Text>
        {report && onCopyReport ? (
          <Button variant="tertiary" size="mini" onPress={() => void handleCopy()}>
            <Text style={styles.actionText}>
              {copied ? t('newsDesk.copiedReport') : t('newsDesk.copyReport')}
            </Text>
          </Button>
        ) : null}
      </View>
      {archive.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.archiveRow}
        >
          <Tappable
            onPress={() => {
              setPeriod(undefined)
              setCopied(false)
            }}
            style={[styles.periodChip, !period ? styles.periodChipActive : null]}
          >
            <Text style={[styles.periodText, !period ? styles.periodTextActive : null]}>
              {t('newsDesk.latestReport')}
            </Text>
          </Tappable>
          {archive.map((entry) => {
            const active = period === entry.period
            return (
              <Tappable
                key={entry.reportKey || entry.period}
                onPress={() => {
                  setPeriod(entry.period)
                  setCopied(false)
                }}
                style={[styles.periodChip, active ? styles.periodChipActive : null]}
              >
                <Text style={[styles.periodText, active ? styles.periodTextActive : null]}>
                  {entry.period}
                </Text>
              </Tappable>
            )
          })}
        </ScrollView>
      ) : null}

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
          {report.overview && report.overview !== report.leadParagraph ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('newsDesk.overview')}</Text>
              <Text style={styles.paragraph}>{report.overview}</Text>
            </View>
          ) : null}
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
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    toolbarTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    actionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: buttonForeground(tk, 'tertiary'),
    },
    archiveRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    periodChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    periodChipActive: {
      backgroundColor: tk.surface.card,
    },
    periodText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    periodTextActive: {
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