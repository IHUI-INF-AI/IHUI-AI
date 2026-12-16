// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ActivityDetailItem, ActivityDetailScreenProps } from '../../types'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 活动详情共享屏 — props 注入式跨端组件 */
export type { ActivityDetailItem, ActivityDetailScreenProps }

export function ActivityDetailScreen({
  t,
  item,
  loading,
  error,
  onBack,
  onRetry,
  onJoin,
  onLeave,
  joining = false,
  colorScheme = 'light',
}: ActivityDetailScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <PageShell
        style={styles.container}
        title={t('activityDetail.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('activityDetail.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="activity-detail-hero"
        />
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error || !item) {
    // BUG-NEW-01:错误/空态也必须保留页头返回入口(2b43c08fe1 曾把页头整段换掉)。
    // 重试与返回是两个独立 affordance:返回恒由页头 BackChevron 承担,重试只在调用方注入 onRetry 时出现。
    return (
      <PageShell
        style={styles.container}
        title={t('activityDetail.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('activityDetail.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="activity-detail-hero"
        />
        <ErrorState
          message={error || t('activities.notFound')}
          onRetry={onRetry}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  return (
    <PageShell
      title={t('activityDetail.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('activityDetail.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="activity-detail-hero"
      />
      <ScrollView style={styles.container}>
        <View style={styles.body}>
          <Text style={styles.itemTitle}>{item.title}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t('activityDetail.startAt')}</Text>
            <Text style={styles.metaValue}>{item.startAt}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{t('activityDetail.endAt')}</Text>
            <Text style={styles.metaValue}>{item.endAt}</Text>
          </View>
          {item.location ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>{t('activityDetail.location')}</Text>
              <Text style={styles.metaValue}>{item.location}</Text>
            </View>
          ) : null}
          <Text style={styles.content}>{item.content}</Text>
          {/*
          后端 POST|DELETE /activities/:id/join 与详情里的 joined 字段早已就绪
          (promotions.ts 注释写明"前端据此决定显示报名还是取消报名"),
          但本屏此前整段是只读的:用户在列表点「立即参与」进到这里,再没有任何入口能报名。
        */}
          {onJoin || onLeave ? (
            <Button
              style={styles.actionBtn}
              disabled={joining}
              onPress={() => {
                if (item.joined) onLeave?.()
                else onJoin?.()
              }}
            >
              <Text style={styles.actionText}>
                {joining
                  ? t('activity.joining')
                  : item.joined
                    ? t('activities.cancelJoin')
                    : t('activities.join')}
              </Text>
            </Button>
          ) : null}
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    itemTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.sm,
    },
    metaLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    metaValue: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    content: {
      marginTop: rnSpacing.md,
      fontSize: rnType.title.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.primary,
    },
    actionBtn: { marginTop: rnSpacing.xl },
    actionText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
