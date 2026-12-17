// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Clock, History, Search, Trash2 } from 'lucide-react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnControlHeight,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'

import { Button, Loading, Tappable } from '@ihui/ui-native'
/**
 * 搜索历史共享屏 —— 承载 web /search/history(同口径:清空全部、逐条删除、结果数与时间元信息、点行带词重搜)。
 * 平台无关:GET/DELETE /api/search/history 与时间 Intl 格式化由薄壳注入。
 */
export interface SearchHistoryRowView {
  id: string
  query: string
  /** 薄壳按 web 同参格式化(locale,MM/DD HH:mm)+ resultCount 文案已拼好 */
  metaText: string
}

export interface SearchHistoryScreenProps {
  t: TFunction
  colorScheme: AppThemeMode
  onBack: () => void
  /** 非空即未登录门(与 web useAuthGate 同口径) */
  loginRequiredText: string
  loading: boolean
  error: string | null
  rows: SearchHistoryRowView[]
  clearPending: boolean
  deletingId: string | null
  onClearAll: () => void
  onDelete: (id: string) => void
  /** 点行带词重搜(与 web /search/history 行点击同口径);缺省则行只读 */
  onSelect?: (query: string) => void
}

export function SearchHistoryScreen({
  t,
  colorScheme,
  onBack,
  loginRequiredText,
  loading,
  error,
  rows,
  clearPending,
  deletingId,
  onClearAll,
  onDelete,
  onSelect,
}: SearchHistoryScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron
            onPress={onBack}
            label={t('searchHistoryPage.back')}
            colorScheme={colorScheme}
          />
          <View style={styles.titleBox}>
            <View style={styles.titleRow}>
              <History size={ICON_SIZES['3xl']} color={tk.brand.DEFAULT} />
              <Text style={styles.title}>{t('searchHistoryPage.title')}</Text>
            </View>
            <Text style={styles.subtitle}>{t('searchHistoryPage.subtitle')}</Text>
          </View>
          {rows.length > 0 && !loginRequiredText ? (
            // 2026-12-17 顶栏按钮统一纯图标(李总真机定规):去「清空全部」文字,语义走 accessibilityLabel
            <Button
              variant="outline"
              size="regular"
              style={styles.clearBtn}
              onPress={onClearAll}
              disabled={clearPending}
              accessibilityRole="button"
              accessibilityLabel={t('searchHistoryPage.clearAll')}
            >
              <Trash2 size={ICON_SIZES['3xl']} color={tk.text.primary} strokeWidth={2} />
            </Button>
          ) : null}
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('searchHistoryPage.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="community-hero"
      />
      <View style={styles.container}>
        {loginRequiredText ? (
          <Text style={styles.loginHint}>{loginRequiredText}</Text>
        ) : loading ? (
          <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Search}
            title={t('searchHistoryPage.empty')}
            colorScheme={colorScheme}
          />
        ) : (
          <View style={styles.listCard}>
            {rows.map((item) => (
              <View key={item.id} style={styles.row}>
                <Clock size={ICON_SIZES.md} color={tk.text.secondary} />
                <Tappable
                  accessibilityRole="button"
                  disabled={!onSelect}
                  onPress={() => onSelect?.(item.query)}
                  style={styles.rowMain}
                >
                  <Text style={styles.rowQuery}>{item.query}</Text>
                  <Text style={styles.rowMeta}>{item.metaText}</Text>
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  style={styles.deleteBtn}
                  onPress={() => onDelete(item.id)}
                  disabled={deletingId !== null}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {deletingId === item.id ? (
                    <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                  ) : (
                    <Trash2 size={ICON_SIZES.md} color={tk.text.secondary} />
                  )}
                </Tappable>
              </View>
            ))}
          </View>
        )}
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    titleBox: { flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    // 2026-12-17 顶栏纯图标按钮:36×36 方形命中盒(regular 高度)+ 24dp 图标
    clearBtn: {
      width: rnControlHeight.regular,
      height: rnControlHeight.regular,
      paddingHorizontal: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loginHint: {
      marginTop: rnSpacing.xl,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    centerBlock: {
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['2xl'],
    },
    muted: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    error: {
      marginTop: rnSpacing.xl,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    listCard: {
      marginTop: rnSpacing.lg,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      padding: rnSpacing.sm,
      marginBottom: rnSpacing['2xl'],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.md,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    rowQuery: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rowMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    deleteBtn: { padding: rnSpacing.xs },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
