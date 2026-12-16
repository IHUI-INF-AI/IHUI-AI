// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import {
  cardSurface,
  Button,
  buttonForeground,
  Loading,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/**
 * 通用控制台列表屏 —— 61 条控制台类页面(models/developer 网关族)的规模化杠杆:
 * 列配置驱动,一份实现承载所有「列表 + 状态 + 分页 + 下拉刷新」形态的控制台页,
 * 各页薄壳只配 columns 与取数(最大化减少开发)。
 *
 * 平台侧注入:取数、行操作副作用(onRowPress)、刷新;本屏纯 UI,token 档直书。
 */
export interface ConsoleColumn {
  key: string
  title: string
  /** mono = 等宽感(单号/密钥);badge = 强调徽章 */
  render?: 'text' | 'mono' | 'badge'
  flex?: number
}

export type ConsoleBadgeTone = 'ok' | 'warn' | 'danger' | 'muted'

export interface ConsoleRowView {
  id: string
  cells: Record<string, string | null>
  badgeTone?: ConsoleBadgeTone
}

export interface ConsoleTableScreenProps {
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  title: string
  columns: ConsoleColumn[]
  rows: ConsoleRowView[]
  loading: boolean
  refreshing?: boolean
  error: string | null
  hasMore?: boolean
  onRetry: () => void
  onRefresh?: () => void
  onLoadMore?: () => void
  onRowPress?: (row: ConsoleRowView) => void
}

export function ConsoleTableScreen({
  t,
  colorScheme = 'light',
  onBack,
  title,
  columns,
  rows,
  loading,
  refreshing = false,
  error,
  hasMore = false,
  onRetry,
  onRefresh,
  onLoadMore,
  onRowPress,
}: ConsoleTableScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const toneColor = (tone?: ConsoleBadgeTone) =>
    tone === 'ok'
      ? tk.success.deepText
      : tone === 'danger'
        ? tk.danger.DEFAULT
        : tone === 'warn'
          ? tk.brand.cta
          : tk.text.secondary

  return (
    <PageShell
      style={styles.container}
      title={title}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={title}
        style={{ marginBottom: rnSpacing.sm }}
        testID="console-table-hero"
      />
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          onRefresh ? <Refreshable refreshing={refreshing} onRefresh={onRefresh} /> : undefined
        }
      >
        {loading && rows.length === 0 ? (
          <View style={styles.center}>
            <Loading size={ICON_SIZES.xl} color={tk.brand.cta} />
          </View>
        ) : error && rows.length === 0 ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : rows.length === 0 ? (
          <EmptyState title={t('common.empty')} colorScheme={colorScheme} />
        ) : (
          <View style={styles.list}>
            {rows.map((row) => (
              <Tappable
                key={row.id}
                onPress={onRowPress ? () => onRowPress(row) : undefined}
                style={styles.card}
                pressedStyle={styles.btnPressed}
                accessibilityRole={onRowPress ? 'button' : undefined}
              >
                {columns.map((col) => {
                  const v = row.cells[col.key]
                  if (v === null || v === undefined || v === '') return null
                  return (
                    <View key={col.key} style={[styles.cellRow, { flex: col.flex ?? 1 }]}>
                      <Text style={styles.cellLabel} numberOfLines={1}>
                        {col.title}
                      </Text>
                      <Text
                        style={[
                          col.render === 'badge' ? styles.cellBadge : styles.cellValue,
                          col.render === 'mono' && styles.cellMono,
                          col.render === 'badge' && { color: toneColor(row.badgeTone) },
                        ]}
                        numberOfLines={1}
                      >
                        {v}
                      </Text>
                    </View>
                  )
                })}
              </Tappable>
            ))}
            {hasMore && onLoadMore ? (
              <Button variant="tertiary" size="regular" onPress={onLoadMore}>
                <Text style={styles.moreBtnText}>{t('common.loadMore')}</Text>
              </Button>
            ) : null}
          </View>
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: { ...rnType.heading, color: tk.text.primary },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: rnSpacing['3xl'] },
    list: { gap: rnSpacing.md },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    cellRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cellLabel: {
      flexShrink: 0,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    cellValue: { flexShrink: 1, ...rnType.body, color: tk.text.primary, textAlign: 'right' },
    cellMono: { fontVariant: ['tabular-nums'] },
    cellBadge: {
      flexShrink: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      textAlign: 'right',
    },
    moreBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: buttonForeground(tk, 'tertiary'),
    },
    btnPressed: { opacity: 0.6 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
