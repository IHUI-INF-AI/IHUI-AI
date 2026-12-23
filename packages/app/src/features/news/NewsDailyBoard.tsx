// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { ChevronDown, ChevronRight } from 'lucide-react-native'
import { FONT_WEIGHTS, ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import {
  Button,
  buttonForeground,
  cardSurface,
  openExternal,
  OptionChip,
  Tappable,
} from '@ihui/ui-native'
import type { TFunction } from '@ihui/types'
import {
  groupNewsReportArchive,
  NEWS_REPORT_KINDS,
  NEWS_REPORT_KIND_LABELS,
  isNewsFirstPartySource,
  newsReportSharePath,
  newsReportToMarkdown,
  pickExternalNewsUrl,
  type NewsReportItem,
  type NewsReportKind,
} from '@ihui/shared/news'
import { buildSiteShareUrl } from '@ihui/shared/share'
import { useNewsReport } from '@ihui/shared/hooks/use-news-intelligence'
import { makeDateTimePartTextReader } from '@ihui/shared/utils/date-utils'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState } from '../../components/ScreenStates'

const KINDS: NewsReportKind[] = [...NEWS_REPORT_KINDS]

function formatWindowPoint(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date)
    const pick = makeDateTimePartTextReader(parts)
    return `${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`
  } catch {
    return ''
  }
}

