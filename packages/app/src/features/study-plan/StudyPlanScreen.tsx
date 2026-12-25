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
  rnControlHeight,
} from '@ihui/design-tokens'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { PlanStatus, StudyPlanItem, StudyPlanScreenProps } from '../../types'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'

import {
  AppModal,
  badgeBox,
  Button,
  cardSurface,
  Input,
  ProgressBar,
  Refreshable,
} from '@ihui/ui-native'
/** 学习计划/Props 类型 re-export(单一来源 @ihui/types) */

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
  cardVariant = 'default',
  footerAction,
  addPlanModal,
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

  const renderDailyCard = (item: StudyPlanItem) => {
    const clamped = clampPercent(item.progress)
    return (
      <PressableCard
        key={item.id}
        accessibilityRole="button"
        style={styles.card}
        onPress={() => onPressItem(item)}
        colorScheme={colorScheme}
      >
        <View style={styles.dailyCardHead}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.dailyTarget} numberOfLines={1}>
            {item.courseName}
          </Text>
        </View>
        <ProgressBar
          value={clamped}
          radius={rnRadiusFor.panel}
          fillColor={tk.success.deep}
          style={styles.dailyProgress}
        />
        <View style={styles.dailyStatusRow}>
          <Text style={styles.dailyCompleted} numberOfLines={1}>
            {item.dailyCompletedLabel ?? ''}
          </Text>
          <Text style={[styles.statusBadge, statusBadgeStyle(item.status)]}>
            {statusLabel(item.status)}
          </Text>
        </View>
        <View style={styles.cardFoot}>
          <Text style={styles.progressText}>
            {t('studyPlan.progress')}: {item.progress}%
          </Text>
          <Text style={styles.deadlineText}>
            {t('studyPlan.deadline')}: {item.deadline}
          </Text>
        </View>
      </PressableCard>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('studyPlan.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ErrorToast message={error} />

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {items.length === 0 ? (
            <EmptyState
              title={t('studyPlan.empty')}
              aiPrompt={t('studyPlan.aiPrompt')}
              colorScheme={colorScheme}
            />
          ) : (
            items.map((item) => {
              if (renderItem) return <View key={item.id}>{renderItem(item)}</View>
              if (cardVariant === 'daily') return renderDailyCard(item)
              const clamped = clampPercent(item.progress)
              return (
                <PressableCard
                  key={item.id}
                  accessibilityRole="button"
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
                    fillColor={tk.success.deep}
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

      {renderFooter ? (
        <View style={styles.footer}>{renderFooter()}</View>
      ) : footerAction ? (
        <View style={styles.footer}>
          <Button
            style={styles.footerAction}
            onPress={footerAction.onPress}
            loading={footerAction.loading}
            disabled={footerAction.loading}
          >
            {footerAction.label}
          </Button>
        </View>
      ) : null}

      <AppModal
        visible={addPlanModal?.visible ?? false}
        variant="fade"
        onRequestClose={() => addPlanModal?.onCancel()}
      >
        {addPlanModal ? (
          <View style={styles.modalOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={addPlanModal.onCancel}
            />
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{addPlanModal.title}</Text>
              <Input
                value={addPlanModal.titleValue}
                onChangeText={addPlanModal.onTitleChange}
                placeholder={addPlanModal.titlePlaceholder}
                accessibilityLabel={addPlanModal.titlePlaceholder}
                maxLength={50}
                style={styles.modalInput}
              />
              <Input
                value={addPlanModal.targetValue}
                onChangeText={addPlanModal.onTargetChange}
                placeholder={addPlanModal.targetPlaceholder}
                accessibilityLabel={addPlanModal.targetPlaceholder}
                keyboardType="number-pad"
                style={styles.modalInput}
              />
              <View style={styles.modalActions}>
                <Button
                  variant="tertiary"
                  style={styles.modalButton}
                  onPress={addPlanModal.onCancel}
                >
                  {addPlanModal.cancelLabel}
                </Button>
                <Button
                  style={styles.modalButton}
                  loading={addPlanModal.saving}
                  disabled={addPlanModal.saving}
                  onPress={addPlanModal.onConfirm}
                >
                  {addPlanModal.confirmLabel}
                </Button>
              </View>
            </View>
          </View>
        ) : null}
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    listBody: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing['md-loose'],
      marginBottom: rnSpacingFor.cardGap,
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
    dailyCardHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    dailyTarget: {
      marginLeft: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      flexShrink: 0,
    },
    dailyProgress: { marginTop: rnSpacing.md },
    dailyStatusRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: rnSpacing.sm,
    },
    dailyCompleted: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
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
      borderTopColor: tk.line.container,
      // region-bg-exempt: 停靠在页面底部的操作栏(chrome 条,非正文区域容器)
      backgroundColor: tk.surface.card,
    },
    footerAction: {
      alignSelf: 'stretch',
      height: rnControlHeight.touch,
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: tk.overlay.modal,
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalCard: {
      backgroundColor: tk.surface.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.panel,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing['sm-loose'],
    },
    modalTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.xs,
    },
    modalInput: { height: rnControlHeight.touch },
    modalActions: {
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      marginTop: rnSpacing['xs-loose'],
    },
    modalButton: { flex: 1 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
