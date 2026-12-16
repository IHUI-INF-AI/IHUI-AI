// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { buttonAppearance } from '@ihui/ui-native'
import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TaskCenterItem, TaskCenterScreenProps, TaskCenterTab } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import {
  badgeBox,
  cardSurface,
  Button,
  buttonForeground,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
/** 任务中心共享屏 — props 注入式跨端组件 */
export type { TaskCenterItem, TaskCenterScreenProps, TaskCenterTab }

const TABS: TaskCenterTab[] = ['daily', 'weekly', 'newbie']

const TAB_KEYS: Record<TaskCenterTab, string> = {
  daily: 'taskCenter.tab_daily',
  weekly: 'taskCenter.tab_weekly',
  newbie: 'taskCenter.tab_newbie',
}

export function TaskCenterScreen({
  t,
  tasks,
  activeTab,
  loading,
  refreshing,
  error,
  claimingId,
  onTabChange,
  onRefresh,
  onRetry,
  onClaim,
  onAction,
  onBack,
  colorScheme = 'light',
}: TaskCenterScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  const filtered = tasks.filter((task) => task.type === activeTab)

  return (
    <PageShell
      title={t('taskCenter.title')}
      onBack={onBack}
      subtitle={t('taskCenter.subtitle')}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        style={styles.container}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* 任务周期切换走全仓唯一分段页签 */}
        <SegmentedTabs
          testID="task-center-tab-switch"
          colorScheme={colorScheme}
          value={activeTab}
          onChange={(id) => onTabChange(id as TaskCenterTab)}
          style={styles.tabsSwitch}
          items={TABS.map((tab) => ({ id: tab, label: t(TAB_KEYS[tab]) }))}
        />

        {error ? (
          <View style={styles.errorBar}>
            <Text style={styles.errorText}>{error}</Text>
            <Tappable
              accessibilityRole="button"
              onPress={onRetry}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={styles.retryText}>{t('taskCenter.retry')}</Text>
            </Tappable>
          </View>
        ) : null}

        <View style={styles.list}>
          {filtered.length === 0 ? (
            <EmptyState title={t('taskCenter.empty')} colorScheme={colorScheme} />
          ) : (
            filtered.map((task) => {
              const progressPct =
                task.target > 0 ? Math.min(100, Math.round((task.progress / task.target) * 100)) : 0
              return (
                <View key={task.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.taskTitle} numberOfLines={1}>
                      {task.title}
                    </Text>
                    <View style={styles.rewardBadge}>
                      <Text style={styles.rewardText}>+{task.reward}</Text>
                    </View>
                  </View>
                  <Text style={styles.taskDesc}>{task.description}</Text>
                  <View style={styles.progressRow}>
                    <View style={styles.progressBarBg}>
                      <View style={[styles.progressBarFill, { width: `${progressPct}%` }]} />
                    </View>
                    <Text style={styles.progressText}>
                      {t('taskCenter.progress', {
                        current: task.progress,
                        target: task.target,
                      })}
                    </Text>
                  </View>
                  {task.claimed ? (
                    <View style={[styles.actionBtn, styles.claimedBtn]}>
                      <Text style={styles.claimedBtnText}>{t('taskCenter.claimed')}</Text>
                    </View>
                  ) : task.completed ? (
                    <Button
                      size="lg"
                      style={styles.actionBtn}
                      onPress={() => onClaim(task)}
                      disabled={claimingId === task.id}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                    >
                      <Text style={styles.actionBtnText}>
                        {claimingId === task.id ? t('common.loading') : t('taskCenter.claim')}
                      </Text>
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="lg"
                      style={styles.actionBtn}
                      onPress={() => onAction(task)}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                    >
                      <Text style={styles.actionBtnText}>{t('taskCenter.goToDo')}</Text>
                    </Button>
                  )}
                </View>
              )
            })
          )}
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    tabsSwitch: {
      marginVertical: rnSpacing.sm,
    },
    errorBar: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    retryText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    list: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    taskTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginRight: rnSpacing.sm,
    },
    rewardBadge: {
      ...badgeBox,
      backgroundColor: tk.success.light,
    },
    rewardText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    taskDesc: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    progressBarBg: {
      ...cardSurface(tk),
      flex: 1,
      height: 6,
    },
    progressBarFill: {
      height: 6,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.success.DEFAULT,
    },
    progressText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    actionBtn: { marginTop: rnSpacing['sm-loose'] },
    claimedBtn: {
      ...buttonAppearance(tk, 'secondary', 'regular'),
      paddingHorizontal: rnSpacing.md,
    },
    actionBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: buttonForeground(tk, 'primary'),
    },
    claimedBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
