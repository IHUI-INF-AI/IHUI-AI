// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Check } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AigcCoverFilter, AigcCoverOption, AigcCoverScreenProps } from '../../types'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  rnCssLight,
} from '@ihui/design-tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, AppImage, Button, Tappable, badgeTextStyle } from '@ihui/ui-native'
/** AIGC 封面选择共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { AigcCoverFilter, AigcCoverOption, AigcCoverScreenProps }

const FILTERS: { key: AigcCoverFilter; labelKey: string }[] = [
  { key: 'all', labelKey: 'aigcCover.filterAll' },
  { key: 'work', labelKey: 'aigcCover.filterWork' },
  { key: 'ai', labelKey: 'aigcCover.filterAi' },
]

export function AigcCoverScreen({
  t,
  workTitle,
  covers,
  selectedId,
  filter,
  loading,
  error,
  onSelectCover,
  onFilterChange,
  onConfirm,
  onGenerateAi,
  onBack,
  onRetry,
  colorScheme = 'light',
}: AigcCoverScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="grid" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error) {
    return (
      <View style={styles.container}>
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      </View>
    )
  }

  const selected = covers.find((c) => c.id === selectedId) ?? covers[0]
  const filtered = filter === 'all' ? covers : covers.filter((c) => c.source === filter)

  return (
    <PageShell
      style={styles.container}
      title={t('aigcCover.title')}
      onBack={onBack}
      subtitle={t('aigcCover.subtitle', { title: workTitle })}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('aigcCover.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="aigc-cover-hero"
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {selected ? (
          <View style={styles.previewWrap}>
            <AppImage source={{ uri: selected.url }} style={styles.preview} resizeMode="cover" />
            <View style={styles.previewBadge}>
              <Text style={styles.previewBadgeText}>{selected.label}</Text>
            </View>
          </View>
        ) : null}

        {/* 封面来源是「全部/作品/智能生成」三档互斥视图 —— 走唯一分段页签组件 */}
        <SegmentedTabs
          items={FILTERS.map((f) => ({ id: f.key, label: t(f.labelKey) }))}
          value={filter}
          onChange={(id) => onFilterChange(id as AigcCoverFilter)}
          colorScheme={colorScheme}
          style={styles.filterSwitch}
          testID="aigc-cover-filter-switch"
        />

        {filtered.length === 0 ? (
          <EmptyState title={t('aigcCover.empty')} colorScheme={colorScheme} />
        ) : (
          <View style={styles.grid}>
            {filtered.map((c) => (
              <Tappable
                accessibilityRole="button"
                key={c.id}
                style={[styles.coverItem, selectedId === c.id && styles.coverItemActive]}
                onPress={() => onSelectCover(c.id)}
              >
                <AppImage source={{ uri: c.url }} style={styles.coverImage} resizeMode="cover" />
                <Text style={styles.coverLabel} numberOfLines={1}>
                  {c.label}
                </Text>
                {selectedId === c.id ? (
                  <View style={styles.selectedDot}>
                    <Check size={ICON_SIZES.sm} color={tk.surface.light} strokeWidth={3} />
                  </View>
                ) : null}
              </Tappable>
            ))}
          </View>
        )}

        <Button variant="default" style={styles.aiGenBtn} onPress={onGenerateAi}>
          <Text style={styles.aiGenText}>{t('aigcCover.aiGenBtn')}</Text>
        </Button>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          variant="default"
          onPress={() => selected && onConfirm(selected)}
          disabled={!selected}
        >
          <Text style={styles.confirmText}>{t('aigcCover.confirmBtn')}</Text>
        </Button>
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  const primary = tk.brand.DEFAULT
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    scroll: { flex: 1 },
    scrollContent: { paddingBottom: rnSpacingFor.pageBottom },
    previewWrap: {
      position: 'relative',
      borderRadius: rnRadius['2xl'],
      overflow: 'hidden',
      marginBottom: rnSpacing.lg,
    },
    preview: { width: '100%', aspectRatio: 1, backgroundColor: tk.surface.muted },
    previewBadge: {
      ...badgeBox,
      position: 'absolute',
      bottom: 8,
      left: 8,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    previewBadgeText: {
      ...badgeTextStyle,
      // 黑色半透明标签底恒定为暗色,文字必须固定白色;surface.light 在深色主题会反转成深灰
      color: rnCssLight.white98,
    },
    /* 页签:外观由 SegmentedTabs 自带,这里只留与网格之间的间距 */
    filterSwitch: { marginBottom: rnSpacing.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    coverItem: {
      width: '48%',
      flexGrow: 1,
      borderRadius: rnRadiusFor.panel,
      overflow: 'hidden',
      backgroundColor: tk.surface.card,
      paddingBottom: rnSpacing.sm,
      borderWidth: STROKE_WIDTH.emphasis,
      borderColor: 'transparent',
    },
    coverItemActive: { borderColor: tk.stroke.selected },
    coverImage: { width: '100%', aspectRatio: 1, backgroundColor: tk.surface.muted },
    coverLabel: {
      marginTop: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    selectedDot: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 24,
      height: 24,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    aiGenBtn: {
      marginTop: rnSpacing.lg,
    },
    aiGenText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    footer: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      // region-bg-exempt: 停靠在页面底部的确认操作栏(chrome 条,非正文区域容器)
      backgroundColor: tk.surface.card,
    },
    confirmText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
