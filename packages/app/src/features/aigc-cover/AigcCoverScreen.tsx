// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Check } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AigcCoverFilter, AigcCoverOption, AigcCoverScreenProps } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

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
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('aigcCover.title')}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {t('aigcCover.subtitle', { title: workTitle })}
          </Text>
        </GlassHeader>
      }
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {selected ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: selected.url }} style={styles.preview} resizeMode="cover" />
            <View style={styles.previewBadge}>
              <Text style={styles.previewBadgeText}>{selected.label}</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.filterRow}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={f.key}
              style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
              onPress={() => onFilterChange(f.key)}
            >
              <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
                {t(f.labelKey)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {filtered.length === 0 ? (
          <EmptyState title={t('aigcCover.empty')} colorScheme={colorScheme} />
        ) : (
          <View style={styles.grid}>
            {filtered.map((c) => (
              <TouchableOpacity
                accessibilityRole="button"
                key={c.id}
                style={[styles.coverItem, selectedId === c.id && styles.coverItemActive]}
                onPress={() => onSelectCover(c.id)}
                activeOpacity={0.7}
              >
                <Image source={{ uri: c.url }} style={styles.coverImage} resizeMode="cover" />
                <Text style={styles.coverLabel} numberOfLines={1}>
                  {c.label}
                </Text>
                {selectedId === c.id ? (
                  <View style={styles.selectedDot}>
                    <Check size={14} color={tk.surface.light} strokeWidth={3} />
                  </View>
                ) : null}
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.aiGenBtn}
          onPress={onGenerateAi}
          activeOpacity={0.7}
        >
          <Text style={styles.aiGenText}>{t('aigcCover.aiGenBtn')}</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.confirmBtn, !selected && styles.confirmBtnDisabled]}
          onPress={() => selected && onConfirm(selected)}
          activeOpacity={0.85}
          disabled={!selected}
        >
          <Text style={styles.confirmText}>{t('aigcCover.confirmBtn')}</Text>
        </TouchableOpacity>
      </View>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  const primary = tk.brand.DEFAULT
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    scroll: { flex: 1 },
    scrollContent: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.lg },
    previewWrap: {
      position: 'relative',
      borderRadius: rnRadius['2xl'],
      overflow: 'hidden',
      marginBottom: rnSpacing.lg,
    },
    preview: { width: '100%', aspectRatio: 1, backgroundColor: tk.border.light },
    previewBadge: {
      position: 'absolute',
      bottom: 8,
      left: 8,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    previewBadgeText: { fontSize: rnType.label.size, color: tk.surface.light },
    filterRow: { flexDirection: 'row', gap: rnSpacing.sm, marginBottom: rnSpacing.md },
    filterChip: {
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    filterChipActive: { backgroundColor: primary },
    filterText: { fontSize: rnType.body.size, color: tk.text.medium },
    filterTextActive: { color: tk.surface.light, fontWeight: FONT_WEIGHTS.semibold },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    coverItem: {
      width: '48%',
      flexGrow: 1,
      borderRadius: rnRadius.xl,
      overflow: 'hidden',
      backgroundColor: tk.surface.light,
      paddingBottom: rnSpacing.sm,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    coverItemActive: { borderColor: primary },
    coverImage: { width: '100%', aspectRatio: 1, backgroundColor: tk.border.light },
    coverLabel: {
      marginTop: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.medium,
    },
    selectedDot: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 24,
      height: 24,
      borderRadius: rnRadius.xl,
      backgroundColor: primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    aiGenBtn: {
      marginTop: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: primary,
      alignItems: 'center',
    },
    aiGenText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    footer: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      backgroundColor: tk.surface.light,
    },
    confirmBtn: {
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    confirmBtnDisabled: { backgroundColor: tk.text.secondary },
    confirmText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
