// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { RankingDetailScreenProps } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'

import { cardSurface, AppImage } from '@ihui/ui-native'
/** RankingDetailScreen props re-export(单一来源 @ihui/types) */
export type { RankingDetailScreenProps }

/**
 * 排行榜详情共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染详情卡片(头像 + 昵称 + 排名 + 积分 + 学习时长 + 等级)。
 * 2026-08-21 用户化:对齐列表页 /ranking(users 积分排行)语义,替代原模型形态
 * (organization/attention/context)。
 * 平台特定(侧边 Drawer + NavBar)由 wrapper 注入渲染。
 */
export function RankingDetailScreen({
  t,
  detail,
  colorScheme = 'light',
}: RankingDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 后端取不到的字段由 wrapper 传 undefined,这里据此不渲染(拿 0 顶上去就是假数据)
  const hasLevel = typeof detail.level === 'number'
  const hasStudyHours = typeof detail.studyHours === 'number'
  const rankLabel = `第${detail.rank}名`

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
      <View style={styles.card}>
        <View style={styles.row1}>
          {detail.avatar ? (
            <AppImage source={{ uri: detail.avatar }} style={styles.logo} />
          ) : (
            <View style={[styles.logo, styles.logoFallback]}>
              <Text style={styles.logoText}>{detail.title.slice(0, 1)}</Text>
            </View>
          )}
          <View style={styles.titleDesc}>
            <Text style={styles.title} numberOfLines={1}>
              {detail.title}
            </Text>
            <Text style={styles.desc}>
              {hasLevel
                ? `${rankLabel} · ${t('rankingDetail.levelDesc') || '等级'} ${detail.level}`
                : rankLabel}
            </Text>
          </View>
        </View>
        <View style={styles.row2}>
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: tk.text.medium }]}>
              {t('rankingDetail.points') || '积分'}
            </Text>
            <Text style={[styles.metricValue, { color: tk.text.primary }]} numberOfLines={1}>
              {String(detail.points)}
            </Text>
          </View>
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: tk.text.medium }]}>
              {t('rankingDetail.rank') || '排名'}
            </Text>
            <Text
              style={[styles.metricValue, { color: tk.text.primary }]}
              numberOfLines={1}
            >{rankLabel}</Text>
          </View>
          {hasStudyHours ? (
            <View style={styles.metric}>
              <Text style={[styles.metricLabel, { color: tk.text.medium }]}>
                {t('rankingDetail.studyHours') || '学习时长'}
              </Text>
              <Text style={[styles.metricValue, { color: tk.text.primary }]} numberOfLines={1}>
                {String(detail.studyHours)}h
              </Text>
            </View>
          ) : null}
        </View>
        {hasLevel ? (
          <View style={styles.contextBox}>
            <Text style={styles.contextText}>
              {t('rankingDetail.levelDesc') || '等级'}: Lv.{detail.level}
            </Text>
          </View>
        ) : null}
      </View>
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    scroll: { flex: 1 },
    scrollContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.md,
    },
    row1: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    logo: {
      width: 64,
      height: 64,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.muted,
    },
    logoFallback: { alignItems: 'center', justifyContent: 'center' },
    logoText: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    titleDesc: { flex: 1, gap: rnSpacing['xs-loose'] },
    title: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    desc: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    row2: { flexDirection: 'row', gap: rnSpacing.sm },
    metric: {
      flex: 1,
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.panel,
      paddingVertical: rnSpacing['sm-loose'],
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    metricLabel: { fontSize: rnType.caption.size },
    metricValue: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, fontWeight: FONT_WEIGHTS.semibold },
    contextBox: {
      backgroundColor: 'transparent',
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing.md,
    },
    contextText: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.body.lineHeight,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
