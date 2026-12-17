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
import { clampPercent } from '@ihui/shared/utils/clamp-percent'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { PlanStatus, StudyPlanItem, StudyPlanScreenProps } from '../../types'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, cardSurface, ProgressBar, Refreshable } from '@ihui/ui-native'
/** 学习计划/Props 类型 re-export(单一来源 @ihui/types) */
export type { PlanStatus, StudyPlanItem, StudyPlanScreenProps }

/**
 * 学习计划列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:只负责渲染计划卡片 UI + 下拉刷新 + 进度条 + 状态徽章。
 * 平台特定(导航/API 调用)由 wrapper 通过 props 注入。
 */
export function StudyPlanScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
  onToast,
  renderItem,
  renderFooter,
}: StudyPlanScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statusBadgeStyle = (status: PlanStatus) => {
    switch (status) {
      case 'active':
        return { color: tk.success.deepText, backgroundColor: tk.success.light }
      case 'paused':
        return { color: tk.warning.amberText, backgroundColor: tk.warning.amberLight }
      case 'completed':
        return { color: tk.success.deepText, backgroundColor: tk.success.lighter }
      case 'overdue':
        return { color: tk.danger.deepText, backgroundColor: tk.danger.light }
      default:
        return { color: tk.text.secondary, backgroundColor: tk.surface.muted }
    }
  }

  const statusLabel = (status: PlanStatus) => {
    switch (status) {
      case 'active':
        return t('studyPlan.status.active')
      case 'paused':
        return t('studyPlan.status.paused')
      case 'completed':
        return `${t('studyPlan.status.completed')} ✓`
      case 'overdue':
        return t('studyPlan.status.overdue')
      default:
        return String(status)
    }
  }

  return (
    <PageShell
      style={styles.container}
      title={t('studyPlan.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('studyPlan.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="study-plan-hero"
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {items.length === 0 ? (
            <EmptyState title={t('studyPlan.empty')} colorScheme={colorScheme} />
          ) : (
            items.map((item) => {
              if (renderItem) return <View key={item.id}>{renderItem(item)}</View>
              const clamped = clampPercent(item.progress)
              return (
                <PressableCard
                  accessibilityRole="button"
                  key={item.id}
                  style={styles.card}
                  onPress={() => onPressItem(item)}
                  colorScheme={colorScheme}
                >
                  <View style={styles.cardHead}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[styles.statusBadge, statusBadgeStyle(item.status)]}>
                      {statusLabel(item.status)}
                    </Text>
                  </View>
                  <Text style={styles.courseName} numberOfLines={1}>
                    {item.courseName}
                  </Text>
                  <ProgressBar
                    value={clamped}
                    radius={rnRadiusFor.panel}
                    fillColor={tk.success.deepText}
                    style={styles.progressBar}
                  />
                  <View style={styles.cardFoot}>
                    <Text style={styles.lessonsText}>
                      {t('studyPlan.lessons')}: {item.completedLessons}/{item.totalLessons}
                    </Text>
                    <Text style={styles.progressText}>
                      {t('studyPlan.progress')}: {item.progress}%
                    </Text>
                    <Text style={styles.deadlineText}>
                      {t('studyPlan.deadline')}: {item.deadline}
                    </Text>
                  </View>
                </PressableCard>
              )
            })
          )}
        </ScrollView>
      )}

      {renderFooter ? <View style={styles.footer}>{renderFooter()}</View> : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing['md-loose'],
      marginBottom: rnSpacing.sm,
    },
    cardHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statusBadge: {
      ...badgeBox,
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      marginLeft: rnSpacing.sm,
      overflow: 'hidden',
    },
    courseName: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    progressBar: { marginTop: rnSpacing['sm-loose'] },
    cardFoot: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    lessonsText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    progressText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    deadlineText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    footer: {
      paddingHorizontal: rnSpacing.lg,
      paddingTop: rnSpacing.md,
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.default,
      // region-bg-exempt: 停靠在页面底部的操作栏(chrome 条,非正文区域容器)
      backgroundColor: tk.surface.card,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
