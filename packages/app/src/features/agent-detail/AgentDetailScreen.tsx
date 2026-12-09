// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, TouchableOpacity, View, StyleSheet } from 'react-native'
import { Star } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AgentDetailScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassPage } from '../../components/GlassPage'

import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { assertRequiredPort } from '../../host/ports'

/** Agent 详情共享屏 — props 注入式跨端组件 */
export type { AgentDetailScreenProps }

export function AgentDetailScreen({
  t,
  item,
  loading,
  error,
  onBack,
  onStartChat,
  onEdit,
  onRetry,
  colorScheme = 'light',
  onNavigate,
  onToast,
}: AgentDetailScreenProps & { onRetry?: () => void }) {
  assertRequiredPort('onNavigate', onNavigate)
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
  }
  if (error || !item) {
    return (
      <ErrorState
        message={error || t('agentDetail.loadFailed')}
        onRetry={onRetry}
        retryLabel={t('common.back')}
        colorScheme={colorScheme}
      />
    )
  }

  return (
    <GlassPage
      header={
        <GlassPage.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.category}>{item.category}</Text>
          {/* 编辑入口 — 对齐 web 详情页头右侧的编辑键(PageClient.tsx:193-198)，宿主未接线时不渲染 */}
          {onEdit ? (
            <TouchableOpacity
              activeOpacity={0.6}
              style={styles.editBtn}
              onPress={onEdit}
              accessibilityRole="button"
            >
              <Text style={styles.editBtnText}>{t('common.edit')}</Text>
            </TouchableOpacity>
          ) : null}
        </GlassPage.Header>
      }
    >
      <ScrollView style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.label}>{t('agentDetail.description')}</Text>
          <Text style={styles.value}>{item.description || '—'}</Text>
          <Text style={styles.label}>{t('agentDetail.creator')}</Text>
          <Text style={styles.value}>{item.creator}</Text>
          <Text style={styles.label}>{t('agentDetail.uses')}</Text>
          <Text style={styles.value}>{item.uses}</Text>
          <Text style={styles.label}>{t('agentDetail.rating')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Star size={14} color={tk.warning.amberText} fill={tk.warning.amberText} />
            <Text style={styles.value}>
              {(typeof item.rating === 'number' && Number.isFinite(item.rating)
                ? item.rating
                : 0
              ).toFixed(1)}
            </Text>
          </View>
          <Text style={styles.label}>{t('agent.fieldPrice')}</Text>
          <Text style={styles.price}>
            {item.isFree
              ? t('agentDetail.free')
              : `¥${(typeof item.price === 'number' && Number.isFinite(item.price) ? item.price : 0).toFixed(2)}`}
          </Text>
        </View>
        {item.agentPublic ? (
          <View style={styles.capabilitiesCard}>
            <Text style={styles.capabilitiesTitle}>{t('agentDetail.capabilitiesTitle')}</Text>
            {item.agentPublic.prologue ? (
              <>
                <Text style={styles.capabilitiesLabel}>
                  {t('agentDetail.capabilitiesPrologue')}
                </Text>
                <Text style={styles.capabilitiesValue}>{item.agentPublic.prologue}</Text>
              </>
            ) : null}
            {item.agentPublic.suggestedQuestions?.length ? (
              <>
                <Text style={styles.capabilitiesLabel}>
                  {t('agentDetail.capabilitiesSuggested')}
                </Text>
                <View style={styles.chipRow}>
                  {item.agentPublic.suggestedQuestions.map((q) => (
                    <View key={q} style={styles.chip}>
                      <Text style={styles.chipText}>{q}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
            {item.agentPublic.plugins?.length ? (
              <>
                <Text style={styles.capabilitiesLabel}>{t('agentDetail.capabilitiesPlugins')}</Text>
                {item.agentPublic.plugins.map((p, idx) => (
                  <Text key={`${p.name ?? 'plugin'}-${idx}`} style={styles.capabilitiesValue}>
                    {p.name ?? '—'}
                    {p.tools.length > 0
                      ? ` · ${p.tools
                          .map((tool) => tool.name)
                          .filter(Boolean)
                          .join(', ')}`
                      : ''}
                  </Text>
                ))}
              </>
            ) : null}
            {item.agentPublic.workflows?.length ? (
              <>
                <Text style={styles.capabilitiesLabel}>
                  {t('agentDetail.capabilitiesWorkflows')}
                </Text>
                {item.agentPublic.workflows.map((w, idx) => (
                  <Text key={`${w.name ?? 'workflow'}-${idx}`} style={styles.capabilitiesValue}>
                    {w.name ?? '—'}
                  </Text>
                ))}
              </>
            ) : null}
            {item.agentPublic.knowledge?.length ? (
              <>
                <Text style={styles.capabilitiesLabel}>
                  {t('agentDetail.capabilitiesKnowledge')}
                </Text>
                {item.agentPublic.knowledge.map((k, idx) => (
                  <Text key={`${k.name ?? 'knowledge'}-${idx}`} style={styles.capabilitiesValue}>
                    {k.name ?? '—'}
                  </Text>
                ))}
              </>
            ) : null}
            {item.agentPublic.shortcutCommands?.length ? (
              <>
                <Text style={styles.capabilitiesLabel}>
                  {t('agentDetail.capabilitiesShortcuts')}
                </Text>
                {item.agentPublic.shortcutCommands.map((s, idx) => (
                  <Text
                    key={`${s.command ?? s.name ?? 'shortcut'}-${idx}`}
                    style={styles.capabilitiesValue}
                  >
                    {s.command ? `/${s.command}` : (s.name ?? '—')}
                    {s.description ? ` · ${s.description}` : ''}
                  </Text>
                ))}
              </>
            ) : null}
          </View>
        ) : null}
        {onStartChat ? (
          <TouchableOpacity
            activeOpacity={0.6}
            accessibilityRole="button"
            style={styles.cta}
            onPress={() => onStartChat(item.id, item.name)}
          >
            <Text style={styles.ctaText}>{t('agentDetail.startChat')}</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    head: {
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.md,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    /* space-between 行内的可点读数必须先被压缩 ⇒ 锁 flexShrink:0，否则名称完整、编辑键被挤扁 */
    headMain: { flex: 1, flexShrink: 1 },
    editBtn: {
      flexShrink: 0,
      minHeight: rnControlHeight.compact,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      backgroundColor: tk.surface.light,
      alignItems: 'center',
      justifyContent: 'center',
    },
    editBtnText: { fontSize: rnType.body.size, color: tk.text.primary },
    name: { fontSize: rnType.display.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    category: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.brand.DEFAULT },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    capabilitiesCard: {
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.medium,
      backgroundColor: tk.surface.light,
      gap: rnSpacing.sm,
    },
    capabilitiesTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    capabilitiesLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    capabilitiesValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    chipRow: { marginTop: rnSpacing.sm, flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    chip: {
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    chipText: { fontSize: rnType.caption.size, color: tk.text.primary },
    label: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.secondary },
    value: { marginTop: rnSpacing.sm, fontSize: rnType.title.size, color: tk.text.primary },
    price: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    cta: {
      marginTop: rnSpacing.lg,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ctaText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