function ReportItemCard({
  item,
  t,
  styles,
}: {
  item: NewsReportItem
  t: TFunction
  styles: ReturnType<typeof createStyles>
}) {
  const url = pickExternalNewsUrl(item.originalUrl, item.aihotUrl)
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
      {item.sourceName ? (
        <View style={styles.itemMeta}>
          <Text style={styles.itemSource}>{item.sourceName}</Text>
          {isNewsFirstPartySource({
            sourceName: item.sourceName,
            sourceUrl: item.originalUrl,
          }) ? (
            <Text style={styles.itemFirstParty}>{t('newsDesk.firstPartyBadge')}</Text>
          ) : null}
        </View>
      ) : null}
      {url ? (
        <Text
          style={styles.itemLink}
          onPress={() => void openExternal(url)}
          accessibilityRole="link"
        >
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
  onCopyLink,
  initialKind,
  initialPeriod,
}: {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  /** 复制全文(由宿主注入剪贴板能力;不传则不显示复制按钮) */
  onCopyReport?: (markdown: string) => boolean | void | Promise<boolean | void>
  /** 复制本期可分享链接(由宿主注入剪贴板能力;入参为完整公网地址) */
  onCopyLink?: (url: string) => boolean | void | Promise<boolean | void>
  /** 深链/通知直达指定刊物类型（日报/周报/月报） */
  initialKind?: NewsReportKind
  /** 深链/通知直达指定往期期号（如日报 2026-12-21） */
  initialPeriod?: string
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [kind, setKind] = useState<NewsReportKind>(initialKind ?? 'daily')
  const [period, setPeriod] = useState<string | undefined>(() =>
    initialPeriod?.trim() || undefined,
  )
  const [copied, setCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>({})
  const scrollRef = useRef<ScrollView>(null)
  const sectionOffsets = useRef<Record<number, number>>({})
  const { data, isLoading, error } = useNewsReport(kind, period)
  const report = data.report
  const archive = data.archive ?? []
  const reportIndex = report ? archive.findIndex((entry) => entry.period === report.period) : -1
  const olderEntry = reportIndex >= 0 ? (archive[reportIndex + 1] ?? null) : null
  const newerEntry = reportIndex > 0 ? archive[reportIndex - 1] : null

  useEffect(() => {
    if (initialKind) setKind(initialKind)
  }, [initialKind])

  useEffect(() => {
    const next = initialPeriod?.trim() || undefined
    if (next) setPeriod(next)
  }, [initialPeriod])

  // 日报归档按自然月分组（与 Web 日报台共用同一分组实现）；周报/月报保持平铺列表
  const archiveGroups = useMemo(
    () => groupNewsReportArchive(data.kind, archive),
    [archive, data.kind],
  )

  const kindChipPalette = useMemo(
    () => ({
      activeBg: tk.surface.card,
      activeBorder: tk.line.divider,
      activeText: tk.text.primary,
      activeWeight: FONT_WEIGHTS.semibold,
      inactiveBg: tk.surface.muted,
      inactiveBorder: tk.line.divider,
      inactiveText: tk.text.secondary,
      inactiveWeight: FONT_WEIGHTS.regular,
    }),
    [tk],
  )

  const renderPeriodChip = (entry: (typeof archive)[number]) => {
    const active = period === entry.period
    return (
      <OptionChip
        key={entry.reportKey || entry.period}
        selected={active}
        role="radio"
        variant="soft"
        bordered={false}
        onPress={() => {
          setPeriod(entry.period)
          setCopied(false)
        }}
        label={entry.period}
        style={styles.periodChip}
        textStyle={styles.periodChipText}
        palette={kindChipPalette}
      />
    )
  }

  const scrollToSection = (index: number) => {
    scrollRef.current?.scrollTo({ y: sectionOffsets.current[index] ?? 0, animated: true })
  }

  const handleCopy = async () => {
    if (!report || !onCopyReport) return
    const ok = await onCopyReport(newsReportToMarkdown(report))
    if (ok === false) return
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const handleCopyLink = async () => {
    if (!report || !onCopyLink) return
    const url = buildSiteShareUrl(newsReportSharePath(kind, report.period))
    const ok = await onCopyLink(url)
    if (ok === false) return
    setLinkCopied(true)
    setTimeout(() => setLinkCopied(false), 1600)
  }

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
      {header}
      <View style={styles.kindTabs}>
        {KINDS.map((item) => {
          const active = kind === item
          return (
            <OptionChip
              key={item}
              selected={active}
              role="tab"
              variant="soft"
              bordered={false}
              onPress={() => {
                setKind(item)
                setPeriod(undefined)
                setOpenMonths({})
                setCopied(false)
              }}
              label={NEWS_REPORT_KIND_LABELS[item]}
              style={styles.kindChip}
              textStyle={styles.kindChipText}
              palette={kindChipPalette}
            />
          )
        })}
      </View>

      <View style={styles.toolbar}>
        <Text style={styles.toolbarTitle}>{t('newsDesk.archive')}</Text>
        {report && (onCopyReport || onCopyLink) ? (
          <View style={styles.toolbarActions}>
            {onCopyReport ? (
              <Button variant="tertiary" size="mini" onPress={() => void handleCopy()}>
                <Text style={styles.actionText}>
                  {copied ? t('newsDesk.copiedReport') : t('newsDesk.copyReport')}
                </Text>
              </Button>
            ) : null}
            {onCopyLink ? (
              <Button variant="tertiary" size="mini" onPress={() => void handleCopyLink()}>
                <Text style={styles.actionText}>
                  {linkCopied ? t('newsDesk.copiedLink') : t('newsDesk.copyLink')}
                </Text>
              </Button>
            ) : null}
          </View>
        ) : null}
      </View>
      {archive.length > 0 ? (
        <>
          <View style={styles.archiveTopRow}>
            <OptionChip
              selected={!period}
              role="radio"
              variant="soft"
              bordered={false}
              onPress={() => {
                setPeriod(undefined)
                setCopied(false)
              }}
              label={t('newsDesk.latestReport')}
              style={styles.periodChip}
              textStyle={styles.periodChipText}
              palette={kindChipPalette}
            />
          </View>
          {data.kind === 'daily' ? (
            <View style={styles.monthGroups}>
              {archiveGroups.map((group, index) => {
                const open = openMonths[group.key] ?? index === 0
                return (
                  <View key={group.key} style={styles.monthGroup}>
                    <Tappable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      onPress={() => setOpenMonths((prev) => ({ ...prev, [group.key]: !open }))}
                      style={styles.monthHeader}
                    >
                      <View style={styles.monthHeaderLeft}>
                        <Text style={styles.monthLabel}>{group.key}</Text>
                        <Text style={styles.monthCount}>{group.entries.length}</Text>
                      </View>
                      {open ? (
                        <ChevronDown size={ICON_SIZES.md} color={tk.text.secondary} />
                      ) : (
                        <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
                      )}
                    </Tappable>
                    {open ? (
                      <View style={styles.monthChips}>
                        {group.entries.map((entry) => renderPeriodChip(entry))}
                      </View>
                    ) : null}
                  </View>
                )
              })}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.archiveRow}
            >
              {archive.map((entry) => renderPeriodChip(entry))}
            </ScrollView>
          )}
        </>
      ) : null}

      {isLoading && !report ? (
        <EmptyState dense title={t('newsDesk.loadingReport')} colorScheme={colorScheme} />
      ) : error && !report ? (
        <ErrorState dense message={error} colorScheme={colorScheme} />
      ) : !report ? (
        <EmptyState dense title={t('newsDesk.reportEmpty')} colorScheme={colorScheme} />
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.period}>{report.period}</Text>
            {report.stats ? (
              <Text style={styles.statsLine}>
                {t('newsDesk.statsArticles')} {report.stats.articleCount} ·{' '}
                {t('newsDesk.statsSources')} {report.stats.sourceCount}
                {report.stats.firstPartyCount > 0
                  ? ` · ${t('newsDesk.firstPartyCount', { count: report.stats.firstPartyCount })}`
                  : ''}
                {report.stats.readMinutes > 0
                  ? ` · ${t('newsDesk.readMinutes', { count: report.stats.readMinutes })}`
                  : ''}
                {report.windowStart && report.windowEnd
                  ? ` · ${formatWindowPoint(report.windowStart)} – ${formatWindowPoint(report.windowEnd)}`
                  : ''}
              </Text>
            ) : null}
            <Text style={styles.headline}>
              {report.leadTitle || report.headline || report.period}
            </Text>
            {report.leadParagraph || report.overview ? (
              <Text style={styles.paragraph}>{report.leadParagraph || report.overview}</Text>
            ) : null}
          </View>
          {report.sections.length > 1 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('newsDesk.tocTitle')}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tocRow}
              >
                {report.sections.map((section, sIdx) => (
                  <Tappable
                    key={`toc-${sIdx}-${section.label}`}
                    accessibilityRole="button"
                    onPress={() => scrollToSection(sIdx)}
                    style={styles.tocChip}
                  >
                    <Text style={styles.tocIndex}>{String(sIdx + 1).padStart(2, '0')}</Text>
                    <Text style={styles.tocLabel} numberOfLines={1}>
                      {section.label}
                    </Text>
                    <Text style={styles.tocCount}>
                      {t('newsDesk.sectionItems', { count: section.items.length })}
                    </Text>
                  </Tappable>
                ))}
              </ScrollView>
            </View>
          ) : null}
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
                <ReportItemCard key={`h-${idx}-${item.title}`} item={item} t={t} styles={styles} />
              ))}
            </View>
          ) : null}
          {report.sections.map((section, sIdx) => (
            <View
              key={`s-${sIdx}-${section.label}`}
              style={styles.section}
              onLayout={(event) => {
                sectionOffsets.current[sIdx] = event.nativeEvent.layout.y
              }}
            >
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionNumber}>{String(sIdx + 1).padStart(2, '0')}</Text>
                <Text style={styles.sectionTitle}>{section.label}</Text>
                <Text style={styles.sectionCount}>
                  {t('newsDesk.sectionItems', { count: section.items.length })}
                </Text>
              </View>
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
                  {item.sourceName ? (
                    <Text style={styles.itemSource}>{item.sourceName}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
          {(olderEntry || newerEntry) && (
            <View style={styles.navRow}>
              {olderEntry ? (
                <Tappable
                  style={styles.navButton}
                  onPress={() => {
                    setPeriod(olderEntry.period)
                    setCopied(false)
                  }}
                >
                  <Text style={styles.navLabel}>← {olderEntry.period}</Text>
                  {olderEntry.title ? (
                    <Text style={styles.navTitle} numberOfLines={1}>
                      {olderEntry.title}
                    </Text>
                  ) : null}
                </Tappable>
              ) : (
                <View style={styles.navButton} />
              )}
              {newerEntry ? (
                <Tappable
                  style={styles.navButton}
                  onPress={() => {
                    setPeriod(newerEntry.period)
                    setCopied(false)
                  }}
                >
                  <Text style={[styles.navLabel, styles.navLabelRight]}>{newerEntry.period} →</Text>
                  {newerEntry.title ? (
                    <Text style={[styles.navTitle, styles.navLabelRight]} numberOfLines={1}>
                      {newerEntry.title}
                    </Text>
                  ) : null}
                </Tappable>
              ) : (
                <View style={styles.navButton} />
              )}
            </View>
          )}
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
    kindChip: {
      flex: 1,
      justifyContent: 'center',
      paddingVertical: rnSpacing.xs,
    },
    kindChipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
    },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    toolbarActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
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
    archiveTopRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    archiveRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    monthGroups: {
      gap: rnSpacing.sm,
    },
    monthGroup: {
      gap: rnSpacing.xs,
    },
    monthHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    monthHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    monthLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      fontVariant: ['tabular-nums'],
    },
    monthCount: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      fontVariant: ['tabular-nums'],
    },
    monthChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    periodChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    periodChipText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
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
    statsLine: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    navRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
    },
    navButton: {
      ...cardSurface(tk),
      flex: 1,
      padding: rnSpacing.sm,
      gap: rnSpacing.xs,
    },
    navLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    navLabelRight: {
      textAlign: 'right',
    },
    navTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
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
    tocRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    tocChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    tocIndex: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      fontVariant: ['tabular-nums'],
    },
    tocLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    tocCount: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      fontVariant: ['tabular-nums'],
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    sectionNumber: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      fontVariant: ['tabular-nums'],
    },
    sectionTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionCount: {
      marginLeft: 'auto',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      fontVariant: ['tabular-nums'],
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
    itemMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    itemSource: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    itemFirstParty: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      overflow: 'hidden',
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
      backgroundColor: tk.surface.muted,
    },
    itemLink: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
