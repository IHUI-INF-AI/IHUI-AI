// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { Coins, ListTodo } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TaskCenterItem, TaskCenterScreenProps, TaskCenterTab } from '../../types'

import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnCssDark,
  rnCssLight,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { BrandHero } from '../../components/BrandHero'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import {
  badgeBox,
  cardSurface,
  Button,
  buttonForeground,
  ProgressBar,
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
  const doneCount = filtered.filter((task) => task.completed || task.claimed).length
  const masterGold = colorScheme === 'dark' ? rnCssDark.masterGold : rnCssLight.masterGold

  return (
    <PageShell
      title={t('taskCenter.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* 2026-12-17 品牌化:当前周期完成进度收进共享 BrandHero,任务卡片强化奖励徽章与进度条层次 */}
        <BrandHero
          eyebrow="IHUI TASKS"
          title={t('taskCenter.subtitle')}
          metric={{ value: `${doneCount}/${filtered.length}`, label: t(TAB_KEYS[activeTab]) }}
          icon={<ListTodo size={ICON_SIZES['2xl']} color={masterGold} />}
          colorScheme={colorScheme}
          testID="task-center-hero"
        />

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
              const done = task.completed || task.claimed
              return (
                <View
                  key={task.id}
                  style={[styles.card, done && styles.cardDone]}
                  testID={`task-card-${task.id}`}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.taskTitle}>{task.title}</Text>
                    <View style={styles.rewardBadge}>
                      <Coins size={ICON_SIZES.xs} color={tk.success.deepText} />
                      <Text style={styles.rewardText}>+{task.reward}</Text>
                    </View>
                  </View>
                  <Text style={styles.taskDesc}>{task.description}</Text>
                  <View style={styles.progressRow}>
                    <ProgressBar
                      value={progressPct}
                      radius={rnRadiusFor.card}
                      fillColor={done ? tk.success.DEFAULT : tk.brandAccent.deep}
                      style={styles.progressBarBg}
                      testID={`task-progress-${task.id}`}
                    />
                    <Text style={styles.progressText}>
                      {t('taskCenter.progress', {
                        current: task.progress,
                        target: task.target,
                      })}
                    </Text>
                  </View>
                  {task.claimed ? (
                    <Button variant="secondary" size="regular" disabled style={styles.actionBtn}>
                      <Text style={styles.claimedBtnText}>{t('taskCenter.claimed')}</Text>
                    </Button>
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
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing['sm-loose'],
    },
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
    tabsSwitch: {},
    errorBar: {
      paddingVertical: rnSpacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    retryText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    list: { gap: rnSpacing.md },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    cardDone: { borderColor: tk.brandAccent.deep },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    taskTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rewardBadge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      flexShrink: 0,
      backgroundColor: tk.success.light,
    },
    rewardText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    taskDesc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    progressBarBg: { flex: 1 },
    progressText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    actionBtn: {},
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
